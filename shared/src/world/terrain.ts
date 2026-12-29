import { clamp, dist2, fbm, lerp, smoothstep } from '../math';
import { placeAt, PLACES } from '../data/places';
import { homeZone } from '../data/homes';
import { homeHeight, inHome, inHomeBounds } from './homeland';

/** Eldoria is a 400 x 400 metre square. +x is east, -z is north. */
export const WORLD_HALF = 200;
export const CELL = 2;
export const GRID = (WORLD_HALF * 2) / CELL + 1;
/** Players may not walk past this distance from the centre on either axis. */
export const WORLD_BOUND = 188;
export const WATER_LEVEL = 0.1;
/** Rooms of the Restless Deep lie far to the east of everything, on one level floor. */
export const DELVE_X = 1000, DELVE_SLOT = 160, DELVE_FLOOR = -3;
/** Whether a place belongs to the Restless Deep rather than the world. */
export const inDelve = (x: number) => x > 600;

/** Beyond where anybody may walk. */
export const offMap = (x: number, z: number) => (inHome(x) ? !inHomeBounds(x, z) : (!inDelve(x) && Math.abs(x) > WORLD_BOUND + 1) || Math.abs(z) > WORLD_BOUND + 1);

export interface Vec2 { x: number; z: number }
interface Flat { x: number; z: number; r: number; falloff: number; y: number }

export { PLACES };

const FLATS: Flat[] = [
  { ...PLACES.village, r: 46, falloff: 26, y: 3 },
  { ...PLACES.camp, r: 18, falloff: 16, y: 6 },
  { ...PLACES.graveyard, r: 27, falloff: 16, y: 3 },
  { ...PLACES.ruins, r: 15, falloff: 14, y: 9 },
  { ...PLACES.lake, r: 24, falloff: 24, y: -1.1 },
  { x: 102, z: 94, r: 2.5, falloff: 5, y: 1 },
  { ...PLACES.farm, r: 15, falloff: 12, y: 5.2 },
  { ...PLACES.mire, r: 26, falloff: 18, y: -0.5 },
  { ...PLACES.keep, r: 17, falloff: 12, y: 7 },
  { ...PLACES.choir, r: 19, falloff: 10, y: 2 },
  { ...PLACES.heartwood, r: 9, falloff: 12, y: 6.5 },
  { ...PLACES.falls, r: 8, falloff: 9, y: -0.9 },
  { ...PLACES.starfall, r: 5, falloff: 13, y: 1.5 },
];
/** Rock faces that stand up steeply out of the ground: behind the waterfall, and around the Shut Gate. `z` is the foot of the wall, which faces north. */
const CLIFFS = [
  { x: PLACES.falls.x, z: 142, half: 19, top: 17 },
  { x: PLACES.gate.x, z: 167, half: 24, top: 38 },
];

export const PATHS: Vec2[][] = [
  [{ x: 0, z: 34 }, { x: 0, z: 10 }, { x: 5, z: -14 }, { x: -5, z: -38 }, { x: 0, z: -58 }, { x: 0, z: -108 }],
  [{ x: 1, z: 6 }, { x: -24, z: 10 }, { x: -52, z: 2 }, { x: -78, z: 5 }, { x: -100, z: 0 }],
  [{ x: 14, z: 50 }, { x: 44, z: 52 }, { x: 62, z: 64 }, { x: 74, z: 76 }],
  [{ x: 5, z: -14 }, { x: 34, z: -20 }, { x: 64, z: -34 }, { x: 88, z: -46 }, { x: 105, z: -60 }],
  [{ x: -14, z: 50 }, { x: -44, z: 54 }, { x: -70, z: 66 }, { x: -96, z: 84 }],
  [{ x: 0, z: 64 }, { x: 6, z: 100 }, { x: -4, z: 130 }, { x: 0, z: 160 }],
];
/** Footpaths to the far places. They are narrower than the roads. */
export const TRAILS: Vec2[][] = [
  [{ x: -24, z: 10 }, { x: -38, z: -24 }, { x: -52, z: -52 }, { x: -62, z: -58 }, { x: -76, z: -76 }, { x: -86, z: -88 }],
  [{ x: -62, z: -58 }, { x: -92, z: -50 }, { x: -118, z: -46 }, { x: -130, z: -47 }],
  [{ x: 0, z: -58 }, { x: 28, z: -66 }, { x: 40, z: -90 }, { x: 56, z: -106 }, { x: 61, z: -114 }],
  [{ x: 34, z: -20 }, { x: 66, z: -8 }, { x: 98, z: -4 }, { x: 118, z: -2 }],
  [{ x: -96, z: 84 }, { x: -112, z: 90 }, { x: -124, z: 96 }],
  [{ x: -70, z: 66 }, { x: -78, z: 92 }, { x: -76, z: 112 }, { x: -73, z: 121 }],
  [{ x: 6, z: 100 }, { x: 28, z: 106 }, { x: 46, z: 122 }, { x: 56, z: 131 }],
];
const TRAIL_NARROWER = 0.9;

/** Crypt rooms, in metres. The floor is carved out of the hill north of the graveyard. */
export interface Room { x0: number; x1: number; z0: number; z1: number; ceil: number }
export const CRYPT_ROOMS: Record<'stairs' | 'hall' | 'passage' | 'sanctum', Room> = {
  stairs: { x0: -3, x1: 3, z0: -124, z1: -107, ceil: 8.5 },
  hall: { x0: -12, x1: 12, z0: -146, z1: -124, ceil: 6 },
  passage: { x0: -3, x1: 3, z0: -154, z1: -146, ceil: 2.8 },
  sanctum: { x0: -16, x1: 16, z0: -184, z1: -154, ceil: 10 },
};
const CARVE = 4;
export const CRYPT_FLOOR = -3;
const cryptFloorAt = (z: number) => lerp(3, CRYPT_FLOOR, clamp((-109 - z) / 13, 0, 1));

export function distToSegment(px: number, pz: number, a: Vec2, b: Vec2) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = clamp(((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(px - a.x - dx * t, pz - a.z - dz * t);
}
export function distToPath(x: number, z: number) {
  let best = Infinity;
  for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) best = Math.min(best, distToSegment(x, z, p[i], p[i + 1]));
  for (const p of TRAILS) for (let i = 0; i < p.length - 1; i++) best = Math.min(best, distToSegment(x, z, p[i], p[i + 1]) + TRAIL_NARROWER);
  return best;
}

/** Terrain before the crypt is carved out. Also used for the hill that covers the crypt. */
export function naturalHeight(x: number, z: number): number {
  let h = 4 + fbm(x * 0.013, z * 0.013, 4) * 11 + fbm(x * 0.07 + 40, z * 0.07, 2) * 0.9;
  h = Math.max(h, 0.9);
  for (const f of FLATS) {
    const d = dist2(x, z, f.x, f.z);
    if (d < f.r + f.falloff) h = lerp(f.y, h, smoothstep(f.r, f.r + f.falloff, d));
  }
  // Hummocks in the mire, so that dry ground and black water alternate
  const md = dist2(x, z, PLACES.mire.x, PLACES.mire.z);
  if (md < 44) h += Math.max(0, fbm(x * 0.12 + 7, z * 0.12 - 3, 2) + 0.12) * 3.2 * (1 - smoothstep(26, 44, md));
  // The rim that the falling star threw up
  const sd = dist2(x, z, PLACES.starfall.x, PLACES.starfall.z);
  if (sd < 26) h += 2.6 * Math.exp(-(((sd - 17) / 4) ** 2)) * smoothstep(1.5, 5, distToPath(x, z));
  const pd = distToPath(x, z);
  if (pd < 5) h -= 0.18 * (1 - pd / 5);
  const edge = Math.max(Math.abs(x), Math.abs(z)) * 0.65 + Math.hypot(x, z) * 0.35;
  const m = smoothstep(140, 196, edge);
  if (m > 0) h += Math.pow(m, 1.3) * (38 + fbm(x * 0.03, z * 0.03, 3) * 30);
  // A level terrace in front of the Shut Gate
  const gd = Math.max(Math.abs(x) - 11, Math.abs(z - 158) - 6, 0);
  if (gd < 24) h = lerp(14, h, smoothstep(0, 24, gd));
  for (const c of CLIFFS) {
    const side = Math.abs(x - c.x) + fbm(x * 0.2, z * 0.2, 2) * 3;
    if (z >= c.z && side < c.half + 7) h = lerp(Math.max(h, c.top + fbm(x * 0.11, z * 0.11, 2) * 4), h, smoothstep(c.half, c.half + 7, side));
  }
  if (z <= -107) {
    const dx = Math.max(0, Math.abs(x) - 26);
    const mask = 1 - smoothstep(0, 26, dx);
    if (mask > 0) h = lerp(h, Math.max(h, 16.5 + fbm(x * 0.08, z * 0.08, 2) * 3), mask);
  }
  return h;
}

export function isCarved(x: number, z: number): boolean {
  if (z > -107) return false;
  for (const r of Object.values(CRYPT_ROOMS)) {
    if (x >= r.x0 - CARVE && x <= r.x1 + CARVE && z >= r.z0 - CARVE && z <= Math.min(r.z1 + CARVE, -107)) return true;
  }
  return false;
}

let grid: Float32Array | null = null;
/** Height samples, row-major by z then x. Rendering, physics and AI all read this one grid. */
export function heightGrid(): Float32Array {
  if (grid) return grid;
  grid = new Float32Array(GRID * GRID);
  for (let j = 0; j < GRID; j++) {
    const z = -WORLD_HALF + j * CELL;
    for (let i = 0; i < GRID; i++) {
      const x = -WORLD_HALF + i * CELL;
      grid[j * GRID + i] = isCarved(x, z) ? cryptFloorAt(z) : naturalHeight(x, z);
    }
  }
  return grid;
}

/** Walkable ground height. Interpolates the same triangles the mesh uses. */
export function heightAt(x: number, z: number): number {
  if (inDelve(x)) return DELVE_FLOOR;
  if (inHome(x)) return homeHeight(x, z);
  const g = heightGrid();
  const fx = clamp((x + WORLD_HALF) / CELL, 0, GRID - 1.001);
  const fz = clamp((z + WORLD_HALF) / CELL, 0, GRID - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const a = g[j * GRID + i], b = g[j * GRID + i + 1], c = g[(j + 1) * GRID + i], d = g[(j + 1) * GRID + i + 1];
  // Cell is split along the b-c diagonal.
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

export function slopeAt(x: number, z: number): number {
  const e = 1.2;
  return Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
}

/** Under the ground: in the crypt or in the Restless Deep. */
export function insideCrypt(x: number, y: number, z: number): boolean {
  if (inDelve(x)) return true;
  if (y > 11 || z > -108 || inHome(x)) return false;
  return Object.values(CRYPT_ROOMS).some((r) => x >= r.x0 - 1 && x <= r.x1 + 1 && z >= r.z0 - 1 && z <= r.z1 + 1);
}

export function zoneAt(x: number, y: number, z: number): string {
  if (inDelve(x)) return 'The Restless Deep';
  if (inHome(x)) return homeZone(x, z);
  if (insideCrypt(x, y, z)) return z < -152 ? "Guardian's Sanctum" : 'Crypt of the Forgotten';
  const place = placeAt(x, z);
  if (place) return place.id === 'village' && dist2(x, z, place.x, place.z) < 15 ? 'Hollowmere Square' : place.name;
  if (Math.max(Math.abs(x), Math.abs(z)) > 158) return 'The Grimspine';
  return 'Gloamwood';
}
