import { hasTalent, burst, damageEnemy, enemiesWithin, launchRaw } from './combat';
import { dash, force, launch, layBlast, layGround, luck, root, spread, strike, stun } from './casting';
import { begin, healOver, on, shield, socketed } from './path';
import { alliesOf, dismissAlly, summonAlly } from './allies';
import { throwCup } from './deep';
import { biteWith, echoLance, hold, stake, staked, takeRoot } from './finds';
import { tune, type Tuned } from './pathSave';
import { dist2 } from '../math';
import { lineBlocked, resolveCircle } from '../world/collision';
import { heightAt, inDelve, WORLD_BOUND } from '../world/terrain';
import type { BoltKind, Enemy, Player } from './types';
import type { GameSim } from './GameSim';

/** What the four younger callings do, and every art and ultimate. The rest is in `casting.ts`. */
const BOLTS: Partial<Record<Tuned['id'], BoltKind>> = { shadow_strike: 'dagger', umbral_daggers: 'dagger', sanguine_bolt: 'sanguine_bolt', soul_lance: 'soul_lance', wild_cleave: 'spear' };
const near = (sim: GameSim, e: Enemy, r: number, n: number) => [...enemiesWithin(sim, e.x, e.y, e.z, r)].filter((o) => o !== e && o.state !== 'return' && o.type !== 'dummy').sort((a, b) => dist2(e.x, e.z, a.x, a.z) - dist2(e.x, e.z, b.x, b.z)).slice(0, n);
/** The player, and everyone on their side close enough to share a kindness. */
const friends = (sim: GameSim, p: Player, r: number) => [...sim.players.values()].filter((o) => o === p || (!o.dead && !!o.run === !!p.run && dist2(o.x, o.z, p.x, p.z) <= r && Math.abs(o.y - p.y) < 6));
const thread = (sim: GameSim, a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, school: Tuned['school']) => sim.emit({ e: 'arc', from: [a.x, a.y + 1, a.z], to: [b.x, b.y + 1, b.z], school });
/** Shadow Strike likes them standing still. */
export const edge = (sim: GameSim, e: Enemy, a: Tuned) => (a.id === 'shadow_strike' && (e.state === 'stunned' || sim.time < e.slowUntil || sim.time < e.rootUntil) ? 1 + a.power : 1);

/** Moves the player along the ground until something is in the way. */
function slide(sim: GameSim, p: Player, yaw: number, far: number) {
  const fx = p.x, fz = p.z; let at = { x: p.x, y: p.y, z: p.z };
  for (let d = 0.5; d <= far; d += 0.5) {
    const x = fx + Math.sin(yaw) * d, z = fz + Math.cos(yaw) * d, y = heightAt(x, z);
    if ((!inDelve(x) && Math.abs(x) > WORLD_BOUND) || Math.abs(z) > WORLD_BOUND || Math.abs(y - at.y) > 0.9 || lineBlocked(at.x, at.y, at.z, x, y, z, 0.45) || resolveCircle(x, y, z, 0.45).hit) break; at = { x, y, z };
  }
  Object.assign(p, at); p.allowance = 9; sim.emit({ e: 'dash', source: p.save.id, ...at, fx, fz });
}

export interface Craft { gain: () => void; around: (c: { x: number; y: number; z: number }, amount: number, radius: number) => Enemy[] }
export function castCraft(sim: GameSim, p: Player, a: Tuned, e: Enemy | undefined, { gain, around }: Craft) {
  const t = sim.time, form = a.rune?.form, kind = BOLTS[a.id], hearts = p.stats.maxHp;
  const inside = (c: { x: number; y: number; z: number }, r: number) => [...enemiesWithin(sim, c.x, c.y, c.z, r)].filter((o) => o.state !== 'return');
  if (form?.f === 'throw') return launch(sim, p, e!, a, kind!, edge(sim, e!, a));
  switch (a.id) {
    /* ---------- Nightblade ---------- */
    case 'shadow_strike': { const r = strike(sim, p, e!, a, edge(sim, e!, a)); if (hasTalent(p, 'long_knives')) around(p, r.amount, 3.8); break; }
    case 'umbral_daggers': { const [n, k] = form?.f === 'split' ? [form.n, form.k] : [3, 1]; for (const o of spread(sim, e!, n)) launch(sim, p, o.e, a, kind!, o.k * k); break; }
    case 'crippling_cut': { const r = form?.f === 'blast' ? form.r : 0; if (r) sim.emit({ e: 'impact', x: e!.x, z: e!.z, r, school: a.school }); for (const o of r ? inside(e!, r) : [e!]) { strike(sim, p, o, a); if (a.power) sim.ai.slow(o, a.power, 5); } break; }
    case 'veil_of_shadows':
      begin(sim, p, 'veil', a.duration); begin(sim, p, 'gap', a.duration + 6); if (socketed(p, 'quiet_breath')) healOver(sim, p, 'breath', hearts * 0.18, a.duration);
      if (socketed(p, 'left_behind')) layBlast(sim, p, { id: a.id, x: p.x, z: p.z, r: 6, amount: (8 + p.stats.power * 0.7 + p.stats.weapon * 0.5), school: 'shadow', stun: 0, hit: { slow: { k: 0.5, s: 4 } } }, 0.8);
      break;
    case 'deaths_embrace': {
      dash(sim, p, e!); strike(sim, p, e!, a, e!.hp < e!.maxHp * 0.4 ? 1 + a.power : 1);
      if (e!.state === 'dead') { begin(sim, p, 'veil', 2); const cd = p.cooldowns.deaths_embrace; if (cd) cd.t1 = cd.t0 + (cd.t1 - cd.t0) / 2; }
      break;
    }
    /* ---------- Bloodweaver ---------- */
    case 'sanguine_bolt': case 'soul_lance': if (a.id === 'sanguine_bolt') throwCup(sim, p, e!); else echoLance(sim, p, e!, force(p, a) * luck(sim)); if (form?.f === 'split') for (const o of spread(sim, e!, form.n)) launch(sim, p, o.e, a, kind!, o.k * form.k); else launch(sim, p, e!, a, kind!); break;
    case 'siphon_life': {
      const held = form?.f === 'blast' ? inside(e!, form.r).map((o) => ({ o, k: 1 })) : [{ o: e!, k: 1 }, ...(hasTalent(p, 'second_thread') ? near(sim, e!, 8, 1).map((o) => ({ o, k: 0.5 })) : [])];
      for (const { o, k } of held) { thread(sim, p, o, 'blood'); sim.mend(p, strike(sim, p, o, a, k).dealt * a.power); } break;
    }
    case 'crimson_chains': { const l = [e!, ...near(sim, e!, a.radius, socketed(p, 'many_links') ? 5 : 2)]; hold(sim, p, l.filter((o) => o.type !== 'dummy').map((o) => o.id)); for (const o of l) { if (o !== e) thread(sim, e!, o, 'blood'); strike(sim, p, o, a); root(sim, p, o, a.duration); } break; }
    case 'blood_pact': {
      const price = Math.min(p.save.hp - 1, p.save.hp * (stake(p) ?? (socketed(p, 'small_print') ? 0.07 : socketed(p, 'signed_twice') ? 0.25 : 0.15))); p.save.hp -= price; staked(p, price); gain(); begin(sim, p, 'pact', a.duration);
      if (socketed(p, 'red_seal')) shield(sim, p, price * 3, 8); break;
    }
    case 'crimson_dominion': layGround(sim, p, { id: a.id, follow: true, shape: 'circle', x: p.x, y: p.y, z: p.z, r: a.radius, yaw: 0, seconds: a.duration, every: a.interval, amount: force(p, a), school: a.school, crits: true, slow: 0.25, pull: 0, leech: a.power }, 'field'); break;
    /* ---------- Warden ---------- */
    case 'wild_cleave': { const r = strike(sim, p, e!, a); gain(); around(p, r.amount, a.radius); biteWith(sim, p, e!); break; }
    case 'thornbind': for (const o of inside(p, a.radius)) { strike(sim, p, o, a); if (!takeRoot(sim, p, o)) root(sim, p, o, a.power); taunt(o, p); } break;
    case 'natures_embrace': {
      const whole = force(p, a) * luck(sim), rest = socketed(p, 'first_rain') ? 0.5 : 1; if (socketed(p, 'barkskin')) begin(sim, p, 'bark', a.duration); begin(sim, p, 'embrace', a.duration);
      for (const o of friends(sim, p, a.radius)) { if (rest < 1) sim.heal(o, whole * 0.5); healOver(sim, o, 'embrace', whole * rest, a.duration); } break;
    }
    case 'spirit_companion': {
      for (const o of alliesOf(sim, p, a.id)) dismissAlly(sim, o); const two = socketed(p, 'two_of_them');
      for (const turn of two ? [1.2, -1.2] : [1.2]) summonAlly(sim, p, 'wolf', { ability: a.id, school: a.school, amount: force(p, a), every: a.interval, seconds: a.duration, size: socketed(p, 'old_one') ? 1.35 : two ? 0.85 : 1 }, turn); break;
    }
    case 'wrath_of_the_ancients': begin(sim, p, 'wrath', a.duration); p.until.quake = t + 0.3; break;
    /* ---------- Soulbinder ---------- */
    case 'wraithcall': {
      const mine = alliesOf(sim, p, a.id).sort((x, y) => x.until - y.until); while (mine.length >= a.power) dismissAlly(sim, mine.shift()!);
      summonAlly(sim, p, 'wraith', { ability: a.id, school: a.school, amount: force(p, a), every: a.interval, seconds: a.duration, size: socketed(p, 'old_friend') ? 1.15 : 1 }, [1.4, -1.4, 3.1][mine.length] ?? 0); break;
    }
    case 'spirit_ward': for (const o of friends(sim, p, a.radius)) { shield(sim, o, force(p, a) * luck(sim), a.duration); begin(sim, o, 'ward', a.duration); } if (socketed(p, 'watchful_dead')) p.until.watch = Infinity; if (socketed(p, 'kept_warm')) sim.heal(p, hearts * 0.15); break;
    case 'soul_chains': for (const o of [e!, ...near(sim, e!, a.radius, socketed(p, 'long_chain') ? 7 : 3)]) { if (o !== e) thread(sim, e!, o, 'shadow'); strike(sim, p, o, a); sim.ai.slow(o, a.power, 5); } break;
    case 'army_of_the_forgotten': for (let i = 0; i < a.power; i++) summonAlly(sim, p, 'wraith', { ability: a.id, school: a.school, amount: force(p, a), every: a.interval, seconds: a.duration, size: 0.95 }, ((i + 0.5) / a.power) * Math.PI * 2 - Math.PI); break;
    /* ---------- The elder callings ---------- */
    case 'rift_step': layBlast(sim, p, { id: a.id, x: p.x, z: p.z, r: a.radius, amount: force(p, a), school: a.school, stun: 0 }, 0.35); slide(sim, p, p.yaw, a.range); break;
    case 'arcane_nova': for (const o of inside(p, a.radius)) { strike(sim, p, o, a); sim.ai.drag(o, p.x, p.z, a.radius + 3); } break;
    case 'divine_reckoning': { const l = inside(p, a.radius); for (const o of l) { sim.emit({ e: 'arc', from: [o.x, o.y + 13, o.z], to: [o.x, o.y + 0.4, o.z], school: 'holy' }); strike(sim, p, o, a); stun(sim, p, o, a.duration); } if (l.length) sim.heal(p, hearts * a.power * l.length); break; }
    case 'cataclysm': (['fire', 'frost', 'storm'] as const).forEach((school, i) => layBlast(sim, p, { id: a.id, x: e!.x, z: e!.z, r: a.radius, amount: force(p, a), school, stun: i === 2 ? a.duration : 0, hit: i === 1 ? { slow: { k: 0.5, s: 4 } } : undefined }, 0.25 + i * 0.7)); break;
    case 'wild_hunt': begin(sim, p, 'hunt', a.duration); break;
    case 'final_account': { const k = 2 - p.save.hp / hearts; let sum = 0; for (const o of inside(p, a.radius)) sum += strike(sim, p, o, a, k).dealt; if (sum) sim.heal(p, sum * a.power); break; }
  }
}
/** Puts the player at the top of an enemy's list. */
function taunt(e: Enemy, p: Player) { if (e.type !== 'dummy' && e.state !== 'dead') e.threat.set(p.save.id, Math.max(0, ...e.threat.values()) + 5); }

/** Spells that go on for a while. */
export function stepCraft(sim: GameSim, p: Player) {
  const t = sim.time;
  if (on(sim, p, 'hunt') && !on(sim, p, 'huntShot')) {
    const a = tune(p.save, 'wild_hunt'); p.until.huntShot = t + a.interval; const own = p.target === null ? undefined : sim.enemies.get(p.target);
    const l = [...enemiesWithin(sim, p.x, p.y, p.z, a.range)].filter((e) => e.state !== 'return' && (e.type !== 'dummy' || e === own)).sort((x, y) => dist2(p.x, p.z, x.x, x.z) - dist2(p.x, p.z, y.x, y.z)); if (l[0]) launchRaw(sim, p, l[0], 'swift_shot', 38, force(p, a) * luck(sim), a.school);
  }
  if (on(sim, p, 'wrath') && !on(sim, p, 'quake')) {
    const a = tune(p.save, 'wrath_of_the_ancients'); p.until.quake = t + a.interval; sim.emit({ e: 'impact', x: p.x, z: p.z, r: a.radius, school: a.school });
    for (const e of [...enemiesWithin(sim, p.x, p.y, p.z, a.radius)]) strike(sim, p, e, a);
  }
  if (p.until.watch && (p.absorb <= 0 || t >= p.absorbUntil)) { delete p.until.watch; const a = tune(p.save, 'spirit_ward'); sim.emit({ e: 'impact', x: p.x, z: p.z, r: 7, school: 'shadow' }); burst(sim, p, p, 7, force(p, a) * 0.9, 'shadow'); }
  if (p.absorb <= 0 && on(sim, p, 'ward')) { delete p.until.ward; p.dirty = true; }
}
/** A blow struck in return, for those who grow thorns or carry embers. */
export function strikeBack(sim: GameSim, p: Player, src: Enemy, share: number, school: Tuned['school']) { if (src.state !== 'dead') damageEnemy(sim, p, src, share, false, school, 'proc'); }
