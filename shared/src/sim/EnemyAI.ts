import { WARD_FOE_LEVEL } from '../data/enemies';
import { LOCALS } from '../data/homes';
import { angleDiff, clamp, dist2, TAU } from '../math';
import { lineBlocked, resolveCircle } from '../world/collision';
import { heightAt } from '../world/terrain';
import { damagePlayer } from './combat';
import { immune } from './path';
import { prey } from './finds';
import { fate } from './pathSave';
import { hunted, wayTo } from './delve';
import { duelAttack } from './duels';
import { lordAttack, lordHello, lordPhases } from './lords';
import { delveAttack, delvePhases, greeting, singingStops, stepSinger, turnOf, windupOver } from './delveFoes';
import { expose, foeAttack, foeOver, foeWinds, newFoe, paceOf, rise, stepDash, stepFoe } from './foes';
import type { Enemy, Hazard, Player } from './types';
import type { GameSim } from './GameSim';

const UNDEAD = new Set<Enemy['type']>(['skeleton', 'archer']);
/** Finite state machine: idle, patrol, chase, windup, stunned, return, dead. */
export class EnemyAI {
  private nextHazard = 1;
  constructor(private sim: GameSim) {}

  provoke(e: Enemy, playerId: string) {
    if (e.state === 'idle' || e.state === 'patrol') { this.setTarget(e, playerId); this.alertPack(e, playerId); }
    if (!e.threat.has(playerId)) e.threat.set(playerId, 1);
  }
  private setTarget(e: Enemy, playerId: string) {
    e.target = playerId; e.state = 'chase'; e.losLostAt = 0;
    e.nextAttack = Math.max(e.nextAttack, this.sim.time + 0.4);
    this.sim.emit({ e: 'aggro', enemy: e.id });
    const says = e.local && LOCALS[e.local].says; if (says && e.phase === 0) { e.phase = 1; this.sim.emit({ e: 'boss', name: LOCALS[e.local!].name, text: says, x: e.x, z: e.z }); }
    if (this.sim.def(e).boss && e.phase === 0) { e.phase = 1; this.say(e, lordHello(e) ?? greeting(e) ?? (e.type === 'king' ? 'THAT IS MINE. GIVE IT BACK.' : 'WHO WAKES THE WATCH?')); }
  }
  say(e: Enemy, text: string) { this.sim.emit({ e: 'boss', name: this.sim.def(e).name, text, x: e.x, z: e.z }); }
  /** Nearby creatures of the same kind join the fight. The dead stand by each other. */
  private alertPack(e: Enemy, playerId: string) {
    for (const o of this.sim.enemies.values())
      if (o !== e && (o.type === e.type || (UNDEAD.has(o.type) && UNDEAD.has(e.type) && !o.champion && !e.champion)) && (o.state === 'idle' || o.state === 'patrol') && dist2(o.x, o.z, e.x, e.z) < 7) { o.threat.set(playerId, 1); this.setTarget(o, playerId); }
  }

  // Whoever is walking home has given up the fight, and nothing holds them.
  stun(e: Enemy, seconds: number) {
    if (e.state === 'dead' || e.state === 'return' || e.type === 'dummy' || e.foe.bones) return;
    this.cancel(e);
    // A short stun never cuts a longer one short.
    e.stunUntil = Math.max(e.state === 'stunned' ? e.stunUntil : 0, this.sim.time + (this.sim.def(e).boss ? seconds * 0.5 : seconds));
    e.state = 'stunned';
  }
  slow(e: Enemy, amount: number, seconds: number) {
    if (e.state === 'dead' || e.state === 'return') return;
    // A weaker slow never replaces a stronger one that is still running.
    if (this.sim.time < e.slowUntil && e.slow > amount) return;
    e.slow = amount; e.slowUntil = this.sim.time + seconds;
  }
  /** Holds an enemy in place. It can still attack whoever is in reach. */
  root(e: Enemy, seconds: number) {
    if (e.state === 'dead' || e.state === 'return' || e.type === 'dummy') return;
    e.rootUntil = Math.max(e.rootUntil, this.sim.time + (this.sim.def(e).boss ? seconds * 0.4 : seconds));
  }
  /** Moves an enemy until it is `gap` metres from a point. Bosses and dummies stand firm. */
  drag(e: Enemy, x: number, z: number, gap: number) {
    if (e.state === 'dead' || e.state === 'return' || e.type === 'dummy' || e.foe.bones || this.sim.def(e).boss) return;
    const a = Math.atan2(e.x - x, e.z - z), from = dist2(x, z, e.x, e.z), steps = Math.max(1, Math.ceil(Math.abs(from - gap) / 0.5));
    // Small steps, so that nobody is pulled through a wall.
    for (let i = 1; i <= steps; i++) { const d = from + ((gap - from) * i) / steps; if (this.place(e, x + Math.sin(a) * d, z + Math.cos(a) * d)) break; }
    if (this.sim.time < e.stateUntil && e.state === 'windup') { this.cancel(e); e.state = 'chase'; }
  }
  cancel(e: Enemy) {
    for (const h of this.sim.hazards) if (h.source === e.id) this.sim.emit({ e: 'telegraphEnd', id: h.id, hit: false });
    if (e.pending !== null) this.sim.emit({ e: 'telegraphEnd', id: e.pending, hit: false });
    this.sim.hazards = this.sim.hazards.filter((h) => h.source !== e.id);
    for (const v of e.foe.volley) this.sim.emit({ e: 'telegraphEnd', id: v.id, hit: false });
    e.pending = null; e.song = null; e.leap = null; e.foe.guard = null; e.foe.howl = null; e.foe.dash = null; e.foe.volley = [];
  }

  step(dt: number) {
    const { sim } = this;
    for (const e of sim.enemies.values()) this.stepEnemy(e, dt);
    // Keep bodies from stacking.
    const list = [...sim.enemies.values()].filter((e) => e.state === 'chase' || e.state === 'windup');
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], d = dist2(a.x, a.z, b.x, b.z), m = sim.def(a).radius + sim.def(b).radius + 0.5;
      if (d < m && d > 1e-3) {
        const k = ((m - d) / d) * 0.3, dx = (a.x - b.x) * k, dz = (a.z - b.z) * k;
        if (!sim.def(a).boss) this.place(a, a.x + dx, a.z + dz);
        if (!sim.def(b).boss) this.place(b, b.x - dx, b.z - dz);
      }
    }
    this.stepHazards();
    this.stepArrows(dt);
  }

  private stepEnemy(e: Enemy, dt: number) {
    const { sim } = this, def = sim.def(e), t = sim.time;
    if (e.state === 'dead') { if (t > e.diedAt + def.respawn) sim.reviveEnemy(e); return; }
    if (e.type === 'dummy') { if (t > e.nextAttack) { e.hp = e.maxHp; e.nextAttack = t + 8; } return; }
    if (e.state === 'stunned') { if (t < e.stunUntil) return; e.state = 'chase'; if (e.foe.bones) rise(sim, e); }
    if (stepDash(this, sim, e, dt)) return;
    if (e.state === 'windup') { if (foeWinds(this, sim, e, dt)) return; if (singingStops(e)) { this.cancel(e); e.state = 'chase'; } else if (t >= e.stateUntil) { e.state = 'chase'; if (e.type === 'archer') this.loose(e); else { windupOver(this, sim, e); foeOver(sim, e); } } return; }

    if (e.state === 'idle' || e.state === 'patrol') {
      const seen = this.look(e);
      if (seen) { this.setTarget(e, seen.save.id); e.threat.set(seen.save.id, 1); this.alertPack(e, seen.save.id); return; }
      if (e.state === 'idle') {
        if (t < e.stateUntil || !e.patrol) return;
        const a = sim.rng() * TAU, r = Math.sqrt(sim.rng()) * e.patrol;
        e.wx = e.homeX + Math.sin(a) * r; e.wz = e.homeZ + Math.cos(a) * r; e.state = 'patrol'; e.stateUntil = t + 9;
      } else if (this.walk(e, e.wx, e.wz, def.walk, dt) || t > e.stateUntil) { e.state = 'idle'; e.stateUntil = t + 2 + sim.rng() * 4; }
      return;
    }
    if (e.state === 'return') {
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25 * dt);
      if (this.walk(e, e.homeX, e.homeZ, def.speed * 1.3, dt) || t > e.stateUntil) { if (t > e.stateUntil) this.place(e, e.homeX, e.homeZ); e.hp = e.maxHp; e.state = 'idle'; e.stateUntil = t + 2; }
      return;
    }

    // Chase
    let best: Player | null = null, top = -1;
    for (const [id, v] of e.threat) { const p = sim.players.get(id); if (!p || p.dead) { e.threat.delete(id); continue; } if (v > top) { top = v; best = p; } }
    const far = dist2(e.x, e.z, e.homeX, e.homeZ), run = hunted(sim, e);
    // There is nowhere to run to in the Deep, and nobody gives up.
    if (run && !best) return;
    if (!best || (!run && (far > def.leash || dist2(best.x, best.z, e.x, e.z) > def.aggro + 26 || Math.abs(best.y - e.y) > 9))) return this.giveUp(e);
    e.target = best.save.id;
    if (immune(this.sim, best)) return; // It has lost sight of its prey for now.
    const real = best; best = prey(sim, real); const fooled = best !== real;
    const way = run && !(fooled && !lineBlocked(e.x, e.y, e.z, best.x, best.y, best.z)) ? wayTo(run, e) : best;
    if (e.type === 'singer') return stepSinger(this, sim, e, best, way, dt);
    const d = dist2(best.x, best.z, e.x, e.z), blocked = lineBlocked(e.x, e.y, e.z, best.x, best.y, best.z);
    if (t < e.foe.openUntil || stepFoe(this, sim, e, best, d, blocked)) return;
    const reach = d - def.radius * 0.5 <= def.range && !blocked && Math.abs(best.y - e.y) < 3.5;
    if (e.type === 'guardian') this.guardianPhases(e); else if (e.type === 'king') this.kingPhases(e); else if (def.boss && !lordPhases(this, sim, e)) delvePhases(this, sim, e);
    if (reach) {
      this.turn(e, best, turnOf(e), dt);
      if (e.type === 'archer' && d < 5 && t < e.nextAttack) this.walk(e, e.x + (e.x - best.x), e.z + (e.z - best.z), def.walk * 1.6, dt, false);
      // Whoever holds a shield strikes only at what is in front of it.
      if (t >= e.nextAttack && (e.type !== 'warden' || Math.abs(angleDiff(e.yaw, Math.atan2(best.x - e.x, best.z - e.z))) < 0.7)) { this.attack(e, best, d); const pace = paceOf(sim, e); if (pace > 1) e.nextAttack = t + (e.nextAttack - t) / pace; }
    } else this.walk(e, way.x, way.z, def.speed * (e.phase === 3 ? 1.25 : 1), dt);
  }

  turn(e: Enemy, to: { x: number; z: number }, speed: number, dt: number) { e.yaw += clamp(angleDiff(e.yaw, Math.atan2(to.x - e.x, to.z - e.z)), -speed * dt, speed * dt); }
  private giveUp(e: Enemy) {
    this.cancel(e);
    e.state = 'return'; e.foe = newFoe(); e.target = null; e.threat.clear(); e.tagged.clear(); e.stateUntil = this.sim.time + 14; e.slowUntil = 0; e.rootUntil = 0; e.dots = [];
    if (this.sim.def(e).boss) { e.phase = 0; e.summoned = 0; this.sim.dismiss(`boss:${e.id}`); }
    if (e.local) e.phase = 0;
    // Called enemies have no home to go back to.
    if (e.group && !e.local) this.sim.enemies.delete(e.id);
  }

  private look(e: Enemy): Player | null {
    const def = this.sim.def(e);
    for (const p of this.sim.players.values()) {
      if (p.dead || immune(this.sim, p) || (e.type === 'bandit' && !e.local && fate(p.save, 'varrik', 'mercy'))) continue;
      const d = dist2(p.x, p.z, e.x, e.z), keen = fate(p.save, 'guardian', 'power') ? 1.3 : 1;
      if (d > def.aggro * keen || Math.abs(p.y - e.y) > 5) continue;
      // Enemies notice you later from behind, and later still when you far outlevel them.
      const facing = Math.abs(angleDiff(e.yaw, Math.atan2(p.x - e.x, p.z - e.z)));
      const range = def.aggro * keen * (facing > 1.9 ? 0.55 : 1) * clamp(1 - (p.save.level - e.level) * 0.08, 0.5, 1);
      if (d < range && !lineBlocked(e.x, e.y, e.z, p.x, p.y, p.z)) return p;
    }
    return null;
  }

  place(e: Enemy, x: number, z: number) {
    const r = resolveCircle(x, e.y, z, this.sim.def(e).radius);
    e.x = r.x; e.z = r.z; e.y = heightAt(e.x, e.z);
    return r.hit;
  }
  /** Moves towards a point and slides around obstacles. Returns true on arrival. */
  walk(e: Enemy, x: number, z: number, speed: number, dt: number, turn = true): boolean {
    const d = dist2(x, z, e.x, e.z);
    if (d < 0.6) return true;
    if (this.sim.time < e.rootUntil) return false;
    const slow = this.sim.time < e.slowUntil ? 1 - e.slow : 1;
    let a = Math.atan2(x - e.x, z - e.z);
    if (e.stuck > 0) { a += e.side * 1.25; e.stuck -= dt; }
    const step = Math.min(speed * paceOf(this.sim, e) * slow * dt, d), ox = e.x, oz = e.z;
    this.place(e, e.x + Math.sin(a) * step, e.z + Math.cos(a) * step);
    if (turn) { const k = turnOf(e) < 7 ? turnOf(e) * 1.6 : 9; e.yaw += clamp(angleDiff(e.yaw, a), -k * dt, k * dt); }
    if (e.stuck <= 0 && dist2(ox, oz, e.x, e.z) < step * 0.45) { e.stuck = 0.7; e.side = this.sim.rng() < 0.5 ? 1 : -1; }
    return false;
  }

  /* ---------- Attacks ---------- */
  hazard(e: Enemy, h: Omit<Hazard, 'id' | 'source' | 'at'>, delay: number) {
    const id = this.nextHazard++;
    this.sim.hazards.push({ ...h, id, source: e.id, at: this.sim.time + delay });
    if (h.visible) this.sim.emit({ e: 'telegraph', id, source: e.id, shape: h.shape, x: h.x, z: h.z, r: h.r, yaw: h.yaw, arc: h.arc, time: delay, inner: h.inner });
  }

  /** Shows where something will strike that is not a hazard itself, such as an arrow. */
  mark(e: Enemy, h: Pick<Hazard, 'shape' | 'x' | 'z' | 'r' | 'yaw' | 'arc'>, time: number) { const id = this.nextHazard++; this.sim.emit({ e: 'telegraph', id, source: e.id, ...h, time }); return id; }

  private attack(e: Enemy, p: Player, d: number) {
    const { sim } = this, def = sim.def(e), t = sim.time;
    e.attackCount++;
    const yaw = Math.atan2(p.x - e.x, p.z - e.z);
    let wind = def.windup, kind: 'melee' | 'bow' | 'slam' | 'heavy' = 'melee';
    const cone = (r: number, arc: number, damage: number, visible: boolean, school: Hazard['school'] = 'physical') => this.hazard(e, { shape: 'cone', x: e.x, z: e.z, r, yaw, arc, damage, school, visible }, wind);
    if (e.type === 'archer') { if (foeAttack(this, sim, e, yaw, d)) return; kind = 'bow'; e.yaw = yaw; e.pending = this.mark(e, { shape: 'line', x: e.x, z: e.z, r: Math.min(22, d + 5), yaw, arc: 0.5 }, wind); }
    else if (e.type === 'guardian') return this.guardianAttack(e, p, yaw);
    else if (e.type === 'king') return this.kingAttack(e, p, yaw);
    else if (duelAttack(this, sim, e, p, yaw) || lordAttack(this, sim, e, p, yaw)) return;
    else if (e.prime ? e.attackCount % 3 !== 0 && delveAttack(this, sim, e, p, yaw) : delveAttack(this, sim, e, p, yaw)) return;
    else if ((e.champion || e.prime || (e.local && LOCALS[e.local].says)) && e.attackCount % 3 === 0) {
      // Champions break the ground under their target.
      wind = 1.25; kind = 'slam'; this.hazard(e, { shape: 'circle', x: p.x, z: p.z, r: 4, yaw: 0, arc: 0, damage: e.damage * 1.9, school: 'shadow', visible: true }, wind);
    }
    else if (foeAttack(this, sim, e, yaw, d)) return;
    else if ((e.type === 'bandit' || e.type === 'skeleton') && e.attackCount % 3 === 0) { wind = 1.05; kind = 'heavy'; cone(3.9, 1.0, e.damage * 1.9, true, e.type === 'skeleton' ? 'shadow' : 'physical'); }
    else cone(def.range + 0.9, 0.9, e.damage, false);
    e.yaw = yaw; e.state = 'windup'; e.stateUntil = t + wind; e.nextAttack = t + wind + def.interval * (0.85 + sim.rng() * 0.3);
    sim.emit({ e: 'swing', source: e.id, kind });
  }

  private loose(e: Enemy) {
    if (e.pending !== null) { this.sim.emit({ e: 'telegraphEnd', id: e.pending, hit: false }); e.pending = null; }
    const { volley } = e.foe; e.foe.volley = []; for (const v of volley) this.sim.emit({ e: 'telegraphEnd', id: v.id, hit: false });
    for (const yaw of volley.length ? volley.map((v) => v.yaw) : [e.yaw]) this.shoot(e, yaw);
  }
  private shoot(e: Enemy, yaw: number) {
    const sx = Math.sin(yaw), sz = Math.cos(yaw), speed = 20, len = 24;
    this.sim.arrows.push({ x: e.x + sx, y: e.y, z: e.z + sz, dx: sx * speed, dz: sz * speed, until: this.sim.time + len / speed, damage: e.damage, source: e.id });
    this.sim.emit({ e: 'projectile', kind: 'arrow', source: e.id, target: null, from: [e.x + sx, e.y + 1.4, e.z + sz], to: [e.x + sx * len, e.y + 1.2, e.z + sz * len], time: len / speed });
  }

  private guardianPhases(e: Enemy) {
    const f = e.hp / e.maxHp;
    if (f < 0.55 && !e.summoned) {
      e.summoned = 1; e.phase = 2;
      this.say(e, 'RISE. YOUR WATCH IS NOT OVER.');
      for (const k of [-9, 9]) this.sim.summon('skeleton', e.x + k, e.z + 4, 3, e.target, `boss:${e.id}`);
    }
    if (f < 0.25 && e.phase === 2) { e.phase = 3; this.say(e, 'THE OATH... BURNS...'); }
  }
  private kingPhases(e: Enemy) {
    const f = e.hp / e.maxHp, group = `boss:${e.id}`;
    if (f < 0.7 && e.summoned === 0) {
      e.summoned = 1; e.phase = 2; this.say(e, 'MY COURT IS ALWAYS IN SESSION.');
      for (const k of [-6, 6]) this.sim.summon('skeleton', e.x + k, e.z + 3, WARD_FOE_LEVEL, e.target, group);
    }
    if (f < 0.35 && e.summoned === 1) {
      e.summoned = 2; e.phase = 3; this.say(e, 'I SOLD THEM ALL FOR THIS. I WILL HAVE IT.');
      for (const k of [-6, 6]) this.sim.summon('archer', e.x + k, e.z - 3, WARD_FOE_LEVEL, e.target, group);
    }
  }
  private kingAttack(e: Enemy, p: Player, yaw: number) {
    const { sim } = this, t = sim.time, rage = e.phase === 3 ? 0.85 : 1, n = e.attackCount % 5;
    let wind = 1.05 * rage, kind: 'slam' | 'heavy' | 'cast' = 'heavy';
    if (n === 2) {
      // Rift: the ground opens in a line from the king through his target. Step aside.
      wind = 1.15 * rage; kind = 'slam';
      for (let i = 0; i < 6; i++) { const d = 3 + i * 3.4; this.hazard(e, { shape: 'circle', x: e.x + Math.sin(yaw) * d, z: e.z + Math.cos(yaw) * d, r: 2.3, yaw: 0, arc: 0, damage: e.damage * 1.7, school: 'arcane', visible: true }, wind + i * 0.16); }
    } else if (n === 4) {
      // Court of Ash: burning ground all around him, with gaps to stand in.
      wind = 1.5 * rage; kind = 'cast';
      const count = e.phase >= 2 ? 8 : 6, turn = sim.rng() * TAU;
      for (let i = 0; i < count; i++) { const a = turn + (i / count) * TAU, d = i % 2 ? 4.5 : 9; this.hazard(e, { shape: 'circle', x: e.x + Math.sin(a) * d, z: e.z + Math.cos(a) * d, r: 2.9, yaw: 0, arc: 0, damage: e.damage * 1.5, school: 'arcane', visible: true }, wind); }
      for (const o of sim.players.values()) if (!o.dead && e.threat.has(o.save.id)) this.hazard(e, { shape: 'circle', x: o.x, z: o.z, r: 2.9, yaw: 0, arc: 0, damage: e.damage * 1.5, school: 'arcane', visible: true }, wind + 0.4);
    } else this.hazard(e, { shape: 'cone', x: e.x, z: e.z, r: 6.6, yaw, arc: 0.95, damage: e.damage, school: 'physical', visible: true }, wind);
    e.yaw = yaw; e.state = 'windup'; e.stateUntil = t + wind; e.nextAttack = t + wind + sim.def(e).interval * (e.phase === 3 ? 0.6 : 0.85);
    sim.emit({ e: 'swing', source: e.id, kind });
  }

  private guardianAttack(e: Enemy, p: Player, yaw: number) {
    const { sim } = this, t = sim.time, rage = e.phase === 3 ? 0.8 : 1, n = e.attackCount % 4;
    let wind = 1 * rage, kind: 'slam' | 'heavy' | 'cast' = 'heavy';
    if (n === 2) {
      // Grave Slam: a large circle where the target is standing.
      wind = 1.5 * rage; kind = 'slam';
      this.hazard(e, { shape: 'circle', x: p.x, z: p.z, r: 5, yaw: 0, arc: 0, damage: e.damage * 2.1, school: 'shadow', visible: true }, wind);
    } else if (n === 0) {
      // Soulfire: burning circles under every challenger, with more following as he weakens.
      wind = 1.3 * rage; kind = 'cast';
      const count = e.phase >= 2 ? 4 : 2;
      for (const o of sim.players.values()) {
        if (o.dead || !e.threat.has(o.save.id)) continue;
        for (let i = 0; i < count; i++) {
          const a = sim.rng() * TAU, r = i ? 3 + sim.rng() * 4 : 0;
          this.hazard(e, { shape: 'circle', x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r, r: 2.7, yaw: 0, arc: 0, damage: e.damage * 1.3, school: 'shadow', visible: true }, wind + i * 0.35);
        }
      }
    } else this.hazard(e, { shape: 'cone', x: e.x, z: e.z, r: 6, yaw, arc: 1.05, damage: e.damage, school: 'physical', visible: true }, wind);
    e.yaw = yaw; e.state = 'windup'; e.stateUntil = t + wind; e.nextAttack = t + wind + sim.def(e).interval * (e.phase === 3 ? 0.55 : 0.85);
    sim.emit({ e: 'swing', source: e.id, kind });
  }

  private stepHazards() {
    const { sim } = this, due = sim.hazards.filter((h) => h.at <= sim.time);
    if (!due.length) return;
    sim.hazards = sim.hazards.filter((h) => h.at > sim.time);
    for (const h of due) {
      const src = sim.enemies.get(h.source);
      if (!src || (src.state === 'dead' && !h.grim)) continue;
      let any = false, landed = false;
      for (const p of sim.players.values()) {
        if (p.dead || Math.abs(p.y - src.y) > 3.2 || !insideShape(h, p.x, p.z)) continue;
        if (!h.grim && lineBlocked(src.x, src.y, src.z, p.x, p.y, p.z)) continue;
        any = true; landed ||= sim.time >= p.dodgeUntil && !immune(sim, p);
        damagePlayer(sim, p, src, h.damage, h.school, h.visible);
      }
      if (h.tires && !landed) expose(sim, src, h.tires);
      if (h.visible) { sim.emit({ e: 'telegraphEnd', id: h.id, hit: any }); if (h.shape === 'circle') sim.emit({ e: 'impact', x: h.x, z: h.z, r: h.r, school: h.school }); }
    }
  }

  private stepArrows(dt: number) {
    const { sim } = this;
    sim.arrows = sim.arrows.filter((a) => {
      const nx = a.x + a.dx * dt, nz = a.z + a.dz * dt, src = sim.enemies.get(a.source);
      if (sim.time > a.until || !src || lineBlocked(a.x, a.y, a.z, nx, a.y, nz)) return false;
      for (const p of sim.players.values()) {
        const len2 = (nx - a.x) ** 2 + (nz - a.z) ** 2 || 1, u = clamp(((p.x - a.x) * (nx - a.x) + (p.z - a.z) * (nz - a.z)) / len2, 0, 1);
        if (p.dead || Math.abs(p.y - a.y) > 1.9 || dist2(p.x, p.z, a.x + (nx - a.x) * u, a.z + (nz - a.z) * u) > 0.75) continue;
        damagePlayer(sim, p, src, a.damage, 'physical', true);
        return false;
      }
      a.x = nx; a.z = nz;
      return true;
    });
  }
}

export function insideShape(h: Pick<Hazard, 'shape' | 'x' | 'z' | 'r' | 'yaw' | 'arc' | 'inner'>, x: number, z: number) {
  const d = dist2(x, z, h.x, h.z);
  if (h.shape === 'circle') return d <= h.r && d >= (h.inner ?? 0);
  if (h.shape === 'line') { const dx = x - h.x, dz = z - h.z, along = dx * Math.sin(h.yaw) + dz * Math.cos(h.yaw); return along >= 0 && along <= h.r && Math.abs(dx * Math.cos(h.yaw) - dz * Math.sin(h.yaw)) <= h.arc; }
  return d <= h.r && (d < 0.8 || Math.abs(angleDiff(h.yaw, Math.atan2(x - h.x, z - h.z))) <= h.arc);
}
