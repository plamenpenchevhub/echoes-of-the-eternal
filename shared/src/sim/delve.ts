import type { AbilityId } from '../data/abilities';
import {
  BARGAIN_IDS, BARGAINS, BASE_SIPS, BLESSING_IDS, BLESSINGS, DELVE_BOSSES, DELVE_LEVEL, FOE_COST, HOLD_SECONDS, KEEP_ON_FALL, markCost, MARKS, PACKS, RELICS, ROOMS_PER_FLOOR, STAIR, THEME_IDS, TROPHIES,
  type BargainId, type BlessingId, type DelveBoss, type Door, type FightMode, type Haul, type MarkId, type Offer, type RewardId, type RoomKind, type RunEnd, type RunView, type ThemeId,
} from '../data/delve';
import { ENEMIES, type EnemyType } from '../data/enemies';
import { ITEMS, sellValue } from '../data/items';
import { angleDiff, clamp, dist2, makeRng, type Rng } from '../math';
import { claimSlot, setRoomColliders } from '../world/collision';
import { delveRoom, doorPlaces, flowTo, follow, onFloor, roomColliders, squares, type DelveRoom } from '../world/delveRooms';
import { burst, damageEnemy, enemiesWithin, powerHit } from './combat';
import { dropDeep } from './deep';
import { addItem, refreshStats } from './inventory';
import { dropFinds } from './finds';
import { clearTimers, shield } from './path';
import { missingRunes } from './pathSave';
import type { CharacterSave, Command, Enemy, HitTag, Player } from './types';
import type { GameSim } from './GameSim';

/** One descent. Everything in it is lost when it ends, except what `settle` writes into the save. */
export interface Run {
  slot: number; seed: number; rng: Rng; n: number; floor: number; /** Rooms behind the player on this floor. */ step: number;
  kind: RoomKind; theme: ThemeId; reward: RewardId | null; mode: FightMode | null; room: DelveRoom;
  fighting: boolean; until: number; nextSpawn: number; waves: EnemyType[][]; marked: number | null; rises: { type: EnemyType; x: number; z: number; level: number; at: number }[];
  doors: Door[]; altar: 'offer' | 'fire' | null; offers: Offer[];
  cleared: number; haul: Haul; bargains: BargainId[]; blessings: Map<BlessingId, number>; sips: number; candles: number; keep: number;
  bosses: DelveBoss[]; themes: ThemeId[]; beaten: DelveBoss[];
  still: { x: number; z: number; since: number };
  /** Steps to the player from everywhere in the room, kept until the player moves on. */
  flow: { x: number; z: number; map: Uint16Array } | null;
  /** The last ability that hit something, and whether the one before it was different. */
  habit: { id: AbilityId; cast: number; fresh: boolean } | null;
}
const groupOf = (p: Player) => `delve:${p.save.id}`;
const mine = (sim: GameSim, p: Player) => [...sim.enemies.values()].filter((e) => e.group === groupOf(p));
/** The player whose run an enemy belongs to. */
export const hunted = (sim: GameSim, e: Enemy) => (e.group?.startsWith('delve:') ? sim.players.get(e.group.slice(6)) ?? null : null);
export const sworn = (p: Player, id: BargainId) => !!p.run?.bargains.includes(id);
export const blessed = (p: Player, id: BlessingId) => p.run?.blessings.get(id) ?? 0;
const mark = (s: CharacterSave, id: MarkId) => s.delve.marks[id] ?? 0;
function shuffled<T>(l: readonly T[], rng: Rng): T[] { const out = [...l]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; }

/* ---------- Commands ---------- */
export function delveCommand(sim: GameSim, p: Player, cmd: Extract<Command, { c: 'delve' }>) {
  const run = p.run;
  if (cmd.do === 'enter') return void (atStair(sim, p) && enter(sim, p));
  if (cmd.do === 'leave') return void (run && end(sim, p, run.doors.some((d) => d.kind === 'out') ? 'out' : 'quit'));
  if (cmd.do === 'mark') {
    if (run || !Object.hasOwn(MARKS, cmd.id) || !atStair(sim, p)) return; const have = mark(p.save, cmd.id), cost = markCost(cmd.id, have); if (cost === null) return;
    if (p.save.delve.cinders < cost) return sim.notice(p, 'You do not have enough cinders.');
    p.save.delve.cinders -= cost; p.save.delve.marks[cmd.id] = have + 1; p.dirty = true; return sim.notice(p, `${MARKS[cmd.id].name}. The stair remembers.`, true);
  }
  if (cmd.do === 'choose') {
    const o = run?.offers[0]; if (!run || !o || run.fighting || dist2(p.x, p.z, run.room.heart.x, run.room.heart.z) > 6) return;
    if (cmd.pick === null) { if (o.of === 'blessing') return; } else {
      if (!Number.isInteger(cmd.pick) || cmd.pick < 0 || cmd.pick >= o.ids.length) return;
      if (o.of === 'blessing') { const id = o.ids[cmd.pick]; bless(sim, p, run, id); sim.notice(p, `${BLESSINGS[id].name} goes with you.`, true); }
      else { const id = o.ids[cmd.pick]; run.bargains.push(id); sim.notice(p, `Agreed. ${BARGAINS[id].risk}`, true); }
    }
    run.offers.shift(); if (!run.offers.length) run.altar = null; else sim.emit({ e: 'delve', what: 'offer' }, p.save.id);
    p.dirty = true;
  }
}
function bless(sim: GameSim, p: Player, run: Run, id: BlessingId) {
  run.blessings.set(id, (run.blessings.get(id) ?? 0) + 1); if (id === 'candle') run.candles++; if (id === 'lanternward') shield(sim, p, p.stats.maxHp * 0.2, 60);
}
function atStair(sim: GameSim, p: Player) { return dist2(p.x, p.z, STAIR.x, STAIR.z) <= 7 || (sim.notice(p, 'Stand at the stair first.'), false); }
export function delveInteract(sim: GameSim, p: Player, kind: 'stair' | 'door' | 'altar', id: string) {
  const run = p.run;
  if (kind === 'stair') { if (!run && atStair(sim, p)) sim.emit({ e: 'stair' }, p.save.id); return; }
  if (!run) return; if (run.fighting) return sim.notice(p, 'The doors are shut while anything here still stands.');
  if (kind === 'altar') {
    const { x, z } = run.room.heart; if (!run.altar || dist2(p.x, p.z, x, z) > 5) return;
    if (run.altar === 'offer') return sim.emit({ e: 'delve', what: 'offer' }, p.save.id);
    run.altar = null; run.sips++; sim.heal(p, p.stats.maxHp * (sworn(p, 'dry') ? 0.2 : 0.4)); p.save.mp = p.stats.maxMp; return sim.notice(p, 'You sit for a while. Somebody kept this fire going, and left you a flask.', true);
  }
  const i = Number(id), d = run.doors[i], at = doorPlaces(run.room, run.doors.length)[i]; if (!d || !at || dist2(p.x, p.z, at.x, at.z) > 5) return;
  if (run.offers[0]?.of === 'blessing') return sim.notice(p, 'Something is waiting for you in the middle of the room.');
  if (d.kind === 'out') return end(sim, p, 'out');
  if (d.kind === 'threshold') { run.floor++; run.step = 0; run.theme = run.themes[(run.floor - 1) % run.themes.length]; } else run.step++;
  open(sim, p, run, d);
}

/* ---------- Going in, moving on, coming back ---------- */
function enter(sim: GameSim, p: Player) {
  const s = p.save; if (p.run || p.dead) return;
  if (s.level < DELVE_LEVEL) return sim.notice(p, `The stair does not go anywhere for you yet. Come back at level ${DELVE_LEVEL}.`);
  if (sim.time < p.combatUntil || p.ward) return sim.notice(p, 'You cannot go down while you are fighting.');
  const seed = Math.floor(sim.rng() * 2 ** 31), rng = makeRng(seed ^ 0x5bd1e995), themes = shuffled(THEME_IDS, rng);
  s.delve.runs++;
  const run: Run = {
    slot: claimSlot(), seed, rng, n: -1, floor: 1, step: 0, kind: 'threshold', theme: themes[0], reward: null, mode: null, room: null!, fighting: false, until: 0, nextSpawn: 0, waves: [], marked: null, rises: [], doors: [], altar: null, offers: [],
    cleared: 0, haul: { gold: 0, runes: 0, cinders: 0, items: [] }, bargains: [], blessings: new Map(), sips: BASE_SIPS + mark(s, 'flask'), candles: 0, keep: KEEP_ON_FALL + mark(s, 'rope') * 0.1, bosses: shuffled(DELVE_BOSSES, rng), themes, beaten: [], still: { x: 0, z: 0, since: 0 }, flow: null, habit: null,
  };
  p.run = run; s.hp = p.stats.maxHp; s.mp = p.stats.maxMp; open(sim, p, run, { kind: 'threshold', reward: null });
}
/** Takes away what the last room left: enemies, fields, traps and half-finished spells. */
function sweep(sim: GameSim, p: Player) {
  for (const e of mine(sim, p)) { sim.ai.cancel(e); sim.enemies.delete(e.id); p.searched.delete(e.id); }
  for (const z of [...p.grounds, ...p.traps]) sim.emit({ e: 'zoneEnd', id: z.zone });
  dropDeep(sim, p); dropFinds(p); sim.blasts = sim.blasts.filter((b) => b.owner !== p.save.id); sim.bolts = sim.bolts.filter((b) => b.owner !== p.save.id);
  Object.assign(p, { grounds: [], traps: [], casting: null, target: null, autoAttack: false, dirty: true });
}
function open(sim: GameSim, p: Player, run: Run, d: Door) {
  sweep(sim, p); run.n++; run.kind = d.kind as RoomKind; run.reward = d.reward; run.room = delveRoom(run.seed, run.n, run.kind, run.slot);
  Object.assign(run, { mode: null, fighting: false, waves: [], marked: null, rises: [], doors: [], altar: null, offers: [], flow: null, habit: null });
  setRoomColliders(run.slot, roomColliders(run.room));
  sim.emit({ e: 'delve', what: 'room', slot: run.slot, seed: run.seed, n: run.n, floor: run.floor, kind: run.kind, theme: run.theme }, p.save.id);
  const { x, z, yaw } = run.room.start; sim.teleport(p, x, z); p.yaw = yaw; run.still = { x, z, since: sim.time };
  if (run.n && sworn(p, 'toll')) p.save.hp = Math.max(1, p.save.hp - p.stats.maxHp * 0.07);
  if (blessed(p, 'lanternward')) shield(sim, p, p.stats.maxHp * 0.2 * blessed(p, 'lanternward'), 60);
  if (run.kind === 'fight' || run.kind === 'elite' || run.kind === 'boss') return muster(sim, p, run);
  if (run.kind === 'threshold' && run.floor === 1) { if (mark(p.save, 'friend')) offer(p, run, 'blessing'); }
  else if (run.kind === 'rest') run.altar = 'fire'; else offer(p, run, 'bargain');
  run.doors = nextDoors(p, run);
}
/** Ends a run and brings the player back up. */
export function end(sim: GameSim, p: Player, how: RunEnd['how']) {
  const run = p.run!; sweep(sim, p); clearTimers(p); p.run = null; setRoomColliders(run.slot, null);
  const result = settle(p.save, run, how); refreshStats(p);
  p.dead = false; p.combatUntil = 0; p.absorb = 0; p.save.hp = Math.max(p.save.hp, Math.round(p.stats.maxHp * 0.6)); p.save.mp = Math.max(p.save.mp, Math.round(p.stats.maxMp * 0.6)); p.dirty = true;
  sim.emit({ e: 'delve', what: 'end', end: result }, p.save.id); sim.teleport(p, STAIR.out.x, STAIR.out.z); sim.emit({ e: 'respawn', target: p.save.id });
}
/** Writes what a run was worth into a save. Also used on copies, for whoever leaves the game down there. */
export function settle(s: CharacterSave, run: Run, how: RunEnd['how']): RunEnd {
  const out = how === 'out', keep = out ? 1 : run.keep, rng = makeRng(run.seed + 77), share = (n: number) => (out ? n : Math.round(n * keep)), result: RunEnd = { how, cleared: run.cleared, floor: run.floor, record: run.cleared > s.delve.best, gold: Math.floor(run.haul.gold * keep), cinders: run.haul.cinders, runes: [], items: [], extra: 0 };
  s.delve.best = Math.max(s.delve.best, run.cleared); s.delve.cinders += result.cinders; for (const b of run.beaten) if (!s.delve.bosses.includes(b)) s.delve.bosses.push(b);
  for (let i = share(run.haul.runes); i > 0; i--) { const left = missingRunes(s); if (!left.length) { result.extra += 40; continue; } const r = left[Math.floor(rng() * left.length)]; s.path.runes.push(r.id); result.runes.push(r.id); }
  for (const it of run.haul.items.slice(0, share(run.haul.items.length))) { const over = addItem({ save: s, dirty: false }, it.id, it.qty); if (over) result.extra += sellValue(it.id) * over; if (over < it.qty) result.items.push({ id: it.id, qty: it.qty - over }); }
  s.gold += result.gold + result.extra; return result;
}

/* ---------- Doors and offers ---------- */
function nextDoors(p: Player, run: Run): Door[] {
  if (run.kind === 'boss') return [{ kind: 'out', reward: null }, { kind: 'threshold', reward: null }];
  if (run.step >= ROOMS_PER_FLOOR) return [{ kind: 'boss', reward: null }];
  const { rng } = run, count = mark(p.save, 'nose') || rng() < 0.4 ? 3 : 2, doors: Door[] = [], rewards = shuffled<RewardId>(['blessing', 'gold', 'rune', 'relic', 'cinders', 'supplies'], rng);
  const pick = (id: RewardId) => { const at = rewards.indexOf(id); if (at >= 0) rewards.splice(at, 1); return id; };
  // The first door always offers a blessing, a bargain comes up early, and a fire before the boss.
  if (run.step === 0) doors.push({ kind: 'fight', reward: pick('blessing') });
  if (run.step === 1 && run.kind !== 'shrine') doors.push({ kind: 'shrine', reward: null });
  if (run.step === ROOMS_PER_FLOOR - 1 && run.kind !== 'rest') doors.push({ kind: 'rest', reward: null });
  while (doors.length < count) {
    const roll = rng(), hard = run.floor > 1 || run.step > 0;
    if (roll < 0.1 && hard && run.kind !== 'shrine' && !doors.some((d) => d.kind === 'shrine' || d.kind === 'rest')) doors.push({ kind: 'shrine', reward: null });
    else doors.push({ kind: roll < 0.35 && hard && !doors.some((d) => d.kind === 'elite') ? 'elite' : 'fight', reward: pick(doors.some((d) => d.reward === 'blessing') || rng() < 0.6 ? rewards[0] : rewards.includes('blessing') ? 'blessing' : rewards[0]) });
  }
  return shuffled(doors, rng);
}
function offer(p: Player, run: Run, of: Offer['of']) {
  if (of === 'bargain') { const ids = shuffled(BARGAIN_IDS.filter((id) => !run.bargains.includes(id)), run.rng).slice(0, 3); if (ids.length) run.offers.push({ of, ids }); }
  else { const ids = shuffled(BLESSING_IDS.filter((id) => (run.blessings.get(id) ?? 0) < BLESSINGS[id].max), run.rng).slice(0, 3 + mark(p.save, 'eye') + (run.bargains.includes('choir') ? 2 : 0)); if (ids.length) run.offers.push({ of, ids }); }
  if (run.offers.length) run.altar = 'offer';
}

/* ---------- Fights ---------- */
const levelOf = (p: Player, run: Run) => Math.max(1, Math.round(p.save.level - 1 + (p.save.level - DELVE_LEVEL) * 0.3 + (run.floor - 1) * 1.5 + run.cleared * 0.12));
const wants = (id: BargainId, type: EnemyType) => [id, type] as const;
const GUESTS = [wants('hunted', 'listener'), wants('choir', 'singer'), wants('phalanx', 'warden')];
/** Picks enemies for a wave until the budget is spent. */
function compose(p: Player, run: Run, budget: number, guests = true): EnemyType[] {
  const { rng } = run, out: EnemyType[] = [], young = p.save.spells.length < 3, pack = PACKS[Math.floor(rng() * PACKS.length)].filter((t) => t !== 'listener' || !young);
  if (guests) for (const [id, type] of GUESTS) if (run.bargains.includes(id)) out.push(type);
  // One of each kind that is hard to face at first; after that, whatever the pack is made of.
  for (const t of shuffled(pack, rng)) { if (budget <= 0.4) break; if (!out.includes(t) || FOE_COST[t]! < 1.5) { out.push(t); budget -= FOE_COST[t]!; } }
  const crowd = pack.filter((t) => FOE_COST[t]! < 1.5); while (budget > 0.6) { const rare = budget > 3 && rng() < 0.3 ? pack[Math.floor(rng() * pack.length)] : null, t = rare ?? crowd[Math.floor(rng() * crowd.length)]; out.push(t); budget -= FOE_COST[t]!; }
  if (guests && run.bargains.includes('crowded')) for (let i = 0; i < 2; i++) out.push(crowd[Math.floor(rng() * crowd.length)]);
  return out.slice(0, 12);
}
function muster(sim: GameSim, p: Player, run: Run) {
  const { rng } = run, budget = Math.min(10, 3.2 + run.cleared * 0.45); run.fighting = true; p.combatUntil = sim.time + 5;
  if (run.kind === 'boss') { const type = run.bosses[(run.floor - 1) % run.bosses.length], e = place(sim, p, run, type, run.room.heart); e.yaw = 0; return; }
  if (run.kind === 'elite') {
    run.mode = 'slay'; const list = compose(p, run, budget * 0.65), big = list.shift()!, e = place(sim, p, run, big, spot(p, run, 9)); e.prime = true; e.hp = e.maxHp = Math.round(e.maxHp * 3.2); e.damage *= 1.3; for (const t of list) place(sim, p, run, t, spot(p, run, 8)); return;
  }
  const roll = rng(); run.mode = run.cleared < 1 ? 'slay' : roll < 0.4 ? 'slay' : roll < 0.65 ? 'waves' : roll < 0.83 ? 'marked' : 'hold';
  if (run.mode === 'waves') { run.waves = [compose(p, run, budget * 0.6, false), compose(p, run, budget * 0.6)]; if (budget > 6) run.waves.push(compose(p, run, budget * 0.5, false)); wave(sim, p, run); return; }
  if (run.mode === 'hold') { run.until = sim.time + HOLD_SECONDS; run.nextSpawn = sim.time + 4; for (const t of compose(p, run, budget * 0.6)) place(sim, p, run, t, spot(p, run, 8)); return; }
  const list = compose(p, run, run.mode === 'marked' ? budget * 1.15 : budget), all = list.map((t) => place(sim, p, run, t, spot(p, run, 8)));
  if (run.mode === 'marked') { const far = all.sort((a, b) => dist2(b.x, b.z, p.x, p.z) - dist2(a.x, a.z, p.x, p.z))[0]; far.marked = true; far.hp = far.maxHp = Math.round(far.maxHp * 2); run.marked = far.id; }
}
function wave(sim: GameSim, p: Player, run: Run) { for (const t of run.waves.shift()!) place(sim, p, run, t, spot(p, run, 7)); }
/** Somewhere to stand that is not too close to the player. */
function spot(p: Player, run: Run, min: number) {
  const all = [...squares(run.room)]; let best = all[0], far = -1;
  for (let i = 0; i < 24; i++) { const c = all[Math.floor(run.rng() * all.length)], d = dist2(c.x, c.z, p.x, p.z); if (d >= min) return c; if (d > far) { far = d; best = c; } }
  return best;
}
function place(sim: GameSim, p: Player, run: Run, type: EnemyType, at: { x: number; z: number }, level = levelOf(p, run)) {
  const e = sim.summon(type, at.x, at.z, level, p.save.id, groupOf(p));
  // Down here they hit harder than above, and more so on every floor.
  const deeper = run.floor - 1; e.damage *= HARSH * (1 + deeper * 0.25); e.hp = e.maxHp = Math.round(e.maxHp * (1.1 + deeper * 0.15));
  if (sworn(p, 'thick')) e.hp = e.maxHp = Math.round(e.maxHp * 1.4); if (sworn(p, 'swift')) e.haste = 1.25;
  e.nextAttack = sim.time + 1.2 + sim.rng() * 0.6; p.dirty = true; return e;
}
const HARSH = 1.6;
const alive = (sim: GameSim, p: Player) => mine(sim, p).filter((e) => e.state !== 'dead');

export function stepRun(sim: GameSim, p: Player) {
  const run = p.run!, t = sim.time; if (p.dead) return;
  if (dist2(p.x, p.z, run.still.x, run.still.z) > 0.7) run.still = { x: p.x, z: p.z, since: t };
  if (!run.fighting) return; p.combatUntil = t + 1;
  for (const r of run.rises.filter((v) => v.at <= t)) { const e = place(sim, p, run, r.type, r, r.level); e.hp = Math.round(e.maxHp * 0.5); e.risen = true; }
  run.rises = run.rises.filter((v) => v.at > t);
  const up = alive(sim, p);
  if (sworn(p, 'restless') && t - run.still.since > 1.1 && up.length) { run.still.since = t + 0.9; sim.ai.hazard(up[0], { shape: 'circle', x: p.x, z: p.z, r: 2.4, yaw: 0, arc: 0, damage: up[0].damage * 1.4, school: 'arcane', visible: true, grim: true }, 0.9); }
  if (run.mode === 'marked') { if (!up.some((e) => e.id === run.marked)) clear(sim, p, run); return; }
  if (run.mode === 'hold') {
    if (t >= run.until) return clear(sim, p, run);
    if (t >= run.nextSpawn) { run.nextSpawn = t + 3.6; if (up.length < 5 + Math.min(4, run.cleared / 4)) place(sim, p, run, compose(p, run, 1, false)[0], spot(p, run, 8)); }
    return;
  }
  if (up.length || run.rises.length) return;
  if (run.waves.length) { wave(sim, p, run); sim.emit({ e: 'delve', what: 'wave', text: run.waves.length ? 'More of them' : 'The last of them' }, p.save.id); return; }
  clear(sim, p, run);
}
function clear(sim: GameSim, p: Player, run: Run) {
  run.fighting = false; run.cleared++; run.rises = []; run.waves = [];
  for (const e of alive(sim, p)) sim.killEnemy(e);
  if (!sworn(p, 'dry')) sim.heal(p, p.stats.maxHp * (run.kind === 'boss' ? 0.35 : 0.12)); if (blessed(p, 'marrow')) sim.heal(p, p.stats.maxHp * 0.08 * blessed(p, 'marrow'));
  const text: string[] = []; gather(p, run, 'cinders', 1 + run.floor);
  if (run.kind === 'boss') {
    const boss = run.bosses[(run.floor - 1) % run.bosses.length]; run.beaten.push(boss);
    text.push(reward(sim, p, run, 'gold', 3), trophy(p, run, boss), reward(sim, p, run, 'rune'), reward(sim, p, run, 'cinders', 2)); if (sworn(p, 'restless')) text.push(reward(sim, p, run, 'rune'), reward(sim, p, run, 'relic')); offer(p, run, 'blessing');
  } else { const times = run.kind === 'elite' ? (sworn(p, 'phalanx') ? 3 : 2) : 1; for (let i = 0; i < times; i++) { const got = reward(sim, p, run, run.reward!); if (got) text.push(got); } }
  if (sworn(p, 'hunted') && run.cleared % 3 === 0) text.push(reward(sim, p, run, 'relic'));
  run.doors = nextDoors(p, run); p.dirty = true;
  sim.emit({ e: 'delve', what: 'clear', kind: run.kind, reward: run.reward, text: [...new Set(text)].join(' · ') }, p.save.id);
}

/* ---------- What is found ---------- */
/** Adds gold or cinders, with everything that multiplies them. */
function gather(p: Player, run: Run, what: 'gold' | 'cinders', n: number) {
  const got = Math.round(n * (1 + blessed(p, 'magpie') * 0.4) * (what === 'gold' ? (sworn(p, 'thick') ? 2 : 1) * (sworn(p, 'dry') ? 1.5 : 1) : (sworn(p, 'swift') ? 1.75 : 1) * (sworn(p, 'rise') ? 2 : 1))); run.haul[what] += got; return got;
}
const carries = (p: Player, id: string) => Object.values(p.save.equipment).includes(id) || p.save.bag.some((s) => s?.id === id) || p.run!.haul.items.some((s) => s.id === id);
function trophy(p: Player, run: Run, boss: DelveBoss) { const id = TROPHIES[boss]; if (carries(p, id)) return relic(p, run); run.haul.items.unshift({ id, qty: 1 }); return ITEMS[id].name; }
function relic(p: Player, run: Run) { const left = RELICS.filter((id) => !carries(p, id)); if (!left.length) return `${gather(p, run, 'gold', 60)} gold`; const id = left[Math.floor(run.rng() * left.length)]; run.haul.items.push({ id, qty: 1 }); return ITEMS[id].name; }
function reward(sim: GameSim, p: Player, run: Run, id: RewardId, k = 1): string {
  switch (id) {
    case 'blessing': offer(p, run, 'blessing'); return 'A blessing waits in the middle of the room';
    case 'gold': return `${gather(p, run, 'gold', (14 + p.save.level * 3 + run.cleared * 3) * k)} gold`;
    case 'cinders': return `${gather(p, run, 'cinders', (7 + run.floor * 2) * k)} cinders`;
    case 'rune': { const n = sworn(p, 'volatile') ? 2 : 1; run.haul.runes += n; return n > 1 ? 'Two runes' : 'A rune'; }
    case 'relic': return relic(p, run);
    case 'supplies': run.sips += 2; addItem(p, 'health_potion', 2); sim.heal(p, p.stats.maxHp * 0.25); return 'Two potions, and leave to drink them';
  }
}

/* ---------- What bargains, blessings and marks change ---------- */
/** More damage for the player, as a sum that is added to everything else. */
export function delveBonus(sim: GameSim, p: Player, e: Enemy, tag: HitTag, via: AbilityId | undefined): number {
  const run = p.run; if (!run) return 0; const edge = sworn(p, 'toll') ? 2 : 1, b = (id: BlessingId) => run.blessings.get(id) ?? 0, direct = tag === 'ability' || tag === 'basic';
  let k = b('edge') * 0.15 * edge + mark(p.save, 'whet') * 0.06 + (sworn(p, 'glass') ? 0.3 : 0) + (sworn(p, 'dry') ? 0.2 : 0);
  if (b('corner') && p.save.hp < p.stats.maxHp * 0.4) k += 0.4 * b('corner');
  if (b('company')) k += 0.07 * b('company') * Math.min(5, [...enemiesWithin(sim, p.x, p.y, p.z, 7)].length);
  if (b('cruel') && (e.state === 'stunned' || sim.time < e.slowUntil || sim.time < e.rootUntil)) k += 0.3 * b('cruel');
  if (!direct) return k;
  if (b('opener') && e.hp >= e.maxHp) k += 0.7 * b('opener');
  if (b('behind') && behind(p, e)) k += 0.45 * b('behind');
  if (via) { const cast = p.cooldowns[via]?.t0 ?? 0, last = run.habit; if (!last || last.id !== via || last.cast !== cast) run.habit = { id: via, cast, fresh: !!last && last.id !== via }; if (b('habit') && run.habit!.fresh) k += 0.3 * b('habit'); }
  return k;
}
export const behind = (p: Player, e: Enemy) => Math.abs(angleDiff(e.yaw, Math.atan2(p.x - e.x, p.z - e.z))) > 1.9;
/** Share of a hit that still gets through. */
export const delveGuard = (p: Player) => (p.run ? 0.9 ** (blessed(p, 'skin') * (sworn(p, 'toll') ? 2 : 1)) * 0.95 ** mark(p.save, 'wick') * (sworn(p, 'glass') ? 1.35 : 1) : 1);
/** A critical hit leaps on. */
export function delveCrit(sim: GameSim, p: Player, e: Enemy, amount: number, tag: HitTag) {
  if (!blessed(p, 'forked') || (tag !== 'ability' && tag !== 'basic')) return; const o = [...enemiesWithin(sim, e.x, e.y, e.z, 9)].filter((v) => v !== e).sort((a, b) => dist2(e.x, e.z, a.x, a.z) - dist2(e.x, e.z, b.x, b.z))[0]; if (!o) return;
  sim.emit({ e: 'arc', from: [e.x, e.y + 1, e.z], to: [o.x, o.y + 1, o.z], school: 'storm' }); damageEnemy(sim, p, o, amount * 0.5 * blessed(p, 'forked'), false, 'storm', 'proc');
}
export function secondCandle(sim: GameSim, p: Player): boolean {
  const run = p.run; if (!run?.candles) return false; run.candles--; p.save.hp = 0; sim.heal(p, p.stats.maxHp * 0.4, true); sim.notice(p, 'The first candle goes out. You light the second.', true); return true;
}
export function delveDodge(sim: GameSim, p: Player) {
  const k = blessed(p, 'rimestep'); if (!k) return; sim.emit({ e: 'impact', x: p.x, z: p.z, r: 4, school: 'frost' });
  for (const e of [...enemiesWithin(sim, p.x, p.y, p.z, 4)]) { damageEnemy(sim, p, e, powerHit(p, 0.55 * k), false, 'frost', 'proc'); sim.ai.slow(e, 0.45, 3); }
}
/** An enemy of a run has fallen. */
export function delveFelled(sim: GameSim, p: Player, e: Enemy) {
  const run = p.run; if (!run) return; const boss = !!sim.def(e).boss; p.dirty = true; gather(p, run, 'gold', (sim.def(e).gold[0] + sim.rng() * (sim.def(e).gold[1] - sim.def(e).gold[0])) * (e.prime ? 5 : 1)); if (e.prime) gather(p, run, 'cinders', 3);
  if (!run.fighting) return;
  if (blessed(p, 'thirst')) sim.mend(p, p.stats.maxHp * 0.04 * blessed(p, 'thirst')); if (blessed(p, 'well')) p.save.mp = Math.min(p.stats.maxMp, p.save.mp + p.stats.maxMp * 0.1);
  if (blessed(p, 'echo')) { sim.emit({ e: 'impact', x: e.x, z: e.z, r: 4.5, school: 'holy' }); burst(sim, p, e, 4.5, powerHit(p, 0.7 * blessed(p, 'echo')), 'holy'); }
  if (boss) return;
  if (sworn(p, 'volatile')) sim.ai.hazard(e, { shape: 'circle', x: e.x, z: e.z, r: 3.4, yaw: 0, arc: 0, damage: e.damage * 1.5, school: 'fire', visible: true, grim: true }, 1);
  if (sworn(p, 'rise') && !e.risen && !e.prime && !e.marked && sim.rng() < 1 / 3) run.rises.push({ type: e.type, x: e.x, z: e.z, level: e.level, at: sim.time + 1.8 });
}
/** Runes found in fights go into the haul. */
export function delveRune(p: Player) { if (!p.run) return false; p.run.haul.runes += sworn(p, 'volatile') ? 2 : 1; return true; }

/* ---------- Finding the way ---------- */
/** Where an enemy should walk to reach the player round corners. */
export function wayTo(p: Player, e: Enemy): { x: number; z: number } {
  const run = p.run; if (!run) return p; // Only looked at again after a real step, or two ways of the same length would take turns.
  if (!run.flow || dist2(run.flow.x, run.flow.z, p.x, p.z) > 0.8) run.flow = { x: p.x, z: p.z, map: flowTo(run.room, p.x, p.z) };
  const w = follow(run.room, run.flow.map, e.x, e.z); if (!w) return p;
  // Always aims past the point, so that two of them never stop on either side of it and wait for each other.
  const d = dist2(w.x, w.z, e.x, e.z), k = d > 0.01 && d < 1.5 ? 1.5 / d : 1; return { x: e.x + (w.x - e.x) * k, z: e.z + (w.z - e.z) * k };
}
export const mayStand = (p: Player, x: number, z: number) => !!p.run && onFloor(p.run.room, x, z);

/* ---------- What the player sees ---------- */
export function runView(sim: GameSim, p: Player): RunView | null {
  const r = p.run; if (!r) return null; const left = r.fighting ? alive(sim, p).length + r.rises.length : 0;
  return { slot: r.slot, seed: r.seed, n: r.n, floor: r.floor, kind: r.kind, theme: r.theme, reward: r.reward, mode: r.mode, fighting: r.fighting, left, until: r.mode === 'hold' ? r.until : 0, doors: r.doors, altar: r.altar, offer: r.offers[0] ?? null, cleared: r.cleared, haul: structuredClone(r.haul), bargains: [...r.bargains], blessings: [...r.blessings], sips: r.sips, keep: clamp(r.keep, 0, 1) };
}
export const bossOf = (type: EnemyType): type is DelveBoss => !!ENEMIES[type].boss && Object.hasOwn(TROPHIES, type);
