import { ABILITIES, ARTS, CLASS_ABILITIES, DEEP_SPELLS, ULTIMATES, type AbilityId } from '../data/abilities';
import { BAG_SIZE, itemAt, ITEMS, SLOTS } from '../data/items';
import { resourceOf } from '../data/resources';
import { CLASSES, ELF_CRIT, LEVEL_CAP, RACES, xpToNext, type ClassId, type RaceId } from '../data/progression';
import { QUESTS, taughtBy, type QuestId } from '../data/quests';
import { WARDS } from '../data/enemies';
import { MEMORIES, PLACE_BY_ID, WAYSTONE_BY_ID, type PlaceId } from '../data/places';
import { newDelve, sanitizeDelve } from '../data/delve';
import { SPOT_IDS } from '../data/spots';
import { TALENTS, TALENT_TIERS } from '../data/talents';
import { heightAt } from '../world/terrain';
import { homeOf, inHome, inHomeBounds, isFar } from '../world/homeland';
import { newFinds, sanitizeFinds } from './findSave';
import { newPath, pathStats, sanitizePath } from './pathSave';
import type { Appearance, CharacterSave, CharacterSummary, Stats } from './types';

/** One skill point for every level, and those that quests hand out. */
const MOST_POINTS = LEVEL_CAP + Object.values(QUESTS).reduce((n, q) => n + (q.rewards.points ?? 0), 0);
export const START_POS = { x: 3, z: 26, yaw: 0 };
export const NAME_PATTERN = /^[A-Za-z][A-Za-z' -]{1,14}[A-Za-z]$/;

export function createCharacter(id: string, name: string, cls: ClassId, appearance: Appearance, race: RaceId = 'human'): CharacterSave {
  const def = CLASSES[cls];
  const bag: CharacterSave['bag'] = Array(BAG_SIZE).fill(null);
  def.starting.bag.forEach(([item, qty], i) => (bag[i] = { id: item, qty }));
  const save: CharacterSave = {
    version: 1, id, name, race, cls, appearance, level: 1, xp: 0, gold: 0, skillPoints: 0, hp: 1, mp: 1, spells: CLASS_ABILITIES[cls].filter((a) => a.unlock <= 1).map((a) => a.id), ranks: {},
    bag, equipment: { ...def.starting.equipment, [ITEMS[RACES[race].heirloom].slot!]: RACES[race].heirloom }, quests: { q1: { status: 'active', progress: QUESTS.q1.objectives.map(() => 0) } },
    chests: {}, crates: [], wards: [], places: ['village'], stones: ['village'], memories: [], found: [], talents: {}, path: newPath(), delve: newDelve(), finds: newFinds(), pos: { x: START_POS.x, y: heightAt(START_POS.x, START_POS.z), z: START_POS.z, yaw: START_POS.yaw }, playedSeconds: 0, updatedAt: Date.now(),
  };
  const s = computeStats(save);
  save.hp = s.maxHp; save.mp = Math.round(s.maxMp * resourceOf(cls).rest);
  return save;
}

export function computeStats(save: CharacterSave): Stats {
  const def = CLASSES[save.cls], n = save.level - 1, born = RACES[save.race].bonus, talents = Object.values(save.talents);
  let str = def.base.str + (born.str ?? 0) + def.perLevel.str * n, int = def.base.int + (born.int ?? 0) + def.perLevel.int * n;
  let sta = def.base.sta + (born.sta ?? 0) + def.perLevel.sta * n, armor = def.base.armor + (born.armor ?? 0) + def.perLevel.armor * n, weapon = 0;
  for (const slot of SLOTS) {
    const it = save.equipment[slot] ? itemAt(save.equipment[slot]!, save.level) : null;
    if (!it) continue;
    str += it.str ?? 0; int += it.int ?? 0; sta += it.sta ?? 0; armor += it.armor ?? 0; weapon += it.weapon ?? 0;
  }
  const path = pathStats(save);
  str = Math.round(str); int = Math.round(int); sta = Math.round(sta); armor = Math.round(armor);
  return { str, int, sta, armor, weapon, maxHp: Math.round((40 + sta * 6) * (talents.includes('iron_blood') ? 1.12 : 1) * path.hp), maxMp: Math.round((resourceOf(save.cls).max ?? 40 + int * 5) * path.mp), power: def.primary === 'str' ? str : int, crit: (talents.includes('keen_edge') ? 0.12 : 0.06) + (str + int) * 0.0008 + path.crit + (save.race === 'elf' ? ELF_CRIT : 0), speed: path.speed };
}

export const summarize = (s: CharacterSave): CharacterSummary => ({ id: s.id, name: s.name, race: s.race, cls: s.cls, level: s.level, appearance: s.appearance, equipment: s.equipment, updatedAt: s.updatedAt });

const num = (v: unknown, lo: number, hi: number, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);

/** Repairs a save read from disk or localStorage. Returns null when it is beyond saving. */
export function sanitizeSave(raw: unknown): CharacterSave | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<CharacterSave>;
  if (typeof r.id !== 'string' || typeof r.name !== 'string' || typeof r.cls !== 'string' || !Object.hasOwn(CLASSES, r.cls)) return null;
  const base = createCharacter(r.id, r.name.slice(0, 16), r.cls, { skin: num(r.appearance?.skin, 0, 9, 0) | 0, hair: num(r.appearance?.hair, 0, 9, 0) | 0, hairStyle: num(r.appearance?.hairStyle, 0, 9, 0) | 0, female: r.appearance?.female === true }, typeof r.race === 'string' && Object.hasOwn(RACES, r.race) ? r.race : 'human');
  const level = num(r.level, 1, LEVEL_CAP, 1) | 0;
  const bag: CharacterSave['bag'] = Array(BAG_SIZE).fill(null);
  if (Array.isArray(r.bag)) r.bag.slice(0, BAG_SIZE).forEach((s, i) => { if (s && ITEMS[s.id]) bag[i] = { id: s.id, qty: num(s.qty, 1, ITEMS[s.id].stack, 1) | 0 }; });
  const equipment: CharacterSave['equipment'] = {};
  for (const slot of SLOTS) { const id = r.equipment?.[slot]; if (id && ITEMS[id]?.slot === slot) equipment[slot] = id; }
  const quests: CharacterSave['quests'] = {};
  for (const id of Object.keys(QUESTS) as QuestId[]) {
    const q = r.quests?.[id];
    if (q && ['active', 'ready', 'done'].includes(q.status)) quests[id] = { status: q.status, progress: QUESTS[id].objectives.map((o, i) => num(q.progress?.[i], 0, o.count, 0)), ...(q.choice === 0 || q.choice === 1 ? { choice: q.choice } : {}) };
  }
  // Quests added to the middle of the story later count as done for whoever is already past them.
  const past = (id: QuestId) => QUESTS[id].requires?.forEach((r) => { if (quests[r]?.status !== 'done') quests[r] = { status: 'done', progress: QUESTS[r].objectives.map((o) => o.count) }; past(r); });
  for (const id of Object.keys(quests) as QuestId[]) past(id);
  // Whoever has not left home yet has not met Eldoria's first quest either.
  const home = typeof r.pos?.x === 'number' && typeof r.pos.z === 'number' && inHome(r.pos.x) && inHomeBounds(r.pos.x, r.pos.z) && homeOf(r.pos.x) === base.race, far = typeof r.pos?.x === 'number' && typeof r.pos.z === 'number' && inHomeBounds(r.pos.x, r.pos.z) && isFar(homeOf(r.pos.x));
  if (!quests.q1 && !(home && Object.keys(quests).length)) quests.q1 = base.quests.q1;
  const ranks: CharacterSave['ranks'] = {};
  for (const id of Object.keys(ABILITIES) as AbilityId[]) if (r.ranks?.[id]) ranks[id] = num(r.ranks[id], 1, 5, 1) | 0;
  // Before spells were taught by the story, they came with levels. Nobody loses one.
  const spells = CLASS_ABILITIES[r.cls].filter((a) => (Array.isArray(r.spells) ? a.unlock <= 1 || r.spells.includes(a.id) : a.unlock <= level)).map((a) => a.id);
  if (Array.isArray(r.spells)) for (const a of [...DEEP_SPELLS[r.cls], ULTIMATES[r.cls], ...ARTS[r.cls]]) if (r.spells.includes(a.id)) spells.push(a.id);
  // A lesson that has begun always comes with its spell.
  for (const id of Object.keys(quests) as QuestId[]) { const a = QUESTS[id].lends; if (a && QUESTS[id].cls === r.cls && !spells.includes(a)) spells.push(a); }
  // So does everything that a finished quest teaches, also when the lesson was added later.
  for (const id of Object.keys(quests) as QuestId[]) { const q = QUESTS[id], a = quests[id]!.status === 'done' && (!q.cls || q.cls === r.cls) ? taughtBy(q, r.cls) : undefined; if (a && !spells.includes(a)) spells.push(a); }
  const chests: CharacterSave['chests'] = {};
  for (const [k, v] of Object.entries(r.chests ?? {})) if (Array.isArray(v)) chests[k] = v.filter((s) => s && ITEMS[s.id]).map((s) => ({ id: s.id, qty: num(s.qty, 1, 20, 1) | 0 }));
  const talents: CharacterSave['talents'] = {};
  for (const tier of TALENT_TIERS) { const id = r.talents?.[tier]; if (typeof id === 'string' && Object.hasOwn(TALENTS, id) && level >= tier) { const t = TALENTS[id]; if (t.tier === tier && (!t.cls || t.cls === r.cls)) talents[tier] = id; } }
  const out: CharacterSave = {
    ...base, level, xp: num(r.xp, 0, Math.max(0, xpToNext(level) - 1), 0) | 0, gold: num(r.gold, 0, 1e7, 0) | 0, skillPoints: num(r.skillPoints, 0, MOST_POINTS, 0) | 0,
    spells, ranks, bag, equipment, quests, chests, talents, wards: Array.isArray(r.wards) ? [...new Set(r.wards)].filter((n) => Number.isInteger(n) && n >= 0 && n < WARDS.length) : [], crates: Array.isArray(r.crates) ? r.crates.filter((n) => Number.isInteger(n)) : [],
    found: Array.isArray(r.found) ? SPOT_IDS.filter((id) => r.found!.includes(id)) : [],
    pos: { x: home || far ? r.pos!.x : num(r.pos?.x, -190, 190, base.pos.x), y: num(r.pos?.y, -10, 90, base.pos.y), z: num(r.pos?.z, -190, 190, base.pos.z), yaw: num(r.pos?.yaw, -10, 10, 0) },
    playedSeconds: num(r.playedSeconds, 0, 1e9, 0), updatedAt: num(r.updatedAt, 0, 1e15, Date.now()),
  };
  const known = (list: unknown, of: object): PlaceId[] => [...new Set<PlaceId>(['village', ...(Array.isArray(list) ? list.filter((v) => typeof v === 'string' && Object.hasOwn(of, v)) : [])])];
  out.places = known(r.places, PLACE_BY_ID); if (!quests.q1) out.places = out.places.filter((v) => v !== 'village' || r.places?.includes('village')); out.stones = known(r.stones, WAYSTONE_BY_ID); out.memories = Array.isArray(r.memories) ? MEMORIES.map((m) => m.id).filter((id) => r.memories!.includes(id)) : [];
  out.path = sanitizePath(r.path, out); out.delve = sanitizeDelve(r.delve); out.finds = sanitizeFinds(r.finds, out);
  const s = computeStats(out);
  out.hp = num(r.hp, 0, s.maxHp, s.maxHp); out.mp = num(r.mp, 0, s.maxMp, s.maxMp);
  return out;
}
