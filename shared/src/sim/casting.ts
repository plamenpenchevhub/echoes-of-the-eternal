import { ABILITIES, type AbilityId, type School } from '../data/abilities';
import { RUNES, TRAPS_MAX, type HitExtra, type RuneId } from '../data/runes';
import { angleDiff, dist2 } from '../math';
import { lineBlocked, resolveCircle } from '../world/collision';
import { heightAt } from '../world/terrain';
import { burst, damageEnemy, enemiesWithin, hasTalent, targetProblem } from './combat';
import { castDeep, halfway, inscribe } from './deep';
import { abandoned, biteBack, errands, feastK, heat, kindle, lingers, lodge, nail, oneGround, sicken, takeRoot, smoulder, spellFree, spellSpent, swallow } from './finds';
import { begin, healOver, on, shield, socketed } from './path';
import { castCraft } from './craft';
import { resourceOf } from '../data/resources';
import { devotion, fate, knows, teacherOf, tune, type Tuned } from './pathSave';
import type { Blast, Bolt, BoltKind, Enemy, Ground, Player } from './types';
import type { GameSim } from './GameSim';

/** Pause after any ability or power before the next one can start. */
/** A press may arrive this much early. The player's clock can run a moment ahead, and a press on the exact beat must not be lost. */
export const EARLY = 0.06;
export const GCD = 0.5;
/** True when a rune changes the look of an ability's ground so much that its own effect no longer fits. */
export function reshaped(id: AbilityId, rune: RuneId | null) { const r = rune ? RUNES[rune] : null; return !!r && (!!r.form && !['throw', 'leap', 'hook', 'ride'].includes(r.form.f) || (!!r.set?.school && r.set.school !== ABILITIES[id].school)); }
/** The second press of a spell that is pressed twice was paid for with the first. */
const costOf = (sim: GameSim, p: Player, a: Tuned) => (halfway(p, a.id) ? 0 : devotion(p.save, 'hecate') && p.casts % 3 === 2 ? 0 : spellFree(sim, p) ? 0 : a.mana);
/** Takes the price of a spell: mana, or health for those who pay that way. It never kills. */
export function pay(sim: GameSim, p: Player, a: Tuned, cost: number) { p.save.mp -= cost; if (a.blood && !spellFree(sim, p) && !halfway(p, a.id) && !(devotion(p.save, 'hecate') && p.casts % 3 === 2)) p.save.hp = Math.max(1, p.save.hp - a.blood); }

/** Player asks to use an ability. Checks everything, then casts or starts the cast bar. */
export function useAbility(sim: GameSim, p: Player, id: AbilityId, target: number | null) {
  if (!ABILITIES[id] || ABILITIES[id].cls !== p.save.cls || p.dead) return;
  const a = tune(p.save, id);
  if (!knows(p.save, id)) return sim.notice(p, `You have not learned ${a.name} yet. ${teacherOf(id)} can teach you.`);
  if (on(sim, p, 'beast')) return sim.notice(p, 'The wolf knows no spells. Press G to turn back.');
  if (p.casting || sim.time < p.gcdUntil - EARLY) return;
  if ((p.cooldowns[id]?.t1 ?? 0) - EARLY > sim.time) return;
  if (p.save.mp < costOf(sim, p, a)) return sim.notice(p, `Not enough ${resourceOf(p.save.cls).name.toLowerCase()}.`);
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
  } else release(sim, p, id, target);
}

/* ---------- Building blocks ---------- */
export const luck = (sim: GameSim) => 0.92 + sim.rng() * 0.16;
export const force = (p: Player, a: Tuned) => a.base + p.stats.power * a.coef + p.stats.weapon * a.weapon;
export const stun = (sim: GameSim, p: Player, e: Enemy, s: number) => sim.ai.stun(e, s * (fate(p.save, 'choirmaster', 'power') ? 1.35 : 1));
export const root = (sim: GameSim, p: Player, e: Enemy, s: number) => sim.ai.root(e, s * (fate(p.save, 'choirmaster', 'power') ? 1.35 : 1));

/** Effects a rune adds to every enemy it strikes. */
function extras(sim: GameSim, p: Player, e: Enemy, key: string, h: HitExtra, amount: number, dealt: number, school: School) {
  if (h.leech) sim.mend(p, dealt * h.leech); if (h.mend) sim.mend(p, p.stats.maxHp * h.mend);
  if (h.chain) chain(sim, p, e, h.chain.n, amount * h.chain.k, school);
  if (e.state === 'dead') return;
  if (h.burn) sim.afflict(p, e, `${key}:burn`, school, amount * h.burn.k, h.burn.s);
  if (h.slow) sim.ai.slow(e, h.slow.k, h.slow.s); if (h.root) root(sim, p, e, h.root); if (h.stun) stun(sim, p, e, h.stun);
}
/** One hit of an ability on one enemy, at `k` of its strength. */
export function strike(sim: GameSim, p: Player, e: Enemy, a: Tuned, k = 1, raw = force(p, a) * luck(sim)) {
  const h = a.rune?.hit; let amount = raw * k; if (h?.execute && e.hp < e.maxHp * 0.35) amount *= 1 + h.execute;
  const dealt = damageEnemy(sim, p, e, amount, 'roll', a.school, 'ability', a.id);
  if (h) extras(sim, p, e, a.id, h, amount, dealt, a.school); if (a.dot) wound(sim, p, e, a, k); inscribe(sim, p, e, a.id);
  return { amount, dealt };
}
export function wound(sim: GameSim, p: Player, e: Enemy, a: Tuned, k = 1) {
  sim.afflict(p, e, a.id, a.school, (a.dot!.base + p.stats.power * a.dot!.coef) * k, a.duration, { leech: a.id === 'siphon_life' ? a.power : socketed(p, 'red_harvest') || socketed(p, 'shared_grief') ? 0.4 : 0, spread: (a.id === 'venom_arrow' && socketed(p, 'spreading_rot')) || (a.id === 'siphon_life' && socketed(p, 'last_drop')) ? 'all' : undefined });
  if (a.id === 'venom_arrow') sicken(sim, p, e);
}
/** Jumps from enemy to enemy, each at most once. */
function chain(sim: GameSim, p: Player, from: Enemy, n: number, amount: number, school: School) {
  const seen = new Set([from]); let at = from;
  for (let i = 0; i < n; i++) {
    const next = [...enemiesWithin(sim, at.x, at.y, at.z, 9)].filter((o) => !seen.has(o)).sort((a, b) => dist2(at.x, at.z, a.x, a.z) - dist2(at.x, at.z, b.x, b.z))[0]; if (!next) return;
    sim.emit({ e: 'arc', from: [at.x, at.y + 1, at.z], to: [next.x, next.y + 1, next.z], school }); damageEnemy(sim, p, next, amount, false, school, 'proc'); seen.add(next); at = next;
  }
}
/** Moves the player next to an enemy. The way is clear, because the target is in sight. */
export function dash(sim: GameSim, p: Player, e: Enemy) {
  const fx = p.x, fz = p.z, a = Math.atan2(p.x - e.x, p.z - e.z), d = Math.min(dist2(p.x, p.z, e.x, e.z), sim.def(e).radius + 1.7), r = resolveCircle(e.x + Math.sin(a) * d, e.y, e.z + Math.cos(a) * d, 0.45);
  if (lineBlocked(p.x, p.y, p.z, r.x, e.y, r.z)) return;
  p.x = r.x; p.z = r.z; p.y = heightAt(r.x, r.z); p.yaw = a + Math.PI; p.allowance = 9; sim.emit({ e: 'dash', source: p.save.id, x: p.x, y: p.y, z: p.z, fx, fz });
}
let nextZone = 1;
export const newZone = () => nextZone++;
/** Makes a stretch of ground dangerous. `show` draws it, unless the ability already has its own effect. */
export function layGround(sim: GameSim, p: Player, g: Omit<Ground, 'zone' | 'nextTick' | 'until' | 'y'> & { seconds: number; y?: number }, show: 'field' | 'cloud' | null) {
  const { seconds, ...rest } = g, zone = nextZone++, y = g.y ?? heightAt(g.x, g.z);
  p.grounds.push({ ...rest, y, zone, until: sim.time + seconds, nextTick: sim.time + Math.min(0.3, g.every) }); p.dirty = true;
  if (show) sim.emit({ e: 'zone', id: zone, source: p.save.id, follow: g.follow, shape: g.shape, x: g.x, z: g.z, r: g.r, yaw: g.yaw, time: seconds, school: g.school, look: show });
}
/** Something that erupts after a moment. The ground shows where. */
export function layBlast(sim: GameSim, p: Player, b: Omit<Blast, 'owner' | 'at' | 'y'>, after: number) {
  sim.blasts.push({ ...b, owner: p.save.id, y: heightAt(b.x, b.z), at: sim.time + after });
  sim.emit({ e: 'zone', id: nextZone++, source: p.save.id, follow: false, shape: 'circle', x: b.x, z: b.z, r: b.r, yaw: 0, time: after, school: b.school, look: 'mark' });
}
function layTrap(sim: GameSim, p: Player, a: Tuned, r: number) {
  const mine = p.traps.filter((t) => t.id === a.id); if (mine.length >= TRAPS_MAX) { p.traps = p.traps.filter((t) => t !== mine[0]); sim.emit({ e: 'zoneEnd', id: mine[0].zone }); }
  const zone = nextZone++; p.traps.push({ id: a.id, zone, x: p.x, y: p.y, z: p.z, r, armedAt: sim.time + 0.6, until: sim.time + 40 });
  sim.emit({ e: 'zone', id: zone, source: p.save.id, follow: false, shape: 'circle', x: p.x, z: p.z, r: 1.3, yaw: 0, time: 40, school: a.school, look: 'trap' });
}
export function launch(sim: GameSim, p: Player, e: Enemy, a: Tuned, kind: BoltKind, k = 1) {
  const time = Math.max(0.08, dist2(p.x, p.z, e.x, e.z) / a.speed); sim.bolts.push({ kind, owner: p.save.id, target: e.id, at: sim.time + time, ability: a.id, k });
  sim.emit({ e: 'projectile', kind, source: p.save.id, target: e.id, from: [p.x, p.y + 1.4, p.z], to: [e.x, e.y + 1, e.z], time, school: a.school });
}
/** The target and others near it. When there are too few enemies, the rest hit the target for half. */
export function spread(sim: GameSim, e: Enemy, n: number): { e: Enemy; k: number }[] {
  const more = [...enemiesWithin(sim, e.x, e.y, e.z, 12)].filter((o) => o !== e && o.type !== 'dummy' && o.state !== 'return').sort((a, b) => dist2(e.x, e.z, a.x, a.z) - dist2(e.x, e.z, b.x, b.z)).slice(0, n - 1), l = [{ e, k: 1 }, ...more.map((o) => ({ e: o, k: 1 }))];
  while (l.length < n) l.push({ e, k: 0.5 }); return l;
}
function raiseWall(sim: GameSim, p: Player, e: { x: number; y: number; z: number }, a: Tuned) {
  const w = a.rune!.form as { half: number; s: number; k: number };
  layGround(sim, p, { id: a.id, follow: false, shape: 'wall', x: e.x, y: e.y, z: e.z, r: w.half, yaw: Math.atan2(e.x - p.x, e.z - p.z), seconds: w.s, every: 1, amount: force(p, a) * w.k, school: a.school, crits: true, slow: a.id === 'bramble_snare' ? a.power : 0, pull: 0, leech: 0 }, 'field');
}
const SPLASHED = 0.5;

/** The ability takes effect. Also called when a cast bar completes. */
export function release(sim: GameSim, p: Player, id: AbilityId, target: number | null) {
  const a = tune(p.save, id), form = a.rune?.form, e = target === null ? undefined : sim.enemies.get(target), t = sim.time;
  if (a.target === 'enemy') { const problem = targetProblem(sim, p, e, a.range + 4); if (problem) return sim.notice(p, problem); }
  const cost = costOf(sim, p, a);
  if (p.save.mp < cost) return;
  if (a.id !== p.last.id) p.last = { id: a.id, school: a.school, turned: p.last.school !== null && p.last.school !== a.school };
  else p.last.turned = false;
  if (a.deep) { castDeep(sim, p, a, e, cost); return; }
  pay(sim, p, a, cost); p.casts++;
  const lucky = a.cooldown > 2 && devotion(p.save, 'hecate') >= 3 && sim.rng() < 0.2;
  // Ready again at once, but still a new use: other rules tell one cast from the next by when it began.
  if (lucky) sim.notice(p, 'Threefold. It is ready again.', true); p.cooldowns[id] = { t0: t, t1: lucky ? t : t + a.cooldown };
  spellSpent(sim, p, id); p.dirty = true;
  sim.emit({ e: 'ability', source: p.save.id, id, rune: a.rune?.id ?? null, target, x: p.x, z: p.z });
  if (a.target === 'enemy') p.autoAttack = true;
  const gain = () => { p.save.mp = Math.min(p.stats.maxMp, p.save.mp + a.gain); };
  const shown = reshaped(id, a.rune?.id ?? null) ? ('field' as const) : null;
  const area = (at: { x: number; y: number; z: number }, extra = 0, follow = false, pull = 0) => {
    if (form?.f === 'sunken') return layBlast(sim, p, { id, x: at.x, z: at.z, r: a.radius, amount: force(p, a) * form.k, school: a.school, stun: 0, hit: a.rune?.hit }, form.after);
    follow ||= form?.f === 'follow'; oneGround(sim, p, id); layGround(sim, p, { id, follow, shape: 'circle', x: at.x, y: at.y, z: at.z, r: a.radius, yaw: 0, seconds: a.duration + extra, every: a.interval, amount: force(p, a), school: a.school, crits: true, slow: a.power, pull, leech: 0, hit: a.rune?.hit }, shown);
  };
  /** Hits everything around a point except the main target, for part of the damage. */
  const around = (c: { x: number; y: number; z: number }, amount: number, radius: number) => { const hit = [...enemiesWithin(sim, c.x, c.y, c.z, radius)].filter((o) => o !== e); for (const o of hit) { damageEnemy(sim, p, o, amount * SPLASHED, false, a.school, 'ability', id); if (a.rune?.hit?.mend) sim.mend(p, p.stats.maxHp * a.rune.hit.mend); } return hit; };
  if (form?.f === 'trap') return layTrap(sim, p, a, form.r);
  if (form?.f === 'leap' || form?.f === 'ride') dash(sim, p, e!);
  if (form?.f === 'hook') { sim.emit({ e: 'arc', from: [p.x, p.y + 1, p.z], to: [e!.x, e!.y + 1, e!.z], school: 'physical' }); sim.ai.drag(e!, p.x, p.z, sim.def(e!).radius + 1.6); }
  if (form?.f === 'wall' && !a.speed) return raiseWall(sim, p, e!, a);

  switch (id) {
    case 'holy_strike': case 'cleave': {
      if (form?.f === 'throw') return launch(sim, p, e!, a, id === 'cleave' ? 'axe' : 'hammer');
      const r = strike(sim, p, e!, a); gain(); if (id === 'holy_strike') { if (hasTalent(p, 'zealot')) around(p, r.amount, 3.6); } else rewound(sim, p, [e!, ...around(p, r.amount, a.radius)]);
      break;
    }
    case 'shield_bash': case 'rend': {
      const r = form?.f === 'blast' ? form.r : 0, long = a.duration + (hasTalent(p, 'judgement') ? 1 : 0); if (r) sim.emit({ e: 'impact', x: e!.x, z: e!.z, r, school: a.school });
      for (const o of r ? [...enemiesWithin(sim, e!.x, e!.y, e!.z, r)] : [e!]) { strike(sim, p, o, a); if (id === 'shield_bash' && !nail(sim, p, o)) stun(sim, p, o, long); }
      break;
    }
    case 'divine_shield': p.divineUntil = t + a.duration; if (socketed(p, 'last_light')) p.until.lastLight = Infinity; break;
    case 'consecration': area(p); break;
    case 'healing_light': {
      const n = force(p, a) * luck(sim) * (sim.rng() < p.stats.crit ? 1.6 : 1); if (hasTalent(p, 'martyr')) shield(sim, p, n * 0.5, 8);
      if (socketed(p, 'slow_dawn')) { healOver(sim, p, 'dawn', n, 8); break; } sim.heal(p, n);
      if (socketed(p, 'smiting_mercy')) { sim.emit({ e: 'impact', x: p.x, z: p.z, r: 7, school: 'holy' }); burst(sim, p, p, 7, n, 'holy', 'ability'); }
      break;
    }
    case 'arcane_shield': p.absorb = Math.max(t < p.absorbUntil ? p.absorb : 0, force(p, a) * (hasTalent(p, 'mirrorglass') ? 1.5 : 1)); p.absorbUntil = t + a.duration; begin(sim, p, 'shell', a.duration); if (socketed(p, 'volatile')) p.until.volatile = Infinity; break;
    case 'arcane_bolt': case 'fireball': case 'swift_shot': case 'venom_arrow': if (form?.f === 'split') for (const o of spread(sim, e!, form.n)) launch(sim, p, o.e, a, id === 'fireball' ? 'skull' : id, form.k * o.k); else launch(sim, p, e!, a, id); break;
    case 'frost_nova': { const c = e ?? p; if (form?.f === 'distant') sim.emit({ e: 'impact', x: c.x, z: c.z, r: a.radius, school: a.school }); for (const o of [...enemiesWithin(sim, c.x, c.y, c.z, a.radius)]) { strike(sim, p, o, a); if (a.power && !a.rune?.hit?.root) sim.ai.slow(o, a.power, a.duration); if (hasTalent(p, 'deep_frost')) root(sim, p, o, 2); } break; }
    case 'lightning_strike': {
      const near = hasTalent(p, 'stormcaller') ? [...enemiesWithin(sim, e!.x, e!.y, e!.z, 9)].filter((o) => o !== e).slice(0, 2) : [], sent = errands(sim, p, e!), r = strike(sim, p, e!, a, sent.k);
      for (const o of sent.more) { sim.emit({ e: 'arc', from: [o.x, o.y + 11, o.z], to: [o.x, o.y + 0.6, o.z], school: a.school }); strike(sim, p, o, a); } setOff(sim, p);
      for (const o of near) { sim.emit({ e: 'impact', x: o.x, z: o.z, r: 1.5, school: a.school }); damageEnemy(sim, p, o, r.amount * SPLASHED, false, a.school, 'proc'); }
      if (form?.f === 'cloud') cloud(sim, p, e!, a, form);
      break;
    }
    case 'bramble_snare': for (const o of [...enemiesWithin(sim, e!.x, e!.y, e!.z, a.radius)]) { strike(sim, p, o, a); root(sim, p, o, a.duration); } break;
    case 'winds_grace': p.graceUntil = t + a.duration; if (socketed(p, 'gale')) { sim.emit({ e: 'impact', x: p.x, z: p.z, r: 7, school: 'nature' }); for (const o of [...enemiesWithin(sim, p.x, p.y, p.z, 7)]) { sim.ai.drag(o, p.x, p.z, 10); sim.ai.slow(o, 0.5, 4); sim.ai.provoke(o, p.save.id); } } break;
    case 'rain_of_arrows': area(e ?? p, hasTalent(p, 'tempest') ? 2 : 0); break;
    case 'blood_howl':
      p.howlUntil = t + a.duration; if (socketed(p, 'blood_price')) p.save.hp = Math.max(1, p.save.hp - p.stats.maxHp * 0.12);
      if (socketed(p, 'terror')) for (const o of [...enemiesWithin(sim, p.x, p.y, p.z, 8)]) { stun(sim, p, o, 1.5); sim.ai.provoke(o, p.save.id); }
      break;
    case 'crimson_feast': {
      const eaten = swallow(sim, p, e!), r = eaten === null ? strike(sim, p, e!, a, feastK(sim, p, e!)) : { dealt: eaten }; if (eaten === null && e!.state !== 'dead' && feastK(sim, p, e!) === 1) biteBack(sim, p);
      const n = r.dealt * (hasTalent(p, 'bloodthirst') ? 1 : a.power), spare = n - (p.stats.maxHp - p.save.hp); sim.heal(p, n);
      if (spare > 0 && socketed(p, 'overflowing_cup')) shield(sim, p, spare, 8);
      if (e!.state === 'dead' && socketed(p, 'feeding_frenzy')) { delete p.cooldowns[id]; p.save.mp = Math.min(p.stats.maxMp, p.save.mp + cost); }
      break;
    }
    case 'whirlwind': area(form?.f === 'distant' ? e! : p, hasTalent(p, 'cyclone') ? 2 : 0, form?.f !== 'distant', socketed(p, 'maelstrom') ? 8 : 0); break;
    default: castCraft(sim, p, a, e, { gain, around });
  }
}
/** Talent: Cleave renews Rend. */
function rewound(sim: GameSim, p: Player, hit: Enemy[]) { if (hasTalent(p, 'open_wounds')) for (const o of hit) { const d = o.dots.find((v) => v.owner === p.save.id && v.key === 'rend'); if (d) d.left = ABILITIES.rend.duration; } }
const cloud = (sim: GameSim, p: Player, at: { x: number; y: number; z: number }, a: Tuned, f: { r: number; s: number; k: number }) => layGround(sim, p, { id: a.id, follow: false, shape: 'circle', x: at.x, y: at.y, z: at.z, r: f.r, yaw: 0, seconds: f.s, every: 1, amount: force(p, a) * f.k, school: a.school, crits: true, slow: 0, pull: 0, leech: 0 }, 'cloud');

/** A bolt arrives. */
export function landBolt(sim: GameSim, b: Bolt) {
  const p = sim.players.get(b.owner), e = sim.enemies.get(b.target);
  if (!p || !e || e.state === 'dead') return;
  if (b.raw) { const plain = b.kind === 'wand' || b.kind === 'shot', dealt = damageEnemy(sim, p, e, b.raw.amount, plain ? 'roll' : false, b.raw.school, plain ? 'basic' : 'proc'); if (b.kind === 'shot') lodge(sim, p, e, dealt); return; }
  const a = tune(p.save, b.ability!), form = a.rune?.form;
  p.save.mp = Math.min(p.stats.maxMp, p.save.mp + a.gain * Math.min(1, b.k));
  if (form?.f === 'wall') return raiseWall(sim, p, e, a);
  if (a.id === 'fireball' && smoulder(sim, p, e, force(p, a) * luck(sim) * b.k)) return;
  const near = a.radius ? [...enemiesWithin(sim, e.x, e.y, e.z, a.radius)].filter((o) => o !== e) : [], at = { x: e.x, y: e.y, z: e.z }, r = strike(sim, p, e, a, b.k);
  if (a.id === 'soul_lance' && hasTalent(p, 'cold_lance')) sim.ai.slow(e, 0.35, 3); if (a.id === 'shadow_strike' && hasTalent(p, 'long_knives')) for (const o of [...enemiesWithin(sim, at.x, at.y, at.z, 3.8)]) if (o !== e) damageEnemy(sim, p, o, r.amount * SPLASHED, false, a.school, 'ability', a.id);
  if (a.radius) { sim.emit({ e: 'impact', x: at.x, z: at.z, r: a.radius, school: a.school }); for (const o of near) { damageEnemy(sim, p, o, r.amount * SPLASHED, false, a.school, 'ability', a.id); if (a.rune?.hit?.mend) sim.mend(p, p.stats.maxHp * a.rune.hit.mend); } }
  if (a.id === 'cleave') rewound(sim, p, [e, ...near]); if (a.id === 'swift_shot') lodge(sim, p, e, r.dealt);
  if (a.id === 'holy_strike' && hasTalent(p, 'zealot')) for (const o of [...enemiesWithin(sim, at.x, at.y, at.z, 3.6)]) if (o !== e) damageEnemy(sim, p, o, r.amount * SPLASHED, false, a.school, 'ability', a.id);
  if (a.id === 'swift_shot' && hasTalent(p, 'split_shot')) { const o = [...enemiesWithin(sim, at.x, at.y, at.z, 8)].find((v) => v !== e); if (o) damageEnemy(sim, p, o, r.amount * SPLASHED, false, a.school, 'proc'); }
  if (a.id === 'venom_arrow' && hasTalent(p, 'creeping_venom')) sim.ai.slow(e, 0.4, a.duration);
  if (a.id === 'fireball' && hasTalent(p, 'kindling')) sim.afflict(p, e, 'kindling', a.school, r.amount * 0.5, 6);
  if (form?.f === 'cloud') cloud(sim, p, at, a, form);
}

/** Every ember that has been waiting goes off. */
function setOff(sim: GameSim, p: Player) {
  const l = kindle(p); if (!l.length) return; const a = tune(p.save, 'fireball');
  for (const b of l) {
    const e = sim.enemies.get(b.enemy); if (!e || e.state === 'dead') continue; const near = a.radius ? [...enemiesWithin(sim, e.x, e.y, e.z, a.radius)].filter((o) => o !== e) : []; sim.emit({ e: 'impact', x: e.x, z: e.z, r: a.radius || 1.5, school: a.school });
    const r = strike(sim, p, e, a, 1, b.amount); for (const o of near) damageEnemy(sim, p, o, r.amount * SPLASHED, false, a.school, 'ability', a.id); if (hasTalent(p, 'kindling')) sim.afflict(p, e, 'kindling', a.school, r.amount * 0.5, 6);
  }
}

const inGround = (g: Ground, x: number, z: number, body: number) => {
  if (g.shape === 'circle') return true; const d = dist2(g.x, g.z, x, z), turn = angleDiff(g.yaw, Math.atan2(x - g.x, z - g.z)); return Math.abs(Math.cos(turn) * d) < 1.2 + body;
};
/** Grounds, traps and delayed eruptions. */
export function stepGrounds(sim: GameSim) {
  const t = sim.time;
  for (const p of sim.players.values()) {
    if (p.dead) continue;
    for (const g of [...p.grounds]) {
      if (abandoned(p, g)) { sim.emit({ e: 'zoneEnd', id: g.zone }); g.until = t; } else if (t >= g.until) lingers(sim, p, g);
      if (t >= g.until) { p.grounds = p.grounds.filter((o) => o !== g); p.dirty = true; continue; }
      if (g.follow) { g.x = p.x; g.y = p.y; g.z = p.z; }
      if (t < g.nextTick) continue; g.nextTick += g.every;
      if (g.pull) for (const e of [...enemiesWithin(sim, g.x, g.y, g.z, g.pull)]) if (dist2(e.x, e.z, g.x, g.z) > 2.4) sim.ai.drag(e, g.x, g.z, Math.max(2, dist2(e.x, e.z, g.x, g.z) - 1.6));
      const own = Object.hasOwn(ABILITIES, g.id), hot = heat(p, g);
      for (const e of [...enemiesWithin(sim, g.x, g.y, g.z, g.r)]) {
        if (!inGround(g, e.x, e.z, sim.def(e).radius)) continue; const amount = g.amount * hot * luck(sim), dealt = damageEnemy(sim, p, e, amount, g.crits ? 'roll' : false, g.school, own ? 'ability' : 'proc', own ? (g.id as AbilityId) : undefined);
        if (g.leech) sim.mend(p, dealt * g.leech); if (g.hit) extras(sim, p, e, g.id, g.hit, amount, dealt, g.school); if (g.slow) sim.ai.slow(e, g.slow, g.every + 0.2);
      }
      if (g.id === 'consecration' && hasTalent(p, 'sanctuary')) sim.heal(p, p.stats.maxHp * 0.03);
    }
    for (const trap of [...p.traps]) {
      const drop = () => { p.traps = p.traps.filter((o) => o !== trap); sim.emit({ e: 'zoneEnd', id: trap.zone }); }; if (t > trap.until) { drop(); continue; }
      if (t < trap.armedAt || ![...enemiesWithin(sim, trap.x, trap.y, trap.z, 1.5)].some((e) => e.type !== 'dummy')) continue; drop();
      const a = tune(p.save, trap.id); sim.emit({ e: 'impact', x: trap.x, z: trap.z, r: trap.r, school: a.school });
      for (const e of [...enemiesWithin(sim, trap.x, trap.y, trap.z, trap.r)]) { strike(sim, p, e, a); if (trap.id === 'bramble_snare') root(sim, p, e, a.duration); if (trap.id === 'thornbind' && !takeRoot(sim, p, e)) root(sim, p, e, a.power); }
    }
  }
  const due = sim.blasts.filter((b) => b.at <= t); if (!due.length) return; sim.blasts = sim.blasts.filter((b) => b.at > t);
  for (const b of due) {
    const p = sim.players.get(b.owner); if (!p || p.dead) continue; sim.emit({ e: 'impact', x: b.x, z: b.z, r: b.r, school: b.school }); const own = Object.hasOwn(ABILITIES, b.id);
    for (const e of [...enemiesWithin(sim, b.x, b.y, b.z, b.r)]) { const amount = b.amount * luck(sim), dealt = damageEnemy(sim, p, e, amount, 'roll', b.school, own ? 'ability' : 'proc', own ? (b.id as AbilityId) : undefined); if (b.hit) extras(sim, p, e, b.id, b.hit, amount, dealt, b.school); if (b.stun) stun(sim, p, e, b.stun); }
  }
}
