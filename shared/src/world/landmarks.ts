import { clamp, dist2, makeRng, TAU } from '../math';
import { PLACES, WAYSTONES } from '../data/places';
import type { Collider, Structure } from './layout';
import { distToPath, heightAt, slopeAt, WATER_LEVEL } from './terrain';

/** Scenery of the far places. `Landmarks.ts` in the client draws each kind. */
export type LandmarkKind = 'windmill' | 'ruin' | 'fence' | 'crops' | 'scarecrow' | 'hay' | 'keepwall' | 'keeptower' | 'choirwall' | 'choirfront' | 'rosewall' | 'mourner' | 'rib' | 'bigskull' | 'heartwood' | 'menhir' | 'meteor' | 'crystal' | 'kinghead' | 'kinghand' | 'kingsword' | 'shutgate' | 'colossus' | 'plank' | 'boat' | 'belltower' | 'shack' | 'sunkchapel' | 'crag' | 'log' | 'stump' | 'cairn' | 'oldwall' | 'waystone' | 'signpost';
type Make = (kind: LandmarkKind | 'house', x: number, z: number, rotDeg?: number, w?: number, d?: number, h?: number, y?: number) => Structure;

/** Stairs of the broken tower at Harrow Keep. */
export const KEEP_STAIR = { steps: 18, rise: 0.4, run: 0.6, half: 1.1 };

export interface Sign { x: number; z: number; arms: { text: string; x: number; z: number }[] }
export const SIGNS: Sign[] = [
  { x: 9, z: -9.5, arms: [{ text: 'Hollowmere', x: 0, z: 34 }, { text: 'Quiet Stones', x: -5, z: -38 }, { text: 'Vael', x: 34, z: -20 }] },
  { x: 4.6, z: 3, arms: [{ text: 'Ashfang', x: -24, z: 10 }, { text: 'Quiet Stones', x: 5, z: -14 }, { text: 'Hollowmere', x: 0, z: 34 }] },
  { x: 38, z: -14.5, arms: [{ text: 'Boneyard', x: 66, z: -8 }, { text: 'Vael', x: 64, z: -34 }, { text: 'Hollowmere', x: 5, z: -14 }] },
  { x: -29, z: 5.5, arms: [{ text: 'Farm and Mire', x: -38, z: -24 }, { text: 'Ashfang', x: -52, z: 2 }, { text: 'Hollowmere', x: 0, z: 10 }] },
  { x: -66, z: -53.5, arms: [{ text: 'Harrow Keep', x: -92, z: -50 }, { text: 'Drowned Mire', x: -76, z: -76 }, { text: 'Hollowmere', x: -38, z: -24 }] },
  { x: 4.5, z: -61.5, arms: [{ text: 'The Choir', x: 28, z: -66 }, { text: 'Hollowmere', x: -5, z: -38 }] },
  { x: 10.5, z: 97, arms: [{ text: 'Starfall', x: 28, z: 106 }, { text: 'Oaths, Gate', x: -4, z: 130 }, { text: 'Hollowmere', x: 0, z: 64 }] },
  { x: -67, z: 70.5, arms: [{ text: 'Weeping Falls', x: -78, z: 92 }, { text: 'Heartwood', x: -96, z: 84 }, { text: 'Hollowmere', x: -44, z: 54 }] },
  { x: 48, z: 48.5, arms: [{ text: 'Mirrormere', x: 74, z: 76 }, { text: 'Hollowmere', x: 14, z: 50 }] },
];

/** Flat boards from one point to the next, above the water and never too steep to step onto. */
function boards(S: Make, line: [number, number][], deck: number): Structure[] {
  const spots: { x: number; z: number; rot: number; y: number }[] = [], STEP = 2;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.round(len / STEP);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; spots.push({ x, z, rot: (Math.atan2(bx - ax, bz - az) * 180) / Math.PI, y: Math.max(heightAt(x, z) + 0.14, WATER_LEVEL + deck) }); }
  }
  for (let i = 1; i < spots.length; i++) spots[i].y = Math.max(spots[i].y, spots[i - 1].y - 0.3);
  for (let i = spots.length - 2; i >= 0; i--) spots[i].y = Math.max(spots[i].y, spots[i + 1].y - 0.3);
  return spots.map((s) => S('plank', s.x, s.z, s.rot, 2, STEP + 0.25, 0.14, s.y));
}

/** `dens` are places of wolves and other finds that stay free. */
export function buildLandmarks(S: Make, dens: readonly { x: number; z: number }[]): Structure[] {
  const { keep, choir, boneyard: bones, heartwood: oak, starfall: star, gate, colossus: king } = PLACES, rng = makeRng(911), out: Structure[] = [];
  // Withered Farm
  out.push(S('windmill', -71, -80, 35, 5.4, 5.4, 9.5), S('ruin', -50, -84, -40, 8, 7, 3.4), S('scarecrow', -52, -66, -20, 0.5, 0.5, 2.2), S('hay', -64, -86, 20, 1.6, 1.6, 1.2), S('hay', -60.5, -87, 80, 1.6, 1.6, 1.2));
  for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) out.push(S('crops', -56 + k * 5, -70.5 + i * 2.3, 90, 1.2, 4.6, 0.8));
  for (const [x, z, r] of [[-47.4, -62, 90], [-47.4, -66, 90], [-47.4, -70, 90], [-51.5, -73.8, 0], [-55.5, -73.8, 0], [-76, -70, 60], [-79, -86, 100]] as const) out.push(S('fence', x, z, r, 4, 0.3, 1.1));
  // Harrow Keep. The road comes in from the east, where the wall has fallen.
  out.push(S('keeptower', -147, -54, 90, 6, 6, KEEP_STAIR.steps * KEEP_STAIR.rise));
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, h = [6.5, 5, 7, 3, 1.6, 4.4, 6][(i * 3) % 7]; if (Math.cos(a) > 0.72 || i === 7) continue; out.push(S('keepwall', keep.x + Math.cos(a) * 18, keep.z + Math.sin(a) * 18, 90 - (a * 180) / Math.PI, 6, 1.4, h)); }
  // The Broken Choir: nave from north to south, open to the sky
  out.push(S('choirfront', choir.x, choir.z + 17, 0, 22, 1.6, 15), S('rosewall', choir.x, choir.z - 17, 0, 22, 1.6, 15));
  for (const [side, zs] of [[-1, [13, 1, -5, -11]], [1, [13, 7, 1, -11]]] as const) for (const [i, z] of zs.entries()) out.push(S('choirwall', choir.x + side * 11, choir.z + z, side * -90, 6, 1.2, [10, 7.5, 9, 5][(i + (side > 0 ? 1 : 0)) % 4]));
  for (let i = 0; i < 5; i++) for (const x of [-7.2, -3.6, 3.6, 7.2]) { const px = choir.x + x, pz = choir.z + 11 - i * 4.4; if (rng() < 0.2 || dist2(px, pz, 53, -121) < 1.8 || dist2(px, pz, 70, -121) < 1.8) continue; out.push(S('mourner', px, pz, 180 + (rng() - 0.5) * 16, 0.9, 0.9, 1.3)); }
  // Greymaw's Boneyard: ribs in pairs, and a skull that looks north
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { if (i === 5 && s > 0) continue; out.push(S('rib', bones.x + s * (9 - Math.abs(i - 2.5) * 0.5), -14 + i * 5, s * -90, 1.1, 1.1, 11 - Math.abs(i - 2.5) * 1.1)); }
  out.push(S('bigskull', bones.x, -27, 180, 6, 6, 5.6));
  // The Heartwood
  out.push(S('heartwood', oak.x, oak.z, 20, 6.4, 6.4, 24));
  for (let i = 0; i < 5; i++) { const a = 0.9 + (i / 5) * TAU; out.push(S('menhir', oak.x + Math.sin(a) * 11.5, oak.z + Math.cos(a) * 11.5, (a * 180) / Math.PI, 1.2, 0.8, 2.6 + rng() * 0.8)); }
  // Weeping Falls: loose rock on both sides of the water
  for (const [x, z, s] of [[-79, 141.4, 4.4], [-65, 141.5, 4], [-83, 142.6, 5], [-60.5, 142.6, 5.2], [-76.5, 139, 1.9], [-67.5, 138.6, 1.7]] as const) out.push(S('crag', x, z, rng() * 360, s, s, s));
  // Starfall Hollow
  out.push(S('meteor', star.x, star.z, 30, 4.6, 4.6, 3.4));
  for (let i = 0; i < 17; i++) { const a = i * 2.4, r = 4.4 + (i % 5) * 1.9 + rng(), h = 1.1 + rng() * (i % 4 === 0 ? 4 : 1.8), x = star.x + Math.sin(a) * r, z = star.z + Math.cos(a) * r; if (distToPath(x, z) < 2.6 || dist2(x, z, 59, 141) < 2 || dist2(x, z, 69, 145) < 2.2) continue; out.push(S('crystal', x, z, a * 57, 0.5 + h * 0.16, 0.5 + h * 0.16, h)); }
  // The Shut Gate and its two keepers
  out.push(S('shutgate', gate.x, 166, 180, 30, 3, 24), S('colossus', -11.5, 160.5, 160, 4, 4, 14), S('colossus', 11.5, 160.5, 200, 4, 4, 14));
  // The Fallen King
  out.push(S('kinghead', king.x, king.z, -35, 6.4, 6.4, 5), S('kinghand', king.x - 10, king.z - 4, 60, 3, 3, 2.6), S('kingsword', king.x + 9, king.z - 6, 15, 2, 1, 14));
  // Mirrormere: a pier, a boat, a hut and the drowned bell tower
  out.push(...boards(S, [[70, 80], [84.5, 83]], 0.65), S('boat', 80.5, 86.4, 60, 1.5, 3.6, 0.7), S('house', 60, 89, 80, 5.6, 5, 3.6), S('belltower', 109, 103, 25, 5, 5, 13), S('boat', 67, 85.5, 200, 1.5, 3.6, 0.7));
  // Drowned Mire
  out.push(...boards(S, [[-86, -89], [-93, -99], [-100, -107], [-109, -116]], 0.45), S('shack', -114, -121.5, 45, 5, 5, 4), S('sunkchapel', -86, -121, 200, 8.4, 12, 7));
  for (const w of WAYSTONES) out.push(S('waystone', w.x, w.z, 0, 1.1, 1.1, 3.1));
  for (const s of SIGNS) out.push(S('signpost', s.x, s.z, 0, 0.3, 0.3, 3));
  // Small things along the way, so that no two stretches of forest look alike
  const kinds: [LandmarkKind, number, number, number][] = [['log', 4.6, 0.9, 0.8], ['stump', 1.3, 1.3, 0.9], ['menhir', 1.1, 0.8, 2.4], ['cairn', 1.2, 1.2, 1.2], ['oldwall', 4.4, 0.9, 1.7], ['log', 3.8, 0.8, 0.7]];
  for (let n = 0, left = 54; n < 1500 && left > 0; n++) {
    const x = (rng() * 2 - 1) * 158, z = (rng() * 2 - 1) * 158, [kind, w, d, h] = kinds[Math.floor(rng() * kinds.length)], rot = rng() * 360, path = distToPath(x, z);
    if (path < 4.5 || path > 26 || slopeAt(x, z) > 0.45 || heightAt(x, z) < 0.5 || !wild(x, z) || dens.some((o) => dist2(o.x, o.z, x, z) < 10) || out.some((o) => dist2(o.x, o.z, x, z) < 13)) continue;
    out.push(S(kind, x, z, rot, w, d, h)); left--;
  }
  return out;
}

/** Radius around each far place that trees and stray rocks leave free. */
const CLEAR: [{ x: number; z: number }, number][] = [[PLACES.farm, 17], [PLACES.keep, 21], [PLACES.choir, 21], [PLACES.heartwood, 13], [PLACES.falls, 12], [PLACES.starfall, 13], [PLACES.gate, 15], [PLACES.colossus, 9], [{ x: PLACES.boneyard.x, z: -5 }, 16]];
/** 0 in the middle of a far place, 1 in the forest around it. */
export function clearing(x: number, z: number): number {
  let k = 1; for (const [p, r] of CLEAR) k = Math.min(k, clamp((dist2(x, z, p.x, p.z) - r) / 5, 0, 1));
  return Math.min(k, 0.45 + 0.55 * clamp((dist2(x, z, PLACES.mire.x, PLACES.mire.z) - 30) / 10, 0, 1));
}
/** Away from everything that was built or matters to the story. */
const wild = (x: number, z: number) => clearing(x, z) >= 1 && [[PLACES.village, 52], [PLACES.camp, 26], [PLACES.graveyard, 32], [PLACES.ruins, 20], [PLACES.lake, 38], [PLACES.oaths, 17], [{ x: 0, z: -145 }, 48], [{ x: 139, z: -8 }, 9], [{ x: -128, z: 96 }, 9]].every(([p, r]) => dist2(x, z, (p as { x: number }).x, (p as { z: number }).z) > (r as number));

type Part = (s: Structure, lx: number, lz: number, hx: number, hz: number, h: number, y0?: number) => void;
const ROUND: Partial<Record<LandmarkKind, number>> = { windmill: 2.7, scarecrow: 0.2, hay: 0.8, mourner: 0.45, rib: 0.55, bigskull: 2.7, heartwood: 3.2, meteor: 2.4, kinghead: 3, kinghand: 1.4, colossus: 1.9, stump: 0.6, cairn: 0.6, waystone: 0.62, signpost: 0.16, kingsword: 0.8 };
const BOX: LandmarkKind[] = ['fence', 'keepwall', 'choirwall', 'rosewall', 'menhir', 'log', 'oldwall', 'plank', 'belltower', 'shack', 'sunkchapel'];
/** Adds the shapes that block movement. Returns false for a kind it does not know. */
export function landmarkColliders(s: Structure, part: Part, out: Collider[]) {
  const kind = s.kind as LandmarkKind;
  if (kind === 'crystal') out.push({ k: 'cyl', x: s.x, z: s.z, r: s.w * 0.7, y0: s.y - 1, y1: s.y + s.h });
  else if (ROUND[kind]) out.push({ k: 'cyl', x: s.x, z: s.z, r: ROUND[kind]!, y0: s.y - 1, y1: s.y + s.h });
  else if (kind === 'choirfront') for (const x of [-1, 1]) part(s, x * (s.w / 4 + 1.4), 0, s.w / 4 - 1.4, s.d / 2, s.h);
  else if (kind === 'ruin') { part(s, -s.w / 2, 0, 0.3, s.d / 2, s.h); part(s, 0, -s.d / 2, s.w / 2, 0.3, s.h); part(s, s.w / 2, -s.d / 4, 0.3, s.d / 4, 1.8); }
  else if (kind === 'shutgate') part(s, 0, 0, s.w / 2, s.d / 2, s.h);
  else if (kind === 'boat') part(s, 0, 0, s.w / 2, s.d / 2, 0.6);
  else if (kind === 'keeptower') {
    const { steps, rise, run, half } = KEEP_STAIR; part(s, 0, 0, s.w / 2, s.d / 2, s.h);
    for (let i = 0; i < steps; i++) part(s, 0, s.d / 2 + (steps - i - 0.5) * run, half, run / 2, (i + 1) * rise);
    part(s, 0, -s.d / 2 + 0.2, s.w / 2, 0.2, s.h + 0.9); for (const x of [-1, 1]) part(s, x * (s.w / 2 - 0.2), 0, 0.2, s.d / 2, s.h + 0.9);
  } else if (BOX.includes(kind)) part(s, 0, 0, s.w / 2, s.d / 2, s.h);
}
