import { clamp, dist2, fbm, makeRng, TAU } from '../math';
import { FAR_CHESTS, MEMORIES } from '../data/places';
import { CURSES } from '../data/curses';
import { STAIR } from '../data/delve';
import { SPOTS } from '../data/spots';
import { OATH_STONES, RING } from '../data/gods';
import { buildLandmarks, clearing, landmarkColliders, type LandmarkKind } from './landmarks';
import { CRYPT_FLOOR, CRYPT_ROOMS, distToPath, heightAt, isCarved, PLACES, slopeAt, WORLD_HALF, naturalHeight } from './terrain';

/** Static collision shapes. y0/y1 are absolute heights. */
export type Collider =
  | { k: 'box'; x: number; z: number; hx: number; hz: number; rot: number; y0: number; y1: number }
  | { k: 'cyl'; x: number; z: number; r: number; y0: number; y1: number };

export type BuildingKind = 'inn' | 'smithy' | 'chapel' | 'house' | 'elder' | 'stall' | 'well' | 'statue' | 'gate' | 'wall' | 'tent' | 'palisade' | 'campfire' | 'cryptgate' | 'column' | 'arch' | 'grave' | 'mausoleum' | 'shrine' | 'cart' | 'lamp' | 'crates' | 'watchtower' | 'bridge' | LandmarkKind;
export interface Structure { kind: BuildingKind; x: number; z: number; rot: number; seed: number; w: number; d: number; h: number; y: number }

export type TreeKind = 'pine' | 'oak' | 'dead' | 'birch';
export interface TreeSpawn { kind: TreeKind; x: number; y: number; z: number; s: number; rot: number }
export interface RockSpawn { x: number; y: number; z: number; s: number; rot: number }

const S = (kind: BuildingKind, x: number, z: number, rotDeg = 0, w = 1, d = 1, h = 1, y = heightAt(x, z)): Structure =>
  ({ kind, x, z, rot: (rotDeg * Math.PI) / 180, seed: Math.abs(Math.round(x * 31 + z * 17)), w, d, h, y });

/** Local +z is the front of every building. */
function buildStructures(): Structure[] {
  const out: Structure[] = [
    S('inn', -24, 42, 90, 13, 9, 6.4),
    S('smithy', 24, 43, -90, 11, 8, 4.2),
    S('chapel', -12, 86, 172, 9, 14, 7),
    S('elder', -21, 66, 115, 8, 7, 4.6),
    S('house', 21, 67, -115, 8, 7, 4.4),
    S('house', -31, 26, 60, 7, 6.5, 4.2),
    S('house', 31, 25, -55, 7.5, 6.5, 4.4),
    S('house', 38, 61, -95, 7, 6, 4.2),
    S('house', -38, 63, 100, 7, 6.5, 4.6),
    S('house', 17, 85, 200, 7, 6.5, 4.2),
    S('statue', 0, 50, 0, 3.2, 3.2, 6),
    S('well', 11, 59, 0, 1.4, 1.4, 1),
    S('stall', -11, 37, 25, 3.4, 2, 2.6),
    S('stall', 11, 36, -25, 3.4, 2, 2.6),
    S('stall', -13, 60, 140, 3.4, 2, 2.6),
    S('cart', 15, 29, 40, 1.5, 2.6, 1.4),
    S('crates', -17, 34, 10, 1.4, 1.2, 1.4),
    S('crates', 17, 52, 30, 1.4, 1.2, 1.4),
    S('gate', 0, 7, 0, 9, 2.4, 9),
    S('shrine', 9, -56, -60, 1.6, 1.6, 3),
    S('shrine', 9, 69, 200, 1.6, 1.6, 3),
    S('watchtower', -9, 12, 0, 3, 3, 8),
    // Wardstones; keep in step with WARDS in data/enemies.ts
    S('shrine', -60, -10, 40, 1.6, 1.6, 3), S('shrine', 38, -30, -30, 1.6, 1.6, 3), S('shrine', -70, 84, 120, 1.6, 1.6, 3),
    // Bandit camp
    S('campfire', -100, 0, 0, 1.2, 1.2, 1),
    S('tent', -110, -6, 60, 4.4, 4.4, 3.4), S('tent', -108, 9, 130, 4.4, 4.4, 3.4),
    S('tent', -95, -13, -15, 4, 4, 3.2), S('tent', -92, 12, 215, 4, 4, 3.2),
    S('watchtower', -86, -9, 0, 3, 3, 8),
    // Ruins of Vael
    S('arch', 96, -53, 45, 6, 1.6, 7), S('arch', 112, -70, 40, 6, 1.6, 7),
    // Graveyard
    S('cryptgate', 0, -107.2, 0, 19, 3, 17),
    S('mausoleum', -20, -92, 70, 5, 6, 4.6), S('mausoleum', 20, -90, -70, 5, 6, 4.6),
  ];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.3, r = 11;
    out.push(S('column', PLACES.ruins.x + Math.cos(a) * r, PLACES.ruins.z + Math.sin(a) * r, i * 40, 0.9, 0.9, [6, 2.4, 5, 1.4, 6.5, 3, 6, 2, 4.2][i]));
  }
  for (const [x, z] of [[-6, 40], [6, 40], [-6, 60], [6, 60], [-16, 50], [16, 50], [-4.5, 15], [4.5, 15], [32, 50], [-32, 52], [5, 76], [-8, 75], [-4, 0], [6, -22], [-8, -44], [30, -16], [-28, 13], [-62, 5]] as const)
    out.push(S('lamp', x, z, 0, 0.25, 0.25, 3.4));
  // Village wall with gaps for the four roads.
  const C = PLACES.village, R = 45, seg = 40;
  for (let i = 0; i < seg; i++) {
    const a = ((i + 0.5) / seg) * TAU, x = C.x + Math.cos(a) * R, z = C.z + Math.sin(a) * R;
    if (distToPath(x, z) < 6 || (Math.abs(x) < 8 && z < 20)) continue;
    out.push(S('wall', x, z, 90 - (a * 180) / Math.PI, 7.2, 0.9, 2.2));
  }
  // Camp palisade, open towards the road (east).
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    if (Math.abs(Math.sin(a)) < 0.34 && Math.cos(a) > 0) continue;
    out.push(S('palisade', PLACES.camp.x + Math.cos(a) * 20, PLACES.camp.z + Math.sin(a) * 20, 90 - (a * 180) / Math.PI, 5, 0.5, 3));
  }
  // Graves in loose rows either side of the crypt road.
  const rng = makeRng(77);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) {
    const x = (c < 4 ? -1 : 1) * (6 + (c % 4) * 4.4) + (rng() - 0.5) * 1.4, z = -62 - r * 6 + (rng() - 0.5) * 1.6;
    if (rng() < 0.22 || dist2(x, z, -20, -92) < 5.5 || dist2(x, z, 20, -90) < 5.5 || dist2(x, z, 9, -56) < 4) continue;
    out.push(S('grave', x, z, (rng() - 0.5) * 26, 0.55, 0.22, 0.9 + rng() * 0.7));
  }
  // Harrow Keep is still lived in, after a fashion.
  out.push(S('campfire', -141, -44, 0, 1.2, 1.2, 1), S('tent', -147, -42, 70, 4, 4, 3.2), S('crates', -150, -47, 20, 1.4, 1.2, 1.4), S('cart', -44, -78, 130, 1.5, 2.6, 1.4));
  out.push(...buildLandmarks(S, [...WOLF_DENS, ...SECRET_SPOTS]));
  return out;
}

const SOLID: Partial<Record<BuildingKind, 'box' | 'cyl'>> = {
  inn: 'box', smithy: 'box', chapel: 'box', house: 'box', elder: 'box', stall: 'box', wall: 'box', palisade: 'box', cart: 'box', crates: 'box', mausoleum: 'box', grave: 'box',
  statue: 'cyl', well: 'cyl', tent: 'cyl', campfire: 'cyl', column: 'cyl', lamp: 'cyl', shrine: 'cyl',
};

const local = (s: Structure, lx: number, lz: number) => ({ x: s.x + Math.cos(s.rot) * lx + Math.sin(s.rot) * lz, z: s.z - Math.sin(s.rot) * lx + Math.cos(s.rot) * lz });

export function structureColliders(list: Structure[]): Collider[] {
  const out: Collider[] = [];
  const part = (s: Structure, lx: number, lz: number, hx: number, hz: number, h: number, y0 = s.y - 1) => {
    const p = local(s, lx, lz);
    out.push({ k: 'box', x: p.x, z: p.z, hx, hz, rot: s.rot, y0, y1: s.y + h });
  };
  for (const s of list) {
    switch (s.kind) {
      case 'gate':
        part(s, -s.w / 2, 0, 1.5, s.d / 2, s.h); part(s, s.w / 2, 0, 1.5, s.d / 2, s.h); break;
      case 'arch':
        part(s, -s.w / 2, 0, 1, s.d / 2, s.h); part(s, s.w / 2, 0, 1, s.d / 2, s.h); break;
      case 'watchtower':
        for (const a of [-1, 1]) for (const b of [-1, 1]) part(s, a * 1.3, b * 1.3, 0.2, 0.2, s.h);
        break;
      case 'cryptgate':
        part(s, -6.25, 0, 3.25, 1.5, s.h); part(s, 6.25, 0, 3.25, 1.5, s.h); part(s, 0, 0, 3, 1.5, s.h, s.y + 5.6); break;
      default: {
        const k = SOLID[s.kind];
        if (k === 'cyl') out.push({ k: 'cyl', x: s.x, z: s.z, r: s.w / 2 + (s.kind === 'lamp' ? 0.1 : 0), y0: s.y - 1, y1: s.y + s.h });
        else if (k === 'box') part(s, 0, 0, s.w / 2, s.d / 2, s.h);
        else landmarkColliders(s, part, out);
      }
    }
  }
  return out;
}

export const CRYPT_PILLARS = [
  ...[-130, -140].flatMap((z) => [-7, 7].map((x) => ({ x, z, r: 0.9 }))),
  ...[-161, -169, -177].flatMap((z) => [-11, 11].map((x) => ({ x, z, r: 1.1 }))),
];
export const CRYPT_TOMBS = [{ x: -9.8, z: -135, rot: 0 }, { x: 9.8, z: -135, rot: 0 }, { x: -9.8, z: -128, rot: 0 }, { x: 9.8, z: -142.5, rot: 0 }];
export const ALTAR = { x: 0, z: -180.5 };

export interface WallBox { x: number; z: number; hx: number; hz: number; y0: number; y1: number }
export function cryptWalls(): WallBox[] {
  const { stairs, hall, passage, sanctum } = CRYPT_ROOMS;
  const F = CRYPT_FLOOR - 0.5;
  const w = (x0: number, x1: number, z0: number, z1: number, y1: number, y0 = F): WallBox => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, y0, y1 });
  const T = 1;
  return [
    w(-3 - T, -3, stairs.z0, -107, stairs.ceil), w(3, 3 + T, stairs.z0, -107, stairs.ceil),
    w(-13, -12, hall.z0, hall.z1, hall.ceil), w(12, 13, hall.z0, hall.z1, hall.ceil),
    w(-13, -3, hall.z1 - T, hall.z1, stairs.ceil), w(3, 13, hall.z1 - T, hall.z1, stairs.ceil), w(-3, 3, hall.z1 - T, hall.z1, stairs.ceil, 2),
    w(-13, -3, hall.z0, hall.z0 + T, hall.ceil), w(3, 13, hall.z0, hall.z0 + T, hall.ceil), w(-3, 3, hall.z0, hall.z0 + T, hall.ceil, 1.8),
    w(-3 - T, -3, passage.z0, passage.z1, passage.ceil), w(3, 3 + T, passage.z0, passage.z1, passage.ceil),
    w(-17, -16, sanctum.z0, sanctum.z1, sanctum.ceil), w(16, 17, sanctum.z0, sanctum.z1, sanctum.ceil),
    w(-17, -3, sanctum.z1 - T, sanctum.z1, sanctum.ceil), w(3, 17, sanctum.z1 - T, sanctum.z1, sanctum.ceil), w(-3, 3, sanctum.z1 - T, sanctum.z1, sanctum.ceil, 1.8),
    w(-17, 17, sanctum.z0 - T, sanctum.z0, sanctum.ceil),
  ];
}

export interface WorldLayout { structures: Structure[]; trees: TreeSpawn[]; rocks: RockSpawn[]; colliders: Collider[] }

/** 0..1 forest density, used for trees, undergrowth and ground colour. */
export function forestDensity(x: number, z: number): number {
  const v = dist2(x, z, PLACES.village.x, PLACES.village.z);
  let d = clamp(0.62 + fbm(x * 0.022 + 9, z * 0.022 - 4, 3) * 1.3, 0, 1);
  d *= clamp((v - 48) / 10, 0, 1);
  d *= clamp((dist2(x, z, PLACES.camp.x, PLACES.camp.z) - 23) / 5, 0, 1);
  d *= clamp((dist2(x, z, PLACES.graveyard.x, PLACES.graveyard.z) - 27) / 6, 0, 1);
  d *= clamp((dist2(x, z, PLACES.ruins.x, PLACES.ruins.z) - 15) / 6, 0, 1);
  d *= clamp((dist2(x, z, PLACES.lake.x, PLACES.lake.z) - 33) / 6, 0, 1);
  return d * clearing(x, z);
}

/** Room that a tree or rock has to leave around scenery. */
function crowded(x: number, z: number, near: Structure[], margin: number) { return near.some((s) => dist2(x, z, s.x, s.z) < Math.max(s.w, s.d) / 2 + margin); }

function buildNature(structures: Structure[]) {
  const rng = makeRng(4242);
  const trees: TreeSpawn[] = [], rocks: RockSpawn[] = [];
  for (let n = 0; n < 9000 && trees.length < 950; n++) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 8), z = (rng() * 2 - 1) * (WORLD_HALF - 8);
    const pick = rng(), s = 0.8 + rng() * 0.75, rot = rng() * TAU, roll = rng();
    if (roll > forestDensity(x, z) || distToPath(x, z) < 4.2 || isCarved(x, z) || slopeAt(x, z) > 0.95) continue;
    if (z < -104 && Math.abs(x) < 40) { if (naturalHeight(x, z) > 60) continue; }
    if (trees.some((t) => Math.abs(t.x - x) < 3.4 && Math.abs(t.z - z) < 3.4)) continue;
    if (WOLF_DENS.some((w) => dist2(x, z, w.x, w.z) < 5) || SECRET_SPOTS.some((w) => dist2(x, z, w.x, w.z) < 4) || dist2(x, z, RING.x, RING.z) < 13 || crowded(x, z, structures, 1.6)) continue;
    const gloom = clamp((-z - 20) / 60, 0, 1); // the woods die as you approach the crypt
    const high = heightAt(x, z) > 17;
    if (heightAt(x, z) < -0.2) continue;
    const swamp = dist2(x, z, PLACES.mire.x, PLACES.mire.z) < 40, golden = dist2(x, z, PLACES.heartwood.x, PLACES.heartwood.z) < 34;
    const kind: TreeKind = swamp ? 'dead' : golden ? (pick < 0.7 ? 'birch' : 'oak') : pick < gloom * 0.6 ? 'dead' : high || pick < 0.55 ? 'pine' : pick < 0.86 ? 'oak' : 'birch';
    trees.push({ kind, x, y: heightAt(x, z) - 0.15, z, s, rot });
  }
  for (let n = 0; n < 2600 && rocks.length < 190; n++) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 8), z = (rng() * 2 - 1) * (WORLD_HALF - 8), s = 0.5 + Math.pow(rng(), 2) * 2.4, rot = rng() * TAU;
    if (distToPath(x, z) < 3 + s || isCarved(x, z) || dist2(x, z, 0, 50) < 49 || dist2(x, z, -100, 0) < 22 || dist2(x, z, 0, -80) < 30 || dist2(x, z, 105, -60) < 15) continue;
    if (WOLF_DENS.some((w) => dist2(x, z, w.x, w.z) < 5) || SECRET_SPOTS.some((w) => dist2(x, z, w.x, w.z) < 4) || dist2(x, z, RING.x, RING.z) < 13 || clearing(x, z) < 0.4 || crowded(x, z, structures, 1 + s)) continue;
    rocks.push({ x, y: heightAt(x, z), z, s, rot });
  }
  return { trees, rocks };
}

export const WOLF_DENS = [{ x: 58, z: 14 }, { x: 74, z: 36 }, { x: 50, z: -8 }, { x: -56, z: 34 }, { x: -72, z: 50 }, { x: 34, z: 112 }];
export const SECRET_SPOTS = [{ x: STAIR.x, z: STAIR.z }, { x: CURSES.moon.x, z: CURSES.moon.z }, { x: 102, z: 94 }, { x: -128, z: 96 }, { x: 105, z: -66 }, { x: -108.5, z: 1.5 }, { x: -30, z: 80 }, ...MEMORIES.map((m) => ({ x: m.x, z: m.z })), ...FAR_CHESTS, ...Object.values(SPOTS).map((s) => ({ x: s.x, z: s.z }))];


let cached: WorldLayout | null = null;
export function worldLayout(): WorldLayout {
  if (cached) return cached;
  const structures = buildStructures();
  const { trees, rocks } = buildNature(structures);
  const colliders = structureColliders(structures);
  for (const t of trees) colliders.push({ k: 'cyl', x: t.x, z: t.z, r: 0.42 * t.s, y0: t.y - 1, y1: t.y + 5 * t.s });
  for (const r of rocks) if (r.s > 0.8) colliders.push({ k: 'cyl', x: r.x, z: r.z, r: r.s * 0.85, y0: r.y - 1, y1: r.y + r.s * 0.8 });
  for (const w of cryptWalls()) colliders.push({ k: 'box', ...w, rot: 0 });
  for (const p of CRYPT_PILLARS) colliders.push({ k: 'cyl', x: p.x, z: p.z, r: p.r, y0: CRYPT_FLOOR - 0.5, y1: 9 });
  for (const t of CRYPT_TOMBS) colliders.push({ k: 'box', x: t.x, z: t.z, hx: 0.9, hz: 1.5, rot: 0, y0: CRYPT_FLOOR - 0.5, y1: CRYPT_FLOOR + 1.1 });
  colliders.push({ k: 'box', x: ALTAR.x, z: ALTAR.z, hx: 1.6, hz: 0.8, rot: 0, y0: CRYPT_FLOOR - 0.5, y1: CRYPT_FLOOR + 1.2 });
  for (const o of OATH_STONES) colliders.push({ k: 'cyl', x: o.x, z: o.z, r: 0.75, y0: heightAt(o.x, o.z) - 1, y1: heightAt(o.x, o.z) + 3.6 });
  for (const c of Object.values(CURSES)) colliders.push({ k: 'cyl', x: c.x, z: c.z, r: 0.7, y0: heightAt(c.x, c.z) - 1, y1: heightAt(c.x, c.z) + (c.id === 'moon' ? 2.6 : 1.2) });
  const sy = heightAt(STAIR.x, STAIR.z), sc = Math.cos(STAIR.rot), ss = Math.sin(STAIR.rot);
  for (const s of [-1, 1]) colliders.push({ k: 'cyl', x: STAIR.x + sc * s * 1.9, z: STAIR.z - ss * s * 1.9, r: 0.6, y0: sy - 1, y1: sy + 5 });
  colliders.push({ k: 'box', x: STAIR.x - ss * 0.5, z: STAIR.z - sc * 0.5, hx: 1.6, hz: 0.3, rot: STAIR.rot, y0: sy - 1, y1: sy + 4 });
  cached = { structures, trees, rocks, colliders };
  return cached;
}
