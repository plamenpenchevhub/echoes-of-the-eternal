import { ABILITIES, type AbilityId } from '../data/abilities';
import type { ChampionId, EnemyType } from '../data/enemies';
import { anyChance, FIND_COLOR, FIND_IDS, findChance, FINDS, FINDS_WORN, findsFor, HIDDEN, isFind, TEMPER, type FindId, type HiddenId } from '../data/finds';
import { ITEMS, type SlotId } from '../data/items';
import { dist2, isNight } from '../math';
import { resolveCircle } from '../world/collision';
import { heightAt } from '../world/terrain';
import { alliesOf, bite } from './allies';
import { burst, damageEnemy, enemiesWithin } from './combat';
import { behind } from './deep';
import { addItem, freeSlots, refreshStats } from './inventory';
import { immune, on } from './path';
import { fault, findPower, wearing } from './findSave';
import { FOR_GOOD } from './pathSave';
import type { Boon, Command, Enemy, FindState, Ground, HitTag, Player } from './types';
import type { GameSim } from './GameSim';

/** What the rare finds do. Each rule sits in one place here, and the rest of the game asks for it. */
export const newFindState = (): FindState => ({ embers: [], arrows: [], nailed: null, copy: null, copyAt: 0, quarry: null, forgiven: new Set(), still: { x: 0, z: 0, since: Infinity }, owed: [], bold: null, brink: 0, staked: 0, leash: null, thorns: [], taken: 0 });
const EMBERS_MAX = 6, EMBER_LASTS = 20, ARROWS_MAX = 8, ARROW_LASTS = 20, NAIL_LASTS = 8, COPY_EVERY = 8, HEART_EVERY = 60, HOWL_KEEPS = 2.5, THORNS_WAIT = 6, BITE = 0.08;
export const FEAST_BOSS = 3;
const has = (p: Player, id: FindId) => findPower(p.save, id) > 0;
export const fighting = (sim: GameSim, p: Player) => (p.run ? p.run.fighting : sim.time < p.combatUntil);
/** Nothing heals the player right now. */
export const barred = (sim: GameSim, p: Player) => p.finds.brink > 0 || (has(p, 'quiet_door') && fighting(sim, p));
export function dropFinds(p: Player) { delete p.until.quiet; const { forgiven } = p.finds; p.finds = newFindState(); if (!p.dead) p.finds.forgiven = forgiven; }

/* ---------- Casting ---------- */
export const spellFree = (sim: GameSim, p: Player) => on(sim, p, 'quiet') || standing(sim, p);
/** The player has not moved for long enough. */
const standing = (sim: GameSim, p: Player) => { const n = findPower(p.save, 'statues_patience'); return n > 0 && sim.time - p.finds.still.since >= n; };
/** Called when a spell has been paid for and takes effect. */
export function spellSpent(sim: GameSim, p: Player, id: AbilityId) { if (on(sim, p, 'quiet')) { delete p.until.quiet; p.finds.bold = { id, cast: sim.time }; p.dirty = true; } }
const quieted = (sim: GameSim, p: Player) => { if (has(p, 'quiet_door') && !on(sim, p, 'quiet')) { p.until.quiet = sim.time + 12; p.dirty = true; sim.emit({ e: 'impact', x: p.x, z: p.z, r: 2.4, school: 'holy' }); } };
/** A heavy blow was stopped by an answer. */
export const stopped = quieted;
/** A blow landed on Aegis of Dawn. */
export function shielded(sim: GameSim, p: Player) { const cd = p.cooldowns.divine_shield; if (cd && sim.time - cd.t0 <= 1) quieted(sim, p); }

/** Sticks something in an enemy, and lets the oldest go when there are too many. */
function stick(l: FindState['embers'], max: number, e: Enemy, amount: number, until: number) { l.push({ enemy: e.id, amount, until }); if (l.length > max) l.shift(); }
/** A fireball that waits instead of bursting. */
export function smoulder(sim: GameSim, p: Player, e: Enemy, amount: number): boolean {
  if (!has(p, 'patient_embers')) return false; stick(p.finds.embers, EMBERS_MAX, e, amount, sim.time + EMBER_LASTS); sim.ai.provoke(e, p.save.id); if (e.type !== 'dummy') p.combatUntil = sim.time + 5; e.tagged.add(p.save.id); p.dirty = true; return true;
}
/** Takes every ember that is waiting, with how hot each will burn. */
export function kindle(p: Player): { enemy: number; amount: number }[] {
  const n = findPower(p.save, 'patient_embers'), l = p.finds.embers; if (!n || !l.length) return []; p.finds.embers = []; p.dirty = true; return l.map((v) => ({ enemy: v.enemy, amount: v.amount * (1 + (n / 100) * (l.length - 1)) }));
}
const hindered = (sim: GameSim, e: Enemy) => e.state === 'stunned' || sim.time < e.slowUntil || sim.time < e.rootUntil;
/** Everyone a Lightning Strike goes to besides its target, and how much of it the target takes. */
export function errands(sim: GameSim, p: Player, e: Enemy): { k: number; more: Enemy[] } {
  const n = findPower(p.save, 'storms_errand'); if (!n) return { k: 1, more: [] };
  return { k: hindered(sim, e) ? 1 : n / 100, more: [...sim.enemies.values()].filter((o) => o !== e && o.state !== 'dead' && o.state !== 'return' && Math.abs(o.y - p.y) < 9 && dist2(o.x, o.z, p.x, p.z) <= 30 && hindered(sim, o)) };
}
/** Holy ground that goes on for as long as its owner stands on it. True while it stays. */
export function lingers(sim: GameSim, p: Player, g: Ground): boolean {
  if (g.id !== 'consecration' || g.follow || !has(p, 'unfinished_prayer') || !onGround(p, g)) return false;
  if (sim.time >= g.until) { g.until = sim.time + 4; g.kept = true; p.dirty = true; sim.emit({ e: 'zone', id: g.zone, source: p.save.id, follow: false, shape: 'circle', x: g.x, z: g.z, r: g.r, yaw: 0, time: 4, school: g.school, look: 'field' }); }
  return true;
}
/** Ground that was kept burning goes out when its owner leaves it. */
export const abandoned = (p: Player, g: Ground) => !!g.kept && !onGround(p, g);
const onGround = (p: Player, g: Ground) => dist2(p.x, p.z, g.x, g.z) <= g.r && Math.abs(p.y - g.y) < 4;
/** How much hotter holy ground has become. */
export function heat(p: Player, g: Ground) { const n = g.id === 'consecration' && !g.follow ? findPower(p.save, 'unfinished_prayer') : 0; if (!n) return 1; g.heat = Math.min(1, (g.heat ?? 0) + (n / 100) * g.every); return 1 + g.heat; }
export const oneGround = (sim: GameSim, p: Player, id: AbilityId) => { if (id !== 'consecration' || !has(p, 'unfinished_prayer')) return; for (const g of p.grounds) if (g.id === id) sim.emit({ e: 'zoneEnd', id: g.zone }); p.grounds = p.grounds.filter((g) => g.id !== id); };
/** Nails an enemy to the player instead of stunning it. */
export function nail(sim: GameSim, p: Player, e: Enemy): boolean { if (!has(p, 'martyrs_nail')) return false; p.finds.nailed = { enemy: e.id, until: sim.time + NAIL_LASTS }; p.dirty = true; sim.emit({ e: 'arc', from: [p.x, p.y + 1, p.z], to: [e.x, e.y + 1, e.z], school: 'holy' }); return true; }
/** Poison that never stops can be in one enemy at a time. */
export function sicken(sim: GameSim, p: Player, e: Enemy) {
  if (!has(p, 'long_illness') || e.state === 'dead') return; const mine = (o: Enemy) => o.dots.find((d) => d.owner === p.save.id && d.key === 'venom_arrow');
  for (const o of sim.enemies.values()) if (o !== e && mine(o)) o.dots = o.dots.filter((d) => d !== mine(o)); const d = mine(e); if (d) { d.endless = d.left; d.worse = 0; }
}
/** Swallows an enemy that is nearly finished. Returns what the bite took, or null when it has to be an ordinary one. */
export function swallow(sim: GameSim, p: Player, e: Enemy): number | null {
  const n = findPower(p.save, 'last_course'); if (!n || e.type === 'dummy' || e.hp >= (e.maxHp * n) / 100 || sim.def(e).boss) return null;
  // Nothing is left that could rise.
  e.foe.fell = true; sim.emit({ e: 'impact', x: e.x, z: e.z, r: 1.8, school: 'blood' }); return damageEnemy(sim, p, e, e.hp, false, 'blood', 'debt');
}
export const feastK = (sim: GameSim, p: Player, e: Enemy) => { const n = findPower(p.save, 'last_course'); return n && sim.def(e).boss && e.hp < (e.maxHp * n) / 100 ? FEAST_BOSS : 1; };
export function biteBack(sim: GameSim, p: Player) { if (!has(p, 'last_course')) return; const n = Math.round(Math.min(p.save.hp - 1, p.stats.maxHp * BITE)); if (n < 1) return; p.save.hp -= n; sim.emit({ e: 'damage', target: p.save.id, source: p.save.id, amount: n, crit: false, school: 'blood', absorbed: 0 }); }

/** A wager on one's own life. Returns the share of health it costs, or null when there is none. */
export const stake = (p: Player) => (has(p, 'house_wager') ? 0.4 : null);
export function staked(p: Player, price: number) { p.finds.staked = has(p, 'house_wager') ? price : 0; }
/** Chains that are held by hand. */
export function hold(sim: GameSim, p: Player, ids: number[]) { if (has(p, 'coachmans_glove')) { p.finds.leash = { x: p.x, z: p.z, ids, since: sim.time }; p.dirty = true; } }
/** Thorns that only wait. True when they do so instead of holding on. */
export function takeRoot(sim: GameSim, p: Player, e: Enemy): boolean { if (!has(p, 'patience_of_hedges')) return false; p.finds.thorns = p.finds.thorns.filter((v) => v.enemy !== e.id); if (e.state !== 'dead') p.finds.thorns.push({ enemy: e.id, sum: 0, until: sim.time + THORNS_WAIT }); p.dirty = true; return true; }
/** The one on the short list throws whatever its owner throws. */
export function echoLance(sim: GameSim, p: Player, e: Enemy, amount: number) {
  const n = findPower(p.save, 'short_list'); if (!n) return;
  for (const a of alliesOf(sim, p, 'wraithcall')) { const time = Math.max(0.08, dist2(a.x, a.z, e.x, e.z) / 32) + 0.12; sim.bolts.push({ kind: 'soul_lance', owner: p.save.id, target: e.id, at: sim.time + time, k: 1, raw: { amount: (amount * n) / 100, school: 'shadow' } }); sim.emit({ e: 'projectile', kind: 'soul_lance', source: p.save.id, target: e.id, from: [a.x, a.y + 1.3, a.z], to: [e.x, e.y + 1, e.z], time, school: 'shadow' }); }
}
/** A spell of the player hit an enemy for this much. */
export function findStruck(sim: GameSim, p: Player, e: Enemy, amount: number, tag: HitTag, via: AbilityId | undefined) {
  if (via === 'shadow_strike' && tag === 'ability' && has(p, 'same_place')) { const d = e.dots.find((v) => v.owner === p.save.id && v.key === 'crippling_cut'), n = findPower(p.save, 'same_place') / 100; if (d) { d.worse = Math.min(n * 5, (d.worse ?? 0) + n); d.left = ABILITIES.crippling_cut.duration; } }
  if (tag !== 'debt') { const v = p.finds.thorns.find((o) => o.enemy === e.id); if (v) v.sum += amount; }
}
/** With the old tooth in hand, the wolf bites when its owner does. */
export const onlyWithMe = (p: Player) => has(p, 'old_tooth');
export function biteWith(sim: GameSim, p: Player, e: Enemy) {
  const n = findPower(p.save, 'old_tooth'); if (!n) return;
  for (const a of alliesOf(sim, p, 'spirit_companion')) { if (e.state === 'dead') return; if (dist2(a.x, a.z, e.x, e.z) > sim.def(e).radius + 2) { const yaw = Math.atan2(a.x - e.x, a.z - e.z), r = sim.def(e).radius + 1.4, at = resolveCircle(e.x + Math.sin(yaw) * r, e.y, e.z + Math.cos(yaw) * r, 0.4); a.x = at.x; a.z = at.z; a.y = heightAt(at.x, at.z); } bite(sim, p, a, e, n / 100); }
}

/* ---------- Dealing damage ---------- */
/** Extra damage, as part of the one sum. */
export function findBonus(sim: GameSim, p: Player, e: Enemy, tag: HitTag, via: AbilityId | undefined): number {
  const f = p.finds; let b = 0; const quarry = findPower(p.save, 'hounds_mantle');
  if (quarry) { const q = f.quarry === null ? undefined : sim.enemies.get(f.quarry); if (!q || q.state === 'dead' || q.state === 'return' || (q.type === 'dummy' && e.type !== 'dummy')) { f.quarry = e.id; p.dirty = true; } b += f.quarry === e.id ? quarry / 100 : -0.4; }
  if (has(p, 'homesick') && (tag === 'basic' || via === 'swift_shot')) b -= 0.3;
  const knife = via === 'shadow_strike' ? findPower(p.save, 'back_door') : 0; if (knife) b += behind(p, e) ? knife / 100 : -0.4;
  const pale = via && ABILITIES[via].school === 'blood' ? findPower(p.save, 'pale_branch') : 0; if (pale && p.save.hp < p.stats.maxHp / 2) b += pale / 100;
  if (f.bold && via === f.bold.id && p.cooldowns[via]?.t0 === f.bold.cast) b += findPower(p.save, 'quiet_door') / 100;
  return b;
}
/** When distance decides, luck does not. Null when it does not decide. */
export const farCrit = (p: Player, e: Enemy): number | null => { const n = findPower(p.save, 'far_eye'); return n ? (dist2(p.x, p.z, e.x, e.z) >= n ? 1 : 0) : null; };
export function findHit(sim: GameSim, p: Player, e: Enemy, tag: HitTag) {
  if ((tag === 'ability' || tag === 'basic') && has(p, 'endless_howl') && sim.time < p.howlUntil) { p.howlUntil = Math.max(p.howlUntil, sim.time + HOWL_KEEPS); p.dirty = true; }
}
/** An arrow landed and stays where it is. */
export function lodge(sim: GameSim, p: Player, e: Enemy, dealt: number) { if (has(p, 'homesick') && dealt > 0 && e.state !== 'dead') { stick(p.finds.arrows, ARROWS_MAX, e, dealt, sim.time + ARROW_LASTS); p.dirty = true; } }
function callHome(sim: GameSim, p: Player) {
  const n = findPower(p.save, 'homesick'), l = p.finds.arrows; if (!n || !l.length) return; p.finds.arrows = []; p.dirty = true;
  const from = new Map<number, number>(); for (const a of l) from.set(a.enemy, (from.get(a.enemy) ?? 0) + a.amount);
  for (const [id, sum] of from) {
    const e = sim.enemies.get(id); if (!e || e.state === 'dead') continue; const { x, y, z } = e, dx = p.x - x, dz = p.z - z, len = dx * dx + dz * dz || 1; sim.emit({ e: 'arc', from: [x, y + 1.1, z], to: [p.x, p.y + 1.2, p.z], school: 'physical' });
    for (const o of [...sim.enemies.values()]) { if (o.state === 'dead' || o.state === 'return' || Math.abs(o.y - y) > 5) continue; const u = Math.min(1, Math.max(0, ((o.x - x) * dx + (o.z - z) * dz) / len)); if (o === e || dist2(o.x, o.z, x + dx * u, z + dz * u) <= 1 + sim.def(o).radius) damageEnemy(sim, p, o, (sum * n) / 100, false, 'physical', 'proc'); }
  }
}

/* ---------- Taking damage ---------- */
/** Dodging does not help on holy ground that holds its owner to a promise. */
export const planted = (p: Player) => has(p, 'unfinished_prayer') && p.grounds.some((g) => g.id === 'consecration' && onGround(p, g));
/** The first blow of each enemy is forgiven. */
export function forgiven(p: Player, src: Enemy): boolean { if (!has(p, 'long_memory') || p.finds.forgiven.has(src.id)) return false; p.finds.forgiven.add(src.id); return true; }
export const findGuard = (sim: GameSim, p: Player) => (1 + findPower(p.save, 'long_memory') / 100) * (standing(sim, p) ? 1.25 : 1) * (p.finds.leash ? 1.25 : 1);
/** How far healing can bring the player. */
export const healTo = (sim: GameSim, p: Player) => Math.max(p.save.hp, p.stats.maxHp * (has(p, 'pale_branch') && fighting(sim, p) ? 0.5 : 1));
/** The wolf takes its half. Returns what is left of a blow. */
export function halved(sim: GameSim, p: Player, amount: number): number {
  const n = findPower(p.save, 'fourth_bed'), a = n ? alliesOf(sim, p, 'spirit_companion').sort((x, y) => y.until - x.until)[0] : undefined; if (!a) return amount;
  const share = Math.min(amount / 2, Math.max(0, a.until - sim.time) * n); a.until -= share / n; sim.emit({ e: 'arc', from: [p.x, p.y + 1, p.z], to: [a.x, a.y + 0.7, a.z], school: 'nature' }); return amount - share;
}
/** A ward of the dead took this much of a blow. */
export function warded(sim: GameSim, p: Player, absorbed: number) { if (absorbed > 0 && has(p, 'kept_breath') && on(sim, p, 'ward')) { p.finds.taken += absorbed; p.save.mp = Math.min(p.stats.maxMp, p.save.mp + 1); } }
/** Part of a blow is paid in gold. Returns what is left of it. */
export function toll(p: Player, amount: number): number {
  const n = findPower(p.save, 'tollmans_coat'); if (!n || p.save.gold < 1) return amount; const paid = Math.min(amount / 2, p.save.gold * n); p.save.gold -= Math.min(p.save.gold, Math.ceil(paid / n)); p.dirty = true; return amount - paid;
}
/** Puts a blow off until later. */
export function putOff(p: Player, amount: number): boolean { const n = findPower(p.save, 'tomorrows_wound'); if (!n) return false; p.finds.owed.push({ left: amount * 1.15, rate: (amount * 1.15) / n }); p.dirty = true; return true; }
/** On borrowed time. Returns true when the player goes on for now. */
export function borrow(sim: GameSim, p: Player): boolean {
  if (p.finds.brink) { p.save.hp = 1; return true; } const n = findPower(p.save, 'borrowed_heartbeat'); if (!n || on(sim, p, 'heart')) return false;
  p.until.heart = sim.time + HEART_EVERY; p.finds.brink = sim.time + n; p.finds.owed = []; p.save.hp = 1; p.dirty = true; sim.emit({ e: 'impact', x: p.x, z: p.z, r: 3, school: 'blood' }); sim.notice(p, 'Your heart has stopped. Somebody else\'s has not. Kill something.'); return true;
}
export function findHurt(sim: GameSim, p: Player, amount: number) {
  const n = findPower(p.save, 'martyrs_nail'), e = n && p.finds.nailed ? sim.enemies.get(p.finds.nailed.enemy) : undefined; if (!e || e.state === 'dead') return;
  sim.emit({ e: 'arc', from: [p.x, p.y + 1, p.z], to: [e.x, e.y + 1, e.z], school: 'holy' }); damageEnemy(sim, p, e, (amount * n) / 100, false, 'holy', 'proc');
}
/** The player rolled through a blow. */
export function findSlipped(sim: GameSim, p: Player, heavy: boolean) {
  const n = heavy ? findPower(p.save, 'blind_crown') : 0; if (!n || on(sim, p, 'hush')) return; p.until.hush = sim.time + 1; sim.emit({ e: 'impact', x: p.x, z: p.z, r: 9, school: 'arcane' });
  for (const e of [...enemiesWithin(sim, p.x, p.y, p.z, 9)]) sim.ai.stun(e, n);
}
/** Called as a dodge begins, where the player stood. */
export function findDodge(sim: GameSim, p: Player) {
  callHome(sim, p); const n = findPower(p.save, 'second_thoughts'); if (!n || sim.time < p.finds.copyAt) return;
  p.finds.copyAt = sim.time + COPY_EVERY; p.finds.copy = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, until: sim.time + n }; p.dirty = true;
}
/** What an enemy goes for: the player, or the copy they left behind. */
export function prey(sim: GameSim, p: Player): Player { const c = p.finds.copy; return c && sim.time < c.until ? Object.assign(Object.create(p) as Player, { x: c.x, y: c.y, z: c.z }) : p; }

/* ---------- Each tick ---------- */
export function stepFinds(sim: GameSim, p: Player, dt: number) {
  const f = p.finds, t = sim.time, gone = (id: number) => { const e = sim.enemies.get(id); return !e || e.state === 'dead' || e.state === 'return'; };
  if (f.still.since === Infinity || dist2(p.x, p.z, f.still.x, f.still.z) > 0.15) f.still = { x: p.x, z: p.z, since: t };
  for (const k of ['embers', 'arrows'] as const) if (f[k].some((v) => t > v.until || gone(v.enemy))) { f[k] = f[k].filter((v) => t <= v.until && !gone(v.enemy)); p.dirty = true; }
  if (f.nailed && (t > f.nailed.until || gone(f.nailed.enemy))) { f.nailed = null; p.dirty = true; }
  if (f.copy && t > f.copy.until) { f.copy = null; p.dirty = true; }
  if (f.quarry !== null && (gone(f.quarry) || !fighting(sim, p))) { f.quarry = null; p.dirty = true; }
  if (f.forgiven.size > 40) for (const id of f.forgiven) if (!sim.enemies.has(id)) f.forgiven.delete(id);
  const howl = findPower(p.save, 'endless_howl'); if (howl && t < p.howlUntil) p.save.hp = Math.max(1, p.save.hp - (p.stats.maxHp * howl * dt) / 100);
  if (f.leash) {
    const n = findPower(p.save, 'coachmans_glove'), l = f.leash, past = t - l.since; l.ids = l.ids.filter((id) => !gone(id) && past < n * (sim.def(sim.enemies.get(id)!).boss ? 0.4 : 1));
    if (!l.ids.length || dist2(p.x, p.z, l.x, l.z) > 0.15) { f.leash = null; p.dirty = true; } else for (const id of l.ids) { const e = sim.enemies.get(id)!; e.rootUntil = Math.max(e.rootUntil, t + 0.2); }
  }
  for (const v of f.thorns.filter((o) => t >= o.until || gone(o.enemy))) { f.thorns = f.thorns.filter((o) => o !== v); p.dirty = true; const e = sim.enemies.get(v.enemy); if (!e || gone(v.enemy) || v.sum <= 0) continue; sim.emit({ e: 'impact', x: e.x, z: e.z, r: 2, school: 'nature' }); damageEnemy(sim, p, e, (v.sum * findPower(p.save, 'patience_of_hedges')) / 100, false, 'nature', 'proc'); }
  if (f.taken && !on(sim, p, 'ward')) { const n = (f.taken * findPower(p.save, 'kept_breath')) / 100; f.taken = 0; sim.emit({ e: 'impact', x: p.x, z: p.z, r: 7, school: 'shadow' }); burst(sim, p, p, 7, n, 'shadow'); }
  const lamp = findPower(p.save, 'lamp_left_on'); if (lamp) for (const a of alliesOf(sim, p, 'wraithcall')) {
    if (!fighting(sim, p)) { a.meal = t + lamp; continue; } if (t < (a.meal ??= t + lamp)) continue; a.meal = t + lamp;
    if (p.save.mp >= 1) p.save.mp -= 1; else { const n = Math.round(Math.min(p.save.hp - 1, p.stats.maxHp * 0.03)); if (n > 0) { p.save.hp -= n; sim.emit({ e: 'damage', target: p.save.id, source: p.save.id, amount: n, crit: false, school: 'shadow', absorbed: 0 }); } }
  }
  // Whoever was only staying for a find takes their leave when it is put away.
  if (!lamp && !has(p, 'short_list')) for (const a of alliesOf(sim, p, 'wraithcall')) if (a.until - t > FOR_GOOD / 2) a.until = t + ABILITIES.wraithcall.duration;
  if (f.brink && t >= f.brink) { f.brink = 0; p.save.hp = 0; sim.notice(p, 'It wanted its heartbeat back.'); return sim.killPlayer(p); }
  if (f.owed.length && !immune(sim, p)) {
    let due = 0; for (const o of f.owed) { const n = Math.min(o.left, o.rate * dt); o.left -= n; due += n; } f.owed = f.owed.filter((o) => o.left > 0.01); if (due >= p.save.hp) return sim.lethal(p); p.save.hp -= due;
  }
}
export function findBoons(sim: GameSim, p: Player): Boon[] {
  const f = p.finds, l: Boon[] = [], add = (id: string, name: string, text: string, n?: number, color = FIND_COLOR) => l.push({ id, name, text, color, n });
  if (on(sim, p, 'quiet')) add('quiet', 'The Quiet Door', `Your next spell is free and ${findPower(p.save, 'quiet_door')}% stronger.`);
  if (f.embers.length) add('embers', 'Patient embers', 'Lightning Strike sets them all off.', f.embers.length); if (f.arrows.length) add('arrows', 'Homesick arrows', 'Dodge calls them back.', f.arrows.length);
  if (f.nailed) add('nailed', "Martyr's Nail", 'What is done to you is done to it as well.'); if (f.copy) add('copy', 'Second Thoughts', 'They are looking at the wrong one.');
  if (f.quarry !== null) add('quarry', 'Quarry', `You deal ${findPower(p.save, 'hounds_mantle')}% more damage to the first enemy you struck, and 40% less to everyone else, until it falls.`);
  if (f.leash) add('leash', "The Coachman's Glove", 'Your chains hold until you move. Blows hurt 25% more.'); if (f.thorns.length) add('thorns', 'The Patience of Hedges', 'Your thorns are keeping count.', Math.round(f.thorns.reduce((n, v) => n + v.sum, 0)));
  if (f.taken) add('taken', 'Shoulders to Stand On', 'What your ward has taken so far. The dead will give it back.', Math.round(f.taken));
  if (standing(sim, p)) add('statue', "The Statue's Patience", 'Your spells cost nothing until you move.'); if (f.owed.length) add('owed', "Tomorrow's Wound", 'Health you still owe. A kill wipes it out.', Math.ceil(f.owed.reduce((n, o) => n + o.left, 0)), '#ff6a7a');
  if (f.brink) add('brink', 'Borrowed time', 'Seconds left. Kill something, or die.', Math.max(1, Math.ceil(f.brink - sim.time)), '#ff4a5a');
  return l;
}

/* ---------- Finding them ---------- */
const books = (p: Player) => p.save.finds;
/** Gives a find, or a spare copy of one. Neither takes room in the bag, and neither can be lost. */
export function giveFind(sim: GameSim, p: Player, id: FindId) {
  const b = books(p), had = b.got[id]; if (had) had.spare++; else b.got[id] = { rank: 1, spare: 0 }; delete b.dry[id]; p.dirty = true;
  sim.emit({ e: 'impact', x: p.x, z: p.z, r: 3, school: 'holy' }); sim.emit({ e: 'gain', kind: 'find', id, rank: had ? 2 : 1 }, p.save.id);
}
const lives = (id: FindId, who: EnemyType | ChampionId | null, e: Enemy) => { const h = FINDS[id].home; return h.of === 'foe' ? h.who === who : h.of === 'prime' && !!e.prime && (!h.who || h.who === e.type); };
/** An enemy has fallen: a try for whatever has its home there, and in any case for what a kill changes. */
export function findFelled(sim: GameSim, p: Player, e: Enemy) {
  const f = p.finds, s = p.save;
  if (e.type !== 'dummy' && !p.dead) {
    if (f.owed.length) { f.owed = []; p.dirty = true; }
    if (f.brink) { f.brink = 0; s.hp = 1; sim.heal(p, p.stats.maxHp * 0.3, true); sim.notice(p, 'That will do. Your own heart takes over.', true); }
    const breath = findPower(s, 'held_breath'); if (breath) { p.until.veil = Math.max(p.until.veil ?? 0, sim.time + breath); p.until.gap = sim.time + breath + 6; p.dirty = true; }
    if (f.staked && on(sim, p, 'pact')) { const n = f.staked; f.staked = 0; p.until.pact = sim.time + ABILITIES.blood_pact.duration; sim.heal(p, n); }
    if (has(p, 'thief_of_hours')) { let any = false; for (const id of s.spells) if (p.cooldowns[id]) { delete p.cooldowns[id]; any = true; } if (any) p.dirty = true; }
  }
  const who = e.champion ?? (sim.def(e).boss ? e.type : null), floor = p.run?.floor ?? 0; let found = false;
  // What is still missing comes first, and one enemy never gives two.
  for (const id of findsFor(s.cls).filter((i) => lives(i, who, e)).sort((a, b) => Number(!!s.finds.got[a]) - Number(!!s.finds.got[b]))) {
    const dry = s.finds.dry[id] ?? 0; if (!found && sim.rng() < findChance(id, dry, floor)) { found = true; giveFind(sim, p, id); } else s.finds.dry[id] = dry + 1; p.dirty = true;
  }
  if (!found && p.run && sim.def(e).boss && sim.rng() < anyChance(floor)) { const l = findsFor(s.cls).filter((i) => FINDS[i].home.of !== 'hidden'), left = l.filter((i) => !s.finds.got[i]), from = left.length ? left : l; giveFind(sim, p, from[Math.floor(sim.rng() * from.length)]); }
}
/** Looks into a hidden place. */
export function openHidden(sim: GameSim, p: Player, id: string) {
  const h = Object.hasOwn(HIDDEN, id) ? HIDDEN[id as HiddenId] : null; if (!h) return; if (dist2(p.x, p.z, h.x, h.z) > 5) return sim.notice(p, 'Too far away.');
  if (books(p).opened.includes(id as HiddenId)) return sim.notice(p, 'There is nothing else in there.'); books(p).opened.push(id as HiddenId); p.dirty = true;
  sim.emit({ e: 'story', title: h.name, text: h.text }, p.save.id); for (const f of FIND_IDS) { const at = FINDS[f].home; if (at.of === 'hidden' && at.id === id) giveFind(sim, p, f); }
}

/** Rare visitors come and go. Each is in one of a few places, and not always there at all. */
interface Visitor { who: ChampionId; type: EnemyType; night: boolean; level: number; at: [number, number][] }
export const VISITORS: Visitor[] = [
  { who: 'snowmother', type: 'wolf', night: true, level: 6, at: [[-124, 120], [-96, 128], [-104, 84]] },
  { who: 'nobody', type: 'bandit', night: false, level: 6, at: [[-40, -52], [12, 134], [76, -26]] },
];
const VISIT_EVERY = 150, VISIT_FIRST = 40;
export class Visitors {
  private next = new Map<ChampionId, number>(); private here = new Map<ChampionId, number>();
  constructor(private sim: GameSim) { for (const v of VISITORS) this.next.set(v.who, VISIT_FIRST); }
  step() {
    const { sim } = this; for (const v of VISITORS) {
      const time = isNight(sim.time) === v.night, id = this.here.get(v.who), e = id === undefined ? undefined : sim.enemies.get(id);
      if (e && e.state !== 'dead') { if (!time && (e.state === 'idle' || e.state === 'patrol')) { sim.enemies.delete(e.id); this.here.delete(v.who); } continue; }
      if (id !== undefined) { this.here.delete(v.who); this.next.set(v.who, sim.time + VISIT_EVERY); continue; }
      if (time && sim.time >= this.next.get(v.who)!) { const [x, z] = v.at[Math.floor(sim.rng() * v.at.length)]; this.here.set(v.who, sim.visit(v.type, x, z, v.level, v.who).id); }
    }
  }
}

/* ---------- Choices the player makes ---------- */
/** False, with a word to the player, while they are fighting or still owe one of their finds. */
export const calmFor = (sim: GameSim, p: Player) => { const why = fighting(sim, p) ? 'You cannot change rare finds while fighting.' : p.finds.brink || p.finds.owed.length ? 'Not before you have paid what you owe.' : null; if (why) sim.notice(p, why); return !why; };
export function takeOff(sim: GameSim, p: Player, slot: SlotId) { if (!calmFor(sim, p)) return; delete p.save.equipment[slot]; dropFinds(p); refreshStats(p); }
export function findCommand(sim: GameSim, p: Player, cmd: Extract<Command, { c: 'find' }>) {
  const s = p.save;
  if (cmd.do === 'ask') { const id = rumour(p, cmd.npc); if (!id || !sim.nearNpc(p, cmd.npc)) return; s.finds.heard.push(id); p.dirty = true; return sim.emit({ e: 'gain', kind: 'clue', id, rank: 1 }, s.id); }
  if (!isFind(cmd.id) || !s.finds.got[cmd.id]) return; const id = cmd.id, slot = ITEMS[id].slot!, own = s.finds.got[id]!;
  if (cmd.do === 'wear') {
    if (s.equipment[slot] === id) return takeOff(sim, p, slot); if (fault(s, id) || !calmFor(sim, p)) return;
    const old = s.equipment[slot], others = wearing(s).filter((i) => i !== old); if (others.length >= FINDS_WORN) return sim.notice(p, `You can wear ${FINDS_WORN} rare finds at once. Take one off first.`);
    if (old && !isFind(old)) { if (!freeSlots(p)) return sim.notice(p, 'Your bag is full.'); addItem(p, old, 1); } s.equipment[slot] = id; dropFinds(p); return refreshStats(p);
  }
  if (cmd.do === 'melt') {
    const step = TEMPER[own.rank - 1]; if (!step || !sim.nearNpc(p, 'hakon')) return; if (spares(p) < step.spares) return sim.notice(p, 'You do not have enough spare copies.'); if (s.gold < step.gold) return sim.notice(p, 'You do not have enough gold.');
    s.gold -= step.gold; for (let i = 0; i < step.spares; i++) { const from = own.spare ? own : Object.values(s.finds.got).sort((a, b) => b.spare - a.spare)[0]; from.spare--; } own.rank++; refreshStats(p); return sim.notice(p, `${ITEMS[id].name} is stronger now.`, true);
  }
}
const spares = (p: Player) => Object.values(p.save.finds.got).reduce((n, g) => n + g.spare, 0);
/** What this villager could still tell the player. */
export const rumour = (p: Pick<Player, 'save'>, npc: string): FindId | null => findsFor(p.save.cls).find((id) => { const c = FINDS[id].clue; return !!c && 'npc' in c.from && c.from.npc === npc && !p.save.finds.got[id] && !p.save.finds.heard.includes(id); }) ?? null;
