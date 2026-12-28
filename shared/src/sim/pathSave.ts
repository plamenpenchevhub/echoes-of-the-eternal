import { ABILITIES, CLASS_ABILITIES, rankMultiplier, type AbilityDef, type AbilityId } from '../data/abilities';
import { CURSES, curseDepth, MARKUP, MOON, type CurseId } from '../data/curses';
import { ECHO_SOURCES, echoRank, ECHOES, PASSIVE_SLOT_LEVELS, POWER_SLOT_LEVELS, type EchoSource, type PassiveId } from '../data/echoes';
import { FATE_IDS, type FateId, type Verdict } from '../data/fates';
import { FAVOUR_MAX, favourRank, GOD_IDS, GODS, OATH_LEVELS, type GodId } from '../data/gods';
import { DISCIPLINE_IDS, growthNeed, GROWTH_CAP, growthRank, MASTERY_RANK, type Discipline } from '../data/growth';
import { buyValue } from '../data/items';
import { POWERS, type PowerDef } from '../data/powers';
import { RACES } from '../data/races';
import { NPC_BY_ID } from '../data/npcs';
import { CALLINGS } from '../data/spellbook';
import { RUNES, runesFor, type RuneDef, type RuneId } from '../data/runes';
import { findPower } from './findSave';
import type { CharacterSave } from './types';

/** Everything about a character that comes from choices and deeds rather than level. */
export interface PathSave {
  /** Runes found, and the one set in each ability. */
  runes: RuneId[]; sockets: Partial<Record<AbilityId, RuneId>>;
  /** Kills that count towards echoes. */
  foes: Partial<Record<EchoSource, number>>;
  /** Echoes in use: two powers and three passives. */
  powers: (EchoSource | null)[]; passives: (EchoSource | null)[];
  favour: Partial<Record<GodId, number>>;
  /** Gods sworn to. The first one grants the miracle. */
  oaths: GodId[];
  growth: Partial<Record<Discipline, number>>;
  curse: { id: CurseId; kills: number } | null;
  fates: Partial<Record<FateId, 'pending' | Verdict>>;
  /** How many times the Hollow King has been called back and beaten. */
  depth: number;
}
export const newPath = (): PathSave => ({ runes: [], sockets: {}, foes: {}, powers: [null, null], passives: [null, null, null], favour: {}, oaths: [], growth: {}, curse: null, fates: {}, depth: 0 });

/** Runes the class can still find. Those for abilities it already has come first. */
export function missingRunes(s: Pick<CharacterSave, 'cls' | 'spells'>, owned: RuneId[] = (s as CharacterSave).path.runes): RuneDef[] {
  const all = CLASS_ABILITIES[s.cls].map((a) => ({ a, left: runesFor(a.id).filter((r) => !owned.includes(r.id)) })), open = all.filter((x) => s.spells.includes(x.a.id)).flatMap((x) => x.left);
  return open.length ? open : all.flatMap((x) => x.left);
}

/** Characters from before this system get what their story so far would have given them. */
function catchUp(s: CharacterSave): PathSave {
  const p = newPath(), done = (q: keyof CharacterSave['quests']) => s.quests[q]?.status === 'done' || s.quests[q]?.status === 'ready';
  if (done('q2')) p.foes.wolf = 5; if (done('q3')) p.foes.bandit = 5; if (done('q4')) p.foes.skeleton = 5;
  if (done('q5')) { p.foes.guardian = 1; p.fates.guardian = 'pending'; }
  if (done('q6')) for (const c of ['greymaw', 'varrik', 'choirmaster'] as const) { p.foes[c] = 1; p.fates[c] = 'pending'; }
  if (done('q8')) { p.foes.king = 1; p.fates.king = 'pending'; }
  const finds = (['q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'] as const).filter(done).length + Object.keys(s.chests).length;
  // One for each ability first, then the rest.
  for (let i = 0; i < finds; i++) { const left = missingRunes(s, p.runes); if (!left.length) break; const count = (r: RuneDef) => p.runes.filter((o) => RUNES[o].ability === r.ability).length; p.runes.push([...left].sort((a, b) => count(a) - count(b))[0].id); }
  return p;
}

const whole = (v: unknown, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(0, v)) : 0);
/** Repairs the path of a loaded save, or builds one for an older save. */
export function sanitizePath(raw: unknown, s: CharacterSave): PathSave {
  if (!raw || typeof raw !== 'object') return catchUp(s);
  const r = raw as Partial<PathSave>, p = newPath();
  if (Array.isArray(r.runes)) p.runes = [...new Set(r.runes)].filter((id) => typeof id === 'string' && Object.hasOwn(RUNES, id) && ABILITIES[RUNES[id].ability].cls === s.cls);
  for (const a of CLASS_ABILITIES[s.cls]) { const id = r.sockets?.[a.id]; if (id && p.runes.includes(id) && RUNES[id].ability === a.id) p.sockets[a.id] = id; }
  for (const k of ECHO_SOURCES) { const n = Math.floor(whole(r.foes?.[k], 1e6)); if (n) p.foes[k] = n; }
  const wear = (list: unknown, levels: readonly number[]) => { const seen = new Set<string>(); return levels.map((lv, i) => { const id = Array.isArray(list) ? list[i] : null; if (typeof id !== 'string' || !Object.hasOwn(ECHOES, id) || seen.has(id) || s.level < lv || !echoRank(id as EchoSource, p.foes[id as EchoSource] ?? 0)) return null; seen.add(id); return id as EchoSource; }); };
  p.powers = wear(r.powers, POWER_SLOT_LEVELS); p.passives = wear(r.passives, PASSIVE_SLOT_LEVELS);
  for (const g of GOD_IDS) { const n = whole(r.favour?.[g], FAVOUR_MAX); if (n) p.favour[g] = n; }
  if (Array.isArray(r.oaths)) p.oaths = [...new Set(r.oaths)].filter((g) => GOD_IDS.includes(g)).slice(0, OATH_LEVELS.filter((l) => s.level >= l).length);
  for (const d of DISCIPLINE_IDS) { const n = whole(r.growth?.[d], growthNeed(d, GROWTH_CAP)); if (n) p.growth[d] = n; }
  if (r.curse && typeof r.curse.id === 'string' && Object.hasOwn(CURSES, r.curse.id)) p.curse = { id: r.curse.id, kills: Math.floor(whole(r.curse.kills, 1e6)) };
  for (const f of FATE_IDS) { const v = r.fates?.[f]; if (v === 'pending' || v === 'mercy' || v === 'power') p.fates[f] = v; }
  p.depth = Math.floor(whole(r.depth, 999));
  return p;
}

/* ---------- Questions the rules and the interface both ask ---------- */
export const knows = (s: CharacterSave, id: AbilityId) => s.spells.includes(id);
/** Who teaches a spell. */
export const teacherOf = (id: AbilityId) => NPC_BY_ID[ABILITIES[id].kind === 'ultimate' ? 'ysolde' : CALLINGS[ABILITIES[id].cls].teacher].name;
export const rankOf = (s: CharacterSave, d: Discipline) => growthRank(d, s.path.growth[d] ?? 0);
export const mastered = (s: CharacterSave, d: Discipline) => rankOf(s, d) >= MASTERY_RANK;
export const echoRankOf = (s: CharacterSave, e: EchoSource) => echoRank(e, s.path.foes[e] ?? 0);
/** Strength of a passive echo in use, as written in its text. 0 when it is not in use. */
export function passive(s: CharacterSave, id: PassiveId): number { for (const e of s.path.passives) if (e && ECHOES[e].passive.id === id) return ECHOES[e].passive.at[Math.max(1, echoRankOf(s, e)) - 1]; return 0; }
/** 0 when not sworn, else how many of the god's gifts are open. */
export const devotion = (s: CharacterSave, g: GodId): 0 | 1 | 2 | 3 => (s.path.oaths.includes(g) ? favourRank(s.path.favour[g] ?? 0) : 0);
export const fate = (s: CharacterSave, f: FateId, v: Verdict) => s.path.fates[f] === v;
export const cursed = (s: CharacterSave, id: CurseId): 0 | 1 | 2 | 3 => (s.path.curse?.id === id ? curseDepth(s.path.curse.kills) : 0);
export const oathPlaces = (level: number) => OATH_LEVELS.filter((l) => level >= l).length;
export const pendingFates = (s: CharacterSave) => FATE_IDS.filter((f) => s.path.fates[f] === 'pending');
export const priceFor = (s: CharacterSave, item: string) => Math.ceil(buyValue(item) * (s.path.curse ? MARKUP : 1));

export const POWER_KEYS = ['Z', 'X', 'V', 'G', '8', '9'] as const;
/** The extra buttons: two echoes, the first god's miracle, the curse, and the two gifts of birth. */
export function powerSlots(s: CharacterSave): (PowerDef | null)[] {
  const patron = s.path.oaths[0], echo = (i: number) => (s.path.powers[i] ? POWERS[ECHOES[s.path.powers[i]!].power] : null);
  return [echo(0), echo(1), patron && devotion(s, patron) >= 2 ? POWERS[GODS[patron].miracle] : null, s.path.curse ? POWERS[CURSES[s.path.curse.id].power] : null, ...RACES[s.race].abilities.map((id) => POWERS[id])];
}

/** As long as it takes, in seconds, and how many come to a lamp. */
export const FOR_GOOD = 1e6, LAMP_WRAITHS = 5;
export interface Tuned extends AbilityDef { rune: RuneDef | null; /** Paid in health instead of mana. */ blood: number }
/** An ability as this character has it: rank, rune, talents and echoes included. */
export function tune(s: CharacterSave, id: AbilityId): Tuned {
  const d = ABILITIES[id], socket = s.path.sockets[id], rune = socket ? RUNES[socket] : null, a: Tuned = { ...d, ...rune?.set, rune, blood: 0 }, k = rankMultiplier(s.ranks[id] ?? 1) * (rune?.k ?? 1);
  a.base *= k; a.coef *= k; a.weapon *= k; if (a.dot) a.dot = { base: a.dot.base * k, coef: a.dot.coef * k };
  if (id === 'arcane_shield' && Object.values(s.talents).includes('mirrorglass')) a.mana = 0;
  const has = (t: string) => Object.values(s.talents).includes(t as never), stronger = (n: number) => { a.base *= n; a.coef *= n; a.weapon *= n; };
  switch (id) {
    case 'sanguine_bolt': if (has('rich_blood')) a.gain += 6; break;
    case 'crippling_cut': if (has('cold_trail')) { a.mana = 0; a.dot = { base: a.dot!.base * 1.4, coef: a.dot!.coef * 1.4 }; } break;
    case 'veil_of_shadows': if (has('long_night')) a.duration += 1.5; break;
    case 'thornbind': if (has('deep_roots')) a.power += 1.5; break;
    case 'natures_embrace': if (has('spring_flood')) stronger(1.5); break;
    case 'spirit_companion': if (has('pack_leader')) stronger(1.5); break;
    case 'wraithcall': if (has('third_voice')) a.power += 1; if (has('lantern_bearer')) stronger(1.35); break;
    case 'army_of_the_forgotten': if (has('lantern_bearer')) stronger(1.35); break;
    case 'spirit_ward': if (has('kept_promise')) stronger(1.5); break;
  }
  // What some rare finds ask for, or give.
  if (id === 'veil_of_shadows' && findPower(s, 'held_breath')) a.cooldown *= 2; if (id === 'crippling_cut' && findPower(s, 'same_place')) a.power = 0; if (id === 'blood_pact') a.power = Math.max(a.power, findPower(s, 'house_wager') / 100); if (id === 'spirit_ward' && findPower(s, 'kept_breath')) a.duration = 4;
  if (id === 'wraithcall') { const one = findPower(s, 'short_list'), lamp = findPower(s, 'lamp_left_on'); if (one || lamp) { a.duration = FOR_GOOD; a.power = one ? 1 : LAMP_WRAITHS; } }
  a.mana = Math.round(a.mana * (1 - passive(s, 'never_let_go') / 100));
  const red = findPower(s, 'red_index'), hours = findPower(s, 'thief_of_hours');
  if (red) { a.castTime = 0; a.blood = Math.round((a.mana * red) / 100); a.mana = 0; } if (hours) a.cooldown = Math.round(a.cooldown * (10 + hours / 10)) / 10;
  return a;
}

/** Multipliers on the character sheet that come from the path. */
export function pathStats(s: CharacterSave) {
  return {
    hp: (1 + rankOf(s, 'endurance') * 0.01) * (1 + passive(s, 'moonhide') / 100) * (fate(s, 'guardian', 'power') ? 1.1 : 1) * (fate(s, 'king', 'power') ? 0.9 : 1),
    mp: cursed(s, 'moon') ? 1 - MOON.mana : 1,
    crit: (devotion(s, 'perun') ? 0.04 : 0) + (cursed(s, 'moon') ? 0.06 : 0),
    speed: (1 + rankOf(s, 'swiftness') * 0.006) * (1 + passive(s, 'pack_sense') / 100),
  };
}
