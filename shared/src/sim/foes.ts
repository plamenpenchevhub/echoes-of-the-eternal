import type { AbilityId } from '../data/abilities';
import { angleDiff, dist2 } from '../math';
import { resolveCircle } from '../world/collision';
import type { EnemyAI } from './EnemyAI';
import type { Enemy, FoeMood, FoeState, Hazard, HitTag, Player } from './types';
import type { GameSim } from './GameSim';

/**
 * How ordinary wolves, bandits, skeletons and archers fight. Each asks for one answer that every class has:
 * step out of a leap, hold back from a raised guard, break the bones, stop the howl.
 * One rule holds for all of them: a marked blow that hits nobody leaves its owner off balance.
 */
export const FOES = {
  /** Damage taken while off balance. */ open: 1.4,
  lunge: { from: 4, to: 9.5, every: 7, wind: 0.85, tired: 2.2 },
  howl: { below: 0.55, wind: 1.9, /** Share of its health that stops it. */ stop: 0.16, reach: 24, frenzy: 8, pace: 1.3, tired: 2.4 },
  guard: { first: 1.5, every: 8.5, time: 2, /** Reaction time before a spell counts as a mistake. */ grace: 0.35, angle: 1.15, through: 0.15, wind: 0.65, tired: 1.8 },
  bones: { time: 4, pile: 0.2, back: 0.45, /** One blow this large leaves nothing to rise. */ shatter: 0.3 },
  leap: { near: 4.5, far: 8, every: 10 },
  volley: 0.3,
};
export const newFoe = (): FoeState => ({ trickAt: 0, openUntil: 0, frenzyUntil: 0, guard: null, stopped: '', howl: null, howled: false, bones: false, fell: false, dash: null, volley: [] });
/** Named enemies, and those called into a duel or a boss fight, keep to the pattern of that fight. */
export const plain = (e: Enemy) => !e.champion && !e.group?.startsWith('boss:') && !e.group?.startsWith('visit:');
export const paceOf = (sim: GameSim, e: Enemy) => e.haste * (sim.time < e.foe.frenzyUntil ? FOES.howl.pace : 1);
export function moodOf(sim: GameSim, e: Enemy): FoeMood | undefined {
  const f = e.foe; if (e.state === 'dead') return undefined;
  return f.bones ? 'bones' : f.guard ? 'guard' : f.howl ? 'howl' : sim.time < f.openUntil ? 'open' : sim.time < f.frenzyUntil ? 'frenzy' : undefined;
}
/** Leaves an enemy winded: it stands still, and every hit counts for more. */
export function expose(sim: GameSim, e: Enemy, seconds: number) {
  if (e.state === 'dead' || e.state === 'return' || e.foe.bones) return;
  e.foe.openUntil = Math.max(e.foe.openUntil, sim.time + seconds); e.nextAttack = Math.max(e.nextAttack, e.foe.openUntil + 0.2);
  sim.emit({ e: 'trick', enemy: e.id, what: 'open' });
}

/* ---------- Moving and attacking ---------- */
const begin = (sim: GameSim, e: Enemy, wind: number, rest: number, yaw: number, kind: 'melee' | 'heavy' | 'cast' | 'bow' | null) => {
  e.yaw = yaw; e.state = 'windup'; e.stateUntil = sim.time + wind; e.nextAttack = sim.time + wind + rest * (0.85 + sim.rng() * 0.3); if (kind) sim.emit({ e: 'swing', source: e.id, kind });
};
/** How far something can run in a direction before a wall is in the way. */
function clear(sim: GameSim, e: Enemy, yaw: number, most: number) { let d = 0; while (d < most && !resolveCircle(e.x + Math.sin(yaw) * (d + 0.5), e.y, e.z + Math.cos(yaw) * (d + 0.5), sim.def(e).radius).hit) d += 0.5; return d; }

function lunge(ai: EnemyAI, sim: GameSim, e: Enemy, yaw: number, d: number) {
  const l = FOES.lunge, len = Math.max(1.5, clear(sim, e, yaw, d + 3));
  ai.hazard(e, { shape: 'line', x: e.x, z: e.z, r: len + 0.8, yaw, arc: 0.95, damage: e.damage * 1.7, school: 'physical', visible: true, tires: l.tired }, l.wind);
  e.foe.dash = { x: e.x + Math.sin(yaw) * len, z: e.z + Math.cos(yaw) * len, from: sim.time + l.wind, until: sim.time + l.wind + 0.8 };
  e.foe.trickAt = sim.time + l.every; begin(sim, e, l.wind, sim.def(e).interval, yaw, 'heavy');
}
/** What an enemy decides between its attacks. True when it has begun something. */
export function stepFoe(ai: EnemyAI, sim: GameSim, e: Enemy, p: { x: number; z: number }, d: number, blocked: boolean): boolean {
  if (!plain(e)) return false;
  const t = sim.time, f = e.foe, yaw = Math.atan2(p.x - e.x, p.z - e.z), held = t < e.rootUntil;
  switch (e.type) {
    case 'wolf':
      // The youngest have not learned to howl.
      if (!f.howled && e.level > 1 && e.hp < e.maxHp * FOES.howl.below) { f.howled = true; f.howl = { hp: e.hp }; sim.emit({ e: 'trick', enemy: e.id, what: 'howl' }); begin(sim, e, FOES.howl.wind, 0.4, yaw, null); return true; }
      if (!held && !blocked && t >= e.nextAttack && t >= f.trickAt && d > FOES.lunge.from && d < FOES.lunge.to) { lunge(ai, sim, e, yaw, d); return true; }
      return false;
    case 'stag': {
      // Head down, and then straight on. It needs a longer run than a wolf, and goes further.
      if (held || blocked || t < e.nextAttack || t < f.trickAt || d < 5 || d > 15) return false;
      const len = Math.max(2, clear(sim, e, yaw, d + 5));
      ai.hazard(e, { shape: 'line', x: e.x, z: e.z, r: len + 1, yaw, arc: 1.1, damage: e.damage * 1.8, school: 'physical', visible: true, tires: 2.6 }, 1.1);
      f.dash = { x: e.x + Math.sin(yaw) * len, z: e.z + Math.cos(yaw) * len, from: t + 1.1, until: t + 2.1 }; f.trickAt = t + 7; begin(sim, e, 1.1, sim.def(e).interval, yaw, 'heavy'); return true;
    }
    case 'bandit':
      if (!f.trickAt) f.trickAt = t + FOES.guard.first * (0.8 + sim.rng() * 0.8);
      if (blocked || t < f.trickAt || d > 18) return false;
      f.trickAt = t + FOES.guard.every; f.guard = { since: t }; f.stopped = ''; sim.emit({ e: 'trick', enemy: e.id, what: 'guard' }); begin(sim, e, FOES.guard.time, 0.4, yaw, null); return true;
    case 'archer': {
      if (held || blocked || t < f.trickAt || d > FOES.leap.near) return false;
      // Straight back if there is room, otherwise to one side.
      const way = [Math.PI, 2.3, -2.3].map((a) => ({ a: yaw + a, n: clear(sim, e, yaw + a, FOES.leap.far) })).sort((a, b) => b.n - a.n)[0]; f.trickAt = t + FOES.leap.every; if (way.n < 4) return false;
      f.dash = { x: e.x + Math.sin(way.a) * way.n, z: e.z + Math.cos(way.a) * way.n, from: t, until: t + 0.8 }; e.nextAttack = Math.max(e.nextAttack, t + 0.7); return true;
    }
  }
  return false;
}
/** Runs a leap to its end. Returns false when there is none. */
export function stepDash(ai: EnemyAI, sim: GameSim, e: Enemy, dt: number): boolean {
  const g = e.foe.dash; if (!g || sim.time < g.from) return false;
  const d = dist2(e.x, e.z, g.x, g.z), step = Math.min(d, 22 * dt); if (d < 0.1 || sim.time > g.until) { e.foe.dash = null; return false; }
  if (ai.place(e, e.x + ((g.x - e.x) / d) * step, e.z + ((g.z - e.z) / d) * step)) e.foe.dash = null; return true;
}
/** Returns false for a plain attack. */
export function foeAttack(ai: EnemyAI, sim: GameSim, e: Enemy, yaw: number, d: number): boolean {
  if (!plain(e)) return false; const third = e.attackCount % 3 === 0;
  if (e.type === 'wolf' && e.attackCount % 3 === 2 && sim.time >= e.rootUntil) { lunge(ai, sim, e, yaw, d); return true; }
  if ((e.type === 'bandit' || e.type === 'skeleton') && third) { ai.hazard(e, { shape: 'cone', x: e.x, z: e.z, r: 4.1, yaw, arc: 1, damage: e.damage * 1.9, school: e.type === 'skeleton' ? 'shadow' : 'physical', visible: true, tires: 2 }, 1.05); begin(sim, e, 1.05, sim.def(e).interval, yaw, 'heavy'); return true; }
  // A stag rears, and comes down on whoever is standing too close.
  if (e.type === 'stag' && third) { ai.hazard(e, { shape: 'circle', x: e.x, z: e.z, r: 4.6, yaw, arc: 0, damage: e.damage * 1.6, school: 'nature', visible: true, tires: 2 }, 1.05); begin(sim, e, 1.05, sim.def(e).interval, yaw, 'heavy'); return true; }
  if (e.type === 'archer' && third) {
    // Three arrows at once, with room to stand between them.
    for (const s of [-1, 0, 1]) { const id = ai.mark(e, { shape: 'line', x: e.x, z: e.z, r: Math.min(22, d + 5), yaw: yaw + s * FOES.volley, arc: 0.5 }, 1.15); e.foe.volley.push({ id, yaw: yaw + s * FOES.volley }); }
    begin(sim, e, 1.15, sim.def(e).interval, yaw, 'bow'); return true;
  }
  return false;
}
/** Looks after a guard or a howl while it lasts. True when it was broken off. */
export function foeWinds(ai: EnemyAI, sim: GameSim, e: Enemy, dt: number): boolean {
  const f = e.foe;
  if (f.guard) { const p = e.target ? sim.players.get(e.target) : null; if (p) ai.turn(e, p, 1.3, dt); }
  if (!f.howl || f.howl.hp - e.hp < e.maxHp * FOES.howl.stop) return false;
  ai.cancel(e); e.state = 'chase'; sim.emit({ e: 'trick', enemy: e.id, what: 'stopped' }); expose(sim, e, FOES.howl.tired); return true;
}
/** A guard or a howl has run its course. */
export function foeOver(sim: GameSim, e: Enemy) {
  const f = e.foe;
  if (f.guard) { f.guard = null; expose(sim, e, FOES.guard.tired); }
  if (!f.howl) return; f.howl = null; sim.emit({ e: 'trick', enemy: e.id, what: 'howled' });
  for (const o of sim.enemies.values()) {
    if (o.type !== 'wolf' || !plain(o) || o.state === 'dead' || o.state === 'return' || dist2(o.x, o.z, e.x, e.z) > FOES.howl.reach) continue;
    // Packs of different rooms and fights do not hear each other.
    if (o.group !== e.group) continue; o.foe.frenzyUntil = sim.time + FOES.howl.frenzy; if (e.target) sim.ai.provoke(o, e.target);
  }
}

/* ---------- Being hit ---------- */
/** The share of a hit that gets through, or more than all of it when the enemy is off balance. */
export function foeTakes(sim: GameSim, p: Player, e: Enemy, tag: HitTag, via: AbilityId | undefined): number {
  const f = e.foe, t = sim.time; if (tag === 'debt') return 1;
  const cast = via ? (p.cooldowns[via]?.t0 ?? 0) : 0, key = `${p.save.id}:${via}:${cast}`;
  if (via && f.stopped === key) return FOES.guard.through;
  if (f.guard && tag !== 'dot' && Math.abs(angleDiff(e.yaw, Math.atan2(p.x - e.x, p.z - e.z))) < FOES.guard.angle) {
    sim.emit({ e: 'block', target: e.id, source: p.save.id, heard: false }, p.save.id);
    // Only a spell that was begun against the raised guard is answered. Plain attacks and burning ground are just stopped.
    if (tag === 'ability' && via && cast > f.guard.since + FOES.guard.grace) { f.stopped = key; riposte(sim, e, p); }
    return FOES.guard.through;
  }
  return t < f.openUntil ? FOES.open : 1;
}
function riposte(sim: GameSim, e: Enemy, p: Player) {
  const g = FOES.guard, d = dist2(e.x, e.z, p.x, p.z), yaw = Math.atan2(p.x - e.x, p.z - e.z), near = d < 4.4, r = near ? 4.4 : Math.min(24, d + 2);
  e.foe.guard = null; const h: Omit<Hazard, 'id' | 'source' | 'at'> = { shape: near ? 'cone' : 'line', x: e.x, z: e.z, r, yaw, arc: near ? 0.95 : 0.7, damage: e.damage * 1.6, school: 'physical', visible: true, tires: g.tired }; sim.ai.hazard(e, h, g.wind);
  // Whoever stands far away gets the knife instead.
  if (!near) sim.emit({ e: 'projectile', kind: 'dagger', source: e.id, target: null, from: [e.x, e.y + 1.3, e.z], to: [e.x + Math.sin(yaw) * r, p.y + 1, e.z + Math.cos(yaw) * r], time: g.wind, school: 'physical' });
  begin(sim, e, g.wind, sim.def(e).interval, yaw, 'melee'); sim.emit({ e: 'trick', enemy: e.id, what: 'riposte' });
}
/** A skeleton falls apart instead of dying, once, unless the last blow was heavy enough. True when it did. */
export function collapse(sim: GameSim, e: Enemy, blow: number): boolean {
  const f = e.foe; if (e.type !== 'skeleton' || f.fell || !plain(e) || blow >= e.maxHp * FOES.bones.shatter) return false;
  sim.ai.cancel(e); f.fell = f.bones = true; f.openUntil = 0; e.hp = Math.max(1, Math.round(e.maxHp * FOES.bones.pile)); e.state = 'stunned'; e.stunUntil = sim.time + FOES.bones.time;
  sim.emit({ e: 'trick', enemy: e.id, what: 'fall' }); return true;
}
export function rise(sim: GameSim, e: Enemy) { e.foe.bones = false; e.hp = Math.max(e.hp, Math.round(e.maxHp * FOES.bones.back)); e.nextAttack = sim.time + 0.9; sim.emit({ e: 'trick', enemy: e.id, what: 'rise' }); }
