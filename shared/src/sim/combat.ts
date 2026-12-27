import { ABILITIES, rankMultiplier, type AbilityDef, type AbilityId, type School } from '../data/abilities';
import { CLASSES, UPIR_LEECH, VARGR_EXECUTE } from '../data/progression';
import type { TalentId } from '../data/talents';
import { dist2 } from '../math';
import { lineBlocked } from '../world/collision';
import { advance } from './quests';
import type { BoltKind, Enemy, Player } from './types';
import type { GameSim } from './GameSim';

const GCD = 0.5;
export const GRACE_SPEED = 1.35;
const HOWL_GUARD = 0.15, UNDYING_EVERY = 60;
export const hasTalent = (p: Player, id: TalentId) => Object.values(p.save.talents).includes(id);
const manaCost = (p: Player, a: AbilityDef) => (a.id === 'arcane_shield' && hasTalent(p, 'mirrorglass') ? 0 : a.mana);

function targetProblem(sim: GameSim, p: Player, e: Enemy | undefined, range: number): string | null {
  if (!e || e.state === 'dead') return 'You have no target.';
  if (dist2(p.x, p.z, e.x, e.z) - sim.def(e).radius > range || Math.abs(p.y - e.y) > 7) return 'Out of range.';
  if (lineBlocked(p.x, p.y, p.z, e.x, e.y, e.z)) return 'Target is not in line of sight.';
  return null;
}

function roll(sim: GameSim, p: Player, a: AbilityDef) {
  const crit = sim.rng() < p.stats.crit;
  const base = (a.base + p.stats.power * a.coef + p.stats.weapon * a.weapon) * rankMultiplier(p.save.ranks[a.id] ?? 1);
  return { amount: base * (0.92 + sim.rng() * 0.16) * (crit ? 1.6 : 1), crit };
}

/** Player asks to use an ability. Checks everything, then casts or starts the cast bar. */
export function useAbility(sim: GameSim, p: Player, id: AbilityId, target: number | null) {
  const a = ABILITIES[id];
  if (!a || a.cls !== p.save.cls || p.dead) return;
  if (p.save.level < a.unlock) return sim.notice(p, `${a.name} unlocks at level ${a.unlock}.`);
  if (p.casting || sim.time < p.gcdUntil) return;
  if ((p.cooldowns[id]?.t1 ?? 0) > sim.time) return;
  if (p.save.mp < manaCost(p, a)) return sim.notice(p, 'Not enough mana.');
  if (a.target === 'enemy') {
    const e = target === null ? undefined : sim.enemies.get(target);
    const problem = targetProblem(sim, p, e, a.range);
    if (problem) return sim.notice(p, problem);
    p.target = target;
    p.yaw = Math.atan2(e!.x - p.x, e!.z - p.z);
  }
  p.gcdUntil = sim.time + GCD;
  if (a.castTime > 0) {
    p.casting = { id, target, t0: sim.time, t1: sim.time + a.castTime };
    sim.emit({ e: 'swing', source: p.save.id, kind: 'cast' });
  } else release(sim, p, a, target);
}

/** The ability takes effect. Also called when a cast bar completes. */
export function release(sim: GameSim, p: Player, a: AbilityDef, target: number | null) {
  const e = target === null ? undefined : sim.enemies.get(target);
  if (a.target === 'enemy') {
    const problem = targetProblem(sim, p, e, a.range + 4);
    if (problem) return sim.notice(p, problem);
  }
  const cost = manaCost(p, a);
  if (p.save.mp < cost) return;
  p.save.mp -= cost;
  p.cooldowns[a.id] = { t0: sim.time, t1: sim.time + a.cooldown };
  p.dirty = true;
  sim.emit({ e: 'ability', source: p.save.id, id: a.id, target, x: p.x, z: p.z });
  const gain = () => { p.save.mp = Math.min(p.stats.maxMp, p.save.mp + a.gain); };
  const area = (follow: boolean, at: { x: number; y: number; z: number }, extra = 0) => p.grounds.push({ id: a.id, follow, x: at.x, y: at.y, z: at.z, until: sim.time + a.duration + extra, nextTick: sim.time + Math.min(0.3, a.interval) });
  /** Hits everything near the player except the main target, for part of the damage. */
  const around = (amount: number, radius: number) => { const hit = [...enemiesWithin(sim, p.x, p.y, p.z, radius)].filter((o) => o !== e); for (const o of hit) damageEnemy(sim, p, o, amount * 0.5, false, a.school); return hit; };
  switch (a.id) {
    case 'holy_strike': {
      p.autoAttack = true;
      const r = roll(sim, p, a);
      damageEnemy(sim, p, e!, r.amount, r.crit, a.school); gain();
      if (hasTalent(p, 'zealot')) around(r.amount, 3.6);
      break;
    }
    case 'shield_bash': {
      p.autoAttack = true;
      const r = roll(sim, p, a);
      damageEnemy(sim, p, e!, r.amount, r.crit, a.school);
      sim.ai.stun(e!, a.duration + (hasTalent(p, 'judgement') ? 1 : 0));
      break;
    }
    case 'divine_shield': p.divineUntil = sim.time + a.duration; break;
    case 'consecration': area(false, p); break;
    case 'healing_light': {
      const n = roll(sim, p, a).amount; sim.heal(p, n);
      if (hasTalent(p, 'martyr')) { p.absorb = n * 0.5; p.absorbUntil = sim.time + 8; }
      break;
    }
    case 'arcane_shield': p.absorb = (a.base + p.stats.power * a.coef) * rankMultiplier(p.save.ranks[a.id] ?? 1) * (hasTalent(p, 'mirrorglass') ? 1.5 : 1); p.absorbUntil = sim.time + a.duration; break;
    case 'arcane_bolt': case 'fireball': case 'swift_shot': case 'venom_arrow': p.autoAttack = true; launch(sim, p, e!, a.id, a.speed); break;
    case 'frost_nova':
      for (const t of [...enemiesWithin(sim, p.x, p.y, p.z, a.radius)]) {
        const r = roll(sim, p, a);
        damageEnemy(sim, p, t, r.amount, r.crit, a.school);
        sim.ai.slow(t, a.power, a.duration);
        if (hasTalent(p, 'deep_frost')) sim.ai.root(t, 2);
      }
      break;
    case 'lightning_strike': {
      const r = roll(sim, p, a), near = hasTalent(p, 'stormcaller') ? [...enemiesWithin(sim, e!.x, e!.y, e!.z, 9)].filter((o) => o !== e).slice(0, 2) : [];
      damageEnemy(sim, p, e!, r.amount, r.crit, a.school);
      for (const o of near) { sim.emit({ e: 'impact', x: o.x, z: o.z, r: 1.5, school: a.school }); damageEnemy(sim, p, o, r.amount * 0.5, false, a.school); }
      break;
    }
    case 'bramble_snare':
      p.autoAttack = true;
      for (const t of [...enemiesWithin(sim, e!.x, e!.y, e!.z, a.radius)]) { const r = roll(sim, p, a); damageEnemy(sim, p, t, r.amount, r.crit, a.school); sim.ai.root(t, a.duration); }
      break;
    case 'winds_grace': p.graceUntil = sim.time + a.duration; break;
    case 'rain_of_arrows': p.autoAttack = true; area(false, e!, hasTalent(p, 'tempest') ? 2 : 0); break;
    case 'cleave': {
      p.autoAttack = true;
      const r = roll(sim, p, a);
      damageEnemy(sim, p, e!, r.amount, r.crit, a.school); gain();
      const hit = around(r.amount, a.radius);
      if (hasTalent(p, 'open_wounds')) for (const o of [e!, ...hit]) { const d = o.dots.find((v) => v.owner === p.save.id && v.ability === 'rend'); if (d) d.left = ABILITIES.rend.duration; }
      break;
    }
    case 'rend': { p.autoAttack = true; const r = roll(sim, p, a); damageEnemy(sim, p, e!, r.amount, r.crit, a.school); afflict(sim, p, e!, a); break; }
    case 'blood_howl': p.howlUntil = sim.time + a.duration; break;
    case 'crimson_feast': { p.autoAttack = true; const r = roll(sim, p, a), dealt = damageEnemy(sim, p, e!, r.amount, r.crit, a.school); sim.heal(p, dealt * (hasTalent(p, 'bloodthirst') ? 1 : a.power)); break; }
    case 'whirlwind': area(true, p, hasTalent(p, 'cyclone') ? 2 : 0); break;
  }
}

/** Leaves damage on an enemy, once a second. Using the same ability again renews it. */
function afflict(sim: GameSim, p: Player, e: Enemy, a: AbilityDef, total = ((a.dot?.base ?? 0) + p.stats.power * (a.dot?.coef ?? 0)) * rankMultiplier(p.save.ranks[a.id] ?? 1), seconds = a.duration) {
  if (e.state === 'dead' || e.state === 'return') return;
  e.dots = e.dots.filter((d) => d.owner !== p.save.id || d.ability !== a.id);
  e.dots.push({ ability: a.id, owner: p.save.id, school: a.school, amount: total / seconds, left: seconds, next: sim.time + 1 });
}
function stepDots(sim: GameSim, e: Enemy) {
  for (const d of [...e.dots]) {
    if (sim.time < d.next) continue;
    d.next += 1; d.left -= 1;
    const p = sim.players.get(d.owner);
    if (p && !p.dead) damageEnemy(sim, p, e, d.amount, false, d.school);
    if (d.left <= 0 || !p) e.dots = e.dots.filter((o) => o !== d);
    if (e.state === 'dead') return;
  }
}

function launch(sim: GameSim, p: Player, e: Enemy, kind: BoltKind, speed: number) {
  const time = Math.max(0.08, dist2(p.x, p.z, e.x, e.z) / speed);
  sim.bolts.push({ kind, owner: p.save.id, target: e.id, at: sim.time + time });
  sim.emit({ e: 'projectile', kind, source: p.save.id, target: e.id, from: [p.x, p.y + 1.4, p.z], to: [e.x, e.y + 1, e.z], time });
}

export function* enemiesWithin(sim: GameSim, x: number, y: number, z: number, r: number) {
  for (const e of sim.enemies.values()) if (e.state !== 'dead' && Math.abs(e.y - y) < 6 && dist2(x, z, e.x, e.z) - sim.def(e).radius <= r && !lineBlocked(x, y, z, e.x, e.y, e.z)) yield e;
}

function landBolt(sim: GameSim, kind: BoltKind, owner: string, targetId: number) {
  const p = sim.players.get(owner), e = sim.enemies.get(targetId);
  if (!p || !e || e.state === 'dead') return;
  if (kind === 'wand' || kind === 'shot') return void damageEnemy(sim, p, e, autoDamage(sim, p), false, kind === 'wand' ? 'arcane' : 'physical');
  const a = ABILITIES[kind], r = roll(sim, p, a);
  p.save.mp = Math.min(p.stats.maxMp, p.save.mp + a.gain);
  if (a.radius) {
    sim.emit({ e: 'impact', x: e.x, z: e.z, r: a.radius, school: a.school });
    for (const o of [...enemiesWithin(sim, e.x, e.y, e.z, a.radius)]) if (o !== e) damageEnemy(sim, p, o, r.amount * 0.5, false, a.school);
  }
  if (kind === 'swift_shot' && hasTalent(p, 'split_shot')) { const o = [...enemiesWithin(sim, e.x, e.y, e.z, 8)].find((v) => v !== e); if (o) damageEnemy(sim, p, o, r.amount * 0.5, false, a.school); }
  damageEnemy(sim, p, e, r.amount, r.crit, a.school);
  if (kind === 'venom_arrow') { afflict(sim, p, e, a); if (hasTalent(p, 'creeping_venom')) sim.ai.slow(e, 0.4, a.duration); }
  if (kind === 'fireball' && hasTalent(p, 'kindling')) afflict(sim, p, e, a, r.amount * 0.5, 6);
}

const autoDamage = (sim: GameSim, p: Player) => (3 + p.stats.power * 0.28 + p.stats.weapon * 0.7) * (0.9 + sim.rng() * 0.2);

export function damageEnemy(sim: GameSim, p: Player, e: Enemy, raw: number, crit: boolean, school: School): number {
  if (e.state === 'dead' || e.state === 'return') return 0;
  if (sim.time < p.howlUntil) raw *= 1 + ABILITIES.blood_howl.power;
  if (p.save.race === 'vargr' && e.hp < e.maxHp * VARGR_EXECUTE.below) raw *= 1 + VARGR_EXECUTE.bonus;
  if (e.state === 'stunned' && hasTalent(p, 'judgement')) raw *= 1.25;
  if (hasTalent(p, 'deadeye') && dist2(p.x, p.z, e.x, e.z) > 12) raw *= 1.2;
  const armor = school === 'physical' ? sim.def(e).armor : sim.def(e).armor * 0.4;
  const amount = Math.max(1, Math.round(raw * (1 - armor / (armor + 80))));
  e.hp -= amount;
  if (p.save.race === 'upir' && !p.dead) p.save.hp = Math.min(p.stats.maxHp, p.save.hp + amount * UPIR_LEECH);
  e.tagged.add(p.save.id);
  if (e.type !== 'dummy') p.combatUntil = sim.time + 5;
  sim.emit({ e: 'damage', target: e.id, source: p.save.id, amount, crit, school, absorbed: 0 });
  if (e.type === 'dummy') { if (e.hp <= 0) e.hp = e.maxHp; return amount; }
  e.threat.set(p.save.id, (e.threat.get(p.save.id) ?? 0) + amount * CLASSES[p.save.cls].threat);
  sim.ai.provoke(e, p.save.id);
  if (e.hp <= 0) sim.killEnemy(e);
  return amount;
}

export function damagePlayer(sim: GameSim, p: Player, source: Enemy, raw: number, school: School) {
  if (p.dead) return;
  if (sim.time < p.dodgeUntil) return sim.emit({ e: 'evade', target: p.save.id });
  let amount = raw * (0.9 + sim.rng() * 0.2) * (1 - p.stats.armor / (p.stats.armor + 90 + source.level * 10));
  if (sim.time < p.divineUntil) amount *= 1 - ABILITIES.divine_shield.power;
  if (sim.time < p.graceUntil) amount *= 1 - ABILITIES.winds_grace.power;
  if (sim.time < p.howlUntil) amount *= 1 - HOWL_GUARD;
  let absorbed = 0;
  if (sim.time < p.absorbUntil && p.absorb > 0) { absorbed = Math.min(p.absorb, amount); p.absorb -= absorbed; amount -= absorbed; p.dirty = true; }
  amount = Math.round(amount);
  if (amount >= p.save.hp && hasTalent(p, 'undying') && sim.time >= p.undyingAt) {
    p.undyingAt = sim.time + UNDYING_EVERY; p.combatUntil = sim.time + 5;
    p.save.hp = 0; sim.heal(p, p.stats.maxHp * 0.3);
    return sim.notice(p, 'Not yet. Undying keeps you on your feet.', true);
  }
  p.save.hp = Math.max(0, p.save.hp - amount);
  p.combatUntil = sim.time + 5;
  sim.emit({ e: 'damage', target: p.save.id, source: source.id, amount, crit: false, school, absorbed: Math.round(absorbed) });
  if (p.save.hp <= 0) sim.killPlayer(p);
}

export function stepCombat(sim: GameSim, dt: number) {
  const t = sim.time;
  for (let i = sim.bolts.length - 1; i >= 0; i--) if (sim.bolts[i].at <= t) { const b = sim.bolts.splice(i, 1)[0]; landBolt(sim, b.kind, b.owner, b.target); }
  for (const e of sim.enemies.values()) if (e.dots.length) stepDots(sim, e);
  for (const p of sim.players.values()) {
    if (p.dead) continue;
    if (p.casting && t >= p.casting.t1) { const c = p.casting; p.casting = null; release(sim, p, ABILITIES[c.id], c.target); }
    // Automatic basic attack
    if (p.autoAttack && t >= p.nextSwing && !p.casting) {
      const e = p.target === null ? undefined : sim.enemies.get(p.target), def = CLASSES[p.save.cls];
      if (!e || e.state === 'dead') { p.autoAttack = false; p.dirty = true; }
      else if (!targetProblem(sim, p, e, def.attackRange)) {
        p.nextSwing = t + def.attackInterval;
        sim.emit({ e: 'swing', source: p.save.id, kind: def.attack === 'melee' ? 'melee' : def.attack === 'shot' ? 'bow' : 'cast' });
        if (def.attack === 'melee') damageEnemy(sim, p, e, autoDamage(sim, p), false, 'physical');
        else launch(sim, p, e, def.attack, def.attack === 'shot' ? 38 : 34);
      }
    }
    for (const g of [...p.grounds]) {
      if (t >= g.until) { p.grounds = p.grounds.filter((o) => o !== g); p.dirty = true; continue; }
      if (g.follow) { g.x = p.x; g.y = p.y; g.z = p.z; }
      if (t < g.nextTick) continue;
      const a = ABILITIES[g.id]; g.nextTick += a.interval;
      for (const e of [...enemiesWithin(sim, g.x, g.y, g.z, a.radius)]) { const r = roll(sim, p, a); damageEnemy(sim, p, e, r.amount, false, a.school); if (a.power) sim.ai.slow(e, a.power, a.interval + 0.2); }
      if (g.id === 'consecration' && hasTalent(p, 'sanctuary')) sim.heal(p, p.stats.maxHp * 0.03);
    }
    // Regeneration: slow while fighting, quick after five seconds of peace
    const calm = t > p.combatUntil;
    p.save.hp = Math.min(p.stats.maxHp, p.save.hp + p.stats.maxHp * (calm ? 0.05 : 0.004) * dt);
    p.save.mp = Math.min(p.stats.maxMp, p.save.mp + p.stats.maxMp * (calm ? 0.07 : 0.02) * dt);
  }
}

export function noteStrike(sim: GameSim, p: Player) { advance(sim, p, (o) => o.type === 'strike'); }
