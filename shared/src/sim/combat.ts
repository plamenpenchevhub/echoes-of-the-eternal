import { ABILITIES, rankMultiplier, type AbilityDef, type AbilityId, type School } from '../data/abilities';
import { CLASSES } from '../data/progression';
import { dist2 } from '../math';
import { lineBlocked } from '../world/collision';
import { advance } from './quests';
import type { Enemy, Player } from './types';
import type { GameSim } from './GameSim';

const GCD = 0.5;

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
  if (p.save.mp < a.mana) return sim.notice(p, 'Not enough mana.');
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
  if (p.save.mp < a.mana) return;
  p.save.mp -= a.mana;
  p.cooldowns[a.id] = { t0: sim.time, t1: sim.time + a.cooldown };
  p.dirty = true;
  sim.emit({ e: 'ability', source: p.save.id, id: a.id, target, x: p.x, z: p.z });
  switch (a.id) {
    case 'holy_strike': case 'shield_bash': {
      p.autoAttack = true;
      const r = roll(sim, p, a);
      damageEnemy(sim, p, e!, r.amount, r.crit, a.school);
      if (a.id === 'holy_strike') p.save.mp = Math.min(p.stats.maxMp, p.save.mp + 4);
      else sim.ai.stun(e!, a.duration);
      break;
    }
    case 'divine_shield': p.divineUntil = sim.time + a.duration; break;
    case 'consecration': p.ground = { x: p.x, z: p.z, until: sim.time + a.duration, nextTick: sim.time + 0.3 }; break;
    case 'healing_light': sim.heal(p, roll(sim, p, a).amount); break;
    case 'arcane_shield': p.absorb = (a.base + p.stats.power * a.coef) * rankMultiplier(p.save.ranks[a.id] ?? 1); p.absorbUntil = sim.time + a.duration; break;
    case 'arcane_bolt': case 'fireball': p.autoAttack = true; launch(sim, p, e!, a.id, a.speed); break;
    case 'frost_nova':
      for (const t of enemiesWithin(sim, p.x, p.y, p.z, a.radius)) {
        const r = roll(sim, p, a);
        t.slow = a.power; t.slowUntil = sim.time + a.duration;
        damageEnemy(sim, p, t, r.amount, r.crit, a.school);
      }
      break;
    case 'lightning_strike': { const r = roll(sim, p, a); damageEnemy(sim, p, e!, r.amount, r.crit, a.school); break; }
  }
}

function launch(sim: GameSim, p: Player, e: Enemy, kind: 'arcane_bolt' | 'fireball' | 'wand', speed: number) {
  const time = Math.max(0.08, dist2(p.x, p.z, e.x, e.z) / speed);
  sim.bolts.push({ kind, owner: p.save.id, target: e.id, at: sim.time + time });
  sim.emit({ e: 'projectile', kind, source: p.save.id, target: e.id, from: [p.x, p.y + 1.4, p.z], to: [e.x, e.y + 1, e.z], time });
}

export function* enemiesWithin(sim: GameSim, x: number, y: number, z: number, r: number) {
  for (const e of sim.enemies.values()) if (e.state !== 'dead' && Math.abs(e.y - y) < 6 && dist2(x, z, e.x, e.z) - sim.def(e).radius <= r && !lineBlocked(x, y, z, e.x, e.y, e.z)) yield e;
}

function landBolt(sim: GameSim, kind: 'arcane_bolt' | 'fireball' | 'wand', owner: string, targetId: number) {
  const p = sim.players.get(owner), e = sim.enemies.get(targetId);
  if (!p || !e || e.state === 'dead') return;
  if (kind === 'wand') return damageEnemy(sim, p, e, autoDamage(sim, p), false, 'arcane');
  const a = ABILITIES[kind], r = roll(sim, p, a);
  if (kind === 'arcane_bolt') p.save.mp = Math.min(p.stats.maxMp, p.save.mp + 3);
  if (a.radius) {
    sim.emit({ e: 'impact', x: e.x, z: e.z, r: a.radius, school: a.school });
    for (const o of [...enemiesWithin(sim, e.x, e.y, e.z, a.radius)]) if (o !== e) damageEnemy(sim, p, o, r.amount * 0.5, false, a.school);
  }
  damageEnemy(sim, p, e, r.amount, r.crit, a.school);
}

const autoDamage = (sim: GameSim, p: Player) => (3 + p.stats.power * 0.28 + p.stats.weapon * 0.7) * (0.9 + sim.rng() * 0.2);

export function damageEnemy(sim: GameSim, p: Player, e: Enemy, raw: number, crit: boolean, school: School) {
  if (e.state === 'dead' || e.state === 'return') return;
  const armor = school === 'physical' ? sim.def(e).armor : sim.def(e).armor * 0.4;
  const amount = Math.max(1, Math.round(raw * (1 - armor / (armor + 80))));
  e.hp -= amount;
  e.tagged.add(p.save.id);
  if (e.type !== 'dummy') p.combatUntil = sim.time + 5;
  sim.emit({ e: 'damage', target: e.id, source: p.save.id, amount, crit, school, absorbed: 0 });
  if (e.type === 'dummy') { if (e.hp <= 0) e.hp = e.maxHp; return; }
  e.threat.set(p.save.id, (e.threat.get(p.save.id) ?? 0) + amount * (p.save.cls === 'templar' ? 1.5 : 1));
  sim.ai.provoke(e, p.save.id);
  if (e.hp <= 0) sim.killEnemy(e);
}

export function damagePlayer(sim: GameSim, p: Player, source: Enemy, raw: number, school: School) {
  if (p.dead) return;
  if (sim.time < p.dodgeUntil) return sim.emit({ e: 'evade', target: p.save.id });
  let amount = raw * (0.9 + sim.rng() * 0.2) * (1 - p.stats.armor / (p.stats.armor + 90 + source.level * 10));
  if (sim.time < p.divineUntil) amount *= 1 - ABILITIES.divine_shield.power;
  let absorbed = 0;
  if (sim.time < p.absorbUntil && p.absorb > 0) { absorbed = Math.min(p.absorb, amount); p.absorb -= absorbed; amount -= absorbed; p.dirty = true; }
  amount = Math.round(amount);
  p.save.hp = Math.max(0, p.save.hp - amount);
  p.combatUntil = sim.time + 5;
  sim.emit({ e: 'damage', target: p.save.id, source: source.id, amount, crit: false, school, absorbed: Math.round(absorbed) });
  if (p.save.hp <= 0) sim.killPlayer(p);
}

export function stepCombat(sim: GameSim, dt: number) {
  const t = sim.time;
  for (let i = sim.bolts.length - 1; i >= 0; i--) if (sim.bolts[i].at <= t) { const b = sim.bolts.splice(i, 1)[0]; landBolt(sim, b.kind, b.owner, b.target); }
  for (const p of sim.players.values()) {
    if (p.dead) continue;
    if (p.casting && t >= p.casting.t1) { const c = p.casting; p.casting = null; release(sim, p, ABILITIES[c.id], c.target); }
    // Automatic basic attack
    if (p.autoAttack && t >= p.nextSwing && !p.casting) {
      const e = p.target === null ? undefined : sim.enemies.get(p.target), def = CLASSES[p.save.cls];
      if (!e || e.state === 'dead') { p.autoAttack = false; p.dirty = true; }
      else if (!targetProblem(sim, p, e, def.attackRange)) {
        p.nextSwing = t + def.attackInterval;
        sim.emit({ e: 'swing', source: p.save.id, kind: p.save.cls === 'templar' ? 'melee' : 'cast' });
        if (p.save.cls === 'templar') damageEnemy(sim, p, e, autoDamage(sim, p), false, 'physical');
        else launch(sim, p, e, 'wand', 34);
      }
    }
    if (p.ground) {
      if (t >= p.ground.until) { p.ground = null; p.dirty = true; }
      else if (t >= p.ground.nextTick) {
        p.ground.nextTick += 1;
        const a = ABILITIES.consecration;
        for (const e of [...enemiesWithin(sim, p.ground.x, p.y, p.ground.z, a.radius)]) { const r = roll(sim, p, a); damageEnemy(sim, p, e, r.amount, false, 'holy'); }
      }
    }
    // Regeneration: slow while fighting, quick after five seconds of peace
    const calm = t > p.combatUntil;
    p.save.hp = Math.min(p.stats.maxHp, p.save.hp + p.stats.maxHp * (calm ? 0.05 : 0.004) * dt);
    p.save.mp = Math.min(p.stats.maxMp, p.save.mp + p.stats.maxMp * (calm ? 0.07 : 0.02) * dt);
  }
}

export function noteStrike(sim: GameSim, p: Player) { advance(sim, p, (o) => o.type === 'strike'); }
