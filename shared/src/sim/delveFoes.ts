import type { AbilityId } from '../data/abilities';
import { GUARD_ANGLE } from '../data/delve';
import { angleDiff, dist2, TAU } from '../math';
import { lineBlocked, resolveCircle } from '../world/collision';
import type { EnemyAI } from './EnemyAI';
import type { Enemy, Hazard, HitTag, Player } from './types';
import type { GameSim } from './GameSim';

/** How the enemies of the Restless Deep fight. Each punishes one habit, and shows clearly what it wants instead. */
const FRONT = GUARD_ANGLE, OPEN = 2.6, SONG = 2.2, SONG_BREAK = 0.3;
/** How fast each turns towards its target, in radians a second. Shields turn slowly, so that somebody can walk round them. */
export const turnOf = (e: Enemy) => (e.type === 'warden' ? 1.5 : e.type === 'captain' ? 1.9 : 7);
export const shielded = (sim: GameSim, e: Enemy) => (e.type === 'warden' || e.type === 'captain') && e.state !== 'dead' && e.state !== 'stunned' && sim.time >= e.openUntil;

/** The share of a hit that these enemies let through. */
export function letThrough(sim: GameSim, p: Player, e: Enemy, tag: HitTag, via: AbilityId | undefined): number {
  if (tag === 'dot' || tag === 'debt') return 1;
  if (shielded(sim, e) && Math.abs(angleDiff(e.yaw, Math.atan2(p.x - e.x, p.z - e.z))) < FRONT) { sim.emit({ e: 'block', target: e.id, source: p.save.id, heard: false }, p.save.id); return e.type === 'captain' ? 0.25 : 0.12; }
  if (e.type !== 'listener' || tag !== 'ability' || !via || e.state === 'stunned') return 1;
  const cast = p.cooldowns[via]?.t0 ?? 0, h = e.heard;
  if (h?.id === via && h.cast === cast) return h.stopped ? 0.15 : 1;
  const again = h?.id === via; e.heard = { id: via, cast, stopped: again, next: h?.next ?? 0 };
  if (!again) { sim.emit({ e: 'heard', enemy: e.id, id: via }, p.save.id); return 1; }
  sim.emit({ e: 'block', target: e.id, source: p.save.id, heard: true }, p.save.id);
  if (sim.time >= e.heard.next) { e.heard.next = sim.time + 1.4; sim.ai.hazard(e, { shape: 'circle', x: p.x, z: p.z, r: 2.6, yaw: 0, arc: 0, damage: e.damage * 1.5, school: 'shadow', visible: true }, 0.8); }
  return 0.15;
}

/* ---------- The singer ---------- */
/** Keeps its distance, heals whoever needs it most, and throws grief at the player otherwise. */
export function stepSinger(ai: EnemyAI, sim: GameSim, e: Enemy, p: Player, way: { x: number; z: number }, dt: number) {
  const t = sim.time, d = dist2(e.x, e.z, p.x, p.z), seen = !lineBlocked(e.x, e.y, e.z, p.x, p.y, p.z), def = sim.def(e);
  if (t >= e.nextAttack) {
    const hurt = [...sim.enemies.values()].filter((o) => o !== e && o.group === e.group && o.state !== 'dead' && o.type !== 'singer' && o.hp < o.maxHp * 0.92 && dist2(o.x, o.z, e.x, e.z) < 20).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt) {
      e.song = { target: hurt.id, hp: e.hp }; e.state = 'windup'; e.stateUntil = t + SONG; e.nextAttack = t + SONG + 2.6 / e.haste; e.yaw = Math.atan2(hurt.x - e.x, hurt.z - e.z);
      sim.emit({ e: 'song', source: e.id, target: hurt.id, time: SONG }); return sim.emit({ e: 'swing', source: e.id, kind: 'cast' });
    }
    if (seen && d < def.range) { ai.hazard(e, { shape: 'circle', x: p.x, z: p.z, r: 2.4, yaw: 0, arc: 0, damage: e.damage, school: 'shadow', visible: true }, def.windup); e.state = 'windup'; e.stateUntil = t + def.windup; e.nextAttack = t + (def.windup + def.interval) / e.haste; e.yaw = Math.atan2(p.x - e.x, p.z - e.z); return sim.emit({ e: 'swing', source: e.id, kind: 'cast' }); }
  }
  if (d < 8 && seen) ai.walk(e, e.x + (e.x - p.x), e.z + (e.z - p.z), def.speed * 0.8, dt); else if (d > 13 || !seen) ai.walk(e, way.x, way.z, def.speed, dt); else ai.turn(e, p, 7, dt);
}
/** True when enough was done to a singer to make it stop. */
export const singingStops = (e: Enemy) => !!e.song && e.song.hp - e.hp >= e.maxHp * SONG_BREAK;

/** What happens when a wind-up runs out. */
export function windupOver(ai: EnemyAI, sim: GameSim, e: Enemy) {
  if (e.type === 'warden' || e.type === 'captain') e.openUntil = sim.time + (e.type === 'warden' ? OPEN : 1.9);
  if (e.song) { const o = sim.enemies.get(e.song.target); e.song = null; if (o && o.state !== 'dead') { const n = Math.min(o.maxHp - o.hp, Math.round(o.maxHp * (sim.def(o).boss ? 0.05 : 0.25))); o.hp += n; sim.emit({ e: 'mended', target: o.id, amount: n }); } }
  // A charge or a leap ends where it was aimed.
  if (e.leap) { const { x, z } = e.leap, d = dist2(e.x, e.z, x, z), steps = Math.max(1, Math.ceil(d / 0.4)), fx = e.x, fz = e.z; e.leap = null; for (let i = 1; i <= steps; i++) if (ai.place(e, fx + ((x - fx) * i) / steps, fz + ((z - fz) * i) / steps)) break; }
}

/* ---------- Bosses ---------- */
const LINES: Record<string, [string, string, string]> = {
  bellkeeper: ['WHO IS IT FOR, THIS TIME?', 'EVERYONE HEARS IT. EVERYONE COMES.', 'ONE MORE. THERE IS ALWAYS... ONE MORE.'],
  teeth: ['Something very large stops chewing.', 'She calls, and is answered.', 'She has stopped counting you as prey.'],
  mason: ['A HUNDRED AND THIRTEEN. I KNEW I HAD MISCOUNTED.', 'HOLD THIS WALL FOR ME.', 'STAND STILL. I AM ONLY MEASURING.'],
  captain: ['I shut it once. I can shut it again.', 'Sing, damn you! Sing me up!', 'Nobody opens it. Nobody. I gave my word.'],
};
export const LAST_WORDS: Record<string, string> = { bellkeeper: 'Oh. It was for me.', teeth: 'The room is very quiet without her breathing.', mason: 'A hundred and twelve, then. Good. Good.', captain: 'Is it morning on the other side?' };
export const greeting = (e: Enemy) => LINES[e.type]?.[0];
export function delvePhases(ai: EnemyAI, sim: GameSim, e: Enemy) {
  const f = e.hp / e.maxHp, l = LINES[e.type]; if (!l) return;
  const call = (types: ('wolf' | 'skeleton' | 'warden' | 'singer' | 'listener')[]) => types.forEach((type, i) => { const a = (i / types.length) * TAU + e.yaw + 1, o = sim.summon(type, e.x, e.z, Math.max(1, e.level - 1), e.target, e.group!); for (let d = 0.5; d <= 3; d += 0.5) if (ai.place(o, e.x + Math.sin(a) * d, e.z + Math.cos(a) * d)) break; o.nextAttack = sim.time + 1.5; });
  if (f < 0.62 && e.summoned === 0) { e.summoned = 1; e.phase = 2; ai.say(e, l[1]); call(e.type === 'bellkeeper' ? ['skeleton', 'skeleton'] : e.type === 'teeth' ? ['wolf', 'wolf'] : e.type === 'mason' ? ['warden'] : ['singer']); }
  if (f < 0.3 && e.summoned === 1) { e.summoned = 2; e.phase = 3; ai.say(e, l[2]); if (e.type === 'teeth') call(['wolf', 'wolf', 'wolf']); if (e.type === 'captain') call(['singer']); }
}
/** Returns false for enemies that attack like everybody else. */
export function delveAttack(ai: EnemyAI, sim: GameSim, e: Enemy, p: Player, yaw: number): boolean {
  const t = sim.time, def = sim.def(e), rage = e.phase === 3 ? 0.85 : 1, turn = e.attackCount % 4; let wind = def.windup * rage, rest = def.interval * (e.phase === 3 ? 0.7 : 1), kind: 'slam' | 'heavy' | 'cast' = 'heavy';
  const put = (h: Pick<Hazard, 'shape' | 'r'> & Partial<Hazard>, k: number, delay = wind) => ai.hazard(e, { x: e.x, z: e.z, yaw, arc: 0, school: 'physical', visible: true, ...h, damage: e.damage * k }, delay);
  const lines = (n: number, from: number, delay: number) => { for (let i = 0; i < n; i++) put({ shape: 'line', r: 22, arc: 1.35, yaw: from + (i / n) * TAU, school: 'shadow' }, 1.4, delay); };
  const under = (n: number, r: number, k: number, gap: number, school: Hazard['school']) => { for (let i = 0; i < n; i++) { const a = sim.rng() * TAU, d = i ? 2.5 + sim.rng() * 3.5 : 0; put({ shape: 'circle', x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, r, school }, k, wind + i * gap); } };
  switch (e.type) {
    case 'warden': put({ shape: 'cone', r: 4.3, arc: 0.85, yaw: e.yaw }, 1.35); yaw = e.yaw; break;
    case 'bellkeeper':
      if (turn === 2) {
        // The Toll: three rings, one after the other. The safe ground is where the sound has just been.
        wind = 1.35 * rage; kind = 'slam'; const inward = e.phase >= 2 && e.attackCount % 8 === 6;
        for (let i = 0; i < 3; i++) { const ring = inward ? 2 - i : i; put({ shape: 'circle', r: (ring + 1) * 4.3, inner: ring * 4.3, school: 'holy' }, 1.5, wind + i * 0.7); } rest += 1.2;
      } else if (turn === 0) { wind = 1.2 * rage; kind = 'cast'; under(e.phase >= 2 ? 4 : 3, 2.8, 1.3, 0.35, 'shadow'); } else put({ shape: 'cone', r: 6, arc: 1 }, 1);
      break;
    case 'teeth':
      if (turn === 2 || (turn === 3 && e.phase >= 2) || (turn === 0 && e.phase === 3)) {
        // She runs through everything between her and the wall.
        wind = 0.95 * rage; let len = 3; while (len < 17 && !resolveCircle(e.x + Math.sin(yaw) * len, e.y, e.z + Math.cos(yaw) * len, def.radius).hit) len += 0.5;
        put({ shape: 'line', r: len + 1.5, arc: 1.7 }, 1.6); e.leap = { x: e.x + Math.sin(yaw) * len, z: e.z + Math.cos(yaw) * len }; rest = e.phase >= 2 ? 0.7 : rest;
      } else if (turn === 0) { wind = 1.1; kind = 'cast'; for (let i = 0; i < 6; i++) { const a = yaw + (i / 6) * TAU; put({ shape: 'circle', x: p.x + Math.sin(a) * 4.4, z: p.z + Math.cos(a) * 4.4, r: 2.1, school: 'nature' }, 1.2, wind); } put({ shape: 'circle', x: p.x, z: p.z, r: 2.1, school: 'nature' }, 1.2, wind + 0.8); } else { wind = 0.7 * rage; put({ shape: 'cone', r: 5, arc: 0.9 }, 1); }
      break;
    case 'mason':
      if (turn === 1 || turn === 3) {
        // Straight lines through everything, and then the ones between them.
        wind = 1.25 * rage; kind = 'slam'; lines(4, yaw, wind); lines(4, yaw + TAU / 8, wind + 0.85); if (e.phase === 3) lines(4, yaw, wind + 1.7); rest += 1;
      } else if (turn === 2) { wind = 1.2 * rage; kind = 'slam'; put({ shape: 'circle', x: p.x, z: p.z, r: 4.6, school: 'physical' }, 1.8); }
      else { wind = 1.1 * rage; for (const s of [-1, 0, 1]) put({ shape: 'line', x: p.x + Math.cos(yaw) * s * 4 - Math.sin(yaw) * 9, z: p.z - Math.sin(yaw) * s * 4 - Math.cos(yaw) * 9, r: 18, arc: 1.1, school: 'arcane' }, 1.3, wind + (s + 1) * 0.3); }
      break;
    case 'captain':
      if (turn === 2) { wind = 0.95 * rage; put({ shape: 'line', r: 17, arc: 1.2 }, 1.4); put({ shape: 'line', r: 17, arc: 1.2 }, 1.4, wind + 0.75); }
      else if (turn === 0) { wind = 1.2 * rage; kind = 'slam'; put({ shape: 'circle', x: p.x, z: p.z, r: 4.2 }, 1.8); e.leap = { x: p.x - Math.sin(yaw) * 1.6, z: p.z - Math.cos(yaw) * 1.6 }; } else put({ shape: 'cone', r: 5.2, arc: 0.95 }, 1.1);
      break;
    default: return false;
  }
  e.yaw = yaw; e.state = 'windup'; e.stateUntil = t + wind; e.nextAttack = t + wind + rest * (0.9 + sim.rng() * 0.2); sim.emit({ e: 'swing', source: e.id, kind }); return true;
}
