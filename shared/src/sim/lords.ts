import type { EnemyType } from '../data/enemies';
import { dist2, TAU } from '../math';
import { resolveCircle } from '../world/collision';
import type { EnemyAI } from './EnemyAI';
import type { GameSim } from './GameSim';
import type { Enemy, Hazard, Player } from './types';

/** The lords of the far lands. Everything they do can be seen coming, and each of them wants to be answered in a different way: read, refuse, keep moving. */
type Lord = 'librarian' | 'carrow' | 'shape';
const LINES: Record<Lord, { hello: string; half: string; late: string; last: string }> = {
  librarian: { hello: 'Shh. It is nearly the end of the line.', half: 'PLEASE. IT GETS UP WHEN I STOP.', late: 'and when they asked us to choose, we said, we said, WE SAID', last: 'Is it... my turn to sit down?' },
  carrow: { hello: 'You came! Do sit. No? Then forgive me. I have been so looking forward to this.', half: 'Lay another place. Lay ALL the places.', late: 'I am not hungry. I am not hungry. I AM NOT', last: 'There. That is better. Lucan? Have you been eating properly?' },
  shape: { hello: 'What you took for a hill turns its head.', half: 'It puts its nose to the snow, and finds that you are still here.', late: 'Far to the south somebody howls. Seven. It has forgotten what comes next.', last: 'It looks at you for a long time. Then it turns round, very carefully, and goes back to its work.' },
};
const lord = (t: EnemyType): t is Lord => Object.hasOwn(LINES, t);
export const lordHello = (e: Enemy) => (lord(e.type) ? LINES[e.type].hello : undefined);
export const lordLast = (e: Enemy) => (lord(e.type) ? LINES[e.type].last : undefined);

export function lordPhases(ai: EnemyAI, sim: GameSim, e: Enemy): boolean {
  if (!lord(e.type)) return false; const f = e.hp / e.maxHp, l = LINES[e.type];
  const call = (type: EnemyType, n: number) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.8, o = sim.summon(type, e.x, e.z, Math.max(1, e.level - 4), e.target, `boss:${e.id}`); for (let d = 0.5; d <= 6; d += 0.5) if (ai.place(o, e.x + Math.sin(a) * d, e.z + Math.cos(a) * d)) break; o.nextAttack = sim.time + 2; } };
  if (f < 0.62 && e.summoned === 0) { e.summoned = 1; e.phase = 2; ai.say(e, l.half); if (e.type === 'librarian') call('skeleton', 2); if (e.type === 'carrow') call('bandit', 2); }
  if (f < 0.3 && e.summoned === 1) { e.summoned = 2; e.phase = 3; ai.say(e, l.late); if (e.type === 'carrow') call('bandit', 2); }
  return true;
}
/** Old Carrow is only ever fed by a blow that lands. */
export function lordHurt(sim: GameSim, e: Enemy, amount: number) {
  if (e.type !== 'carrow' || amount <= 0 || e.state === 'dead') return;
  const n = Math.min(e.maxHp - e.hp, Math.round(e.maxHp * 0.02)); if (n > 0) { e.hp += n; sim.emit({ e: 'mended', target: e.id, amount: n }); }
}
/** Returns false for everybody else. */
export function lordAttack(ai: EnemyAI, sim: GameSim, e: Enemy, p: Player, yaw: number): boolean {
  if (!lord(e.type)) return false;
  const t = sim.time, def = sim.def(e), rage = e.phase === 3 ? 0.88 : 1, late = e.phase >= 2, n = e.attackCount; let wind = def.windup * rage, rest = def.interval * (e.phase === 3 ? 0.75 : 1), kind: 'slam' | 'heavy' | 'cast' = 'heavy';
  const put = (h: Pick<Hazard, 'shape' | 'r'> & Partial<Hazard>, k: number, delay = wind) => ai.hazard(e, { x: e.x, z: e.z, yaw, arc: 0, school: 'arcane', visible: true, ...h, damage: e.damage * k }, delay);
  /** A strip right across the ground, `side` metres to one side of the player. */
  const strip = (a: number, side: number, half: number, delay: number, k: number, school: Hazard['school'], long = 15) => put({ shape: 'line', x: p.x - Math.sin(a) * long + Math.cos(a) * side, z: p.z - Math.cos(a) * long - Math.sin(a) * side, r: long * 2, arc: half, yaw: a, school }, k, delay);
  const far = (a: number, most: number) => { let len = 2; while (len < most && !resolveCircle(e.x + Math.sin(a) * len, e.y, e.z + Math.cos(a) * len, def.radius).hit) len += 0.5; return len; };
  if (e.type === 'librarian') {
    kind = 'cast';
    switch (n % 4) {
      // The shelves come down, first every other one, and then the ones between.
      case 1: wind = 1.45 * rage; for (let i = -3; i <= 3; i++) strip(yaw + Math.PI / 2, i * 2.7, 1.25, wind + (i % 2 ? 1.05 : 0), 1.4, 'arcane'); rest += 1.1; break;
      // She turns the page: one half of the clearing, and then the other.
      case 2: wind = 1.55 * rage; for (let i = 0; i < (e.phase === 3 ? 3 : 2); i++) put({ shape: 'cone', r: 19, arc: Math.PI / 2, yaw: yaw + (i % 2 ? Math.PI : 0) }, 1.5, wind + i * 1.35); rest += 1.35; break;
      // Footnotes, wherever you happen to be.
      case 3: wind = 1.1 * rage; for (const o of sim.players.values()) if (!o.dead && e.threat.has(o.save.id)) for (let i = 0; i < (late ? 5 : 3); i++) { const a = sim.rng() * TAU, d = i ? 2 + sim.rng() * 3 : 0; put({ shape: 'circle', x: o.x + Math.sin(a) * d, z: o.z + Math.cos(a) * d, r: 2.5 }, 1.2, wind + i * 0.3); } break;
      // The reading circle closes, or in the end the hands of a clock go round.
      default: wind = 1.3 * rage; if (late && n % 8 === 0) { for (let i = 0; i < 5; i++) for (const s of [0, 1, 2]) put({ shape: 'line', r: 19, arc: 1.2, yaw: yaw + 0.35 + (s / 3) * TAU + i * 0.42 }, 1.3, wind + i * 0.55); rest += 2; } else { for (let i = 0; i < 3; i++) put({ shape: 'circle', r: (3 - i) * 5, inner: (2 - i) * 5 }, 1.45, wind + i * 0.85); rest += 1.3; }
    }
  } else if (e.type === 'carrow') {
    switch (n % 5) {
      // He crosses the room without seeming to walk, and is behind you.
      case 2: { wind = 0.95 * rage; const len = far(yaw, Math.min(16, dist2(e.x, e.z, p.x, p.z) + 4)); put({ shape: 'line', r: len + 1, arc: 1.3, school: 'blood' }, 1.4); e.leap = { x: e.x + Math.sin(yaw) * len, z: e.z + Math.cos(yaw) * len }; rest = 0.6; break; }
      // Do sit down. Do get up.
      case 4: { wind = 1.3 * rage; kind = 'slam'; const near = { shape: 'circle' as const, r: 5.2, school: 'blood' as const }, out = { shape: 'circle' as const, r: 15, inner: 5.2, school: 'blood' as const }, up = n % 10 === 9; put(up ? out : near, 1.6); put(up ? near : out, 1.6, wind + 1.15); if (late) put(up ? out : near, 1.6, wind + 2.3); rest += late ? 2.3 : 1.2; break; }
      // The long table: down the middle, and then both sides of it.
      case 0: wind = 1.2 * rage; kind = 'cast'; strip(yaw, 0, 1.7, wind, 1.5, 'shadow'); for (const s of [-1, 1]) strip(yaw, s * 3.9, 1.7, wind + 0.9, 1.5, 'shadow'); if (e.phase === 3) strip(yaw + Math.PI / 2, 0, 1.7, wind + 1.8, 1.5, 'shadow'); rest += late ? 1.6 : 0.9; break;
      default: wind = 0.8 * rage; put({ shape: 'cone', r: 5.6, arc: 0.95, school: 'blood' }, 1);
    }
  } else {
    kind = 'slam';
    switch (n % 5) {
      // It walks on, straight over you: left, right, left.
      case 1: case 4: { wind = 1.15 * rage; const steps = late ? 9 : 7; for (let i = 0; i < steps; i++) { const d = 2.5 + i * 2.5, s = (i % 2 ? 1 : -1) * 2.3; put({ shape: 'circle', x: e.x + Math.sin(yaw) * d + Math.cos(yaw) * s, z: e.z + Math.cos(yaw) * d - Math.sin(yaw) * s, r: 3, school: 'frost' }, 1.5, wind + i * 0.26); } rest += steps * 0.2; break; }
      // It breathes out.
      case 2: wind = 1.5 * rage; kind = 'cast'; put({ shape: 'cone', r: 19, arc: 0.62, school: 'frost' }, 1.6); if (e.phase === 3) for (const s of [-1, 1]) put({ shape: 'cone', r: 19, arc: 0.45, yaw: yaw + s * 1.15, school: 'frost' }, 1.6, wind + 1.1); rest += late ? 1 : 0; break;
      // It goes from one end of the round to the other.
      case 3: { wind = 1.35 * rage; const len = far(yaw, 22); put({ shape: 'line', r: len + 3, arc: 3.1, school: 'frost' }, 1.7); e.leap = { x: e.x + Math.sin(yaw) * len, z: e.z + Math.cos(yaw) * len }; rest += 0.4; break; }
      // It howls, and the sound goes out over the snow in rings.
      default: wind = 1.35 * rage; for (let i = 0; i < (late ? 4 : 3); i++) put({ shape: 'circle', r: (i + 1) * 5, inner: i * 5, school: 'frost' }, 1.5, wind + i * 0.75); rest += late ? 2.2 : 1.5;
    }
  }
  e.yaw = yaw; e.state = 'windup'; e.stateUntil = t + wind; e.nextAttack = t + wind + rest * (0.92 + sim.rng() * 0.16); sim.emit({ e: 'swing', source: e.id, kind }); return true;
}
