import { dist2, makeRng, noise2, TAU } from '../math';
import { boundOf, floorAt, gorgeAt, halfOf, homeHeight, homeX, HOMELANDS, inPool, isFar, onRoad, PRINTS, woundAt, type LandId } from './homeland';
import { structureColliders, type Collider, type RockSpawn, type Structure, type TreeKind, type TreeSpawn } from './layout';

/** Buildings and things that only stand in the homelands. Everything else comes from Eldoria's own set. */
export type HomeKind = 'wheat' | 'lanternpole' | 'bench' | 'treehome' | 'rootarch' | 'leaflamp' | 'moonwell' | 'manor' | 'townhouse' | 'blacklamp' | 'ironfence' | 'longhall' | 'hidetent' | 'totem' | 'whitehouse' | 'whitecolumn' | 'brokenstair' | 'haloarch' | 'starlamp' | 'skyisle' | 'clayhouse' | 'kiln' | 'glassspire' | 'glasswall' | 'emberlamp' | /* Only in the far lands */ 'greattree' | 'bookshelf' | 'rootbridge' | 'longtable' | 'burnthouse' | 'frozenship' | 'giantrib' | 'giantskull';
export type HomeStructure = Omit<Structure, 'kind'> & { kind: Structure['kind'] | HomeKind };
export interface HomeLayout { structures: HomeStructure[]; trees: (TreeSpawn & { tint: number })[]; rocks: RockSpawn[]; colliders: Collider[] }

/** What blocks the way: a round post of this radius, or a box as large as the building. */
const ROUND: Partial<Record<HomeKind, number>> = { lanternpole: 0.2, treehome: 2.9, leaflamp: 0.2, moonwell: 1.7, blacklamp: 0.2, hidetent: 2.3, totem: 0.55, whitehouse: 3.3, whitecolumn: 0.6, starlamp: 0.2, kiln: 2.5, greattree: 6.4, glassspire: 0.8, emberlamp: 0.25 };
const BOX: HomeKind[] = ['bench', 'manor', 'townhouse', 'ironfence', 'longhall', 'brokenstair', 'clayhouse', 'glasswall', 'bookshelf', 'longtable', 'burnthouse', 'frozenship', 'giantskull'];

type Row = [kind: HomeStructure['kind'], x: number, z: number, rot: number, w: number, d: number, h: number];
/** Places a building on a ring round the square, with its front to the middle. Angle 0 is south and 90 is east. */
const ring = (z: number, kind: Row[0], a: number, r: number, w: number, d: number, h: number): Row => [kind, Math.sin((a / 180) * Math.PI) * r, z + Math.cos((a / 180) * Math.PI) * r, a + 180, w, d, h];
/** Lamps on both sides of the main road. */
const lamps = (race: LandId, kind: HomeKind, h: number, spots: [number, number][]): Row[] => spots.map(([x, z]) => { const q = onRoad(race, x, z); return [kind, x, z, (Math.atan2(q.x - x, q.z - z) * 180) / Math.PI, 0.4, 0.4, h]; });

const field = (cx: number, cz: number, kind: Row[0], nx: number, nz: number, dx: number, dz: number, w: number, d: number, h: number): Row[] => Array.from({ length: nx * nz }, (_, i): Row => [kind, cx + ((i % nx) - (nx - 1) / 2) * dx, cz + (Math.floor(i / nx) - (nz - 1) / 2) * dz, 0, w, d, h]);
/** Things that stand in a circle and look at its middle. */
const circle = (cx: number, cz: number, kind: Row[0], n: number, r: number, w: number, d: number, h: number | ((i: number) => number), from = 0, share = 1): Row[] => Array.from({ length: n }, (_, i): Row => { const a = from + (i / n) * 360 * share; return [kind, cx + Math.sin((a / 180) * Math.PI) * r, cz + Math.cos((a / 180) * Math.PI) * r, a + 180, w, d, typeof h === 'number' ? h : h(i)]; });
/** A lamp every so many metres of road, on alternate sides, but never in the way. */
const lit = (id: LandId, kind: HomeKind, h: number, every: number, off: number): Row[] => HOMELANDS[id].paths.flatMap((path) => { const out: Row[] = []; let left = every * 0.6, side = 1; for (let i = 0; i < path.length - 1; i++) { const [a, b] = [path[i], path[i + 1]], len = dist2(a[0], a[1], b[0], b[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len; let d = left; for (; d < len; d += every) { const x = a[0] + dx * d + dz * off * side, z = a[1] + dz * d - dx * off * side; side = -side; if (onRoad(id, x, z).d > off - 0.4 && dist2(x, z, 0, 104) > 21 && dist2(x, z, HOMELANDS[id].den.x, HOMELANDS[id].den.z) > 17 && !(id === 'reach' && gorgeAt(x, z) < 12)) out.push([kind, x, z, (Math.atan2(-dz * side, dx * side) * 180) / Math.PI, 0.4, 0.4, h]); } left = d - len; } return out; });
const ROWS: Record<LandId, () => Row[]> = {
  /* ---- The far lands ---- */
  reach: () => [
    ring(104, 'treehome', 62, 16.5, 5.8, 5.8, 17), ring(104, 'treehome', 118, 17, 5.8, 5.8, 15), ring(104, 'house', 242, 16, 6, 5.4, 4.2), ring(104, 'treehome', 302, 16.5, 5.8, 5.8, 16), ['moonwell', 0, 104, 0, 3.4, 3.4, 1.1], ['rootarch', 0, 85, 0, 8, 1.6, 6], ['stall', 9.8, 98.5, -60, 3.4, 2.2, 2.6], ['bookshelf', -9, 95.5, 35, 3.4, 0.7, 2.8], ['bookshelf', -12.5, 98.5, 60, 3.4, 0.7, 2.8], ['crates', -8, 114, 20, 1.6, 1.4, 1.3],
    ...lit('reach', 'leaflamp', 3.4, 15, 3.6),
    // The Lending Tree
    ['greattree', 0, 5, 60, 12.8, 12.8, 40], ['bookshelf', 9.5, 14, 215, 3.4, 0.7, 2.8], ['bookshelf', 10.5, -3.5, 295, 3.4, 0.7, 2.8], ['bench', 12, 9.6, -90, 2.2, 0.7, 0.8], ['stump', -9, 13, 0, 1.3, 1.3, 0.9], ['stump', -11.5, -1, 0, 1.3, 1.3, 0.9],
    // The charcoal burners
    ['kiln', -80, 88, 150, 5, 5, 5], ['kiln', -86, 78, 90, 5, 5, 5], ['tent', -74, 90, 200, 3.4, 3.4, 2.6], ['campfire', -76, 81, 0, 1.2, 1.2, 0.6], ['log', -72.5, 84.5, 60, 4.6, 0.9, 0.8], ['log', -80, 74, 20, 4.6, 0.9, 0.8], ['cart', -69, 76, 60, 2, 3.4, 1.4],
    // The glade, and the two at the river
    ['menhir', 76, 38, 20, 1.1, 0.8, 2.6], ['menhir', 92, 37, 60, 1.1, 0.8, 2.6], ['cairn', 74, 53, 0, 1.2, 1.2, 1.4], ['rootarch', 66, 43.6, 100, 8, 1.6, 6],
    ['rootbridge', 0, -48, 0, 7.6, 30, 2], ['rootarch', 0, -32, 0, 8, 1.6, 6], ['rootarch', 0, -64, 0, 8, 1.6, 6],
    // Sentinels that lay down in rows
    ...[0, 1, 2, 3, 4, 5].map((i): Row => ['statue', -97 + (i % 3) * 7.5, i < 3 ? -19 : -1.5, i < 3 ? 0 : 180, 2, 2, 4.4]), ['oldwall', -104, -10, 90, 4.4, 0.9, 1.7], ['column', -78, -18, 0, 1.2, 1.2, 4], ['column', -78, -2, 0, 1.2, 1.2, 3],
    // The White Archive's post
    ['house', 97, -22, -40, 6, 5.4, 4.2], ['tent', 86, -23, 30, 3.4, 3.4, 2.6], ['bookshelf', 99, -11, 270, 3.4, 0.7, 2.8], ['campfire', 91, -14.5, 0, 1.2, 1.2, 0.6], ['crates', 85, -7, 30, 1.6, 1.4, 1.3], ['fence', 100, -4, 0, 4, 0.3, 1.1],
    // The shelf where nothing happens, and the thorns
    ['bench', -84, -98, 20, 2.2, 0.7, 0.8], ['bookshelf', -90, -94, 100, 3.4, 0.7, 2.8], ['leaflamp', -80, -99.5, 0, 0.4, 0.4, 3.4],
    ...circle(90, -92, 'column', 7, 13, 1.2, 1.2, (i) => 2.6 + (i % 3) * 1.1, 300, 0.8), ['bookshelf', 98, -98, 310, 3.4, 0.7, 2.8], ['bookshelf', 101, -91, 275, 3.4, 0.7, 2.8],
    // The steps of the Archive Below
    ...circle(0, -116, 'bookshelf', 11, 19.5, 5.2, 0.8, (i) => 4 + (i % 3) * 0.8, 40, 0.86), ['greattree', 0, -147, 0, 12.8, 12.8, 44], ['rootarch', 0, -97.5, 0, 9, 1.6, 7],
  ],
  marches: () => [
    ring(104, 'townhouse', 62, 15.5, 6.4, 6, 8), ring(104, 'townhouse', 114, 15.5, 6, 6, 9), ring(104, 'townhouse', 244, 15.5, 6.4, 6, 8.6), ring(104, 'inn', 300, 16.5, 10.5, 6.5, 5), ['statue', 0, 104, 0, 2.4, 2.4, 5], ['stall', 9.6, 98.6, -65, 3.4, 2.2, 2.6], ['cart', -9.5, 95, 60, 2, 3.4, 1.4],
    ...lit('marches', 'blacklamp', 3.6, 13, 3.5),
    // The Sunken Churchyard
    ['mausoleum', -94, 71, 110, 5, 6, 5], ['mausoleum', -93, 60, 70, 5, 6, 5], ...Array.from({ length: 13 }, (_, i): Row => ['grave', -77 - (i % 5) * 3.1 - (i % 2), i < 5 ? 74 : i < 9 ? 58.6 : 55.5, i * 17 - 40, 0.9, 0.4, 1.2]), ...[-90, -86, -82, -78].map((x): Row => ['ironfence', x, 78, 0, 4, 0.3, 1.8]),
    // The Cooks' Guild
    ['longtable', 86, 56, 90, 9, 1.4, 1], ['townhouse', 95, 63, 230, 6.4, 6, 8], ['house', 95, 50.5, -50, 6, 5.4, 4.2], ['kiln', 84, 68, 180, 5, 5, 5], ['crates', 78, 63, 20, 1.6, 1.4, 1.3], ['campfire', 80.5, 52, 0, 1.2, 1.2, 0.6],
    // House Vesk, and the house that burned
    ['manor', -104, -24, 90, 17, 9, 13], ...[-37, -33, -15, -11].map((z): Row => ['ironfence', -79, z, 90, 4, 0.3, 1.8]), ['statue', -91, -34, 30, 2, 2, 4.4], ['statue', -91, -14, 150, 2, 2, 4.4],
    ['burnthouse', 103, -29, 270, 17, 9, 11], ...[-42, -38, -16, -12].map((z): Row => ['ironfence', 79, z, 90, 4, 0.3, 1.8]), ['mausoleum', 93, -41, 330, 5, 6, 5], ['cart', 86, -36, 70, 2, 3.4, 1.4],
    // A boat, and nothing else
    ['boat', -89, -87.6, 100, 1.5, 3.6, 0.7], ['bench', -82, -89.5, 160, 2.2, 0.7, 0.8],
    // The toll-house of the heir
    ['townhouse', 95, -95, 300, 6.4, 6, 9], ['tent', 82, -98, 30, 3.4, 3.4, 2.6], ['campfire', 88, -84, 0, 1.2, 1.2, 0.6], ['crates', 78.5, -93, 40, 1.6, 1.4, 1.3], ...[-84, -80].map((z): Row => ['ironfence', 97.5, z, 90, 4, 0.3, 1.8]),
    // House Carrow, lit for dinner
    ['manor', 0, -129.5, 0, 22, 9, 17], ...[-20, -16, -12, -8, 8, 12, 16, 20].map((x): Row => ['ironfence', x, -92, 0, 4, 0.3, 1.8]), ...[-1, 1].flatMap((k): Row[] => [['statue', k * 17, -104, k * -90, 2.4, 2.4, 5], ['statue', k * 17, -120, k * -90, 2.4, 2.4, 5], ['blacklamp', k * 15, -98, 0, 0.4, 0.4, 3.6], ['blacklamp', k * 15.5, -112, 0, 0.4, 0.4, 3.6], ['blacklamp', k * 14, -124, 0, 0.4, 0.4, 3.6]]),
  ],
  run: () => [
    ring(104, 'longhall', 62, 17, 11, 6, 6), ring(104, 'hidetent', 120, 15, 4.6, 4.6, 4.6), ring(104, 'hidetent', 236, 15, 4.6, 4.6, 4.6), ring(104, 'hidetent', 300, 14.5, 4.6, 4.6, 4.6), ring(104, 'hidetent', 205, 16, 4.6, 4.6, 4.6), ['campfire', 0, 104, 0, 1.4, 1.4, 0.6], ...circle(0, 104, 'campfire', 8, 9.5, 1, 1, 0.5, 22), ['totem', -4.5, 88, 0, 1.1, 1.1, 5.4], ['totem', 4.6, 88, 0, 1.1, 1.1, 5.4], ['stall', 7.6, 95.4, -40, 3.4, 2.2, 2.6], ['crates', 11, 92.5, 20, 1.6, 1.4, 1.3],
    ...lit('run', 'emberlamp', 1.9, 26, 4.2),
    // Three springs, and somewhere to put your boots
    ['bench', -82, 52.4, 20, 2.2, 0.7, 0.8], ['cairn', -76, 64, 0, 1.2, 1.2, 1.4], ['hidetent', -69.5, 70, 200, 4.6, 4.6, 4.6], ['log', -92, 72, 60, 4.6, 0.9, 0.8],
    // The mere, with two ships that nobody came back for
    ['frozenship', 97, 60, 40, 5, 15, 9], ['frozenship', 104, 42, -70, 4.4, 13, 7], ['cairn', 74, 44, 0, 1.2, 1.2, 1.4], ['campfire', 72, 57, 0, 1.2, 1.2, 0.6],
    // Bones set up on end
    ...circle(-92, -9, 'giantrib', 10, 14.5, 1.6, 1.6, (i) => 8 + (i % 3) * 1.6, 105, 0.92), ['menhir', -92, -9, 30, 1.4, 1, 3.4], ['cairn', -88, -16, 0, 1.2, 1.2, 1.4],
    // Those who left the pack
    ['hidetent', 103, -18, 280, 4.6, 4.6, 4.6], ['hidetent', 100, -5, 230, 4.6, 4.6, 4.6], ['hidetent', 92, -24, 340, 4.6, 4.6, 4.6], ['campfire', 95, -13, 0, 1.4, 1.4, 0.6], ['totem', 85, -19, 40, 1.1, 1.1, 5.4], ['bigskull', 86, -3, 150, 5.4, 5.4, 4],
    // The Den, which is a skeleton
    ...Array.from({ length: 9 }, (_, i) => i).flatMap((i): Row[] => [['giantrib', -11 + Math.abs(i - 3) * 0.7, -34 - i * 5, 90, 1.9, 1.9, 16 - Math.abs(i - 3) * 1.2], ['giantrib', 11 - Math.abs(i - 3) * 0.7, -34 - i * 5, -90, 1.9, 1.9, 16 - Math.abs(i - 3) * 1.2]]), ['giantskull', 15, -24, 20, 9, 11, 8], ['cairn', 5, -52, 0, 1.2, 1.2, 1.4],
    // The Wardens' last fire, and the tracks that go the other way
    ['tent', -94, -99, 40, 3.4, 3.4, 2.6], ['tent', -95, -90, 100, 3.4, 3.4, 2.6], ['campfire', -89, -95, 0, 1.2, 1.2, 0.6], ['log', -86, -99, 20, 4.6, 0.9, 0.8], ['oldwall', -82, -101, 10, 4.4, 0.9, 1.7],
    ['menhir', 94, -99, 20, 1.1, 0.8, 2.6], ['bench', 90, -98, 200, 2.2, 0.7, 0.8], ['cairn', 82, -97, 0, 1.2, 1.2, 1.4],
    // Where it comes past
    ...circle(0, -113, 'menhir', 9, 19.5, 1.6, 1.1, (i) => 3 + (i % 3), 50, 0.8), ['bigskull', -17, -128, 40, 5.4, 5.4, 4],
  ],
  /* ---- The homelands ---- */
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
const WOODS: Record<LandId, [TreeKind, number, number, number, number][]> = {
  reach: [['oak', 210, 0x9fe8b0, 1.3, 2.3], ['birch', 110, 0xffe090, 1.1, 1.8], ['pine', 90, 0xa8ffd0, 1.4, 2.1]],
  marches: [['pine', 300, 0x5c6880, 1.1, 1.9], ['dead', 120, 0x8a8494, 0.9, 1.6]],
  run: [['pine', 170, 0xd8f0ff, 0.9, 1.6], ['dead', 40, 0xe0e4f0, 0.8, 1.2]],
  human: [['oak', 70, 0xf2f4d0, 0.8, 1.25], ['birch', 60, 0xffffff, 0.8, 1.2]],
  elf: [['oak', 95, 0xb8ffb0, 1.15, 1.9], ['birch', 50, 0xc8ffe0, 1.1, 1.7], ['pine', 40, 0xc0ffd8, 1.2, 1.8]],
  upir: [['pine', 150, 0x64707c, 1, 1.7], ['dead', 45, 0x8a8494, 0.9, 1.4]],
  vargr: [['pine', 105, 0xd8f0ff, 0.8, 1.4], ['dead', 24, 0xe0e4f0, 0.8, 1.1]],
  nephilim: [['birch', 26, 0xfff4e0, 0.7, 1.05]],
  ashborn: [['dead', 34, 0x9a7468, 0.7, 1.1]],
};
const STONES: Record<LandId, number> = { reach: 100, marches: 60, run: 170, human: 26, elf: 44, upir: 26, vargr: 70, nephilim: 30, ashborn: 60 };

const made = new Map<LandId, HomeLayout>();
/** Everything that stands in one homeland, in world coordinates. The same every time, on the server and in every browser. */
export function homeLayout(race: LandId): HomeLayout {
  const old = made.get(race); if (old) return old;
  const ox = homeX(race), land = HOMELANDS[race], half = halfOf(race), rng = makeRng(700 + ox), y = (x: number, z: number) => homeHeight(ox + x, z), structures: HomeStructure[] = [], colliders: Collider[] = [], trees: HomeLayout['trees'] = [], rocks: RockSpawn[] = [];
  const add = ([kind, x, z, rot, w, d, h]: Row) => { const s = { kind, x: ox + x, z, rot: (rot * Math.PI) / 180, seed: Math.floor(rng() * 1000), w, d, h, y: kind === 'skyisle' ? 2 + rng() * 14 : y(x, z) }; structures.push(s); return s; };
  for (const r of ROWS[race]()) add(r); add(['waystone', land.stone.x, land.stone.z, -20, 1.1, 1.1, 3.1]);
  for (const s of structures) {
    const kind = s.kind as HomeKind, base = { y0: s.y - 1.5, y1: s.y + s.h };
    if (ROUND[kind]) colliders.push({ k: 'cyl', x: s.x, z: s.z, r: ROUND[kind]!, ...base });
    else if (BOX.includes(kind)) colliders.push({ k: 'box', x: s.x, z: s.z, hx: s.w / 2, hz: s.d / 2, rot: s.rot, ...base });
    else if (kind === 'rootarch' || kind === 'haloarch') for (const k of [-1, 1]) colliders.push({ k: 'cyl', x: s.x + Math.cos(s.rot) * k * s.w * 0.5, z: s.z - Math.sin(s.rot) * k * s.w * 0.5, r: 0.8, ...base });
    else if (kind === 'giantrib') colliders.push({ k: 'cyl', x: s.x, z: s.z, r: s.w * 0.45, ...base });
    else if (kind === 'rootbridge') { /* The ground carries it. */ }
    else if (kind !== 'wheat' && kind !== 'skyisle') colliders.push(...structureColliders([s as Structure]));
  }
  const slope = (x: number, z: number) => Math.hypot(y(x + 1.2, z) - y(x - 1.2, z), y(x, z + 1.2) - y(x, z - 1.2)) / 2.4;
  /** Wild ground, away from roads, buildings, water and everything that matters to the story. */
  const free = (x: number, z: number, room: number) => {
    if (onRoad(race, x, z).d < 3.4 + room || dist2(x, z, 0, land.square.z) < (race === 'nephilim' ? 14 : land.square.r + 2) + room || dist2(x, z, land.den.x, land.den.z) < land.den.r + room || dist2(x, z, land.start.x, land.start.z + 3) < 11 + room || land.flats.some((f) => dist2(x, z, f.x, f.z) < Math.min(f.r, isFar(race) ? 14 : 9) + room)) return false;
    if (land.pools.some((p) => p.look !== 'cloud' && inPool(p, x, z, 1) && y(x, z) < p.y + 0.5) || y(x, z) < floorAt(land, x, z) + 1.5 || (race === 'reach' && gorgeAt(x, z) < 12) || (race === 'run' && PRINTS.some((p) => dist2(x, z, p.x, p.z) < 4.6)) || (race === 'ashborn' && woundAt(x, z) < 11)) return false;
    return !structures.some((s) => dist2(s.x - ox, s.z, x, z) < Math.max(s.w, s.d) * 0.6 + 1.2 + room);
  };
  for (const [kind, count, tint, lo, hi] of WOODS[race]) for (let i = 0, left = count; i < count * (race === 'nephilim' ? 200 : 30) && left > 0; i++) {
    const x = (rng() * 2 - 1) * (half - 3), z = (rng() * 2 - 1) * (half - 3), edge = Math.max(Math.abs(x), Math.abs(z)), s = lo + rng() * (hi - lo), rot = rng() * TAU;
    // Groves, and a thicker wood along the edge.
    if (noise2(x * 0.05 + ox, z * 0.05) + (edge > half - 34 ? 0.75 : 0.05) < rng() * 0.8 || slope(x, z) > (edge > half - 34 ? 1.6 : 0.8) || !free(x, z, 0.6) || trees.some((t) => dist2(t.x - ox, t.z, x, z) < 2.6 + s)) continue;
    trees.push({ kind, x: ox + x, y: y(x, z) - 0.15, z, s, rot, tint }); left--;
  }
  for (let i = 0, left = STONES[race]; i < 6000 && left > 0; i++) { const x = (rng() * 2 - 1) * (half - 8), z = (rng() * 2 - 1) * (half - 8), s = 0.4 + rng() * rng() * 2.4; if (!free(x, z, s * 0.8) || slope(x, z) > 1.2) continue; rocks.push({ x: ox + x, y: y(x, z), z, s, rot: rng() * TAU }); left--; }
  for (const t of trees) if (Math.abs(t.x - ox) < boundOf(race) + 4) colliders.push({ k: 'cyl', x: t.x, z: t.z, r: 0.42 * t.s, y0: t.y - 1, y1: t.y + 5 * t.s });
  for (const r of rocks) if (r.s > 0.8) colliders.push({ k: 'cyl', x: r.x, z: r.z, r: r.s * 0.85, y0: r.y - 1, y1: r.y + r.s * 0.8 });
  const out = { structures, trees, rocks, colliders }; made.set(race, out); return out;
}
