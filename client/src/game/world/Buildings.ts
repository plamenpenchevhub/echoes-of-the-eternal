import * as THREE from 'three';
import { makeRng, worldLayout, type Structure } from '@echoes/shared';
import { GeoBuilder } from '../render/GeoBuilder';
import { worldMaterial } from '../render/materials';

const P = { stone: '#979095', stoneDark: '#6b6469', plaster: '#d8c7a6', plaster2: '#c9b0a0', timber: '#4a3029', timberLight: '#7a5238', window: '#ffc35c', iron: '#3a3742', slate: '#4b4f7d', teal: '#2f6670', wine: '#7e3340', plum: '#5a3c6c', gold: '#d9a94a', bone: '#d8cfb8', canvas: '#8c5f4a' };
const ROOFS = [P.slate, P.wine, P.teal, P.plum];

export interface LightSource { x: number; y: number; z: number; color: number; power: number; kind: 'lamp' | 'fire' | 'soul' | 'forge'; indoor?: boolean }
export const lightSources: LightSource[] = [];

function window_(b: GeoBuilder, x: number, y: number, z: number, ry = 0, s = 1) {
  b.push(x, y, z, ry, s);
  b.arch(0.95, 1.6, P.timber, [0, -0.1, -0.04]); b.arch(0.72, 1.32, P.window, [0, 0, 0.03], undefined, { glow: 0.85 });
  b.box(0.06, 1.25, 0.05, P.timber, [0, 0.6, 0.13]); b.box(0.7, 0.06, 0.05, P.timber, [0, 0.55, 0.13]); b.box(1.1, 0.12, 0.3, P.timberLight, [0, -0.12, 0.1]);
  b.pop();
}
function door(b: GeoBuilder, x: number, z: number, ry = 0, s = 1, color = '#6b3f2a') {
  b.push(x, 0, z, ry, s);
  b.arch(1.75, 2.75, P.stoneDark, [0, 0, -0.06], undefined, undefined, 0.2); b.arch(1.35, 2.4, color, [0, 0.05, 0.1]);
  for (const y of [0.6, 1.5]) b.box(1.2, 0.1, 0.06, P.iron, [0, y, 0.22]);
  b.ball(0.07, P.gold, [0.42, 1.1, 0.25], undefined, undefined, 0); b.box(2, 0.22, 0.9, P.stone, [0, 0.1, 0.4]);
  b.pop();
}
function lantern(b: GeoBuilder, x: number, y: number, z: number) { b.box(0.05, 0.3, 0.05, P.iron, [x, y + 0.32, z]); b.box(0.24, 0.32, 0.24, '#ffc65c', [x, y, z], undefined, { glow: 1.1 }); b.cone(0.24, 0.2, P.iron, [x, y + 0.24, z], [0, Math.PI / 4, 0], undefined, 4); b.box(0.28, 0.05, 0.28, P.iron, [x, y - 0.18, z]); }

/** Half-timbered house: stone footing, leaning plaster storey, steep flared roof. */
function house(b: GeoBuilder, s: Structure, roof: string, big = false) {
  const rng = makeRng(s.seed + 3), { w, d, h } = s, plaster = rng() < 0.5 ? P.plaster : P.plaster2, base = 1.1;
  b.box(w + 0.3, base + 1, d + 0.3, P.stone, [0, base / 2 - 0.5, 0], undefined, { jitter: 0.12 });
  for (let i = 0; i < 10; i++) b.box(0.5 + rng() * 0.5, 0.35, 0.1, rng() < 0.5 ? P.stoneDark : '#a09aab', [(rng() - 0.5) * w, 0.25 + rng() * 0.6, d / 2 + 0.17]);
  b.taper(w, d, w + 0.5, d + 0.5, h - base, plaster, [0, base + (h - base) / 2, 0], undefined, { shade: 0.78 });
  const beam = (x: number, y: number, z: number, l: number, rz = 0, ry = 0) => b.box(0.26, l, 0.2, P.timber, [x, y, z], [0, ry, rz]);
  const mid = base + (h - base) / 2;
  for (const f of [1, -1]) {
    for (const x of [-w / 2 - 0.05, -w / 5, w / 5, w / 2 + 0.05]) beam(x, mid, f * (d / 2 + 0.17), h - base);
    b.box(w + 0.7, 0.26, 0.26, P.timber, [0, base + 0.1, f * (d / 2 + 0.08)]); b.box(w + 0.9, 0.28, 0.28, P.timber, [0, h - 0.1, f * (d / 2 + 0.27)]);
    beam(-w * 0.35, mid, f * (d / 2 + 0.16), h - base, 0.5); beam(w * 0.35, mid, f * (d / 2 + 0.16), h - base, -0.5);
    for (const z of [-d / 2, 0, d / 2]) beam(f * (w / 2 + 0.17), mid, z, h - base, 0, Math.PI / 2);
    b.box(0.28, 0.28, d + 0.9, P.timber, [f * (w / 2 + 0.27), h - 0.1, 0]);
    if (d > 6) window_(b, f * (w / 2 + 0.2), mid - 0.5, d / 4, (f * Math.PI) / 2, 0.9);
    window_(b, f * (w / 2 + 0.2), mid - 0.5, -d / 4, (f * Math.PI) / 2, 0.9);
  }
  window_(b, -w * 0.34, mid - 0.5, d / 2 + 0.18, 0, 0.95); if (big) window_(b, w * 0.34, mid - 0.5, d / 2 + 0.18, 0, 0.95);
  door(b, big ? 0 : w * 0.12, d / 2 + 0.16);
  const rh = Math.max(4.4, d * 0.78);
  // Ridge runs front to back, so the tall gable faces the street.
  b.roof(w + 0.3, d + 0.3, rh, roof, [0, h - 0.05, 0], 0.85, big ? 8 : 6, plaster);
  window_(b, 0, h + rh * 0.2, d / 2 + 0.2, 0, 0.9);
  beam(0, h + rh * 0.62, d / 2 + 0.14, rh * 0.45);
  const cx = -w * 0.3, cy = h + rh * 0.55;
  b.taper(1, 1, 0.75, 0.75, rh * 1.1, P.stone, [cx, cy, -d * 0.22], [0.03, 0, 0.05], { jitter: 0.12 }); b.box(1.05, 0.25, 1.05, P.stoneDark, [cx - 0.12, cy + rh * 0.56, -d * 0.22]);
  lantern(b, (big ? 0 : w * 0.12) + 1.25, 2.3, d / 2 + 0.45);
  b.cyl(0.34, 0.28, 0.75, P.timberLight, [w * 0.44, 0.36, d / 2 + 0.6], undefined, undefined, 8);
}

type Maker = (b: GeoBuilder, s: Structure) => void;
const MAKERS: Record<Structure['kind'], Maker> = {
  house: (b, s) => house(b, s, ROOFS[s.seed % 4]),
  elder: (b, s) => { house(b, s, P.plum); for (const x of [-1, 1]) { b.cyl(0.09, 0.12, 4, P.timber, [x * 3.2, 2, 4.6], undefined, undefined, 5); b.box(0.8, 1.7, 0.06, '#7b3f93', [x * 3.2, 2.9, 4.6]); b.ball(0.16, P.gold, [x * 3.2, 4.1, 4.6]); } },
  inn: (b, s) => {
    house(b, s, P.wine, true);
    // Cross gable, balcony, and a hanging sign with a stag
    b.push(s.w * 0.28, 0, s.d / 2 - 0.4); b.box(3.4, 2.4, 2.4, P.plaster, [0, s.h - 0.8, 0.6]); b.roof(3.4, 2.4, 3.2, P.wine, [0, s.h + 0.4, 0.6], 0.5, 5, P.plaster); window_(b, 0, s.h - 1.1, 1.85); for (const x of [-1.5, 1.5]) b.cyl(0.13, 0.16, s.h - 2, P.timber, [x, (s.h - 2) / 2, 1.6]); b.pop();
    b.box(0.16, 0.16, 1.9, P.timber, [-2.4, 4.1, s.d / 2 + 1]); b.box(0.12, 1.1, 1.3, P.timberLight, [-2.4, 3.3, s.d / 2 + 1.3]);
    for (const k of [-1, 1]) { b.ring(0.24, 0.05, P.gold, [-2.4 + k * 0.08, 3.45, s.d / 2 + 1.3], [0, Math.PI / 2, 0]); b.cone(0.16, 0.4, P.gold, [-2.4 + k * 0.08, 3.1, s.d / 2 + 1.3], [Math.PI, 0, 0]); }
    for (const x of [-4.8, -3.6]) b.cyl(0.42, 0.36, 0.95, P.timberLight, [x, 0.46, s.d / 2 + 0.9], undefined, undefined, 9);
    b.box(2.2, 0.12, 0.6, P.timberLight, [3.2, 0.55, s.d / 2 + 3]); for (const x of [2.4, 4]) b.box(0.12, 0.5, 0.5, P.timber, [x, 0.25, s.d / 2 + 3]);
  },
  smithy: (b, s) => {
    const { w, d, h } = s;
    b.box(w, h, d / 2, P.stone, [0, h / 2 - 0.2, -d / 4], undefined, { jitter: 0.12 }); b.box(w + 0.2, 0.5, d / 2 + 0.2, P.stoneDark, [0, 0.1, -d / 4]);
    for (const x of [-1, 1]) b.taper(0.7, 0.7, 0.5, 0.5, h, P.timber, [x * (w / 2 - 0.3), h / 2, d / 2 - 0.3]);
    b.box(w, 0.35, 0.35, P.timber, [0, h, d / 2 - 0.3]); b.roof(w, d, 4.6, P.slate, [0, h, 0], 0.9, 7, P.timberLight);
    // Forge and tall chimney
    b.box(2.4, 1.2, 1.4, P.stoneDark, [-2.6, 0.5, 0.8]); b.box(1.7, 0.18, 0.9, '#ff7a2a', [-2.6, 1.14, 0.8], undefined, { glow: 1.6 }); b.taper(2.6, 1.6, 1.1, 0.9, 1.5, P.stoneDark, [-2.6, 2.9, 0.6]); b.taper(1.5, 1.5, 1.1, 1.1, 8, P.stone, [-2.6, 6.6, -0.6], undefined, { jitter: 0.14 });
    b.box(1.5, 0.3, 1.5, P.stoneDark, [-2.6, 10.6, -0.6]);
    b.cyl(0.35, 0.45, 0.6, P.timber, [2.6, 0.3, 1.6]); b.box(1.3, 0.28, 0.5, '#6d7280', [2.6, 0.86, 1.6]); b.cone(0.22, 0.6, '#6d7280', [3.5, 0.88, 1.6], [0, 0, -Math.PI / 2]); b.box(0.5, 0.3, 0.36, '#555a66', [2.6, 0.66, 1.6]);
    for (let i = 0; i < 4; i++) { b.box(0.09, 1.3 + (i % 2) * 0.3, 0.05, '#b9c3cf', [0.4 + i * 0.5, 2.1, 0.08]); b.box(0.34, 0.07, 0.08, P.gold, [0.4 + i * 0.5, 2.7, 0.09]); }
    b.cyl(0.45, 0.4, 0.8, P.timberLight, [0.2, 0.4, 2.6], undefined, undefined, 9); b.cyl(0.38, 0.38, 0.05, '#3f7f98', [0.2, 0.78, 2.6], undefined, undefined, 9);
    b.box(1.1, 1.1, 0.12, P.timber, [w / 2 - 0.3, 3, d / 2 + 0.1]); b.box(0.7, 0.2, 0.1, '#c9d2dd', [w / 2 - 0.3, 3.15, d / 2 + 0.2]); b.box(0.14, 0.6, 0.1, P.gold, [w / 2 - 0.3, 2.95, d / 2 + 0.2]);
  },
  chapel: (b, s) => {
    const { w, d, h } = s, st = '#a29db3';
    b.box(w, h + 1, d, st, [0, h / 2 - 0.5, 0], undefined, { jitter: 0.09 }); b.box(w + 0.5, 1, d + 0.5, P.stoneDark, [0, 0.2, 0]);
    b.roof(w, d, 7.5, P.slate, [0, h, 0], 0.6, 9, st);
    for (const x of [-1, 1]) for (let i = 0; i < 4; i++) { const z = -d / 2 + 1 + i * (d - 2) / 3; b.taper(1.3, 0.7, 0.4, 0.5, h, P.stone, [x * (w / 2 + 0.5), h / 2 - 0.3, z]); b.cone(0.35, 1, P.stoneDark, [x * (w / 2 + 0.35), h + 0.5, z], [0, 0.78, 0], undefined, 4); if (i < 3) { b.push(x * (w / 2 + 0.02), 1.8, z + (d - 2) / 6, (x * Math.PI) / 2, 1); b.arch(1.3, 3.8, P.stoneDark, [0, -0.1, -0.02]); b.arch(1, 3.4, i % 2 ? '#5b8cff' : '#b06bff', [0, 0.05, 0.05], undefined, { glow: 0.7 }); b.box(0.07, 3.2, 0.05, P.iron, [0, 1.6, 0.16]); b.pop(); } }
    // Bell tower and spire over the entrance
    b.push(0, 0, d / 2 - 0.4); b.taper(4.4, 4.4, 4, 4, h + 6, st, [0, (h + 6) / 2 - 0.4, 0], undefined, { jitter: 0.09 }); b.box(4.6, 0.4, 4.6, P.stoneDark, [0, h + 5.6, 0]); b.box(4.7, 0.35, 4.7, P.stoneDark, [0, h, 0]);
    for (const [x, z, r] of [[0, 2, 0], [2, 0, Math.PI / 2], [-2, 0, -Math.PI / 2]]) { b.arch(1.5, 3, '#1c1826', [x * 1.02, h + 2, z * 1.02], [0, r, 0]); }
    b.cone(3.2, 10, P.slate, [0, h + 10.6, 0], [0, Math.PI / 4, 0], { shade: 0.6 }, 4); for (const x of [-1, 1]) for (const z of [-1, 1]) b.cone(0.45, 2.6, P.stoneDark, [x * 1.9, h + 7, z * 1.9], [0, 0.78, 0], undefined, 4);
    b.box(0.12, 1.8, 0.12, P.gold, [0, h + 16.2, 0]); b.ring(0.42, 0.07, P.gold, [0, h + 16.6, 0]);
    door(b, 0, 2.22, 0, 1.35, '#4d2c4f'); b.cyl(1.15, 1.15, 0.12, P.stoneDark, [0, 5.6, 2.14], [Math.PI / 2, 0, 0], undefined, 12); b.cyl(0.95, 0.95, 0.1, '#ffb85c', [0, 5.6, 2.2], [Math.PI / 2, 0, 0], { glow: 0.9 }, 12);
    for (let i = 0; i < 6; i++) b.box(0.07, 1.9, 0.06, P.iron, [0, 5.6, 2.29], [0, 0, (i * Math.PI) / 6]); b.pop();
  },
  statue: (b) => {
    // Raven-winged goddess who holds the last light of Hollowmere
    b.cyl(3.4, 3.6, 0.5, P.stoneDark, [0, 0.1, 0], undefined, undefined, 12); b.ring(3.05, 0.28, P.stone, [0, 0.55, 0], [Math.PI / 2, 0, 0], undefined, 12); b.cyl(2.9, 2.9, 0.1, '#3fa7b8', [0, 0.42, 0], undefined, { glow: 0.35 }, 12);
    b.cyl(1.1, 1.4, 1.6, P.stone, [0, 1, 0], undefined, undefined, 8); b.cyl(1.3, 1.1, 0.25, P.stoneDark, [0, 1.85, 0], undefined, undefined, 8);
    const m = '#b9b6c9'; b.push(0, 1.9, 0);
    b.taper(1.3, 1.1, 0.62, 0.5, 2, m, [0, 1, 0]); b.taper(0.6, 0.45, 0.95, 0.55, 1.1, m, [0, 2.45, 0]); b.ball(0.34, m, [0, 3.4, 0.04], [0.9, 1.1, 0.95]); b.cone(0.44, 0.9, m, [0, 3.55, -0.12], [-0.35, 0, 0], undefined, 6);
    for (const x of [-1, 1]) { b.cyl(0.11, 0.14, 1.1, m, [x * 0.4, 3.15, 0.42], [0.9, 0, x * 0.3], undefined, 5); for (let i = 0; i < 7; i++) { const a = 0.3 + i * 0.27, l = 2.7 - i * 0.22; b.taper(0.2, 0.1, 0.42, 0.05, l, i % 2 ? '#9a96ad' : m, [x * (0.3 + Math.sin(a) * l * 0.55), 2.75 + Math.cos(a) * l * 0.55, -0.4 - i * 0.045], [0, 0, -x * a]); b.cone(0.21, 0.4, i % 2 ? '#9a96ad' : m, [x * (0.3 + Math.sin(a) * (l * 1.05 + 0.18)), 2.75 + Math.cos(a) * (l * 1.05 + 0.18), -0.4 - i * 0.045], [0, 0, -x * a], undefined, 4); } }
    b.add(new THREE.OctahedronGeometry(0.42).scale(0.8, 1.35, 0.8), '#6fffe0', [0, 3.95, 0.85], undefined, { glow: 1.8 }); b.pop();
  },
  well: (b) => { b.cyl(0.95, 1.05, 0.9, P.stone, [0, 0.4, 0], undefined, { jitter: 0.15 }, 10); b.cyl(0.7, 0.7, 0.06, '#1f4c5c', [0, 0.84, 0], undefined, undefined, 10); for (const x of [-1, 1]) b.box(0.16, 2.2, 0.16, P.timber, [x * 0.95, 1.5, 0]); b.roof(1.9, 1.7, 1.2, P.teal, [0, 2.5, 0], 0.3, 4); b.cyl(0.09, 0.09, 1.9, P.timberLight, [0, 2, 0], [0, 0, Math.PI / 2]); b.cyl(0.2, 0.16, 0.3, P.timberLight, [0.1, 1.35, 0]); },
  stall: (b, s) => { const c = ['#c2483f', '#3f7fa8', '#d08a2e'][s.seed % 3]; b.box(3.2, 0.9, 1.3, P.timberLight, [0, 0.45, 0.2]); for (const x of [-1.5, 1.5]) for (const z of [-0.8, 0.9]) b.box(0.12, 2.5, 0.12, P.timber, [x, 1.25, z]); for (let i = 0; i < 6; i++) b.box(0.58, 0.07, 2.5, i % 2 ? '#e8dcc0' : c, [-1.45 + i * 0.58, 2.62, 0.1], [0.16, 0, 0], { shade: 1 }); for (let i = 0; i < 6; i++) b.taper(0.5, 0.05, 0.56, 0.05, 0.34, i % 2 ? '#e8dcc0' : c, [-1.45 + i * 0.58, 2.24, 1.32]); const rng = makeRng(s.seed); for (let i = 0; i < 9; i++) b.ball(0.15, ['#d8543a', '#e6b13c', '#7fae45', '#8fa9b8'][Math.floor(rng() * 4)], [-1.2 + (i % 5) * 0.6, 1.02, 0 + Math.floor(i / 5) * 0.35], undefined, undefined, 0); },
  cart: (b) => { b.box(1.4, 0.5, 2.4, P.timberLight, [0, 0.95, 0]); for (const x of [-0.85, 0.85]) { b.ring(0.6, 0.09, P.timber, [x, 0.6, 0.3], [0, Math.PI / 2, 0]); for (let i = 0; i < 3; i++) b.box(0.06, 1.1, 0.07, P.timber, [x, 0.6, 0.3], [(i * Math.PI) / 3, 0, 0]); } for (const x of [-0.5, 0.5]) b.box(0.09, 0.09, 1.9, P.timber, [x, 0.8, 2], [0.22, 0, 0]); b.ball(0.6, '#d9b65a', [0, 1.4, -0.3], [1, 0.6, 1.4]); },
  crates: (b) => { for (const [x, y, z, r] of [[0, 0.45, 0, 0.1], [0.2, 1.3, 0.05, 0.5], [0.95, 0.4, 0.2, -0.3]]) { b.box(0.85, 0.85, 0.85, P.timberLight, [x, y, z], [0, r, 0]); b.box(0.9, 0.12, 0.9, P.timber, [x, y + 0.36, z], [0, r, 0]); b.box(0.9, 0.12, 0.9, P.timber, [x, y - 0.36, z], [0, r, 0]); } },
  gate: (b, s) => {
    for (const x of [-1, 1]) { b.push((x * s.w) / 2, 0, 0); b.taper(2.7, 2.9, 2.2, 2.4, 9, P.stone, [0, 4, 0], undefined, { jitter: 0.12 }); b.box(2.8, 0.5, 3, P.stoneDark, [0, 8.4, 0]); b.cone(2.2, 4.6, P.slate, [0, 11, 0], [0, Math.PI / 4, 0], { shade: 0.6 }, 4); window_(b, 0, 5, 1.25); window_(b, 0, 5, -1.25, Math.PI); b.box(1.1, 2.6, 0.08, '#7b3f93', [0, 3, -1.45]); b.add(new THREE.OctahedronGeometry(0.28), P.gold, [0, 3.3, -1.5]); b.pop(); lantern(b, x * 2.7, 3, 0); }
    b.box(s.w - 2, 1.3, 1.8, P.stone, [0, 6.7, 0], undefined, { jitter: 0.12 }); for (let i = 0; i < 5; i++) b.box(0.8, 0.7, 1.8, P.stoneDark, [-2.6 + i * 1.3, 7.6, 0]);
    for (const x of [-1, 1]) b.box(2.4, 0.7, 1.5, P.stoneDark, [x * 2.4, 5.7, 0], [0, 0, x * -0.55]);
  },
  wall: (b, s) => { b.box(s.w + 0.4, 3.4, 0.9, P.stone, [0, 0.5, 0], undefined, { jitter: 0.14 }); for (let i = 0; i < 4; i++) b.box(1.05, 0.55, 1.05, P.stoneDark, [-2.7 + i * 1.8, 2.35, 0], undefined, { jitter: 0.14 }); if (s.seed % 3 === 0) b.add(GeoBuilder.wobble(new THREE.IcosahedronGeometry(1, 1), 0.2).scale(1.4, 1, 0.3), '#4f8448', [1, 1.2, 0.5], undefined, { shade: 0.5 }); },
  palisade: (b, s) => { const rng = makeRng(s.seed); for (let i = 0; i < 9; i++) { const h = 3.4 + rng() * 0.9; b.cyl(0.26, 0.3, h, i % 2 ? '#5b4334' : '#6a4d3a', [-2.2 + i * 0.55, h / 2 - 0.6, 0], [0, rng() * 3, (rng() - 0.5) * 0.08], undefined, 5); b.cone(0.27, 0.6, '#4a3529', [-2.2 + i * 0.55, h - 0.32, 0], undefined, undefined, 5); } b.box(5, 0.16, 0.12, P.timber, [0, 1.8, 0.32]); if (s.seed % 4 === 0) { b.ball(0.24, P.bone, [0.4, 3.9, 0.1], [1, 1.1, 1]); } },
  tent: (b, s) => { const g = new THREE.ConeGeometry(2.7, s.h + 0.6, 7); b.add(g, P.canvas, [0, s.h / 2, 0], [0.04, 0.3, 0], { shade: 0.6, jitter: 0.12 }); b.arch(1.3, 2.1, '#1d1518', [0, 0, 1.7], [-0.6, 0, 0]); b.box(0.9, 0.7, 0.05, '#8d2f2a', [0, 2.2, 1.35], [-0.68, 0, 0.1]); for (const a of [0.2, -0.2]) b.cyl(0.05, 0.05, 1.4, P.timber, [a, s.h + 0.5, 0], [0, 0, -a * 1.6], undefined, 4); },
  campfire: (b) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; b.ball(0.24, P.stoneDark, [Math.sin(a) * 0.85, 0.1, Math.cos(a) * 0.85], undefined, undefined, 0); } for (let i = 0; i < 4; i++) b.cyl(0.09, 0.11, 1.3, P.timber, [0, 0.35, 0], [0.9, i * 1.57, 0], undefined, 5); b.cone(0.42, 1.1, '#ff8a2a', [0, 0.65, 0], undefined, { glow: 1.6 }, 6); b.cone(0.24, 0.8, '#ffd45a', [0.05, 0.6, 0.05], undefined, { glow: 1.8 }, 5); for (const a of [0.6, 2.8, 4.6]) b.cyl(0.28, 0.28, 1.8, P.timberLight, [Math.sin(a) * 2.6, 0.25, Math.cos(a) * 2.6], [0, a, Math.PI / 2], undefined, 7); },
  watchtower: (b) => { for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) b.box(0.28, 7, 0.28, P.timber, [x, 3.3, z]); for (const y of [1.6, 3.8]) for (const r of [0, Math.PI / 2]) { b.push(0, y, 0, r); b.box(0.14, 3.3, 0.12, P.timberLight, [0, 0, 1.35], [0, 0, 0.9]); b.box(0.14, 3.3, 0.12, P.timberLight, [0, 0, -1.35], [0, 0, -0.9]); b.pop(); } b.box(3.6, 0.22, 3.6, P.timberLight, [0, 5.6, 0]); for (const r of [0, 1, 2, 3]) { b.push(0, 0, 0, (r * Math.PI) / 2); b.box(3.6, 0.9, 0.12, P.timber, [0, 6.1, 1.72]); b.pop(); } b.cone(3.1, 2.6, P.wine, [0, 8.2, 0], [0, Math.PI / 4, 0], { shade: 0.6 }, 4); lantern(b, 0, 6.6, 0); },
  column: (b, s) => { const c = '#b7b0a4'; b.box(1.7, 0.4, 1.7, P.stoneDark, [0, 0.1, 0]); b.cyl(0.55, 0.65, s.h, c, [0, s.h / 2, 0], undefined, { jitter: 0.1 }, 9); if (s.h > 4.5) { b.box(1.6, 0.4, 1.6, c, [0, s.h + 0.1, 0]); b.ring(0.6, 0.08, '#5fe0c0', [0, s.h * 0.55, 0], [Math.PI / 2, 0, 0], { glow: 0.8 }); } else { b.cyl(0.5, 0.55, 1.6, c, [1.3, 0.5, 0.9], [1.4, 0.6, 0], undefined, 9); b.add(GeoBuilder.wobble(new THREE.IcosahedronGeometry(0.6, 1), 0.14).scale(1, 0.4, 1), '#4f8448', [0, s.h, 0]); } },
  arch: (b, s) => { const c = '#aaa3a0'; for (const x of [-1, 1]) b.taper(2, 1.8, 1.6, 1.4, s.h, c, [(x * s.w) / 2, s.h / 2 - 0.3, 0], undefined, { jitter: 0.12 }); for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; if (i === 5) continue; b.box(1.5, 1, 1.4, i % 2 ? c : P.stone, [(Math.cos(a) * s.w) / 2, s.h - 0.4 + Math.sin(a) * 2.2, 0], [0, 0, a + Math.PI / 2]); } b.add(new THREE.OctahedronGeometry(0.35), '#5fffd0', [0, s.h + 2.7, 0], undefined, { glow: 1.4 }); },
  grave: (b, s) => { const k = s.seed % 3, c = k ? '#8d8a9a' : '#777386'; if (k === 0) { b.box(0.22, s.h * 1.5, 0.2, c, [0, s.h * 0.7, 0], [0.06, 0, 0.05]); b.box(0.85, 0.2, 0.2, c, [0, s.h * 1.02, 0.02], [0.06, 0, 0.05]); b.ring(0.26, 0.05, c, [0, s.h * 1.02, 0.02]); } else b.arch(0.85, s.h * 1.2, c, [0, -0.1, -0.1], [0.05 * (k - 1.5), 0, 0.06 * (k - 1.5)], undefined, 0.2); b.ball(0.7, '#5a5444', [0, -0.05, 0.95], [0.75, 0.3, 1.3]); if (s.seed % 5 === 0) { b.cyl(0.05, 0.06, 0.18, P.bone, [0.3, 0.09, 0.32], undefined, undefined, 5); b.cone(0.05, 0.14, '#ffc65c', [0.3, 0.26, 0.32], undefined, { glow: 1.6 }, 4); } },
  mausoleum: (b, s) => { const c = '#88839a'; b.box(s.w, s.h, s.d, c, [0, s.h / 2 - 0.2, 0], undefined, { jitter: 0.1 }); b.box(s.w + 0.6, 0.5, s.d + 0.6, P.stoneDark, [0, 0, 0]); b.roof(s.w, s.d, 2.8, '#54506a', [0, s.h - 0.2, 0], 0.4, 4, c); for (const x of [-1, 1]) { b.cyl(0.3, 0.36, s.h, '#a8a3b8', [x * 1.9, s.h / 2, s.d / 2 + 0.3], undefined, undefined, 7); b.cone(0.3, 0.9, P.stoneDark, [x * 1.9, s.h + 0.5, s.d / 2 + 0.3], undefined, undefined, 4); } door(b, 0, s.d / 2 + 0.02, 0, 1.1, '#2e2a38'); b.add(new THREE.OctahedronGeometry(0.24), '#59ffd0', [0, 3.7, s.d / 2 + 0.2], undefined, { glow: 1.4 }); },
  shrine: (b) => { b.cyl(1.05, 1.2, 0.4, P.stone, [0, 0.15, 0], undefined, undefined, 8); b.taper(0.8, 0.5, 0.55, 0.35, 2.4, '#a7a2b8', [0, 1.5, 0]); b.arch(0.4, 1, '#7fd8ff', [0, 1.1, 0.24], undefined, { glow: 1.2 }); b.cone(0.55, 0.8, P.stoneDark, [0, 3.05, 0], [0, 0.78, 0], undefined, 4); b.ring(0.5, 0.05, P.gold, [0, 3, 0]); for (const x of [-0.6, 0.6]) { b.cyl(0.07, 0.08, 0.26, P.bone, [x, 0.48, 0.5], undefined, undefined, 5); b.cone(0.06, 0.16, '#ffd070', [x, 0.7, 0.5], undefined, { glow: 1.7 }, 4); } },
  lamp: (b) => { b.cyl(0.07, 0.11, 3.4, P.iron, [0, 1.6, 0], undefined, undefined, 6); b.cyl(0.24, 0.3, 0.3, P.stoneDark, [0, 0.1, 0], undefined, undefined, 6); b.box(0.9, 0.07, 0.07, P.iron, [0.35, 3.25, 0]); b.box(0.5, 0.05, 0.05, P.iron, [0.25, 3, 0], [0, 0, 0.6]); lantern(b, 0.7, 2.75, 0); },
  bridge: () => {},
  cryptgate: (b, s) => {
    const c = '#6d6a83', dk = '#454259', teal = '#4dffd2';
    for (const x of [-1, 1]) { b.box(6.5, s.h, 2.6, c, [x * 6.25, s.h / 2 - 0.5, 0], undefined, { jitter: 0.1, shade: 0.6 }); b.taper(2.2, 1.6, 1.5, 1, 10, dk, [x * 4.2, 5, 1.7]); b.cone(1.1, 3.6, dk, [x * 4.2, 11.8, 1.7], [0, 0.78, 0], undefined, 4); b.taper(2.6, 1.8, 1.6, 1, s.h + 1, dk, [x * 8.6, s.h / 2, 1.2]); b.cone(1.2, 4, dk, [x * 8.6, s.h + 2.8, 1.2], [0, 0.78, 0], undefined, 4); b.arch(1.5, 5, '#1c1a28', [x * 6.4, 3, 1.3]); b.taper(0.9, 0.5, 0.5, 0.3, 3.2, '#8a87a0', [x * 6.4, 4.6, 1.5]); b.ball(0.33, '#8a87a0', [x * 6.4, 6.5, 1.55]); b.cone(0.45, 1.1, '#8a87a0', [x * 6.4, 6.6, 1.4], undefined, undefined, 5);
      b.cyl(0.55, 0.3, 0.5, P.iron, [x * 4.2, 1.7, 3.1], undefined, undefined, 7); b.cyl(0.12, 0.3, 1.6, P.iron, [x * 4.2, 0.8, 3.1], undefined, undefined, 6); b.cone(0.4, 1.1, teal, [x * 4.2, 2.4, 3.1], undefined, { glow: 1.7 }, 6); }
    b.box(6, s.h - 5.4, 2.6, c, [0, 5.4 + (s.h - 5.4) / 2 - 0.2, 0], undefined, { jitter: 0.1 });
    for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; b.box(1.35, 0.9, 3, i % 2 ? dk : '#7f7b96', [Math.cos(a) * 3.5, 4.1 + Math.sin(a) * 2.4, 0.3], [0, 0, a + Math.PI / 2]); }
    // Horned visage of the founder god, watching over the door
    b.ball(1.5, '#8a87a0', [0, 10, 1.3], [1, 1.25, 0.6]); for (const x of [-1, 1]) { b.ball(0.24, teal, [x * 0.52, 10.25, 2.15], [1.3, 0.7, 0.6], { glow: 2 }, 1); for (let i = 0; i < 4; i++) b.cyl(0.32 - i * 0.07, 0.42 - i * 0.07, 1.1, '#a8a4bd', [x * (1.5 + i * 0.62), 11 + i * 0.72, 1.2], [0, 0, -x * (1 - i * 0.28)], undefined, 6); } b.taper(0.9, 0.5, 1.5, 0.6, 1.3, '#7a7792', [0, 8.7, 1.5]);
    for (let i = 0; i < 7; i++) b.box(0.16, 0.5 + (i % 3) * 0.16, 0.1, teal, [-2.1 + i * 0.7, 7.4, 1.4], [0, 0, (i % 2) * 0.5 - 0.2], { glow: 1.5 });
  },
};

/** Merges every structure into one mesh per 80 m tile. */
export function buildStructures(): THREE.Group {
  const group = new THREE.Group(), tiles = new Map<string, GeoBuilder>();
  lightSources.length = 0;
  for (const s of worldLayout().structures) {
    const id = `${Math.floor((s.x + 40) / 80)}:${Math.floor((s.z + 0) / 80)}`;
    let b = tiles.get(id); if (!b) tiles.set(id, (b = new GeoBuilder()));
    b.push(s.x, s.y, s.z, s.rot); MAKERS[s.kind](b, s); b.pop();
    const at = (lx: number, ly: number, lz: number) => ({ x: s.x + Math.cos(s.rot) * lx + Math.sin(s.rot) * lz, y: s.y + ly, z: s.z - Math.sin(s.rot) * lx + Math.cos(s.rot) * lz });
    if (s.kind === 'lamp') lightSources.push({ ...at(0.7, 2.7, 0), color: 0xffb25e, power: 16, kind: 'lamp' });
    if (s.kind === 'campfire') lightSources.push({ ...at(0, 1.2, 0), color: 0xff7a30, power: 42, kind: 'fire' });
    if (s.kind === 'smithy') lightSources.push({ ...at(-2.6, 1.7, 1.5), color: 0xff7a30, power: 34, kind: 'forge' });
    if (s.kind === 'statue') lightSources.push({ ...at(0, 5.9, 0.9), color: 0x66ffe0, power: 26, kind: 'lamp' });
    if (s.kind === 'cryptgate') for (const x of [-4.2, 4.2]) lightSources.push({ ...at(x, 2.8, 3.1), color: 0x3dffd0, power: 30, kind: 'soul' });
    if (s.kind === 'shrine') lightSources.push({ ...at(0, 1.6, 0.8), color: 0x7fd0ff, power: 14, kind: 'lamp' });
    if (s.kind === 'house' || s.kind === 'inn' || s.kind === 'elder') lightSources.push({ ...at(s.kind === 'inn' ? 1.25 : s.w * 0.12 + 1.25, 2.4, s.d / 2 + 0.8), color: 0xffb25e, power: 14, kind: 'lamp' });
  }
  for (const b of tiles.values()) { const m = new THREE.Mesh(b.build(), worldMaterial); m.castShadow = m.receiveShadow = true; group.add(m); }
  return group;
}
