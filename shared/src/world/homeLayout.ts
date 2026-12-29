import type { RaceId } from '../data/races';
import { dist2, makeRng, noise2, TAU } from '../math';
import { homeHeight, homeX, HOME_BOUND, HOMELANDS, onRoad, woundAt } from './homeland';
import { structureColliders, type Collider, type RockSpawn, type Structure, type TreeKind, type TreeSpawn } from './layout';

/** Buildings and things that only stand in the homelands. Everything else comes from Eldoria's own set. */
export type HomeKind = 'wheat' | 'lanternpole' | 'bench' | 'treehome' | 'rootarch' | 'leaflamp' | 'moonwell' | 'manor' | 'townhouse' | 'blacklamp' | 'ironfence' | 'longhall' | 'hidetent' | 'totem' | 'whitehouse' | 'whitecolumn' | 'brokenstair' | 'haloarch' | 'starlamp' | 'skyisle' | 'clayhouse' | 'kiln' | 'glassspire' | 'glasswall' | 'emberlamp';
export type HomeStructure = Omit<Structure, 'kind'> & { kind: Structure['kind'] | HomeKind };
export interface HomeLayout { structures: HomeStructure[]; trees: (TreeSpawn & { tint: number })[]; rocks: RockSpawn[]; colliders: Collider[] }

/** What blocks the way: a round post of this radius, or a box as large as the building. */
const ROUND: Partial<Record<HomeKind, number>> = { lanternpole: 0.2, treehome: 2.9, leaflamp: 0.2, moonwell: 1.7, blacklamp: 0.2, hidetent: 2.3, totem: 0.55, whitehouse: 3.3, whitecolumn: 0.6, starlamp: 0.2, kiln: 2.5, glassspire: 0.8, emberlamp: 0.25 };
const BOX: HomeKind[] = ['bench', 'manor', 'townhouse', 'ironfence', 'longhall', 'brokenstair', 'clayhouse', 'glasswall'];

type Row = [kind: HomeStructure['kind'], x: number, z: number, rot: number, w: number, d: number, h: number];
/** Places a building on a ring round the square, with its front to the middle. Angle 0 is south and 90 is east. */
const ring = (z: number, kind: Row[0], a: number, r: number, w: number, d: number, h: number): Row => [kind, Math.sin((a / 180) * Math.PI) * r, z + Math.cos((a / 180) * Math.PI) * r, a + 180, w, d, h];
/** Lamps on both sides of the main road. */
const lamps = (race: RaceId, kind: HomeKind, h: number, spots: [number, number][]): Row[] => spots.map(([x, z]) => { const q = onRoad(race, x, z); return [kind, x, z, (Math.atan2(q.x - x, q.z - z) * 180) / Math.PI, 0.4, 0.4, h]; });

const field = (cx: number, cz: number, kind: Row[0], nx: number, nz: number, dx: number, dz: number, w: number, d: number, h: number): Row[] => Array.from({ length: nx * nz }, (_, i): Row => [kind, cx + ((i % nx) - (nx - 1) / 2) * dx, cz + (Math.floor(i / nx) - (nz - 1) / 2) * dz, 0, w, d, h]);
const ROWS: Record<RaceId, () => Row[]> = {
  human: () => [
    ring(34, 'house', 62, 15, 6, 5.4, 4.2), ring(34, 'house', 112, 15.5, 6.4, 5.4, 4.2), ring(34, 'inn', 246, 16, 10.5, 6.5, 5), ring(34, 'house', 300, 15.5, 6, 5.4, 4.2), ring(34, 'house', 150, 16.5, 5.8, 5.2, 4.2), ['well', 0, 34, 0, 2.4, 2.4, 1.2], ['stall', 9.5, 30.5, -70, 3.4, 2.2, 2.6], ['cart', -9, 26, 40, 2, 3.4, 1.4],
    ['windmill', -34, 32, 120, 5.4, 5.4, 9], ['scarecrow', -34, 17, 90, 0.4, 0.4, 2.4], ['scarecrow', 33, 6, -60, 0.4, 0.4, 2.4], ['hay', -22, 24, 20, 1.6, 1.6, 1.4], ['hay', -20.5, 26.4, 70, 1.6, 1.6, 1.4], ['hay', 24, 17, 0, 1.6, 1.6, 1.4], ['cart', 25, 3, 30, 2, 3.4, 1.4],
    ...field(-35, 17, 'wheat', 4, 4, 5.6, 5.2, 5, 4.4, 1.1).filter(([, x, z]) => dist2(x, z, -34, 17) > 1.5), ...field(35, 7, 'wheat', 4, 3, 5.6, 5.4, 5, 4.4, 1.1), ...[-46, -40, -34, -28].map((x): Row => ['fence', x, 29, 0, 4, 0.3, 1.1]), ...[27, 33, 39, 45].map((x): Row => ['fence', x, 17, 0, 4, 0.3, 1.1]),
    ...lamps('human', 'lanternpole', 3, [[3.4, 48], [-3.4, 41], [6, 40], [-6.5, 30], [3.2, 18], [-3.4, 9], [0.6, -4], [-1.4, -14], [7.4, -26], [-14, 4], [-28, -5.5], [17, -19], [34, -23], [26, 33.5]]), ['bench', 36.5, 52.5, 60, 2.2, 0.7, 0.8], ['boat', 41, 57, 40, 1.5, 3.6, 0.7],
    ['tent', -48, -22, 70, 3.4, 3.4, 2.6], ['campfire', -44.5, -17.5, 0, 1.2, 1.2, 0.6], ['ruin', 49, -39, -30, 8, 6, 4], ['tent', -4.5, -68, 30, 3.4, 3.4, 2.6], ['campfire', 2, -65, 0, 1.2, 1.2, 0.6], ['crates', 7.5, -68, 20, 1.6, 1.4, 1.3], ['cart', 9, -60, -70, 2, 3.4, 1.4], ['oldwall', -9, -60, 80, 4.4, 0.9, 1.7],
  ],
  elf: () => [
    ring(34, 'treehome', 62, 16, 5.8, 5.8, 15), ring(34, 'treehome', 118, 16.5, 5.8, 5.8, 17), ring(34, 'treehome', 242, 16.5, 5.8, 5.8, 16), ring(34, 'treehome', 302, 16.5, 5.8, 5.8, 14), ['moonwell', 0, 34, 0, 3.4, 3.4, 1.1], ['rootarch', 0, 16, 0, 8, 1.6, 6], ['rootarch', -2, -34, -20, 8, 1.6, 6], ['rootarch', 24, -4.5, 100, 8, 1.6, 6], ['stall', 9.8, 29, -60, 3.4, 2.2, 2.6],
    ...lamps('elf', 'leaflamp', 3.4, [[-3.6, 47], [4.5, 42], [-6, 29], [7, 24], [4.6, 11], [4, -4], [-1.5, -16], [-1.6, -30], [5.4, -40], [17, -5.5], [36, -5], [-18, -17], [-36, -25], [-24, 41]]), ['bench', -38.5, 50.5, 120, 2.2, 0.7, 0.8],
    ['treehome', 53, -13, -70, 5.8, 5.8, 18], ['log', 44, -15, 30, 4.6, 0.9, 0.8], ['statue', -52.5, -29, 60, 2, 2, 4.4], ['column', -44, -31, 0, 1.2, 1.2, 4], ['column', -52, -21, 0, 1.2, 1.2, 3], ['oldwall', -46, -35, 10, 4.4, 0.9, 1.7],
    ['treehome', 0, -71, 0, 5.8, 5.8, 21], ['column', -9, -62, 0, 1.2, 1.2, 4.5], ['column', 9, -62, 0, 1.2, 1.2, 4.5], ['column', -6.5, -52, 0, 1.2, 1.2, 3], ['column', 8, -51, 0, 1.2, 1.2, 4], ['stump', 26, 18, 0, 1.3, 1.3, 0.9], ['stump', -24, 6, 0, 1.3, 1.3, 0.9],
  ],
  upir: () => [
    ring(36, 'townhouse', 62, 15.5, 6.4, 6, 8), ring(36, 'townhouse', 114, 15.5, 6, 6, 8), ring(36, 'townhouse', 244, 15.5, 6.4, 6, 8), ring(36, 'townhouse', 300, 15.5, 6, 6, 8), ['statue', 0, 36, 0, 2.4, 2.4, 5], ['stall', 9.6, 30.6, -65, 3.4, 2.2, 2.6], ['cart', -9.5, 27, 60, 2, 3.4, 1.4],
    ...lamps('upir', 'blacklamp', 3.6, [[3.4, 48], [-4.4, 43], [6.5, 41], [-6.2, 30], [3.3, 19], [-6, 13], [-4.4, 1], [2.8, -5], [2.4, -20], [-5, -30], [2.4, -38], [-17, 6], [-32, -2], [16, -10], [34, -19], [22, 36]]), ['bench', 41, 48.6, 200, 2.2, 0.7, 0.8],
    ['mausoleum', -51, -13, 60, 5, 6, 5], ...([[-47, -3], [-44, -4], [-41, -5.4], [-48.5, -5.6], [-44.6, -13.4], [-41.4, -12], [-42.6, -15.6], [-39, -9.5]] as const).map(([x, z], i): Row => ['grave', x, z, i * 17 - 30, 0.9, 0.4, 1.2]), ...[-52, -48, -44, -40].map((x): Row => ['ironfence', x, 1.4, 0, 4, 0.3, 1.8]),
    ['cart', 47.5, -23.5, 110, 2, 3.4, 1.4], ['crates', 43.5, -24, 10, 1.6, 1.4, 1.3],
    ['manor', 0, -72, 0, 17, 9, 13], ...[-14, -10, -6, 6, 10, 14].map((x): Row => ['ironfence', x, -45, 0, 4, 0.3, 1.8]), ['statue', -9, -58, 60, 2, 2, 4.4], ['statue', 9, -58, -60, 2, 2, 4.4], ...lamps('upir', 'blacklamp', 3.6, [[-3.4, -44], [3.4, -44], [-4.5, -64], [4.5, -64]]),
  ],
  vargr: () => [
    ring(36, 'longhall', 180 - 62, 16.5, 11, 6, 6), ring(36, 'hidetent', 60, 14.5, 4.6, 4.6, 4.6), ring(36, 'hidetent', 236, 15, 4.6, 4.6, 4.6), ring(36, 'hidetent', 300, 14.5, 4.6, 4.6, 4.6), ring(36, 'hidetent', 205, 16, 4.6, 4.6, 4.6), ['campfire', 0, 36, 0, 1.4, 1.4, 0.6], ['totem', 5, 45, 200, 1.1, 1.1, 5.4], ['totem', -4.5, 20, 0, 1.1, 1.1, 5.4], ['totem', 4.6, 20, 0, 1.1, 1.1, 5.4], ['crates', 9, 31, 20, 1.6, 1.4, 1.3], ['log', -4.6, 39, 60, 3.6, 0.8, 0.7], ['log', 4.6, 38, -60, 3.6, 0.8, 0.7],
    ...([[8, 1], [2, -1], [-4, -20], [-11.6, -18], [5.8, -40], [-1.6, -44]] as const).map(([x, z], i): Row => ['rib', x + (i % 2 ? -1.6 : 1.6), z, i % 2 ? 90 : -90, 1.2, 1.2, 7]), ['menhir', 13, 8, 20, 1.1, 0.8, 2.6], ['menhir', -20, -11, 60, 1.1, 0.8, 2.6], ['cairn', 24, 8.5, 0, 1.2, 1.2, 1.4], ['cairn', -34, -12, 0, 1.2, 1.2, 1.4], ['cairn', 4.5, -30, 0, 1.2, 1.2, 1.4], ['bench', -34.5, 26, -60, 2.2, 0.7, 0.8],
    ['bigskull', 53, -9, -70, 5.4, 5.4, 4], ['totem', 43, -11, 40, 1.1, 1.1, 5.4], ['hidetent', -53, -24, 60, 4.6, 4.6, 4.6], ['campfire', -47.5, -23, 0, 1.2, 1.2, 0.6], ['totem', -44, -14, 200, 1.1, 1.1, 5.4],
    ...[0, 1, 2, 3].flatMap((i): Row[] => [['rib', -8.5, -52 - i * 5, 90, 1.2, 1.2, 9 - i * 0.6], ['rib', 8.5, -52 - i * 5, -90, 1.2, 1.2, 9 - i * 0.6]]), ['bigskull', 0, -74, 0, 5.4, 5.4, 4],
  ],
  nephilim: () => [
    ring(34, 'whitehouse', 62, 15, 6.6, 6.6, 6), ring(34, 'whitehouse', 120, 15, 6.6, 6.6, 6), ring(34, 'whitehouse', 236, 15, 6.6, 6.6, 6), ring(34, 'whitehouse', 304, 15.5, 6.6, 6.6, 6), ['moonwell', 0, 34, 0, 3.4, 3.4, 1.1], ['haloarch', 0, 16, 0, 8, 1.2, 8], ['stall', 9.6, 29.5, -60, 3.4, 2.2, 2.6], ['crates', -9, 25.5, 30, 1.6, 1.4, 1.3],
    ...lamps('nephilim', 'starlamp', 3.4, [[-3.6, 47], [5, 42], [-6, 29], [6.4, 23], [-7.6, 6], [7.6, 5], [-8.5, -8], [8, -11], [-33, -14], [33, -19], [-6.5, -45], [6.5, -45], [-42, 29]]), ['bench', -47.5, 36, 90, 2.2, 0.7, 0.8],
    ['whitecolumn', -9, -1, 0, 1.2, 1.2, 5], ['whitecolumn', 9.5, -3, 0, 1.2, 1.2, 3], ['brokenstair', -48, -11.5, 60, 4, 8, 7], ['whitecolumn', -41, -17, 0, 1.2, 1.2, 5.4], ['whitecolumn', -36, -1, 0, 1.2, 1.2, 2.4], ['oldwall', 46, -20, -30, 4.4, 0.9, 1.7], ['whitecolumn', 50, -12, 0, 1.2, 1.2, 5.4], ['whitecolumn', 38, -23, 0, 1.2, 1.2, 4],
    ['brokenstair', 0, -66, 0, 7, 12, 12], ...([[-11, -52], [11, -52], [-12, -60], [12, -60]] as const).map(([x, z], i): Row => ['whitecolumn', x, z, 0, 1.2, 1.2, i % 3 ? 6.4 : 4]), ...([[-74, 8, 30], [70, 24, 200], [-66, -58, 80], [66, -62, 310], [22, 82, 130], [-34, 78, 10]] as const).map(([x, z, r]): Row => ['skyisle', x, z, r, 1, 1, 1]),
  ],
  ashborn: () => [
    ring(36, 'clayhouse', 62, 15, 6.4, 5.8, 4.4), ring(36, 'clayhouse', 114, 15.5, 6.8, 5.8, 4.4), ring(36, 'clayhouse', 300, 15.5, 6.4, 5.8, 4.4), ring(36, 'kiln', 240, 15.5, 5, 5, 5), ring(36, 'clayhouse', 208, 16.5, 5.8, 5.2, 4.4), ['well', 0, 36, 0, 2.4, 2.4, 1.2], ['stall', 9.6, 31, -65, 3.4, 2.2, 2.6], ['glasswall', 8.5, 22.5, -20, 4, 0.3, 2.8], ['glasswall', -8, 47, 30, 4, 0.3, 2.8], ['crates', -9.4, 30, 20, 1.6, 1.4, 1.3],
    ...lamps('ashborn', 'emberlamp', 1.9, [[3.4, 48], [-4.6, 42], [6, 41], [-6, 31], [3.2, 19], [-5.6, 12], [-6.4, -2], [4, -9], [-4, -38], [5.6, -42], [-18, 7], [-34, 0], [10, 0], [32, 7], [24, 37]]), ['bench', 43, 50.5, 190, 2.2, 0.7, 0.8],
    ['kiln', -52, -3, 70, 5, 5, 5], ['kiln', -47, 8, 160, 5, 5, 5], ['glasswall', -41, -7.5, 15, 4, 0.3, 2.8], ...([[41, 14, 5], [52, 11, 7], [49, 1, 4], [39, 2.6, 3], [54, 4, 5], [-20, -8, 4], [24, -10, 5], [-32, 20, 4], [30, 24, 4], [-14, -46, 5], [16, -44, 6], [-24, -56, 5], [27, -60, 6]] as const).map(([x, z, h], i): Row => ['glassspire', x, z, i * 47, 1.4, 1.4, h]),
    ['tent', -8, -66, 40, 3.4, 3.4, 2.6], ['tent', 8.5, -67, -40, 3.4, 3.4, 2.6], ['campfire', 0, -65, 0, 1.2, 1.2, 0.6], ['crates', 3.5, -71, 20, 1.6, 1.4, 1.3], ['crates', -3, -71.5, 60, 1.6, 1.4, 1.3], ['clayhouse', 0, -77, 0, 6.4, 5.8, 4.4],
  ],
};
/** What grows there: kind, how many, a tint for its leaves, and the smallest and largest size. */
const WOODS: Record<RaceId, [TreeKind, number, number, number, number][]> = {
  human: [['oak', 70, 0xf2f4d0, 0.8, 1.25], ['birch', 60, 0xffffff, 0.8, 1.2]],
  elf: [['oak', 95, 0xb8ffb0, 1.15, 1.9], ['birch', 50, 0xc8ffe0, 1.1, 1.7], ['pine', 40, 0xc0ffd8, 1.2, 1.8]],
  upir: [['pine', 150, 0x64707c, 1, 1.7], ['dead', 45, 0x8a8494, 0.9, 1.4]],
  vargr: [['pine', 105, 0xd8f0ff, 0.8, 1.4], ['dead', 24, 0xe0e4f0, 0.8, 1.1]],
  nephilim: [['birch', 26, 0xfff4e0, 0.7, 1.05]],
  ashborn: [['dead', 34, 0x9a7468, 0.7, 1.1]],
};
const STONES: Record<RaceId, number> = { human: 26, elf: 44, upir: 26, vargr: 70, nephilim: 30, ashborn: 60 };

const made = new Map<RaceId, HomeLayout>();
/** Everything that stands in one homeland, in world coordinates. The same every time, on the server and in every browser. */
export function homeLayout(race: RaceId): HomeLayout {
  const old = made.get(race); if (old) return old;
  const ox = homeX(race), land = HOMELANDS[race], rng = makeRng(700 + ox), y = (x: number, z: number) => homeHeight(ox + x, z), structures: HomeStructure[] = [], colliders: Collider[] = [], trees: HomeLayout['trees'] = [], rocks: RockSpawn[] = [];
  const add = ([kind, x, z, rot, w, d, h]: Row) => { const s = { kind, x: ox + x, z, rot: (rot * Math.PI) / 180, seed: Math.floor(rng() * 1000), w, d, h, y: kind === 'skyisle' ? 2 + rng() * 14 : y(x, z) }; structures.push(s); return s; };
  for (const r of ROWS[race]()) add(r); add(['waystone', land.stone.x, land.stone.z, -20, 1.1, 1.1, 3.1]);
  for (const s of structures) {
    const kind = s.kind as HomeKind, base = { y0: s.y - 1.5, y1: s.y + s.h };
    if (ROUND[kind]) colliders.push({ k: 'cyl', x: s.x, z: s.z, r: ROUND[kind]!, ...base });
    else if (BOX.includes(kind)) colliders.push({ k: 'box', x: s.x, z: s.z, hx: s.w / 2, hz: s.d / 2, rot: s.rot, ...base });
    else if (kind === 'rootarch' || kind === 'haloarch') for (const k of [-1, 1]) colliders.push({ k: 'cyl', x: s.x + Math.cos(s.rot) * k * s.w * 0.5, z: s.z - Math.sin(s.rot) * k * s.w * 0.5, r: 0.8, ...base });
    else if (kind !== 'wheat' && kind !== 'skyisle') colliders.push(...structureColliders([s as Structure]));
  }
  const slope = (x: number, z: number) => Math.hypot(y(x + 1.2, z) - y(x - 1.2, z), y(x, z + 1.2) - y(x, z - 1.2)) / 2.4;
  /** Wild ground, away from roads, buildings, water and everything that matters to the story. */
  const free = (x: number, z: number, room: number) => {
    if (onRoad(race, x, z).d < 3.4 + room || dist2(x, z, 0, land.square.z) < (race === 'nephilim' ? 14 : land.square.r + 2) + room || dist2(x, z, land.den.x, land.den.z) < land.den.r + room || dist2(x, z, land.start.x, land.start.z + 3) < 11 + room || land.flats.some((f) => dist2(x, z, f.x, f.z) < Math.min(f.r, 9) + room)) return false;
    if (land.pools.some((p) => p.look !== 'cloud' && dist2(x, z, p.x, p.z) < p.r + 1 && y(x, z) < p.y + 0.5) || (land.floor && y(x, z) < land.floor + 1.5) || (race === 'ashborn' && woundAt(x, z) < 11)) return false;
    return !structures.some((s) => dist2(s.x - ox, s.z, x, z) < Math.max(s.w, s.d) * 0.6 + 1.2 + room);
  };
  for (const [kind, count, tint, lo, hi] of WOODS[race]) for (let i = 0, left = count; i < count * (race === 'nephilim' ? 200 : 30) && left > 0; i++) {
    const x = (rng() * 2 - 1) * 97, z = (rng() * 2 - 1) * 97, edge = Math.max(Math.abs(x), Math.abs(z)), s = lo + rng() * (hi - lo), rot = rng() * TAU;
    // Groves, and a thicker wood along the edge.
    if (noise2(x * 0.05 + ox, z * 0.05) + (edge > 66 ? 0.75 : 0.05) < rng() * 0.8 || slope(x, z) > (edge > 66 ? 1.6 : 0.8) || !free(x, z, 0.6) || trees.some((t) => dist2(t.x - ox, t.z, x, z) < 2.6 + s)) continue;
    trees.push({ kind, x: ox + x, y: y(x, z) - 0.15, z, s, rot, tint }); left--;
  }
  for (let i = 0, left = STONES[race]; i < 2500 && left > 0; i++) { const x = (rng() * 2 - 1) * 92, z = (rng() * 2 - 1) * 92, s = 0.4 + rng() * rng() * 2.4; if (!free(x, z, s * 0.8) || slope(x, z) > 1.2) continue; rocks.push({ x: ox + x, y: y(x, z), z, s, rot: rng() * TAU }); left--; }
  for (const t of trees) if (Math.abs(t.x - ox) < HOME_BOUND + 4) colliders.push({ k: 'cyl', x: t.x, z: t.z, r: 0.42 * t.s, y0: t.y - 1, y1: t.y + 5 * t.s });
  for (const r of rocks) if (r.s > 0.8) colliders.push({ k: 'cyl', x: r.x, z: r.z, r: r.s * 0.85, y0: r.y - 1, y1: r.y + r.s * 0.8 });
  const out = { structures, trees, rocks, colliders }; made.set(race, out); return out;
}
