import { ANSWER_WINDOW, DEEP_SPELLS, keyOf, OMEN_POWER, SIGN_SECONDS, WELL_COOLDOWN, type AbilityId, type DeepId } from '../data/abilities';
import type { ClassId } from '../data/progression';
import { clamp, dist2, TAU } from '../math';
import { lineBlocked, resolveCircle } from '../world/collision';
import { heightAt, inDelve, WORLD_BOUND } from '../world/terrain';
import { force, luck, newZone, pay, root, stun, wound } from './casting';
import { damageEnemy, enemiesWithin } from './combat';
import { spellSpent, stopped } from './finds';
import { immune } from './path';
import { knows, tune, type Tuned } from './pathSave';
import { advance } from './quests';
import type { Boon, DeepState, Enemy, HitTag, Player } from './types';
import type { GameSim } from './GameSim';

/**
 * Deep spells: three for each class. Pressed at random they are weak, and their long cooldown runs in full.
 * Used well they are the strongest thing the class has, and are ready again sooner.
 */
export const newDeep = (): DeepState => ({ post: null, answer: null, clearUntil: 0, stars: [], lines: [], bond: null });
type Point = { x: number; y: number; z: number };

const LINE_MIN = 3, LINE_MAX = 14, STAR = { after: 2.5, core: 1.5, edge: 0.2, burn: 0.35 }, FOX_LEAP = 11, FAR = 14, FADING = 0.4;

/* ---------- Omens ---------- */
/** Which spell of each class reads omens. */
export const OMENS_OF = Object.fromEntries(Object.entries(DEEP_SPELLS).map(([cls, l]) => [cls, l.find((a) => a.deep!.kind === 'omens')?.id])) as Partial<Record<ClassId, DeepId>>;
const hallowed = (sim: GameSim, p: Player, e: Enemy) => p.grounds.find((g) => g.id === 'consecration' && dist2(g.x, g.z, e.x, e.z) - sim.def(e).radius <= g.r && Math.abs(g.y - e.y) < 6);
const venom = (p: Player, e: Enemy) => e.dots.find((d) => d.owner === p.save.id && d.key === 'venom_arrow');
function omensOn(sim: GameSim, p: Player, e: Enemy): [boolean, boolean, boolean] {
  const t = sim.time;
  switch (p.save.cls) {
    case 'templar': return [e.state === 'stunned', !!hallowed(sim, p, e), t < p.divineUntil];
    case 'arcanist': return [0, 1, 2].map((s) => e.signs.some((v) => v.by === p.save.id && v.sign === s && v.until > t)) as [boolean, boolean, boolean];
    case 'ranger': return [dist2(p.x, p.z, e.x, e.z) >= FAR, e.state === 'stunned' || t < e.slowUntil || t < e.rootUntil, !!venom(p, e)];
    case 'reaver': return [e.dots.some((d) => d.owner === p.save.id && d.key === 'rend'), t < p.howlUntil, e.hp < e.maxHp * FADING];
    default: return [false, false, false];
  }
}
/** What the interface shows for the current target. */
export function omens(sim: GameSim, p: Player) {
  const e = p.target === null ? undefined : sim.enemies.get(p.target);
  return e && e.state !== 'dead' && OMENS_OF[p.save.cls] && knows(p.save, OMENS_OF[p.save.cls]!) ? omensOn(sim, p, e) : null;
}
const SIGNS: Partial<Record<AbilityId, 0 | 1 | 2>> = { fireball: 0, frost_nova: 1, lightning_strike: 2 };
/** An Arcanist's spells leave signs for Final Sentence to read. */
export function inscribe(sim: GameSim, p: Player, e: Enemy, id: AbilityId) { const s = SIGNS[id]; if (s !== undefined && knows(p.save, 'final_sentence')) sign(sim, p, e, s); }
function sign(sim: GameSim, p: Player, e: Enemy, s: 0 | 1 | 2) {
  if (e.state === 'dead') return;
  e.signs = e.signs.filter((v) => v.until > sim.time && !(v.by === p.save.id && v.sign === s)); e.signs.push({ by: p.save.id, sign: s, until: sim.time + SIGN_SECONDS });
}

/* ---------- Casting ---------- */
/** Tells the player how it went. A spell used well is ready again sooner, once for each cast. */
function outcome(sim: GameSim, p: Player, id: DeepId, result: string, well: boolean, e: Enemy | null, at: { x: number; z: number } = e ?? p) {
  const cd = p.cooldowns[id]; p.dirty = true;
  if (well) {
    const short = tune(p.save, id).cooldown * WELL_COOLDOWN; if (cd && cd.t1 - cd.t0 > short) cd.t1 = cd.t0 + short;
    advance(sim, p, (o) => o.type === 'well' && o.ability === id);
  }
  sim.emit({ e: 'deep', source: p.save.id, id, result, well, target: e?.id ?? null, x: at.x, z: at.z });
}
const hitWith = (sim: GameSim, p: Player, e: Enemy, a: Tuned, k: number, extra = 0) => damageEnemy(sim, p, e, force(p, a) * luck(sim) * k + extra, 'roll', a.school, 'ability', a.id);

export function castDeep(sim: GameSim, p: Player, a: Tuned, e: Enemy | undefined, cost: number) {
  const t = sim.time, id = a.id as DeepId, d = p.deep, second = d.post?.id === id;
  if (id === 'briar_line' && second && dist2(p.x, p.z, d.post!.x, d.post!.z) < LINE_MIN) return sim.notice(p, 'Walk a few steps from the stake first.');
  if (id === 'briar_line' && second && dist2(p.x, p.z, d.post!.x, d.post!.z) > LINE_MAX) return sim.notice(p, 'The stake is too far away. The line is 14 metres long.');
  const kin = id === 'shared_debt' ? kindred(sim, e!, a) : [];
  if (id === 'shared_debt' && kin.length < 2) return sim.notice(p, 'There is nobody near enough to share its debt.');
  pay(sim, p, a, cost); p.dirty = true;
  if (a.target === 'enemy') p.autoAttack = true;
  if (a.deep!.twice && !second) return setPost(sim, p, a);
  p.casts++; p.cooldowns[id] = { t0: t, t1: t + a.cooldown }; spellSpent(sim, p, id);
  sim.emit({ e: 'ability', source: p.save.id, id, rune: null, target: e?.id ?? null, x: p.x, z: p.z });
  if (a.deep!.kind === 'answer') { d.answer = { id, until: t + ANSWER_WINDOW }; return; }
  switch (id) {
    case 'verdict': return verdict(sim, p, a, e!);
    case 'final_sentence': return sentence(sim, p, a, e!);
    case 'forty_first_arrow': return arrow(sim, p, a, e!);
    case 'red_reckoning': return reckoning(sim, p, a, e!, cost);
    case 'road_of_light': return road(sim, p, a);
    case 'briar_line': return tie(sim, p, a);
    case 'falling_star': d.stars.push({ x: p.x, y: p.y, z: p.z, at: t + STAR.after }); sim.emit({ e: 'star', x: p.x, z: p.z, r: a.radius, time: STAR.after }); return;
    case 'shared_debt': {
      d.bond = { ids: kin.map((o) => o.id), until: t + a.duration }; for (const o of kin) sim.ai.provoke(o, p.save.id); p.combatUntil = t + 5;
      sim.emit({ e: 'bond', targets: d.bond.ids, time: a.duration }); return outcome(sim, p, id, `${kin.length} bound`, kin.length >= 3, e!);
    }
  }
}

const count = (l: boolean[]) => l.filter(Boolean).length;
function verdict(sim: GameSim, p: Player, a: Tuned, e: Enemy) {
  const o = omensOn(sim, p, e), n = count(o), ground = hallowed(sim, p, e), judged = ground ? [...enemiesWithin(sim, ground.x, ground.y, ground.z, ground.r)] : [];
  if (ground) sim.emit({ e: 'impact', x: ground.x, z: ground.z, r: ground.r, school: 'holy' });
  for (const v of new Set([e, ...judged])) hitWith(sim, p, v, a, OMEN_POWER[n]);
  if (o[2]) sim.heal(p, p.stats.maxHp * 0.25);
  outcome(sim, p, 'verdict', ['Not proven', 'Doubtful', 'Guilty', 'Condemned'][n], n >= 2, e);
}
function sentence(sim: GameSim, p: Player, a: Tuned, e: Enemy) {
  const [ember, rime, storm] = omensOn(sim, p, e), n = count([ember, rime, storm]), at = { x: e.x, y: e.y, z: e.z }, near = [...enemiesWithin(sim, e.x, e.y, e.z, a.radius)].filter((o) => o !== e);
  e.signs = e.signs.filter((s) => s.by !== p.save.id);
  const wide = ember && storm ? 0.7 : rime && storm ? 0.3 : 0;
  if (n >= 2) sim.emit({ e: 'impact', x: at.x, z: at.z, r: wide ? a.radius : 2.5, school: ember && storm ? 'fire' : 'frost' });
  hitWith(sim, p, e, a, OMEN_POWER[n]);
  if (wide) for (const o of near) { sim.emit({ e: 'arc', from: [at.x, at.y + 1, at.z], to: [o.x, o.y + 1, o.z], school: 'storm' }); hitWith(sim, p, o, a, OMEN_POWER[n] * wide); }
  if (rime && storm) for (const o of [e, ...near]) if (o.state !== 'dead') root(sim, p, o, 3);
  if (ember && rime && e.state !== 'dead') stun(sim, p, e, 2);
  outcome(sim, p, 'final_sentence', n === 3 ? 'The whole sentence' : ember && rime ? 'Shattered' : ember && storm ? 'Wildfire' : rime && storm ? 'Held fast' : n ? 'Half a word' : 'An empty page', n >= 2, e, at);
}
function arrow(sim: GameSim, p: Player, a: Tuned, e: Enemy) {
  const n = count(omensOn(sim, p, e)), v = venom(p, e), rest = v ? v.amount * v.left : 0;
  sim.emit({ e: 'arc', from: [p.x, p.y + 1.4, p.z], to: [e.x, e.y + 1, e.z], school: 'physical' });
  hitWith(sim, p, e, a, OMEN_POWER[n]);
  if (v && e.state !== 'dead') { e.dots = e.dots.filter((d) => d !== v); damageEnemy(sim, p, e, rest, false, 'nature', 'dot'); }
  outcome(sim, p, 'forty_first_arrow', ['A stray arrow', 'A fair shot', 'True', 'Forty-one'][n], n >= 2, e);
}
function reckoning(sim: GameSim, p: Player, a: Tuned, e: Enemy, cost: number) {
  const n = count(omensOn(sim, p, e)), price = Math.min(p.save.hp - 1, p.save.hp * 0.2); p.save.hp -= price;
  hitWith(sim, p, e, a, OMEN_POWER[n]); const paid = e.state === 'dead';
  if (paid) sim.heal(p, price * 2);
  outcome(sim, p, 'red_reckoning', paid ? 'Paid in full' : ['A bad bargain', 'Part paid', 'Collected', 'Called in'][n], paid || n >= 2, e);
  if (paid) { delete p.cooldowns.red_reckoning; p.save.mp = Math.min(p.stats.maxMp, p.save.mp + cost); }
}

/* ---------- Answers ---------- */
/** What an open answer does with the attack that is landing: stops it, halves it, or nothing. */
export function answering(sim: GameSim, p: Player, heavy: boolean): 'stopped' | 'halved' | null {
  if (sim.time < p.deep.clearUntil) return 'stopped';
  const w = p.deep.answer; if (!w || sim.time > w.until) return null;
  return w.id !== 'open_guard' ? 'stopped' : heavy ? 'halved' : null;
}
/** An attack was stopped. Light ones simply pass; a heavy one is answered. */
export function answered(sim: GameSim, p: Player, src: Enemy, raw: number, heavy: boolean) {
  sim.emit({ e: 'evade', target: p.save.id }); p.combatUntil = sim.time + 5;
  if (heavy && p.deep.answer && sim.time >= p.deep.clearUntil) { p.deep.clearUntil = sim.time + 0.35; stopped(sim, p); repay(sim, p, src, raw); }
}
/** Gives a heavy attack back. */
export function repay(sim: GameSim, p: Player, src: Enemy, raw: number) {
  const w = p.deep.answer; if (!w) return; p.deep.answer = null; const a = tune(p.save, w.id);
  sim.emit({ e: 'arc', from: [p.x, p.y + 1.2, p.z], to: [src.x, src.y + 1.2, src.z], school: a.school });
  hitWith(sim, p, src, a, 1, raw * a.power); const up = src.state !== 'dead';
  if (w.id === 'answering_shield' && up) stun(sim, p, src, a.duration);
  if (w.id === 'mirror_page') {
    p.save.mp = Math.min(p.stats.maxMp, p.save.mp + p.stats.maxMp * 0.25);
    if (up && knows(p.save, 'final_sentence')) { const missing = omensOn(sim, p, src).indexOf(false); if (missing >= 0) sign(sim, p, src, missing as 0 | 1 | 2); }
  }
  if (w.id === 'open_guard' && up) wound(sim, p, src, tune(p.save, 'rend'));
  if (w.id === 'fox_step') { if (up) root(sim, p, src, a.duration); leapFrom(sim, p, src); }
  outcome(sim, p, w.id, { answering_shield: 'Answered', mirror_page: 'Read back', fox_step: 'Only leaves', open_guard: 'Repaid' }[w.id as 'fox_step'], true, src);
}
/** Lands the player as far from an enemy as the ground allows. */
function leapFrom(sim: GameSim, p: Player, src: Enemy) {
  const away = Math.atan2(p.x - src.x, p.z - src.z), fx = p.x, fz = p.z; let best: Point | null = null, far = 0;
  for (const turn of [0, 0.6, -0.6, 1.2, -1.2]) {
    let last: Point | null = null;
    for (let d = 1; d <= FOX_LEAP; d++) {
      const x = fx + Math.sin(away + turn) * d, z = fz + Math.cos(away + turn) * d, y = heightAt(x, z), from: Point = last ?? p;
      if ((!inDelve(x) && Math.abs(x) > WORLD_BOUND) || Math.abs(z) > WORLD_BOUND || Math.abs(y - from.y) > 1.2 || lineBlocked(from.x, from.y, from.z, x, y, z, 0.45) || resolveCircle(x, y, z, 0.45).hit) break;
      last = { x, y, z };
    }
    const d = last ? dist2(last.x, last.z, src.x, src.z) : 0; if (last && d > far + 0.5) { best = last; far = d; }
  }
  if (!best) return;
  p.x = best.x; p.y = best.y; p.z = best.z; p.allowance = 9; sim.emit({ e: 'dash', source: p.save.id, x: p.x, y: p.y, z: p.z, fx, fz });
}

/* ---------- Places ---------- */
function setPost(sim: GameSim, p: Player, a: Tuned) {
  const { seconds, name } = a.deep!.twice!, zone = newZone(); p.deep.post = { id: a.id as DeepId, zone, x: p.x, y: p.y, z: p.z, until: sim.time + seconds };
  sim.emit({ e: 'zone', id: zone, source: p.save.id, follow: false, shape: 'circle', x: p.x, z: p.z, r: 0.8, yaw: 0, time: seconds, school: a.school, look: name as 'lantern' | 'stake' });
}
const takePost = (sim: GameSim, p: Player) => { const s = p.deep.post!; p.deep.post = null; sim.emit({ e: 'zoneEnd', id: s.zone }); return s; };
/** Distance from a point to the stretch between two others. */
function fromLine(x: number, z: number, a: { x: number; z: number }, b: { x: number; z: number }) {
  const dx = b.x - a.x, dz = b.z - a.z, u = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return dist2(x, z, a.x + dx * u, a.z + dz * u);
}
function road(sim: GameSim, p: Player, a: Tuned) {
  const s = takePost(sim, p), len = dist2(s.x, s.z, p.x, p.z), k = 0.35 + Math.min(1, len / 14) * 1.25; sim.emit({ e: 'road', x: s.x, z: s.z, tx: p.x, tz: p.z });
  const on = [...sim.enemies.values()].filter((e) => e.state !== 'dead' && Math.min(Math.abs(e.y - p.y), Math.abs(e.y - s.y)) < 6 && fromLine(e.x, e.z, s, p) <= a.radius + sim.def(e).radius);
  for (const e of on) hitWith(sim, p, e, a, k);
  outcome(sim, p, 'road_of_light', on.length ? `${on.length} on the road` : 'An empty road', on.length > 1 ? len >= 5 : on.length === 1 && len >= 9, on[0] ?? null);
}
function tie(sim: GameSim, p: Player, a: Tuned) {
  const s = takePost(sim, p), zone = newZone(), x = (s.x + p.x) / 2, z = (s.z + p.z) / 2;
  const line = { zone, x: s.x, y: s.y, z: s.z, tx: p.x, tz: p.z, until: sim.time + a.duration, caught: new Set<number>(), under: new Set<number>() };
  for (const e of sim.enemies.values()) if (touches(sim, line, e)) line.under.add(e.id);
  p.deep.lines.push(line); sim.emit({ e: 'zone', id: zone, source: p.save.id, follow: false, shape: 'wall', x, z, r: dist2(s.x, s.z, p.x, p.z) / 2, yaw: Math.atan2(p.x - s.x, p.z - s.z) - TAU / 4, time: a.duration, school: a.school, look: 'field' });
}
const touches = (sim: GameSim, l: DeepState['lines'][number], e: Enemy) => e.state !== 'dead' && e.state !== 'return' && Math.abs(e.y - l.y) < 6 && fromLine(e.x, e.z, l, { x: l.tx, z: l.tz }) <= 0.6 + sim.def(e).radius;
/** The target and up to three others close to it. */
const kindred = (sim: GameSim, e: Enemy, a: Tuned) => [e, ...[...enemiesWithin(sim, e.x, e.y, e.z, a.radius)].filter((o) => o !== e && o.state !== 'return').sort((v, w) => dist2(e.x, e.z, v.x, v.z) - dist2(e.x, e.z, w.x, w.z)).slice(0, 3)];
/** Damage to one bound enemy is shared by the others. */
export function shareDebt(sim: GameSim, p: Player, e: Enemy, amount: number, tag: HitTag) {
  const b = p.deep.bond; if (!b || tag === 'debt' || sim.time > b.until || !b.ids.includes(e.id)) return; const k = tune(p.save, 'shared_debt').power;
  for (const id of b.ids) { const o = sim.enemies.get(id); if (o && o !== e && o.state !== 'dead' && o.state !== 'return') damageEnemy(sim, p, o, amount * k, false, 'blood', 'debt'); }
}
function land(sim: GameSim, p: Player, s: Point) {
  const a = tune(p.save, 'falling_star'), heat = (d: number) => (d > a.radius ? 0 : d <= STAR.core ? 1 : 1 - ((d - STAR.core) / (a.radius - STAR.core)) * (1 - STAR.edge));
  sim.emit({ e: 'impact', x: s.x, z: s.z, r: a.radius, school: 'fire' }); let near = 0, best = 0;
  for (const e of [...enemiesWithin(sim, s.x, s.y, s.z, a.radius)]) { const k = heat(Math.max(0, dist2(s.x, s.z, e.x, e.z) - sim.def(e).radius)); if (k >= 0.5) near++; best = Math.max(best, k); hitWith(sim, p, e, a, k); }
  const own = Math.abs(p.y - s.y) < 6 && !immune(sim, p) && sim.time >= p.dodgeUntil ? heat(dist2(p.x, p.z, s.x, s.z)) : 0;
  if (own) { const n = Math.round(Math.min(p.save.hp - 1, p.stats.maxHp * STAR.burn * own)); p.save.hp -= n; sim.emit({ e: 'damage', target: p.save.id, source: p.save.id, amount: n, crit: false, school: 'fire', absorbed: 0 }); }
  outcome(sim, p, 'falling_star', own ? 'You burned too' : near > 1 ? `${near} at the heart of it` : best >= 0.8 ? 'A direct hit' : best ? 'Singed' : 'Nobody there', !own && (near > 1 || best >= 0.8), null, s);
}

/* ---------- Each tick ---------- */
export function stepDeep(sim: GameSim, p: Player) {
  const t = sim.time, d = p.deep;
  if (d.answer && t > d.answer.until) { const { id } = d.answer; d.answer = null; outcome(sim, p, id, 'Too soon, or too late', false, null); }
  if (d.post && t > d.post.until) { const { id } = takePost(sim, p); p.cooldowns[id] = { t0: t, t1: t + tune(p.save, id).cooldown * WELL_COOLDOWN }; p.dirty = true; }
  if (d.stars.length) { const due = d.stars.filter((s) => s.at <= t); d.stars = d.stars.filter((s) => s.at > t); for (const s of due) land(sim, p, s); }
  if (d.lines.length) {
    d.lines = d.lines.filter((l) => l.until > t); const a = tune(p.save, 'briar_line');
    for (const l of d.lines) for (const e of [...sim.enemies.values()]) {
      if (l.caught.has(e.id) || !touches(sim, l, e)) continue; l.caught.add(e.id); hitWith(sim, p, e, a, l.under.has(e.id) ? 0.5 : 1);
      if ((e.state as Enemy['state']) !== 'dead') root(sim, p, e, a.power); if (!l.under.has(e.id)) outcome(sim, p, 'briar_line', 'Caught', true, e);
    }
  }
  if (d.bond) {
    const { ids } = d.bond, gone = ids.find((id) => { const e = sim.enemies.get(id); return !e || e.state === 'dead'; });
    if (t > d.bond.until || ids.length < 2) d.bond = null;
    else if (gone !== undefined) {
      const at = sim.enemies.get(gone), rest = ids.filter((id) => id !== gone); d.bond.ids = rest;
      if (at) { const a = tune(p.save, 'shared_debt'); for (const id of rest) { const e = sim.enemies.get(id); if (!e || e.state === 'dead') continue; sim.emit({ e: 'arc', from: [at.x, at.y + 1, at.z], to: [e.x, e.y + 1, e.z], school: 'blood' }); damageEnemy(sim, p, e, force(p, a) * luck(sim), false, 'blood', 'debt'); if ((e.state as Enemy['state']) !== 'dead') stun(sim, p, e, 1.5); } outcome(sim, p, 'shared_debt', 'The debt falls due', true, at); }
    }
  }
}
/** The player took a step. Some casts cannot survive one. The first moment is forgiven, because nobody stops at once. */
export function moved(sim: GameSim, p: Player, d: number) {
  if (d < 0.08 || !p.casting || sim.time < p.casting.t0 + 0.3 || !tune(p.save, p.casting.id).deep?.still) return;
  p.casting = null; p.dirty = true; sim.notice(p, 'You moved, and lost the shot.');
}
/** Takes everything away that belongs to a player who died or left. */
export function dropDeep(sim: GameSim, p: Player) { for (const zone of [p.deep.post?.zone, ...p.deep.lines.map((l) => l.zone)]) if (zone !== undefined) sim.emit({ e: 'zoneEnd', id: zone }); p.deep = newDeep(); }
export function deepBoons(sim: GameSim, p: Player): Boon[] {
  const { post, bond } = p.deep, l: Boon[] = [];
  if (post) { const a = tune(p.save, post.id); l.push({ id: post.id, name: a.name, text: `Your ${a.deep!.twice!.name} is set. Walk, then press ${keyOf(a)} again.`, color: '#ffd76a' }); }
  if (bond && bond.ids.length > 1 && sim.time < bond.until) l.push({ id: 'bond', name: 'Shared Debt', text: 'What you do to one of them, the others feel.', color: '#ff4a5a', n: bond.ids.length });
  return l;
}
