import { clamp, dist2, fbm, lerp, noise2, smoothstep } from '../math';
import type { RaceId } from '../data/races';

/**
 * The homelands: one small map for each people, where a new character begins. They lie far to the west of Eldoria, side by side,
 * each on its own 200 metre square. Everything in this file is written in metres from the middle of that square. +x is east, -z is north.
 */
export const HOME_RACES: RaceId[] = ['human', 'elf', 'upir', 'vargr', 'nephilim', 'ashborn'];
export const HOME_X = -1000, HOME_STEP = 300, HOME_CELL = 2;
/** The far lands: three of the regions beyond Eldoria, larger than a homeland and open to everybody who is strong enough. They lie further west still. */
export type FarId = 'reach' | 'marches' | 'run';
export type LandId = RaceId | FarId;
export const FAR_IDS: FarId[] = ['reach', 'marches', 'run'];
export const FAR_X = -3200, FAR_STEP = 600;
export const isFar = (id: string | null | undefined): id is FarId => id === 'reach' || id === 'marches' || id === 'run';
/** Whose country it is, and so what it is built and grown from. */
export const skinOf = (id: LandId): RaceId => (id === 'reach' ? 'elf' : id === 'marches' ? 'upir' : id === 'run' ? 'vargr' : id);
/** Metres from the middle of a land to its edge, how far players may walk, and how many height samples there are in a row. */
export const halfOf = (id: LandId) => (isFar(id) ? 160 : 100);
export const boundOf = (id: LandId) => halfOf(id) - 16;
export const gridOf = (id: LandId) => (halfOf(id) * 2) / HOME_CELL + 1;
/** Whether a place belongs to one of the homelands rather than to Eldoria. */
export const inHome = (x: number) => x < -600;
export const homeX = (id: LandId) => (isFar(id) ? FAR_X - FAR_STEP * FAR_IDS.indexOf(id) : HOME_X - HOME_STEP * HOME_RACES.indexOf(id));
/** The homeland or far land that a place belongs to. */
export const homeOf = (x: number): LandId | null => (!inHome(x) ? null : x < FAR_X + FAR_STEP / 2 ? FAR_IDS[clamp(Math.round((FAR_X - x) / FAR_STEP), 0, FAR_IDS.length - 1)] : HOME_RACES[clamp(Math.round((HOME_X - x) / HOME_STEP), 0, HOME_RACES.length - 1)]);

type P = [x: number, z: number];
interface Flat { x: number; z: number; r: number; falloff: number; y: number }
/** Something that lies level: water, a hot spring, black water, fire from below, or the tops of clouds. */
export interface Pool { x: number; z: number; r: number; y: number; look: 'water' | 'black' | 'spring' | 'lava' | 'cloud' | 'ice'; /** A river: `r` to both sides, and only this far north and south. */ long?: number }
export const inPool = (p: Pool, x: number, z: number, more = 0) => (p.long ? Math.abs(x - p.x) < p.r + more && Math.abs(z - p.z) < p.long + more : dist2(x, z, p.x, p.z) < p.r + more);
export interface HomeLand {
  /** Middle of the village square. */ square: { x: number; z: number; r: number };
  start: { x: number; z: number }; stone: { x: number; z: number }; dummies: P[];
  paths: P[][]; flats: Flat[]; pools: Pool[]; /** How high the hills around it rise. */ rim: number; base: (x: number, z: number, path: number) => number;
  /** Whoever sinks below this height is put back on the road. */ floor?: number | ((x: number, z: number) => number);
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
/** The river that runs through the Rootward Reach from west to east, in a gorge of its own. */
export const gorgeAt = (x: number, z: number) => Math.abs(z + 48 - Math.sin(x * 0.035) * 9 - noise2(x * 0.1, 7) * 2.5);
const reachRise = (z: number) => 3 + clamp((132 - z) / 250, 0, 1) * 24;
/** The Long Track of the Winter Run. Whatever made it takes eleven metres at a step. */
const TRACK: P[] = [[0, 121], [0, 86], [10, 64], [-6, 40], [4, 14], [0, -12], [0, -34], [0, -76], [0, -96], [0, -114]];
export const PRINTS: { x: number; z: number; a: number }[] = (() => {
  const out: { x: number; z: number; a: number }[] = []; let left = 6, side = 1;
  for (let i = 1; i < TRACK.length - 1; i++) { const [ax, az] = TRACK[i], [bx, bz] = TRACK[i + 1], len = dist2(ax, az, bx, bz), dx = (bx - ax) / len, dz = (bz - az) / len; for (let d = left; d < len; d += 11) { if (az + dz * d < 78) out.push({ x: ax + dx * d + dz * side * 6.6, z: az + dz * d - dx * side * 6.6, a: Math.atan2(dx, dz) }); side = -side; left = d + 11 - len; } }
  return out;
})();
/** How deep the snow is trodden down here. */
export const trodden = (x: number, z: number) => { let k = 0; for (const p of PRINTS) { const dx = x - p.x, dz = z - p.z; if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue; const l = dx * Math.sin(p.a) + dz * Math.cos(p.a), w = dx * Math.cos(p.a) - dz * Math.sin(p.a); k = Math.max(k, 1 - smoothstep(0.7, 1.15, Math.hypot(l / 3.8, w / 2.4))); } return k; };
/** Height at which somebody has fallen out of a land, if that can happen here. */
export const floorAt = (land: HomeLand, x: number, z: number) => (typeof land.floor === 'function' ? land.floor(x, z) : land.floor ?? -99);
const common = (z: number) => ({ square: { x: 0, z, r: 19 }, start: { x: 0, z: z + 16.5 }, stone: { x: 8.5, z: z + 14 }, dummies: [[-6.5, z + 13.5], [-9.6, z + 12]] as P[] });

const plot = (x: number, z: number, y: number, r = 11, falloff = 9): Flat => ({ x, z, r, falloff, y });
export const HOMELANDS: Record<LandId, HomeLand> = {
  /* ---- The far lands ---- */
  reach: {
    ...common(104), den: { x: 0, z: -114, r: 18 }, rim: 34, floor: (x, z) => (gorgeAt(x, z) < 9 ? 13.6 : -99),
    base: (x, z, path) => {
      const plain = reachRise(z), h = lerp(plain, steps(plain + fbm(x * 0.024, z * 0.024, 3) * 8, 3.8) + fbm(x * 0.1, z * 0.1, 2) * 0.5, smoothstep(3.5, 10, path)), gap = 1 - smoothstep(4.5, 10.5, gorgeAt(x, z));
      return gap <= 0 ? h : lerp(plain, lerp(h, 9.5, gap), smoothstep(2.8, 4.6, path));
    },
    paths: [[[0, 121], [0, 86], [-10, 66], [6, 44], [15, 22], [16, 2], [6, -18], [0, -36], [0, -60], [-6, -80], [0, -98], [0, -114]], [[-10, 66], [-40, 74], [-74, 80]], [[6, 44], [40, 40], [82, 46]], [[6, -18], [-20, -14], [-52, -4], [-88, -10]], [[16, 2], [50, -2], [90, -14]], [[-6, -80], [-40, -86], [-80, -94]], [[-6, -80], [44, -82], [88, -92]]],
    flats: [village(104, reachRise(104)), plot(0, 5, reachRise(5), 13, 8), plot(-76, 80, reachRise(80)), plot(84, 46, reachRise(46), 13), plot(-90, -10, reachRise(-10), 13), plot(92, -14, reachRise(-14)), plot(-82, -94, reachRise(-94)), plot(90, -92, reachRise(-92), 12), plot(0, -116, reachRise(-114), 20, 9), plot(96, 60, reachRise(46) - 3, 4, 8)],
    pools: [{ x: 0, z: -48, r: 170, long: 24, y: 12.2, look: 'water' }, { x: 96, z: 60, r: 13, y: reachRise(46) - 1.2, look: 'water' }],
  },
  marches: {
    ...common(104), den: { x: 0, z: -110, r: 17 }, rim: 30, base: (x, z, path) => { const h = 0.2 + fbm(x * 0.026, z * 0.026, 3) * 5.4; return lerp(Math.max(h, 1.6), h, smoothstep(2.8, 6.5, path)); },
    paths: [[[0, 121], [0, 86], [-12, 66], [8, 44], [0, 20], [6, -6], [-4, -34], [0, -60], [0, -84], [0, -110]], [[-12, 66], [-44, 60], [-84, 66]], [[8, 44], [44, 52], [84, 58]], [[6, -6], [-30, -8], [-62, -20], [-90, -22]], [[6, -6], [46, -14], [90, -26]], [[-4, -34], [-40, -62], [-82, -84]], [[0, -60], [42, -72], [84, -88]]],
    flats: [village(104, 1.8, 19, 7), plot(-86, 66, 1.9, 12, 7), plot(86, 58, 2, 13, 7), plot(-92, -24, 2.6, 15, 8), plot(92, -28, 2.4, 15, 8), plot(-84, -85, 1.7, 7, 6), plot(86, -89, 2.2, 13, 7), plot(0, -114, 4.6, 21, 12), plot(0, -127, 4.6, 14, 8)], pools: [{ x: 0, z: 0, r: 160, y: 0.15, look: 'black' }],
  },
  run: {
    ...common(104), den: { x: 0, z: -114, r: 19 }, rim: 58, base: (x, z) => Math.max(1.5, 6 + fbm(x * 0.016, z * 0.016, 4) * 9),
    paths: [TRACK, [[-6, 40], [-42, 50], [-80, 58]], [[10, 64], [44, 60], [80, 52]], [[4, 14], [-40, 4], [-88, -8]], [[4, 14], [46, 2], [92, -12]], [[0, -88], [-46, -86], [-86, -94]], [[0, -88], [44, -84], [86, -92]]],
    flats: [village(104, 5), { x: -88, z: 60, r: 5, falloff: 7, y: 3.6 }, { x: -100, z: 47, r: 3.6, falloff: 6, y: 4 }, { x: -80, z: 74, r: 3.4, falloff: 6, y: 4.2 }, plot(92, 52, 4, 25, 12), plot(-92, -9, 7.5, 15), plot(95, -13, 7, 13), plot(0, -55, 7, 13, 12), plot(-88, -95, 8), plot(88, -93, 8), plot(0, -118, 9, 22, 12)],
    pools: [{ x: -88, z: 60, r: 10, y: 4.8, look: 'spring' }, { x: -100, z: 47, r: 7, y: 5, look: 'spring' }, { x: -80, z: 74, r: 7, y: 5.2, look: 'spring' }, { x: 92, z: 52, r: 27, y: 4.05, look: 'ice' }],
  },
  /* ---- The homelands ---- */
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
export function onRoad(race: LandId, x: number, z: number): { x: number; z: number; d: number } {
  let best = { x: 0, z: 0, d: Infinity };
  for (const p of HOMELANDS[race].paths) for (let i = 0; i < p.length - 1; i++) { const q = along(x, z, p[i], p[i + 1]), d = dist2(x, z, q.x, q.z); if (d < best.d) best = { ...q, d }; }
  return best;
}
function shape(race: LandId, x: number, z: number): number {
  const land = HOMELANDS[race], path = onRoad(race, x, z).d; let h = land.base(x, z, path);
  for (const f of land.flats) { const d = dist2(x, z, f.x, f.z); if (d < f.r + f.falloff) h = lerp(f.y, h, smoothstep(f.r, f.r + f.falloff, d)); }
  if (race !== 'nephilim' && path < 4) h -= 0.14 * (1 - path / 4); if (race === 'run') h -= trodden(x, z) * 0.75;
  const m = smoothstep(halfOf(race) - 30, halfOf(race) - 1, Math.max(Math.abs(x), Math.abs(z)) * 0.6 + Math.hypot(x, z) * 0.4);
  return m > 0 && land.rim ? h + Math.pow(m, 1.25) * land.rim * (1 + fbm(x * 0.035 + 9, z * 0.035, 3) * 0.8) : h;
}

const grids = new Map<LandId, Float32Array>();
/** Height samples of one homeland, row by row from the north west. Made when somebody first needs them. */
export function homeGrid(race: LandId): Float32Array {
  let g = grids.get(race); if (g) return g; const N = gridOf(race), half = halfOf(race); g = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) g[j * N + i] = shape(race, -half + i * HOME_CELL, -half + j * HOME_CELL);
  grids.set(race, g); return g;
}
/** Ground height at a place in the world that belongs to a homeland. */
export function homeHeight(x: number, z: number): number {
  const race = homeOf(x)!, g = homeGrid(race), N = gridOf(race), half = halfOf(race), fx = clamp((x - homeX(race) + half) / HOME_CELL, 0, N - 1.001), fz = clamp((z + half) / HOME_CELL, 0, N - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const a = g[j * N + i], b = g[j * N + i + 1], c = g[(j + 1) * N + i], d = g[(j + 1) * N + i + 1];
  // Split along the same diagonal as the mesh.
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
/** Whether a place in the world is one a player may stand on in the homeland they are in. */
export function inHomeBounds(x: number, z: number) { const r = homeOf(x); return !!r && Math.abs(x - homeX(r)) <= boundOf(r) + 1 && Math.abs(z) <= boundOf(r) + 1; }
