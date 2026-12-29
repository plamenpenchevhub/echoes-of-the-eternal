import { ABILITIES, type AbilityId, type School } from '../data/abilities';
import { ASHBORN_WARD, CLASSES, UPIR_LEECH, VARGR_EXECUTE } from '../data/progression';
import { resourceOf } from '../data/resources';
import type { TalentId } from '../data/talents';
import { dist2 } from '../math';
import { lineBlocked } from '../world/collision';
import { landBolt, release, stepGrounds } from './casting';
import { answered, answering, repay, shareDebt } from './deep';
import { afterHit, afterHurt, bonus, cheatDeath, critChance, dark, guard, immune, on, slipped, socketed, stepPath } from './path';
import { cursed, fate, mastered, tune } from './pathSave';
import { borrow, findBonus, findGuard, findSlipped, forgiven, planted, putOff, shielded, stepFinds, toll, barred, findStruck, halved, healTo, warded } from './finds';
import { findPower } from './findSave';
import { delveBonus, delveCrit, delveGuard, secondCandle } from './delve';
import { letThrough } from './delveFoes';
import { collapse, foeTakes } from './foes';
import { advance } from './quests';
import { stepAllies } from './allies';
import type { BoltKind, Enemy, HitTag, Player } from './types';
import type { GameSim } from './GameSim';

export const GRACE_SPEED = 1.35;
const HOWL_GUARD = 0.15, UNDYING_EVERY = 60, CRIT = 1.6;
export const hasTalent = (p: Player, id: TalentId) => Object.values(p.save.talents).includes(id);

export function targetProblem(sim: GameSim, p: Player, e: Enemy | undefined, range: number): string | null {
  if (!e || e.state === 'dead') return 'You have no target.';
  if (dist2(p.x, p.z, e.x, e.z) - sim.def(e).radius > range || Math.abs(p.y - e.y) > 7) return 'Out of range.';
  if (lineBlocked(p.x, p.y, p.z, e.x, e.y, e.z)) return 'Target is not in line of sight.';
  return null;
}

/** Damage of a hit that does not come from a class ability. */
export const powerHit = (p: Player, coef: number) => 6 * coef + p.stats.power * coef + p.stats.weapon * 0.6 * coef;
/** Hurts everything around a point. */
export function burst(sim: GameSim, p: Player, at: { x: number; y: number; z: number }, r: number, amount: number, school: School, tag: HitTag = 'proc') { for (const e of [...enemiesWithin(sim, at.x, at.y, at.z, r)]) damageEnemy(sim, p, e, amount * (0.92 + sim.rng() * 0.16), false, school, tag); }
/** Throws something at an enemy that carries its own damage instead of an ability. */
export function launchRaw(sim: GameSim, p: Player, e: Enemy, kind: BoltKind, speed: number, amount: number, school: School) {
  const time = Math.max(0.08, dist2(p.x, p.z, e.x, e.z) / speed);
  sim.bolts.push({ kind, owner: p.save.id, target: e.id, at: sim.time + time, k: 1, raw: { amount, school } });
  sim.emit({ e: 'projectile', kind, source: p.save.id, target: e.id, from: [p.x, p.y + 1.4, p.z], to: [e.x, e.y + 1, e.z], time, school });
}

function stepDots(sim: GameSim, e: Enemy) {
  for (const d of [...e.dots]) {
    if (sim.time < d.next) continue;
    d.next += 1; d.left -= 1; const p = sim.players.get(d.owner), ill = d.endless && p ? findPower(p.save, 'long_illness') : 0;
    if (ill) { d.left = d.endless!; d.worse = Math.min(1, (d.worse ?? 0) + ill / 100); }
    if (p && !p.dead) { const dealt = damageEnemy(sim, p, e, d.amount * (1 + (d.worse ?? 0)), false, d.school, 'dot'); if (d.leech) sim.mend(p, dealt * d.leech); }
    if (d.left <= 0 || !p) e.dots = e.dots.filter((o) => o !== d);
    if (e.state === 'dead') return;
  }
}
/** Some wounds outlive their victim and look for another. */
export function spreadDots(sim: GameSim, e: Enemy) {
  for (const d of e.dots) {
    const p = sim.players.get(d.owner); if (!d.spread || !p || d.left < 1) continue;
    const near = [...enemiesWithin(sim, e.x, e.y, e.z, d.spread === 'one' ? 14 : 7)].filter((o) => o !== e && o.type !== 'dummy').sort((a, b) => dist2(e.x, e.z, a.x, a.z) - dist2(e.x, e.z, b.x, b.z));
    for (const o of d.spread === 'one' ? near.slice(0, 1) : near) { sim.emit({ e: 'arc', from: [e.x, e.y + 1, e.z], to: [o.x, o.y + 1, o.z], school: d.school }); sim.afflict(p, o, d.key, d.school, d.amount * d.left, d.left, { leech: d.leech, spread: d.spread }); sim.ai.provoke(o, p.save.id); }
  }
}

export function* enemiesWithin(sim: GameSim, x: number, y: number, z: number, r: number) {
  for (const e of sim.enemies.values()) if (e.state !== 'dead' && Math.abs(e.y - y) < 6 && dist2(x, z, e.x, e.z) - sim.def(e).radius <= r && !lineBlocked(x, y, z, e.x, e.y, e.z)) yield e;
}

const autoDamage = (sim: GameSim, p: Player) => (3 + p.stats.power * 0.28 + p.stats.weapon * 0.7) * (0.9 + sim.rng() * 0.2);

/** The one place where enemies lose health to players. `crit` can be decided here with 'roll'. `via` names the ability, when there is one. */
export function damageEnemy(sim: GameSim, p: Player, e: Enemy, raw: number, crit: boolean | 'roll', school: School, tag: HitTag, via?: AbilityId): number {
  if (e.state === 'dead') return 0;
  if (e.state === 'return') { sim.emit({ e: 'evade', target: e.id }, p.save.id); return 0; }
  const given = raw;
  if (crit === 'roll') crit = sim.rng() < critChance(sim, p, e, school);
  if (crit) raw *= CRIT;
  if (sim.time < p.howlUntil) raw *= 1 + tune(p.save, 'blood_howl').power;
  if (p.save.race === 'vargr' && e.hp < e.maxHp * VARGR_EXECUTE.below) raw *= 1 + VARGR_EXECUTE.bonus;
  if (e.state === 'stunned' && hasTalent(p, 'judgement')) raw *= 1.25;
  if (hasTalent(p, 'deadeye') && dist2(p.x, p.z, e.x, e.z) > 12) raw *= 1.2;
  raw *= Math.max(0.2, 1 + bonus(sim, p, e, school, tag) + delveBonus(sim, p, e, tag, via) + findBonus(sim, p, e, tag, via)) * letThrough(sim, p, e, tag, via) * foeTakes(sim, p, e, tag, via);
  const armor = school === 'physical' ? sim.def(e).armor * (mastered(p.save, 'physical') ? 0.5 : 1) : sim.def(e).armor * 0.4;
  const amount = Math.max(1, Math.round(tag === 'debt' ? given : raw * (1 - armor / (armor + 80))));
  e.hp -= amount;
  if (p.save.race === 'upir' && !p.dead) sim.mend(p, amount * UPIR_LEECH);
  e.tagged.add(p.save.id);
  if (e.type !== 'dummy') p.combatUntil = sim.time + 5;
  sim.emit({ e: 'damage', target: e.id, source: p.save.id, amount, crit, school, absorbed: 0 });
  if (e.type === 'dummy') { if (e.hp <= 0) e.hp = e.maxHp; shareDebt(sim, p, e, amount, tag); afterHit(sim, p, e, amount, crit, school, tag); findStruck(sim, p, e, amount, tag, via); return amount; }
  e.threat.set(p.save.id, (e.threat.get(p.save.id) ?? 0) + amount * CLASSES[p.save.cls].threat);
  shareDebt(sim, p, e, amount, tag); if (crit) delveCrit(sim, p, e, amount, tag);
  sim.ai.provoke(e, p.save.id);
  afterHit(sim, p, e, amount, crit, school, tag); findStruck(sim, p, e, amount, tag, via);
  // What the hit set off may have finished the enemy already.
  if (e.hp <= 0 && (e.state as Enemy['state']) !== 'dead' && !collapse(sim, e, amount)) sim.killEnemy(e, crit ? p.save.id : null);
  return amount;
}

/** Something keeps the player alive through what should have been the end. */
export function spared(sim: GameSim, p: Player): boolean {
  if (p.finds.brink) return borrow(sim, p);
  if (hasTalent(p, 'undying') && sim.time >= p.undyingAt) { p.undyingAt = sim.time + UNDYING_EVERY; p.save.hp = 0; sim.heal(p, p.stats.maxHp * 0.3, true); sim.notice(p, 'Not yet. Undying keeps you on your feet.', true); return true; }
  return cheatDeath(sim, p) || secondCandle(sim, p) || borrow(sim, p);
}
export function damagePlayer(sim: GameSim, p: Player, source: Enemy, raw: number, school: School, heavy = false) {
  if (p.dead) return;
  if (immune(sim, p)) return sim.emit({ e: 'evade', target: p.save.id });
  if (sim.time < p.dodgeUntil && !planted(p)) { slipped(sim, p); findSlipped(sim, p, heavy); return sim.emit({ e: 'evade', target: p.save.id }); }
  const caught = answering(sim, p, heavy); if (caught === 'stopped') return answered(sim, p, source, raw, heavy); if (caught === 'halved') raw *= 0.5;
  if (forgiven(p, source)) { p.combatUntil = sim.time + 5; return sim.emit({ e: 'evade', target: p.save.id }); }
  let amount = raw * findGuard(sim, p) * (0.9 + sim.rng() * 0.2) * (1 - p.stats.armor / (p.stats.armor + 90 + source.level * 10)) * guard(sim, p, source) * delveGuard(p);
  if (sim.time < p.divineUntil) { shielded(sim, p); const stopped = amount * tune(p.save, 'divine_shield').power; amount -= stopped; if (socketed(p, 'mirror_ward')) damageEnemy(sim, p, source, stopped, false, 'holy', 'proc'); }
  if (p.save.race === 'ashborn' && school !== 'physical') amount *= 1 - ASHBORN_WARD;
  if (sim.time < p.graceUntil) amount *= 1 - ABILITIES.winds_grace.power;
  if (sim.time < p.howlUntil) amount *= 1 - HOWL_GUARD;
  let absorbed = 0;
  if (sim.time < p.absorbUntil && p.absorb > 0) { absorbed = Math.min(p.absorb, amount); p.absorb -= absorbed; amount -= absorbed; p.dirty = true; if (on(sim, p, 'shell') && socketed(p, 'spellthief')) p.save.mp = Math.min(p.stats.maxMp, p.save.mp + absorbed); }
  warded(sim, p, absorbed); amount = Math.round(toll(p, halved(sim, p, amount)));
  if (putOff(p, amount)) { p.combatUntil = sim.time + 5; sim.emit({ e: 'damage', target: p.save.id, source: source.id, amount: 0, crit: false, school, absorbed: Math.round(absorbed) }); afterHurt(sim, p, source, amount, raw); if (caught === 'halved') repay(sim, p, source, raw * 2); return; }
  if (amount >= p.save.hp && spared(sim, p)) { p.combatUntil = sim.time + 5; return; }
  p.save.hp = Math.max(0, p.save.hp - amount);
  p.combatUntil = sim.time + 5;
  sim.emit({ e: 'damage', target: p.save.id, source: source.id, amount, crit: false, school, absorbed: Math.round(absorbed) });
  if (p.save.hp <= 0) return sim.killPlayer(p);
  afterHurt(sim, p, source, amount, raw);
  if (caught === 'halved') repay(sim, p, source, raw * 2);
}

export function stepCombat(sim: GameSim, dt: number) {
  const t = sim.time;
  for (let i = sim.bolts.length - 1; i >= 0; i--) if (sim.bolts[i].at <= t) landBolt(sim, sim.bolts.splice(i, 1)[0]);
  for (const e of sim.enemies.values()) if (e.dots.length) stepDots(sim, e);
  for (const p of sim.players.values()) {
    if (p.dead) continue;
    if (p.casting && t >= p.casting.t1) { const c = p.casting; p.casting = null; release(sim, p, c.id, c.target); }
    // Automatic basic attack
    if (p.autoAttack && t >= p.nextSwing && !p.casting && !on(sim, p, 'mist')) {
      const e = p.target === null ? undefined : sim.enemies.get(p.target), def = CLASSES[p.save.cls], beast = on(sim, p, 'beast'), melee = beast || def.attack === 'melee';
      if (!e || e.state === 'dead') { p.autoAttack = false; p.dirty = true; }
      else if (!targetProblem(sim, p, e, beast ? 3.6 : def.attackRange)) {
        p.nextSwing = t + def.attackInterval * (beast ? 0.55 : on(sim, p, 'feral') ? 0.74 : 1) * (fate(p.save, 'varrik', 'power') ? 0.83 : 1);
        sim.emit({ e: 'swing', source: p.save.id, kind: melee ? 'melee' : def.attack === 'shot' ? 'bow' : 'cast' });
        if (melee) {
          const amount = autoDamage(sim, p); damageEnemy(sim, p, e, amount, 'roll', 'physical', 'basic');
          if (beast) for (const o of [...enemiesWithin(sim, p.x, p.y, p.z, 3.6)]) if (o !== e) damageEnemy(sim, p, o, amount * 0.6, false, 'physical', 'proc');
        } else launchRaw(sim, p, e, def.attack as BoltKind, def.attack === 'shot' ? 38 : 34, autoDamage(sim, p), def.attack === 'shot' ? 'physical' : def.attackSchool ?? 'arcane');
      }
    }
    stepPath(sim, p, dt); stepFinds(sim, p, dt); if (p.dead) continue;
    // Regeneration: slow while fighting, quick after five seconds of peace. In the Deep, wounds stay until something heals them.
    const calm = t > p.combatUntil, closes = calm && !(cursed(p.save, 'blood') && !dark(sim, p)), clear = (mastered(p.save, 'swiftness') ? 1 : 0) + (fate(p.save, 'choirmaster', 'mercy') ? 1 : 0);
    p.save.hp = Math.min(healTo(sim, p), p.save.hp + p.stats.maxHp * (p.run || barred(sim, p) ? 0 : closes ? 0.05 : 0.004) * dt);
    const r = resourceOf(p.save.cls), max = p.stats.maxMp, rest = r.rest * max;
    p.save.mp = !calm ? Math.min(max, p.save.mp + max * (r.fight * (1 + clear) || 0.01 * clear) * dt) : p.save.mp < rest ? Math.min(rest, p.save.mp + max * r.calm * dt) : Math.max(rest, p.save.mp - max * r.calm * dt);
  }
  stepGrounds(sim); stepAllies(sim, dt);
}

export function noteStrike(sim: GameSim, p: Player) { advance(sim, p, (o) => o.type === 'strike'); }
