import { ANSWER_WINDOW, DEEP_SPELLS, keyOf, OMEN_POWER, SIGN_SECONDS, WELL_COOLDOWN, type AbilityId, type DeepId } from '../data/abilities';
import type { ClassId } from '../data/progression';
import { angleDiff, clamp, dist2, TAU } from '../math';
import { lineBlocked, resolveCircle } from '../world/collision';
import { heightAt, inDelve, WORLD_BOUND } from '../world/terrain';
import { alliesOf, dismissAlly, summonAlly } from './allies';
import { force, luck, newZone, pay, root, stun, wound } from './casting';
import { damageEnemy, enemiesWithin, launchRaw } from './combat';
import { spellSpent, stopped } from './finds';
import { immune, on, shield } from './path';
import { knows, tune, type Tuned } from './pathSave';
import { advance } from './quests';
import type { Boon, DeepState, Enemy, HitTag, Player, PostLook } from './types';
import type { GameSim } from './GameSim';

/**
 * Deep spells: three for each class. Pressed at random they are weak, and their long cooldown runs in full.
 * Used well they are the strongest thing the class has, and are ready again sooner.
 */
export const newDeep = (): DeepState => ({ post: null, answer: null, clearUntil: 0, stars: [], lines: [], bond: null, cup: null, rings: null, candles: [], hurtAt: -Infinity });
type Point = { x: number; y: number; z: number };

const LINE_MIN = 3, LINE_MAX = 14, STAR = { after: 2.5, core: 1.5, edge: 0.2, burn: 0.35 }, FOX_LEAP = 11, FAR = 14, FADING = 0.4;
const SWAP_MAX = 24, CUP_LASTS = 8, STRUCK = 3, SOULS = 5, FIELD = { min: 4, max: 16, seconds: 16 }, STAND = 3, RING_EVERY = 2, RINGS_MAX = 5;
/** How hard Hold This Ground strikes with none to five rings. */
export const RING_POWER = [0.2, 0.5, 0.9, 1.4, 2.1, 3];
/** Share of a blow that each ring of Hold This Ground takes away. */
export const RING_GUARD = 0.05;
/** The next press finishes a spell that has been begun and paid for. */
export const halfway = (p: Player, id: AbilityId) => p.deep.post?.id === id || (id === 'red_cup' && !!p.deep.cup) || (id === 'quiet_field' && p.deep.candles.length > 0);

/* ---------- Omens ---------- */
/** Which spell of each class reads omens. */
export const OMENS_OF = Object.fromEntries(Object.entries(DEEP_SPELLS).map(([cls, l]) => [cls, l.find((a) => a.deep!.kind === 'omens')?.id])) as Partial<Record<ClassId, DeepId>>;
const hallowed = (sim: GameSim, p: Player, e: Enemy) => p.grounds.find((g) => g.id === 'consecration' && dist2(g.x, g.z, e.x, e.z) - sim.def(e).radius <= g.r && Math.abs(g.y - e.y) < 6);
const venom = (p: Player, e: Enemy) => e.dots.find((d) => d.owner === p.save.id && d.key === 'venom_arrow');
/** Out of its sight, more behind it than beside it. */
export const behind = (p: Player, e: Enemy) => Math.abs(angleDiff(e.yaw, Math.atan2(p.x - e.x, p.z - e.z))) > 1.75;
const mineIn = (p: Player, e: Enemy, key: AbilityId) => e.dots.find((d) => d.owner === p.save.id && d.key === key);
const beside = (sim: GameSim, p: Player, e: Enemy, kind: 'wolf' | 'wraith') => alliesOf(sim, p).filter((a) => a.kind === kind && dist2(a.x, a.z, e.x, e.z) <= sim.def(e).radius + 3.5);
function omensOn(sim: GameSim, p: Player, e: Enemy): [boolean, boolean, boolean] {
  const t = sim.time;
  switch (p.save.cls) {
    case 'templar': return [e.state === 'stunned', !!hallowed(sim, p, e), t < p.divineUntil];
    case 'arcanist': return [0, 1, 2].map((s) => e.signs.some((v) => v.by === p.save.id && v.sign === s && v.until > t)) as [boolean, boolean, boolean];
    case 'ranger': return [dist2(p.x, p.z, e.x, e.z) >= FAR, e.state === 'stunned' || t < e.slowUntil || t < e.rootUntil, !!venom(p, e)];
    case 'reaver': return [e.dots.some((d) => d.owner === p.save.id && d.key === 'rend'), t < p.howlUntil, e.hp < e.maxHp * FADING];
    case 'nightblade': return [behind(p, e), !!mineIn(p, e, 'crippling_cut'), on(sim, p, 'gap')];
    case 'bloodweaver': return [!!mineIn(p, e, 'siphon_life'), t < e.rootUntil, on(sim, p, 'pact')];
    case 'warden': return [t < e.rootUntil, beside(sim, p, e, 'wolf').length > 0, t - p.deep.hurtAt <= STRUCK];
    case 'soulbinder': return [t < e.slowUntil, beside(sim, p, e, 'wraith').length >= 2, p.save.mp >= SOULS];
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
  if (id === 'two_places' && second && (dist2(p.x, p.z, d.post!.x, d.post!.z) > SWAP_MAX || Math.abs(p.y - d.post!.y) > 9)) return sim.notice(p, 'Your shadow is too far away. It can reach 24 metres.');
  if (id === 'quiet_field' && d.candles.some((c) => dist2(p.x, p.z, c.x, c.z) < FIELD.min)) return sim.notice(p, 'Walk a few steps from the other candle first.');
  if (id === 'quiet_field' && d.candles.some((c) => dist2(p.x, p.z, c.x, c.z) > FIELD.max || Math.abs(p.y - c.y) > 6)) return sim.notice(p, 'Too far from the other candle. They must stand within 16 metres of each other.');
  if (id === 'red_cup' && d.cup) return drinkCup(sim, p);
  /** Paying for a True Name would put out one of its own omens. */ const read = id === 'true_name' ? count(omensOn(sim, p, e!)) : 0;
  const kin = id === 'shared_debt' ? kindred(sim, e!, a) : [];
  if (id === 'shared_debt' && kin.length < 2) return sim.notice(p, 'There is nobody near enough to share its debt.');
  pay(sim, p, a, cost); p.dirty = true;
  if (a.target === 'enemy') p.autoAttack = true;
  if (a.deep!.twice && !second) return setPost(sim, p, a);
  if (id === 'quiet_field' && d.candles.length < 2) return setCandle(sim, p, a);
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
    case 'quiet_work': return quietWork(sim, p, a, e!);
    case 'two_places': return swap(sim, p, a);
    case 'boiling_point': return boil(sim, p, a, e!);
    case 'even_trade': return trade(sim, p, a, e!);
    case 'closing_hedge': return hedge(sim, p, a, e!);
    case 'hold_ground': return letGo(sim, p, a);
    case 'true_name': return trueName(sim, p, a, e!, read);
    case 'quiet_field': return closeField(sim, p, a);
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
function quietWork(sim: GameSim, p: Player, a: Tuned, e: Enemy) {
  const n = count(omensOn(sim, p, e)); hitWith(sim, p, e, a, OMEN_POWER[n]); const done = e.state === 'dead'; if (done) delete p.cooldowns.veil_of_shadows;
  outcome(sim, p, 'quiet_work', done ? 'Nobody heard' : ['Clumsy', 'A good cut', 'Quiet', 'Not a sound'][n], n >= 2, e);
}
function boil(sim: GameSim, p: Player, a: Tuned, e: Enemy) {
  const n = count(omensOn(sim, p, e)), v = mineIn(p, e, 'siphon_life'); let dealt = 0;
  // The thread is pulled out first, while there is still something at the other end of it.
  if (v) { e.dots = e.dots.filter((d) => d !== v); dealt += damageEnemy(sim, p, e, v.amount * v.left, false, 'blood', 'dot'); }
  if (e.state !== 'dead') dealt += hitWith(sim, p, e, a, OMEN_POWER[n]); sim.emit({ e: 'arc', from: [e.x, e.y + 1, e.z], to: [p.x, p.y + 1, p.z], school: 'blood' });
  const heal = dealt * a.power, spare = heal - (p.stats.maxHp - p.save.hp); sim.heal(p, heal); if (spare > 0) shield(sim, p, spare, 8);
  outcome(sim, p, 'boiling_point', ['Lukewarm', 'Warm', 'Boiling', 'Boiled dry'][n], n >= 2, e);
}
function trade(sim: GameSim, p: Player, a: Tuned, e: Enemy) {
  const gap = e.hp / e.maxHp - p.save.hp / p.stats.maxHp, max = p.stats.maxHp; sim.emit({ e: 'arc', from: [p.x, p.y + 1.2, p.z], to: [e.x, e.y + 1.2, e.z], school: 'blood' });
  if (gap <= 0) { const n = Math.round(Math.min(p.save.hp - 1, max * Math.min(0.15, 0.05 - gap * 0.25))); if (n > 0) { p.save.hp -= n; sim.emit({ e: 'damage', target: p.save.id, source: p.save.id, amount: n, crit: false, school: 'blood', absorbed: 0 }); } hitWith(sim, p, e, a, 0.2); return outcome(sim, p, 'even_trade', 'It says yes', false, e); }
  hitWith(sim, p, e, a, 0.35 + gap * 3.4); sim.heal(p, max * gap * a.power); outcome(sim, p, 'even_trade', gap >= 0.7 ? 'Daylight robbery' : gap >= 0.4 ? 'A good trade' : 'Fair enough', gap >= 0.4, e);
}
function hedge(sim: GameSim, p: Player, a: Tuned, e: Enemy) {
  const n = count(omensOn(sim, p, e)), near = n >= 2 ? [...enemiesWithin(sim, e.x, e.y, e.z, a.radius)].filter((o) => o !== e) : []; if (n >= 2) sim.emit({ e: 'impact', x: e.x, z: e.z, r: a.radius, school: a.school });
  hitWith(sim, p, e, a, OMEN_POWER[n]); for (const o of near) hitWith(sim, p, o, a, OMEN_POWER[n] * 0.6);
  if (n >= 2) for (const w of alliesOf(sim, p)) if (w.kind === 'wolf') w.until += 8;
  outcome(sim, p, 'closing_hedge', ['A few twigs', 'Scratched', 'Closed', 'No way out'][n], n >= 2, e);
}
function trueName(sim: GameSim, p: Player, a: Tuned, e: Enemy, n: number) {
  p.save.mp = 0; hitWith(sim, p, e, a, OMEN_POWER[n]); const up = e.state === 'dead' && e.type !== 'dummy', c = tune(p.save, 'wraithcall');
  if (up) { const w = summonAlly(sim, p, 'wraith', { ability: 'true_name', school: a.school, amount: force(p, c) * 1.8, every: c.interval, seconds: a.duration, size: 1.25 }); Object.assign(w, { x: e.x, y: e.y, z: e.z }); }
  outcome(sim, p, 'true_name', up ? 'It remembers' : ['Who?', 'Something like it', 'It turns round', 'By name'][n], n >= 2 || up, e);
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
  sim.emit({ e: 'evade', target: p.save.id }); p.combatUntil = p.deep.hurtAt = sim.time; p.combatUntil += 5;
  if (heavy && p.deep.answer && sim.time >= p.deep.clearUntil) { p.deep.clearUntil = sim.time + 0.35; stopped(sim, p); repay(sim, p, src, raw); }
}
/** Gives a heavy attack back. */
export function repay(sim: GameSim, p: Player, src: Enemy, raw: number) {
  const w = p.deep.answer; if (!w) return; p.deep.answer = null; const a = tune(p.save, w.id);
  if (w.id === 'red_cup') return fillCup(sim, p, a, src, raw);
  const stone = w.id === 'standing_stone', dead = w.id === 'stand_in' ? alliesOf(sim, p).filter((o) => o.kind === 'wraith').sort((x, y) => x.until - y.until) : [];
  if (!stone) sim.emit({ e: 'arc', from: [p.x, p.y + 1.2, p.z], to: [src.x, src.y + 1.2, src.z], school: a.school }); else sim.emit({ e: 'impact', x: p.x, z: p.z, r: a.radius, school: a.school });
  if (stone) for (const o of [...enemiesWithin(sim, p.x, p.y, p.z, a.radius)]) if (o !== src) { hitWith(sim, p, o, a, 1, raw * a.power); if (o.state !== 'dead') root(sim, p, o, a.duration); }
  const k = 1 + 0.35 * Math.min(4, dead.length); hitWith(sim, p, src, a, k, raw * a.power * k); const up = src.state !== 'dead';
  if (w.id === 'answering_shield' && up) stun(sim, p, src, a.duration);
  if (w.id === 'mirror_page') {
    p.save.mp = Math.min(p.stats.maxMp, p.save.mp + p.stats.maxMp * 0.25);
    if (up && knows(p.save, 'final_sentence')) { const missing = omensOn(sim, p, src).indexOf(false); if (missing >= 0) sign(sim, p, src, missing as 0 | 1 | 2); }
  }
  if (w.id === 'open_guard' && up) wound(sim, p, src, tune(p.save, 'rend'));
  if (w.id === 'fox_step') { if (up) root(sim, p, src, a.duration); leapFrom(sim, p, src); }
  if (w.id === 'other_side') { stepBehind(sim, p, src); if (up) stun(sim, p, src, a.duration); }
  if (stone && up) root(sim, p, src, a.duration);
  if (w.id === 'stand_in') { if (dead[0]) dismissAlly(sim, dead[0]); p.save.mp = Math.min(p.stats.maxMp, p.save.mp + 2); }
  outcome(sim, p, w.id, { answering_shield: 'Answered', mirror_page: 'Read back', fox_step: 'Only leaves', open_guard: 'Repaid', other_side: 'Through', standing_stone: 'From below', stand_in: dead.length ? 'Somebody else' : 'Nobody there' }[w.id as 'fox_step'], true, src);
}
/** Puts the player at an enemy's back, if there is room. */
function stepBehind(sim: GameSim, p: Player, src: Enemy) {
  const back = sim.def(src).radius + 1.5, fx = p.x, fz = p.z, r = resolveCircle(src.x - Math.sin(src.yaw) * back, src.y, src.z - Math.cos(src.yaw) * back, 0.45), y = heightAt(r.x, r.z);
  if ((!inDelve(r.x) && Math.abs(r.x) > WORLD_BOUND) || Math.abs(r.z) > WORLD_BOUND || Math.abs(y - src.y) > 1.6 || lineBlocked(src.x, src.y, src.z, r.x, y, r.z, 0.45)) return;
  Object.assign(p, { x: r.x, y, z: r.z, yaw: Math.atan2(src.x - r.x, src.z - r.z), allowance: 9 }); sim.emit({ e: 'dash', source: p.save.id, x: p.x, y: p.y, z: p.z, fx, fz });
}
/** The blow goes into the cup. The spell waits until the cup is empty again. */
function fillCup(sim: GameSim, p: Player, a: Tuned, src: Enemy, raw: number) {
  p.deep.cup = { heal: Math.min(p.stats.maxHp * 0.6, p.stats.maxHp * 0.12 + raw * 1.2), harm: force(p, a) + raw * a.power, until: sim.time + CUP_LASTS }; sim.emit({ e: 'arc', from: [src.x, src.y + 1.2, src.z], to: [p.x, p.y + 1.4, p.z], school: a.school });
  outcome(sim, p, 'red_cup', 'Full', true, src); delete p.cooldowns.red_cup;
}
const emptyCup = (sim: GameSim, p: Player) => { p.deep.cup = null; p.cooldowns.red_cup = { t0: sim.time, t1: sim.time + tune(p.save, 'red_cup').cooldown * WELL_COOLDOWN }; p.dirty = true; };
function drinkCup(sim: GameSim, p: Player) { const { heal } = p.deep.cup!; emptyCup(sim, p); sim.heal(p, heal); }
/** What is in the cup flies along with the next Sanguine Bolt. */
export function throwCup(sim: GameSim, p: Player, e: Enemy) { const c = p.deep.cup; if (!c) return; emptyCup(sim, p); launchRaw(sim, p, e, 'sanguine_bolt', 24, c.harm * luck(sim), 'blood'); }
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
  const { seconds, name } = a.deep!.twice!, zone = newZone(); if (a.id === 'hold_ground') p.deep.rings = { n: 0, next: sim.time + RING_EVERY }; p.deep.post = { id: a.id as DeepId, zone, x: p.x, y: p.y, z: p.z, until: sim.time + seconds };
  sim.emit({ e: 'zone', id: zone, source: p.save.id, follow: false, shape: 'circle', x: p.x, z: p.z, r: 0.8, yaw: 0, time: seconds, school: a.school, look: name as PostLook });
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
/** Player and shadow change places, and both of them are holding a knife. */
function swap(sim: GameSim, p: Player, a: Tuned) {
  const s = takePost(sim, p), fx = p.x, fz = p.z, len = dist2(s.x, s.z, fx, fz), k = 0.35 + Math.min(1, len / 14) * 1.25, here = [...enemiesWithin(sim, fx, p.y, fz, a.radius)], there = [...enemiesWithin(sim, s.x, s.y, s.z, a.radius)], all = new Set([...here, ...there]);
  for (const c of [{ x: fx, z: fz }, s]) sim.emit({ e: 'impact', x: c.x, z: c.z, r: a.radius, school: a.school });
  Object.assign(p, { x: s.x, y: s.y, z: s.z, allowance: 9 }); sim.emit({ e: 'dash', source: p.save.id, x: p.x, y: p.y, z: p.z, fx, fz });
  for (const e of all) hitWith(sim, p, e, a, k); const both = here.some((e) => !there.includes(e)) && there.some((e) => !here.includes(e));
  outcome(sim, p, 'two_places', both ? 'Both of you' : all.size ? `${all.size} cut` : 'Only a walk', len >= 5 && (both || all.size >= 3), [...all][0] ?? null, s);
}
/** Every ring goes out at once. */
function letGo(sim: GameSim, p: Player, a: Tuned) {
  const s = takePost(sim, p), n = p.deep.rings?.n ?? 0, r = a.radius + n; p.deep.rings = null; sim.emit({ e: 'impact', x: s.x, z: s.z, r, school: a.school }); let hit: Enemy | null = null;
  for (const e of [...enemiesWithin(sim, s.x, s.y, s.z, r)]) { hit ??= e; hitWith(sim, p, e, a, RING_POWER[n]); if (n >= 3 && e.state !== 'dead') root(sim, p, e, 1.5); }
  outcome(sim, p, 'hold_ground', !hit ? 'Nobody there' : n >= RINGS_MAX ? 'Not one step' : n >= 3 ? 'Held' : 'Too soon', !!hit && n >= 3, null, s);
}
function setCandle(sim: GameSim, p: Player, a: Tuned) {
  const l = p.deep.candles, zone = newZone(), until = l[0]?.until ?? sim.time + FIELD.seconds; l.push({ zone, x: p.x, y: p.y, z: p.z, until });
  sim.emit({ e: 'zone', id: zone, source: p.save.id, follow: false, shape: 'circle', x: p.x, z: p.z, r: 0.8, yaw: 0, time: until - sim.time, school: a.school, look: 'candle' });
}
const putOut = (sim: GameSim, p: Player) => { const l = p.deep.candles; p.deep.candles = []; for (const c of l) sim.emit({ e: 'zoneEnd', id: c.zone }); return l; };
/** The third candle: whoever stands between them is struck and held. */
function closeField(sim: GameSim, p: Player, a: Tuned) {
  const [u, v] = putOut(sim, p), w = { x: p.x, y: p.y, z: p.z }, sides = [[u, v], [v, w], [w, u]] as const, round = sides.reduce((n, [c, d]) => n + dist2(c.x, c.z, d.x, d.z), 0), k = clamp(1.7 - ((round - 12) / 26) * 1.1, 0.6, 1.7);
  const side = (e: Enemy, c: { x: number; z: number }, d: { x: number; z: number }) => Math.sign((d.x - c.x) * (e.z - c.z) - (d.z - c.z) * (e.x - c.x)), inside = (e: Enemy) => new Set(sides.map(([c, d]) => side(e, c, d))).size === 1 || sides.some(([c, d]) => fromLine(e.x, e.z, c, d) <= sim.def(e).radius + 0.3);
  for (const [c, d] of sides) sim.emit({ e: 'zone', id: newZone(), source: p.save.id, follow: false, shape: 'wall', x: (c.x + d.x) / 2, z: (c.z + d.z) / 2, r: dist2(c.x, c.z, d.x, d.z) / 2, yaw: Math.atan2(d.x - c.x, d.z - c.z) - TAU / 4, time: a.duration, school: a.school, look: 'field' });
  const held = [...sim.enemies.values()].filter((e) => e.state !== 'dead' && e.state !== 'return' && Math.abs(e.y - p.y) < 6 && inside(e)); for (const e of held) { hitWith(sim, p, e, a, k); if ((e.state as Enemy['state']) !== 'dead') root(sim, p, e, a.duration); }
  outcome(sim, p, 'quiet_field', held.length ? `${held.length} held` : 'An empty field', held.length > 1 || (held.length === 1 && round <= 20), held[0] ?? null);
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
  if (d.cup && t > d.cup.until) { emptyCup(sim, p); sim.notice(p, 'The cup has gone cold.'); }
  if (d.candles.length && t > d.candles[0].until) { putOut(sim, p); p.cooldowns.quiet_field = { t0: t, t1: t + tune(p.save, 'quiet_field').cooldown * WELL_COOLDOWN }; p.dirty = true; }
  if (d.rings && d.post) {
    const a = tune(p.save, 'hold_ground'), left = dist2(p.x, p.z, d.post.x, d.post.z) > STAND;
    if (left || t > d.post.until) { p.cooldowns.hold_ground = { t0: t, t1: t + a.cooldown }; if (!left) return letGo(sim, p, a); d.rings = null; takePost(sim, p); return outcome(sim, p, 'hold_ground', 'You gave ground', false, null); }
    if (t >= d.rings.next && d.rings.n < RINGS_MAX) { d.rings.n++; d.rings.next = t + RING_EVERY; p.dirty = true; sim.emit({ e: 'zone', id: newZone(), source: p.save.id, follow: false, shape: 'circle', x: d.post.x, z: d.post.z, r: a.radius + d.rings.n, yaw: 0, time: RING_EVERY, school: a.school, look: 'mark' }); }
  }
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
export function dropDeep(sim: GameSim, p: Player) { for (const zone of [p.deep.post?.zone, ...p.deep.lines.map((l) => l.zone), ...p.deep.candles.map((c) => c.zone)]) if (zone !== undefined) sim.emit({ e: 'zoneEnd', id: zone }); p.deep = newDeep(); }
export function deepBoons(sim: GameSim, p: Player): Boon[] {
  const { post, bond, cup, rings, candles } = p.deep, l: Boon[] = [];
  if (cup) l.push({ id: 'red_cup', name: 'A full cup', text: `Press ${keyOf(tune(p.save, 'red_cup'))} to drink it, or throw it with Sanguine Bolt.`, color: '#ff4a5a', n: Math.max(1, Math.ceil(cup.until - sim.time)) });
  if (candles.length) l.push({ id: 'quiet_field', name: 'The Quiet Field', text: 'Candles that are lit. Walk, then set the next one. The third closes the field.', color: '#7dffe0', n: candles.length });
  if (rings && post) l.push({ id: 'hold_ground', name: 'Hold This Ground', text: `Stay within ${STAND} metres of your spear. Press ${keyOf(tune(p.save, 'hold_ground'))} to let the rings go.`, color: '#a8e08a', n: rings.n || undefined });
  else if (post) { const a = tune(p.save, post.id); l.push({ id: post.id, name: a.name, text: `Your ${a.deep!.twice!.name} is set. Walk, then press ${keyOf(a)} again.`, color: '#ffd76a' }); }
  if (bond && bond.ids.length > 1 && sim.time < bond.until) l.push({ id: 'bond', name: 'Shared Debt', text: 'What you do to one of them, the others feel.', color: '#ff4a5a', n: bond.ids.length });
  return l;
}
