import { clamp, dist2, fbm, lerp, noise2, smoothstep } from '../math';
import type { RaceId } from '../data/races';

/**
 * The homelands: one small map for each people, where a new character begins. They lie far to the west of Eldoria, side by side,
 * each on its own 200 metre square. Everything in this file is written in metres from the middle of that square. +x is east, -z is north.
 */
export const HOME_RACES: RaceId[] = ['human', 'elf', 'upir', 'vargr', 'nephilim', 'ashborn'];
export const HOME_X = -1000, HOME_STEP = 300, HOME_HALF = 100, HOME_CELL = 2, HOME_GRID = (HOME_HALF * 2) / HOME_CELL + 1;
/** Players may not walk past this distance from the middle on either axis. */
export const HOME_BOUND = 84;
/** Whether a place belongs to one of the homelands rather than to Eldoria. */
export const inHome = (x: number) => x < -600;
export const homeX = (race: RaceId) => HOME_X - HOME_STEP * HOME_RACES.indexOf(race);
export const homeOf = (x: number): RaceId | null => (inHome(x) ? HOME_RACES[clamp(Math.round((HOME_X - x) / HOME_STEP), 0, HOME_RACES.length - 1)] : null);

type P = [x: number, z: number];
interface Flat { x: number; z: number; r: number; falloff: number; y: number }
/** Something that lies level: water, a hot spring, black water, fire from below, or the tops of clouds. */
export interface Pool { x: number; z: number; r: number; y: number; look: 'water' | 'black' | 'spring' | 'lava' | 'cloud' }
export interface HomeLand {
  /** Middle of the village square. */ square: { x: number; z: number; r: number };
  start: { x: number; z: number }; stone: { x: number; z: number }; dummies: P[];
  paths: P[][]; flats: Flat[]; pools: Pool[]; /** How high the hills around it rise. */ rim: number; base: (x: number, z: number, path: number) => number;
  /** Whoever sinks below this height is put back on the road. */ floor?: number;
  /** Where the named foe waits. */ den: { x: number; z: number; r: number };
}
const village = (z: number, y: number, r = 19, falloff = 10): Flat => ({ x: 0, z, r, falloff, y });
/** Each step of a terrace is flat, with a steep edge. */
const steps = (h: number, by: number) => { const f = h / by; return (Math.floor(f) + smoothstep(0.72, 1, f - Math.floor(f))) * by; };
const elfRise = (z: number) => 3 + clamp((60 - z) / 120, 0, 1) * 13;
/** The wound in the Cinder Wastes runs from west to east. Distance from its middle. */
export const woundAt = (x: number, z: number) => Math.abs(z + 24 - Math.sin(x * 0.05) * 6 - noise2(x * 0.12, 3) * 2);

const PADS: [x: number, z: number, r: number, y: number][] = [[0, 34, 21, 12], [0, -2, 12, 13.5], [-42, -8, 12, 15.5], [42, -14, 12, 15.5], [0, -56, 16, 18], [-45, 34, 8, 11]];
const LINKS: [number, number][] = [[0, 1], [1, 2], [1, 3], [1, 4], [0, 5], [3, 4]];
/** Terraces that hang above the clouds, joined by ramps. */
function terraces(x: number, z: number) {
  let h = -16; const rough = fbm(x * 0.13, z * 0.13, 2) * 1.6, drop = (y: number, d: number) => y - smoothstep(0, 9, d + rough * smoothstep(0, 2, d)) * 30;
  for (const [px, pz, r, y] of PADS) h = Math.max(h, drop(y, dist2(x, z, px, pz) - r));
  for (const [i, j] of LINKS) { const a = PADS[i], b = PADS[j], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (len * len), 0, 1), k = clamp((t * len - a[2]) / Math.max(1, len - a[2] - b[2]), 0, 1); h = Math.max(h, drop(lerp(a[3], b[3], k), dist2(x, z, a[0] + dx * t, a[1] + dz * t) - 3.6)); }
  return h;
}
const common = (z: number) => ({ square: { x: 0, z, r: 19 }, start: { x: 0, z: z + 16.5 }, stone: { x: 8.5, z: z + 14 }, dummies: [[-6.5, z + 13.5], [-9.6, z + 12]] as P[] });

export const HOMELANDS: Record<RaceId, HomeLand> = {
  human: {
    ...common(34), den: { x: 2, z: -62, r: 12 }, rim: 20, base: (x, z) => Math.max(1.5, 4 + fbm(x * 0.022, z * 0.022, 3) * 6),
    paths: [[[0, 52], [0, 16], [-4, 2], [4, -22], [-2, -42], [2, -62]], [[-4, 2], [-26, -2], [-46, -14]], [[4, -22], [28, -24], [46, -32]], [[14, 34], [32, 38], [40, 46]]],
    flats: [village(34, 3), { x: -34, z: 18, r: 13, falloff: 12, y: 3.6 }, { x: 34, z: 8, r: 13, falloff: 12, y: 4 }, { x: 46, z: 52, r: 6, falloff: 9, y: 0.4 }, { x: 2, z: -62, r: 11, falloff: 9, y: 6 }], pools: [{ x: 46, z: 52, r: 15, y: 2.2, look: 'water' }],
  },
  elf: {
    ...common(34), den: { x: 0, z: -60, r: 12 }, rim: 24, base: (x, z, path) => lerp(elfRise(z), steps(elfRise(z) + fbm(x * 0.03, z * 0.03, 2) * 4, 3.4) + fbm(x * 0.1, z * 0.1, 2) * 0.5, smoothstep(3.5, 9, path)),
    paths: [[[0, 52], [0, 16], [8, 0], [-6, -24], [4, -44], [0, -60]], [[8, 0], [30, -6], [48, -10]], [[-6, -24], [-28, -18], [-48, -26]], [[-14, 34], [-30, 40], [-42, 46]]],
    flats: [village(34, elfRise(34)), { x: 48, z: -10, r: 8, falloff: 7, y: elfRise(-10) }, { x: -48, z: -26, r: 8, falloff: 7, y: elfRise(-26) }, { x: -47, z: 50, r: 5, falloff: 8, y: 2.6 }, { x: 0, z: -60, r: 12, falloff: 8, y: 16 }], pools: [{ x: -47, z: 50, r: 14, y: 4.1, look: 'water' }],
  },
  upir: {
    ...common(36), den: { x: 0, z: -58, r: 15 }, rim: 24, base: (x, z, path) => { const h = 0.7 + fbm(x * 0.035, z * 0.035, 3) * 4.4; return lerp(Math.max(h, 1.5), h, smoothstep(2.6, 6.5, path)); },
    paths: [[[0, 54], [0, 18], [-8, 4], [6, -14], [-2, -30], [0, -46], [0, -58]], [[-8, 4], [-28, 2], [-46, -8]], [[6, -14], [26, -12], [46, -20]], [[14, 36], [30, 42], [42, 44]]],
    flats: [village(36, 1.7, 19, 7), { x: -46, z: -8, r: 10, falloff: 7, y: 2 }, { x: 46, z: -20, r: 8, falloff: 7, y: 1.8 }, { x: 42, z: 44, r: 5, falloff: 6, y: 1.7 }, { x: 0, z: -60, r: 17, falloff: 11, y: 5 }], pools: [{ x: 0, z: 0, r: 98, y: 0.15, look: 'black' }],
  },
  vargr: {
    ...common(36), den: { x: 0, z: -58, r: 13 }, rim: 46, base: (x, z) => Math.max(1.5, 5 + fbm(x * 0.024, z * 0.024, 4) * 9),
    paths: [[[0, 54], [0, 18], [6, 2], [-8, -20], [2, -42], [0, -58]], [[6, 2], [30, 4], [48, -6]], [[-8, -20], [-30, -14], [-48, -20]], [[-14, 36], [-28, 32], [-38, 30]]],
    flats: [village(36, 4), { x: -42, z: 28, r: 4.5, falloff: 6, y: 3 }, { x: -50, z: 40, r: 3, falloff: 5, y: 3.4 }, { x: 48, z: -6, r: 9, falloff: 9, y: 6 }, { x: -48, z: -20, r: 9, falloff: 9, y: 6.5 }, { x: 0, z: -60, r: 13, falloff: 10, y: 8 }], pools: [{ x: -42, z: 28, r: 8, y: 4.1, look: 'spring' }, { x: -50, z: 40, r: 6, y: 4.4, look: 'spring' }],
  },
  nephilim: {
    ...common(34), den: { x: 0, z: -58, r: 13 }, rim: 0, base: (x, z) => terraces(x, z), floor: 5.5,
    paths: [[[0, 52], [0, 14], [0, -2], [0, -58]], [[0, -2], [-42, -8]], [[0, -2], [42, -14]], [[-14, 34], [-45, 34]]], flats: [], pools: [{ x: 0, z: 0, r: 330, y: 4, look: 'cloud' }],
  },
  ashborn: {
    ...common(36), den: { x: 0, z: -60, r: 13 }, rim: 30, floor: 1.4,
    base: (x, z, path) => { const dune = Math.max(3, 5 + (0.5 - Math.abs(noise2(x * 0.045 + z * 0.02, z * 0.03))) * 5 + fbm(x * 0.09, z * 0.09, 2) * 0.8), gap = 1 - smoothstep(4.5, 8.5, woundAt(x, z)); return gap <= 0 ? dune : lerp(6, lerp(dune, -3, gap), smoothstep(3, 4.6, path)); },
    paths: [[[0, 54], [0, 18], [-6, 4], [0, -12], [0, -36], [4, -48], [0, -60]], [[-6, 4], [-28, 4], [-46, 0]], [[-6, 4], [22, 2], [46, 8]], [[14, 36], [30, 44], [42, 46]]],
    flats: [village(36, 5), { x: -46, z: 0, r: 8, falloff: 8, y: 6 }, { x: 46, z: 8, r: 9, falloff: 9, y: 5.5 }, { x: 42, z: 47, r: 5, falloff: 7, y: 6.5 }, { x: 0, z: -62, r: 13, falloff: 9, y: 7 }], pools: [{ x: 0, z: 0, r: 100, y: 0.4, look: 'lava' }],
  },
};

const along = (px: number, pz: number, a: P, b: P) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return { x: a[0] + dx * t, z: a[1] + dz * t }; };
/** The nearest point of a road, in metres from the middle of the square. */
export function onRoad(race: RaceId, x: number, z: number): { x: number; z: number; d: number } {
  let best = { x: 0, z: 0, d: Infinity };
  for (const p of HOMELANDS[race].paths) for (let i = 0; i < p.length - 1; i++) { const q = along(x, z, p[i], p[i + 1]), d = dist2(x, z, q.x, q.z); if (d < best.d) best = { ...q, d }; }
  return best;
}
function shape(race: RaceId, x: number, z: number): number {
  const land = HOMELANDS[race], path = onRoad(race, x, z).d; let h = land.base(x, z, path);
  for (const f of land.flats) { const d = dist2(x, z, f.x, f.z); if (d < f.r + f.falloff) h = lerp(f.y, h, smoothstep(f.r, f.r + f.falloff, d)); }
  if (race !== 'nephilim' && path < 4) h -= 0.14 * (1 - path / 4);
  const m = smoothstep(70, 99, Math.max(Math.abs(x), Math.abs(z)) * 0.6 + Math.hypot(x, z) * 0.4);
  return m > 0 && land.rim ? h + Math.pow(m, 1.25) * land.rim * (1 + fbm(x * 0.035 + 9, z * 0.035, 3) * 0.8) : h;
}

const grids = new Map<RaceId, Float32Array>();
/** Height samples of one homeland, row by row from the north west. Made when somebody first needs them. */
export function homeGrid(race: RaceId): Float32Array {
  let g = grids.get(race); if (g) return g; g = new Float32Array(HOME_GRID * HOME_GRID);
  for (let j = 0; j < HOME_GRID; j++) for (let i = 0; i < HOME_GRID; i++) g[j * HOME_GRID + i] = shape(race, -HOME_HALF + i * HOME_CELL, -HOME_HALF + j * HOME_CELL);
  grids.set(race, g); return g;
}
/** Ground height at a place in the world that belongs to a homeland. */
export function homeHeight(x: number, z: number): number {
  const race = homeOf(x)!, g = homeGrid(race), N = HOME_GRID, fx = clamp((x - homeX(race) + HOME_HALF) / HOME_CELL, 0, N - 1.001), fz = clamp((z + HOME_HALF) / HOME_CELL, 0, N - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const a = g[j * N + i], b = g[j * N + i + 1], c = g[(j + 1) * N + i], d = g[(j + 1) * N + i + 1];
  // Split along the same diagonal as the mesh.
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
/** Whether a place in the world is one a player may stand on in the homeland they are in. */
export function inHomeBounds(x: number, z: number) { const r = homeOf(x); return !!r && Math.abs(x - homeX(r)) <= HOME_BOUND + 1 && Math.abs(z) <= HOME_BOUND + 1; }
