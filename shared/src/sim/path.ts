import { ABILITIES, type School } from '../data/abilities';
import { CLASS_TRAITS } from '../data/progression';
import { resourceOf } from '../data/resources';
import { BLOOD, CURE_COST, CURSE_LEVEL, CURSES, curseDepth, MOON, type CurseId } from '../data/curses';
import { ECHOES, PASSIVE_SLOT_LEVELS, POWER_SLOT_LEVELS, type EchoSource } from '../data/echoes';
import { FATES } from '../data/fates';
import { FAVOUR_MAX, favourRank, GODS, OATH_STONES, RING, type GodId } from '../data/gods';
import { GROWTH_CAP, growthNeed, growthRank, type Discipline } from '../data/growth';
import { carveCost, RUNES, type RuneId } from '../data/runes';
import { POWERS, type RacialId } from '../data/powers';
import { dist2, isNight } from '../math';
import { insideCrypt } from '../world/terrain';
import { burst, damageEnemy, enemiesWithin, GRACE_SPEED, launchRaw, powerHit } from './combat';
import { refreshStats } from './inventory';
import { cursed, devotion, echoRankOf, fate, mastered, missingRunes, oathPlaces, passive, rankOf, tune } from './pathSave';
import { duelHurt } from './duels';
import { lordHurt } from './lords';
import { stepCraft, strikeBack } from './craft';
import { deepBoons, newDeep, RING_GUARD } from './deep';
import { farCrit, findBoons, findDodge, findFelled, findHit, findHurt } from './finds';
import { blessed, delveDodge, delveRune } from './delve';
import type { Boon, Command, Enemy, HitTag, Player } from './types';
import type { GameSim } from './GameSim';

/* ---------- Timers and counters ---------- */
export const on = (sim: GameSim, p: Player, key: string) => (p.until[key] ?? 0) > sim.time;
export const begin = (sim: GameSim, p: Player, key: string, seconds: number) => { p.until[key] = sim.time + seconds; p.dirty = true; };
/** True at most once every `seconds`. */
const once = (sim: GameSim, p: Player, key: string, seconds: number) => !on(sim, p, key) && (begin(sim, p, key, seconds), true);
const stacks = (sim: GameSim, p: Player, key: string) => { const s = p.stacks[key]; return s && s.until > sim.time ? s.n : 0; };
const stack = (sim: GameSim, p: Player, key: string, max: number, seconds: number) => { p.stacks[key] = { n: Math.min(max, stacks(sim, p, key) + 1), until: sim.time + seconds }; p.dirty = true; };
/** Heals `total` evenly over some seconds. */
export const healOver = (sim: GameSim, p: Player, key: string, total: number, seconds: number) => { p.stacks[`hot:${key}`] = { n: total / seconds, until: sim.time + seconds }; p.dirty = true; };
/** Timers that outlast death, so dying does not refresh them. */
const LASTING = ['hel', 'oldOath', 'heart'];
export function clearTimers(p: Player) { p.deep = newDeep(); p.until = Object.fromEntries(LASTING.filter((k) => p.until[k]).map((k) => [k, p.until[k]])); p.stacks = {}; }
export const socketed = (p: Player, rune: string) => p.save.path.sockets[RUNES[rune].ability] === rune;
export const dark = (sim: GameSim, p: Player) => isNight(sim.time) || insideCrypt(p.x, p.y, p.z);
/** Nothing can hurt or see the player. */
export const immune = (sim: GameSim, p: Player) => on(sim, p, 'mist') || on(sim, p, 'veil');
export const speedOf = (sim: GameSim, p: Player) => p.stats.speed * (sim.time < p.graceUntil ? GRACE_SPEED : 1) * (on(sim, p, 'beast') ? 1.3 : 1) * (on(sim, p, 'mist') ? 1.4 : 1) * (on(sim, p, 'shell') && p.absorb > 0 && socketed(p, 'featherward') ? 1.3 : 1) * (1 + blessed(p, 'swiftness') * 0.12) * (on(sim, p, 'grace') ? 1.3 : 1) * (on(sim, p, 'surge') ? 1.15 : 1) * (on(sim, p, 'instinct') ? 1.2 : 1);
export const shield = (sim: GameSim, p: Player, amount: number, seconds: number) => { p.absorb = Math.min(p.stats.maxHp * 0.8, (sim.time < p.absorbUntil ? p.absorb : 0) + amount); p.absorbUntil = Math.max(p.absorbUntil, sim.time + seconds); p.dirty = true; };
const hindered = (sim: GameSim, e: Enemy) => e.state === 'stunned' || sim.time < e.slowUntil || sim.time < e.rootUntil;

/* ---------- Growth, favour, runes ---------- */
export function practise(sim: GameSim, p: Player, d: Discipline, work: number) {
  const g = p.save.path.growth, before = growthRank(d, g[d] ?? 0); if (before >= GROWTH_CAP || !(work > 0)) return;
  g[d] = Math.min(growthNeed(d, GROWTH_CAP), (g[d] ?? 0) + work); const now = growthRank(d, g[d]!);
  if (now > before) { refreshStats(p); sim.emit({ e: 'gain', kind: 'growth', id: d, rank: now }, p.save.id); }
}
export function earnFavour(sim: GameSim, p: Player, god: GodId, n: number) {
  const path = p.save.path; if (!path.oaths.includes(god)) return; const before = favourRank(path.favour[god] ?? 0);
  path.favour[god] = Math.min(FAVOUR_MAX, (path.favour[god] ?? 0) + n); p.dirty = true; const now = favourRank(path.favour[god]!);
  if (now > before) { refreshStats(p); sim.emit({ e: 'gain', kind: 'favour', id: god, rank: now }, p.save.id); }
}
/** Gives a rune the character does not have. Returns false when there are none left. */
export function findRune(sim: GameSim, p: Player): boolean {
  const left = missingRunes(p.save); return left.length > 0 && giveRune(sim, p, left[Math.floor(sim.rng() * left.length)].id);
}
/** Gives this rune. Returns false when the character already has it. */
export function giveRune(sim: GameSim, p: Player, id: RuneId): boolean {
  if (p.save.path.runes.includes(id)) return false; const r = RUNES[id];
  p.save.path.runes.push(r.id); p.dirty = true; sim.emit({ e: 'gain', kind: 'rune', id: r.id, rank: 1 }, p.save.id); return true;
}

/* ---------- Dealing damage ---------- */
export function critChance(sim: GameSim, p: Player, e: Enemy, school: School) {
  return farCrit(p, e) ?? p.stats.crit + (devotion(p.save, 'morrigan') && e.hp < e.maxHp * 0.5 ? 0.15 : 0) + (school === 'storm' && mastered(p.save, 'storm') ? 0.12 : 0) + (on(sim, p, 'instinct') ? 0.15 : 0);
}
/** Extra damage from the path, as one sum, so that no mix multiplies out of hand. */
export function bonus(sim: GameSim, p: Player, e: Enemy, school: School, tag: HitTag): number {
  const s = p.save, t = sim.time, direct = tag === 'ability' || tag === 'basic'; let b = rankOf(s, school) * 0.02;
  if (hindered(sim, e)) b += (devotion(s, 'skadi') ? 0.12 : 0) + passive(s, 'cutpurse') / 100;
  if (devotion(s, 'ares')) b += stacks(sim, p, 'fever') * 0.02;
  if (devotion(s, 'ares') >= 3 && crowd(sim, p) >= 2) b += 0.15;
  if (devotion(s, 'morrigan') >= 3 && s.hp < p.stats.maxHp * 0.4) b += 0.3;
  if (devotion(s, 'veles') >= 3) b += Math.min(0.18, s.gold / 4000);
  b += stacks(sim, p, 'crown') * passive(s, 'hollow_crown') / 100;
  if (school === 'blood' && mastered(s, 'blood') && e.hp < e.maxHp * 0.5) b += 0.2;
  const blood = cursed(s, 'blood'), moon = cursed(s, 'moon'); if (blood) b += dark(sim, p) ? BLOOD.dark[blood - 1] : -BLOOD.day[blood - 1]; if (moon && !on(sim, p, 'beast')) b -= MOON.tame[moon - 1];
  if (fate(s, 'guardian', 'power')) b += 0.08; if (fate(s, 'king', 'power')) b += 0.15; if (fate(s, 'choirmaster', 'power') && e.state === 'stunned') b += 0.15;
  if (t < e.hexUntil && e.hexBy === s.id) b += 0.25;
  if (on(sim, p, 'warcry')) b += 0.25; if (t < p.graceUntil && socketed(p, 'updraft')) b += 0.25;
  if (tag === 'basic') b += passive(s, 'dead_aim') / 100 + (moon && on(sim, p, 'beast') ? MOON.form[moon - 1] : 0);
  b += craftBonus(sim, p, e, tag);
  if (!direct) return b;
  if (s.cls === 'ranger' && e.hp >= e.maxHp) b += CLASS_TRAITS.firstArrow; if (s.cls === 'arcanist' && tag === 'ability' && p.last.turned) b += CLASS_TRAITS.resonance;
  if (devotion(s, 'skadi') >= 3 && e.hp >= e.maxHp) b += 0.7;
  if (e.type !== 'dummy' && fate(s, 'greymaw', 'power') && !p.until.opened) { p.until.opened = Infinity; b += 1; }
  for (const [key, k] of [['snake', 0.8], ['counter', 0.4], ['skin', 1.5], ['gap', 1], ['step', CLASS_TRAITS.unseenEdge]] as const) if (on(sim, p, key)) { delete p.until[key]; b += k; }
  return b;
}
/** What class traits, talents and gifts of birth add. */
function craftBonus(sim: GameSim, p: Player, e: Enemy, tag: HitTag): number {
  const s = p.save, has = (id: string) => Object.values(s.talents).includes(id as never); let b = 0;
  if (s.cls === 'reaver') b += CLASS_TRAITS.openAccount * (1 - s.hp / p.stats.maxHp);
  if (on(sim, p, 'resolve')) b += 0.15; if (on(sim, p, 'sight') && dist2(p.x, p.z, e.x, e.z) <= 20) b += 0.15; if (tag === 'basic' && on(sim, p, 'feral')) b += 0.4;
  if (on(sim, p, 'pact')) b += tune(s, 'blood_pact').power; if (on(sim, p, 'wrath')) b += ABILITIES.wrath_of_the_ancients.power;
  if (has('executioner') && e.hp < e.maxHp * 0.35) b += 0.25; if (has('bound_fate') && sim.time < e.rootUntil) b += 0.25; if (has('full_cup') && s.mp >= 60) b += 0.15;
  return b;
}
const crowd = (sim: GameSim, p: Player) => { let n = 0; for (const e of sim.enemies.values()) if (e.state !== 'dead' && e.type !== 'dummy' && dist2(e.x, e.z, p.x, p.z) < 8 && Math.abs(e.y - p.y) < 5) n++; return n; };

/** Everything a hit sets off once its damage is known. */
export function afterHit(sim: GameSim, p: Player, e: Enemy, amount: number, crit: boolean, school: School, tag: HitTag) {
  const s = p.save, t = sim.time, direct = tag === 'ability' || tag === 'basic'; if (e.type !== 'dummy') practise(sim, p, school, amount); findHit(sim, p, e, tag);
  const drink = (cursed(s, 'blood') ? BLOOD.leech[cursed(s, 'blood') - 1] : 0) + (school === 'holy' && mastered(s, 'holy') ? 0.05 : 0) + (school === 'shadow' && mastered(s, 'shadow') ? 0.08 : 0) + (on(sim, p, 'warcry') ? 0.15 : 0) + (devotion(s, 'morrigan') >= 3 && s.hp < p.stats.maxHp * 0.4 ? 0.06 : 0) + (school === 'blood' && s.cls === 'bloodweaver' ? CLASS_TRAITS.openVein : 0) + (on(sim, p, 'surge') ? 0.12 : 0);
  if (drink) sim.mend(p, amount * drink);
  if (school === 'arcane' && mastered(s, 'arcane')) s.mp = Math.min(p.stats.maxMp, s.mp + amount * 0.04 * resourceOf(s.cls).unit);
  if (devotion(s, 'ares') && direct) stack(sim, p, 'fever', 10, 5);
  if (e.hp <= 0 || e.type === 'dummy') return;
  if (school === 'frost' && mastered(s, 'frost')) sim.ai.slow(e, 0.25, 3);
  if (school === 'nature' && mastered(s, 'nature')) e.weakUntil = t + 5;
  if (tag === 'basic' && devotion(s, 'skadi')) sim.ai.slow(e, 0.3, 3);
  if (school === 'fire' && tag !== 'dot' && mastered(s, 'fire')) sim.afflict(p, e, 'embers', 'fire', amount * 0.25, 4);
  if (!direct) return;
  if (crit && devotion(s, 'perun') && once(sim, p, 'thunder', 1)) {
    const more = [...enemiesWithin(sim, e.x, e.y, e.z, 7)].find((o) => o !== e);
    for (const o of more ? [e, more] : [e]) { sim.emit({ e: 'arc', from: [o.x, o.y + 11, o.z], to: [o.x, o.y + 0.6, o.z], school: 'storm' }); damageEnemy(sim, p, o, powerHit(p, 0.5), false, 'storm', 'proc'); }
  }
  const again = passive(s, 'refrain'); if (tag === 'ability' && again && e.hp > 0 && sim.rng() < again / 100) damageEnemy(sim, p, e, amount * 0.5, false, school, 'proc');
}

/* ---------- Taking damage ---------- */
/** Share of a hit that gets through what the path protects with. */
export function guard(sim: GameSim, p: Player, src: Enemy): number {
  const s = p.save; let k = 1 - passive(s, 'rattling_guard') / 100;
  if (mastered(s, 'endurance')) k *= 0.92; if (fate(s, 'guardian', 'mercy')) k *= 0.9; if (devotion(s, 'ares') >= 3 && crowd(sim, p) >= 2) k *= 0.85; if (on(sim, p, 'beast')) k *= 0.8; if (sim.time < src.weakUntil) k *= 0.88;
  for (const [key, less] of [['will', 0.8], ['grace', 0.8], ['feral', 0.9], ['mantle', 0.75], ['bark', 0.8], ['wrath', 0.75]] as const) if (on(sim, p, key)) k *= less; if (Object.values(s.talents).includes('old_bark')) k *= 0.88;
  if (p.deep.rings) k *= 1 - RING_GUARD * p.deep.rings.n;
  return k;
}
/** Answers a hit that landed: practice, thorns and last-moment shields. */
export function afterHurt(sim: GameSim, p: Player, src: Enemy, amount: number, raw: number) {
  p.deep.hurtAt = sim.time; practise(sim, p, 'endurance', amount); findHurt(sim, p, amount); duelHurt(sim, src, amount); lordHurt(sim, src, amount);
  p.save.mp = Math.min(p.stats.maxMp, p.save.mp + p.stats.maxMp * (resourceOf(p.save.cls).hurt ?? 0));
  if (p.save.cls === 'warden') strikeBack(sim, p, src, raw * CLASS_TRAITS.thornhide, 'nature'); if (on(sim, p, 'cinders') && src.state !== 'dead') sim.afflict(p, src, 'cinders', 'fire', powerHit(p, 0.7), 3);
  if (devotion(p.save, 'cernunnos') >= 3) damageEnemy(sim, p, src, raw * 0.5, false, 'nature', 'proc');
  const oath = passive(p.save, 'old_oath'); if (oath && !p.dead && p.save.hp < p.stats.maxHp * 0.35 && once(sim, p, 'oldOath', 45)) { shield(sim, p, (p.stats.maxHp * oath) / 100, 10); sim.notice(p, 'The old oath closes around you.', true); }
}
/** A gift that turns a deadly blow aside. */
export function cheatDeath(sim: GameSim, p: Player): boolean {
  if (devotion(p.save, 'hel') < 3 || !once(sim, p, 'hel', 90)) return false;
  p.save.hp = 0; sim.heal(p, p.stats.maxHp * 0.25, true); sim.notice(p, 'Hel shakes her head. Not yet.', true); return true;
}
/** The player rolled through an attack. */
export function slipped(sim: GameSim, p: Player) {
  practise(sim, p, 'evasion', 1); earnFavour(sim, p, 'veles', 4);
  if (devotion(p.save, 'veles')) begin(sim, p, 'snake', 6); if (mastered(p.save, 'evasion')) begin(sim, p, 'counter', 6);
}
export const dodgeCooldown = (sim: GameSim, p: Player) => (1 - rankOf(p.save, 'evasion') * 0.03) * (sim.time < p.graceUntil && socketed(p, 'slipstream') ? 0.34 : 1);
export function dodgeStarted(sim: GameSim, p: Player) {
  delveDodge(sim, p); findDodge(sim, p); if (p.save.cls === 'nightblade') begin(sim, p, 'step', 3);
  if (devotion(p.save, 'perun') < 3 || !once(sim, p, 'stormstep', 2)) return;
  sim.emit({ e: 'arc', from: [p.x, p.y + 11, p.z], to: [p.x, p.y + 0.2, p.z], school: 'storm' }); burst(sim, p, p, 4, powerHit(p, 0.9), 'storm');
}

/* ---------- Kills ---------- */
const DEAD_ONES = ['skeleton', 'archer', 'guardian', 'king'];
const sourceOf = (e: Enemy): EchoSource | null => [e.champion, e.type].find((k): k is EchoSource => !!k && Object.hasOwn(ECHOES, k)) ?? null;
export function felled(sim: GameSim, p: Player, e: Enemy, crit: boolean) {
  const s = p.save, path = s.path, src = sourceOf(e), boss = !!sim.def(e).boss, named = boss || !!e.champion;
  if (src) {
    const before = echoRankOf(s, src); path.foes[src] = (path.foes[src] ?? 0) + 1; const now = echoRankOf(s, src);
    if (now > before) { refreshStats(p); sim.emit({ e: 'gain', kind: 'echo', id: src, rank: now }, s.id); }
    if (Object.hasOwn(FATES, src) && !path.fates[src as keyof typeof FATES]) { path.fates[src as keyof typeof FATES] = 'pending'; sim.emit({ e: 'fate', id: src as keyof typeof FATES }, s.id); }
  }
  if (path.curse) { const before = curseDepth(path.curse.kills); path.curse.kills++; const now = curseDepth(path.curse.kills); if (now > before) { refreshStats(p); sim.emit({ e: 'gain', kind: 'curse', id: path.curse.id, rank: now }, s.id); } }
  if (e.depth) path.depth = Math.max(path.depth, e.depth);
  const others = [...sim.enemies.values()].some((o) => o !== e && o.threat.has(s.id) && (o.state === 'chase' || o.state === 'windup' || o.state === 'stunned'));
  if (DEAD_ONES.includes(e.type)) earnFavour(sim, p, 'hel', 4); if (hindered(sim, e)) earnFavour(sim, p, 'skadi', 5); if (others) earnFavour(sim, p, 'ares', 5); if (s.hp < p.stats.maxHp * 0.5) earnFavour(sim, p, 'morrigan', 8); if (e.type === 'wolf' || e.type === 'bandit') earnFavour(sim, p, 'cernunnos', 5); if (crit) earnFavour(sim, p, 'perun', 10);
  if (named) for (const g of path.oaths) earnFavour(sim, p, g, boss ? 40 : 20);
  if (sim.rng() < (boss ? (p.run ? 0 : 1) : e.champion || e.prime ? 0.4 : 0.03) && !delveRune(p)) findRune(sim, p);
  p.dirty = true; findFelled(sim, p, e); if (p.dead) return;
  s.mp = Math.min(p.stats.maxMp, s.mp + p.stats.maxMp * (resourceOf(s.cls).kill ?? 0)); if (s.cls === 'soulbinder') sim.mend(p, p.stats.maxHp * CLASS_TRAITS.gatherer);
  if (passive(s, 'hollow_crown')) stack(sim, p, 'crown', 5, 20);
  if (fate(s, 'king', 'mercy')) sim.mend(p, p.stats.maxHp * 0.03);
  if (sim.time < p.howlUntil && socketed(p, 'battle_trance')) p.howlUntil += 3;
  if (devotion(s, 'hel')) { sim.emit({ e: 'impact', x: e.x, z: e.z, r: 5, school: 'shadow' }); burst(sim, p, e, 5, powerHit(p, 0.55), 'shadow'); }
}

/* ---------- Each tick ---------- */
export function stepPath(sim: GameSim, p: Player, dt: number) {
  const s = p.save, t = sim.time, max = p.stats.maxHp;
  if (t > p.combatUntil) delete p.until.opened;
  for (const [k, v] of Object.entries(p.stacks)) if (v.until <= t) { delete p.stacks[k]; p.dirty = true; } else if (k.startsWith('hot:')) sim.mend(p, v.n * dt);
  if (devotion(s, 'cernunnos') && s.hp < max) sim.mend(p, max * 0.01 * dt);
  if (t < p.divineUntil && socketed(p, 'open_hand')) sim.mend(p, max * 0.04 * dt);
  if (p.until.lastLight && t >= p.divineUntil) { delete p.until.lastLight; sim.emit({ e: 'impact', x: p.x, z: p.z, r: 7, school: 'holy' }); burst(sim, p, p, 7, powerHit(p, 1.4), 'holy'); }
  if (p.until.volatile && (p.absorb <= 0 || t >= p.absorbUntil)) { delete p.until.volatile; sim.emit({ e: 'impact', x: p.x, z: p.z, r: 7, school: 'arcane' }); burst(sim, p, p, 7, powerHit(p, 1.5), 'arcane'); }
  stepCraft(sim, p);
  const nearby = (r: number) => [...enemiesWithin(sim, p.x, p.y, p.z, r)].filter((e) => e.type !== 'dummy' && e.state !== 'return').sort((a, b) => dist2(p.x, p.z, a.x, a.z) - dist2(p.x, p.z, b.x, b.z));
  if (on(sim, p, 'torches') && once(sim, p, 'torch', 0.7)) { const e = nearby(16)[0]; if (e) launchRaw(sim, p, e, 'torch', 20, powerHit(p, 0.45) * miracleK(p, 'hecate'), 'fire'); }
  if (on(sim, p, 'dirge') && once(sim, p, 'voice', 0.5)) { const l = nearby(20), e = l[Math.floor(sim.rng() * Math.min(4, l.length))]; if (e) launchRaw(sim, p, e, 'skull', 14, powerHit(p, 0.6) * (p.stacks.dirgeK?.n ?? 1), 'shadow'); }
  if (fate(s, 'greymaw', 'mercy') && t < p.combatUntil && !on(sim, p, 'shade')) { const e = p.target === null ? undefined : sim.enemies.get(p.target); if (e && e.state !== 'dead' && e.type !== 'dummy' && dist2(p.x, p.z, e.x, e.z) < 26) { begin(sim, p, 'shade', 10); sim.emit({ e: 'arc', from: [p.x, p.y + 0.8, p.z], to: [e.x, e.y + 0.8, e.z], school: 'physical' }); sim.emit({ e: 'impact', x: e.x, z: e.z, r: 1.6, school: 'physical' }); damageEnemy(sim, p, e, powerHit(p, 1.3), false, 'physical', 'proc'); } }
}
/** Miracles grow once the god's last gift is open. */
export const miracleK = (p: Player, god: GodId) => (devotion(p.save, god) >= 3 ? 1.3 : 1);

const BORN: [string, RacialId][] = [['will', 'indomitable_will'], ['resolve', 'mortal_resolve'], ['sight', 'ancient_sight'], ['grace', 'elven_grace'], ['surge', 'blood_surge'], ['instinct', 'primal_instinct'], ['feral', 'feral_transformation'], ['mantle', 'celestial_resistance'], ['cinders', 'abyssal_resistance']];
const BIRTH_COLOR: Partial<Record<School, string>> = { holy: '#ffe08a', arcane: '#c08bff', nature: '#8fd06a', blood: '#ff4a5a', fire: '#ff8a3a' };
/** Buffs shown beside the ability effects. */
export function boons(sim: GameSim, p: Player): Boon[] {
  const s = p.save, l: Boon[] = [], timed = (key: string, name: string, text: string, color: string) => { if (on(sim, p, key)) l.push({ id: key, name, text, color }); }, n = (key: string) => stacks(sim, p, key);
  if (n('fever')) l.push({ id: 'fever', name: 'Battle Fever', text: `${n('fever') * 2}% more damage.`, color: GODS.ares.color, n: n('fever') });
  if (n('crown')) l.push({ id: 'crown', name: 'Hollow Crown', text: `${n('crown') * passive(s, 'hollow_crown')}% more damage.`, color: '#c08bff', n: n('crown') });
  timed('snake', 'Snake in the Grass', 'Your next hit deals 80% more damage.', GODS.veles.color); timed('counter', 'Counterstep', 'Your next hit deals 40% more damage.', '#cfe0ff'); timed('skin', 'Shed Skin', 'Your next hit deals 150% more damage.', GODS.veles.color);
  timed('warcry', 'War Cry', '25% more damage, and you heal for 15% of it.', GODS.ares.color); timed('torches', 'Three Torches', 'Torches strike the nearest enemies.', GODS.hecate.color); timed('veil', 'Unseen', 'Nothing can hurt you.', GODS.veles.color); timed('mist', 'Red Mist', 'Nothing can hurt you.', CURSES.blood.color); timed('beast', 'Beast Form', 'You are the wolf. Press G to turn back.', CURSES.moon.color); timed('wood', 'Living Wood', 'You heal, and thorns surround you.', GODS.cernunnos.color); timed('gate', 'The Open Gate', 'You take half of what it drains.', GODS.hel.color);
  timed('gap', 'Out of the Gap', 'Your next hit deals double damage.', '#9a7bff'); timed('step', 'Unseen Edge', 'Your next hit deals 40% more damage.', '#9a7bff'); timed('bark', 'Barkskin', 'You take 20% less damage.', '#8fd06a');
  for (const [key, id] of BORN) if (on(sim, p, key)) l.push({ id, name: POWERS[id].name, text: POWERS[id].text, color: BIRTH_COLOR[POWERS[id].school] ?? '#e8dcc0' });
  l.push(...deepBoons(sim, p), ...findBoons(sim, p));
  if (devotion(s, 'hecate') && p.casts % 3 === 2) l.push({ id: 'road', name: 'Third Road', text: 'Your next ability costs nothing.', color: GODS.hecate.color });
  if (s.path.curse?.id === 'blood') { const day = !dark(sim, p), i = cursed(s, 'blood') - 1; l.push({ id: day ? 'day' : 'dark', name: day ? 'Daylight' : 'Darkness', text: day ? `You deal ${Math.round(BLOOD.day[i] * 100)}% less damage, and your wounds do not close by themselves.` : `You deal ${Math.round(BLOOD.dark[i] * 100)}% more damage.`, color: day ? '#ffcf5a' : CURSES.blood.color }); }
  return l;
}

/* ---------- Choices the player makes ---------- */
export function pathCommand(sim: GameSim, p: Player, cmd: Command): boolean {
  const s = p.save, path = s.path, calm = (what: string) => sim.time >= p.combatUntil || (sim.notice(p, `You cannot ${what} while fighting.`), false), done = () => { refreshStats(p); return true; };
  switch (cmd.c) {
    case 'socket': {
      if (!Object.hasOwn(ABILITIES, cmd.ability) || ABILITIES[cmd.ability].cls !== s.cls) return true;
      if (cmd.rune !== null && (!path.runes.includes(cmd.rune) || RUNES[cmd.rune].ability !== cmd.ability)) return true; if (!calm('change runes')) return true;
      if (cmd.rune) path.sockets[cmd.ability] = cmd.rune; else delete path.sockets[cmd.ability]; p.casting = null; return done();
    }
    case 'echo': {
      const list = cmd.kind === 'power' ? path.powers : cmd.kind === 'passive' ? path.passives : null, levels = cmd.kind === 'power' ? POWER_SLOT_LEVELS : PASSIVE_SLOT_LEVELS, i = cmd.slot;
      if (!list || !Number.isInteger(i) || i < 0 || i >= levels.length || s.level < levels[i]) return true; if (cmd.source !== null && (!Object.hasOwn(ECHOES, cmd.source) || !echoRankOf(s, cmd.source))) return true; if (!calm('change echoes')) return true;
      // Choosing an echo that is already in another place swaps the two.
      const at = cmd.source ? list.indexOf(cmd.source) : -1; if (at >= 0 && at !== i) list[at] = list[i]; list[i] = cmd.source; return done();
    }
    case 'swear': {
      const stone = OATH_STONES.find((o) => o.god === cmd.god); if (!stone || path.oaths.includes(cmd.god)) return true; if (dist2(p.x, p.z, RING.x, RING.z) > RING.r + 6) return sim.notice(p, 'Oaths are sworn at the Ring of Oaths, south of the village.'), true;
      const places = oathPlaces(s.level); if (path.oaths.length >= places) return sim.notice(p, places ? (places < 2 ? 'You can swear a second oath at level 6.' : 'You already serve two gods. Break an oath first.') : 'The gods will hear you from level 3.'), true; if (!calm('swear an oath')) return true;
      path.oaths.push(cmd.god); sim.emit({ e: 'impact', x: stone.x, z: stone.z, r: 3.5, school: GODS[cmd.god].school }); sim.notice(p, `You are sworn to ${GODS[cmd.god].name}.`, true); return done();
    }
    case 'forsake': if (!path.oaths.includes(cmd.god) || !calm('break an oath')) return true; path.oaths = path.oaths.filter((g) => g !== cmd.god); path.favour[cmd.god] = Math.floor((path.favour[cmd.god] ?? 0) / 2); sim.notice(p, `Your oath to ${GODS[cmd.god].name} is broken. Half of the favour is gone.`); return done();
    case 'patron': if (path.oaths[1] !== cmd.god || !calm('change your first god')) return true; path.oaths.reverse(); return done();
    case 'curse': {
      const c = Object.hasOwn(CURSES, cmd.id) ? CURSES[cmd.id as CurseId] : null; if (!c || path.curse || s.level < CURSE_LEVEL || dist2(p.x, p.z, c.x, c.z) > 7 || !calm('do that')) return true;
      path.curse = { id: c.id, kills: 0 }; sim.emit({ e: 'impact', x: p.x, z: p.z, r: 4, school: c.id === 'blood' ? 'blood' : 'frost' }); sim.emit({ e: 'gain', kind: 'curse', id: c.id, rank: 1 }, s.id); return done();
    }
    case 'cure': if (!path.curse || !sim.nearNpc(p, 'ysolde')) return true; if (s.gold < CURE_COST) return sim.notice(p, 'You do not have enough gold.'), true; if (!calm('do that')) return true; s.gold -= CURE_COST; path.curse = null; delete p.until.beast; delete p.until.mist; sim.notice(p, 'It leaves you all at once, and the room feels larger.', true); return done();
    case 'carve': {
      if (!sim.nearNpc(p, 'hakon')) return true; const cost = carveCost(path.runes.length); if (!missingRunes(s).length) return sim.notice(p, 'You already have every rune your class can use.'), true;
      if (s.gold < cost) return sim.notice(p, 'You do not have enough gold.'), true; s.gold -= cost; findRune(sim, p); return true;
    }
    case 'fate': if (!Object.hasOwn(FATES, cmd.id) || path.fates[cmd.id] !== 'pending' || (cmd.verdict !== 'mercy' && cmd.verdict !== 'power')) return true; path.fates[cmd.id] = cmd.verdict; return done();
  }
  return false;
}
