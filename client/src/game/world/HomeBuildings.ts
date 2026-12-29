import * as THREE from 'three';
import { makeRng, TAU, type HomeKind, type HomeStructure, type Structure } from '@echoes/shared';
import type { GeoBuilder } from '../render/GeoBuilder';

/**
 * The buildings of the homelands. Each people builds with what lies around: the elves grow their houses, the Ashborn bake them.
 * As everywhere, the front faces +z and the ground is at 0. `plain` is set for the Lowest preset, which has no leaves of its own.
 */
type Maker = (b: GeoBuilder, s: HomeStructure, plain: boolean) => void;
const WOOD = '#6e4a34', DARKWOOD = '#4a3029', IRON = '#2e2b36', AMBER = '#ffc65c';
const EACH = [-1, 1];
/** A lit window in a wall that faces +z. */
const lit = (b: GeoBuilder, w: number, h: number, x: number, y: number, z: number, frame: string, color = '#ffc35c', glow = 0.85) => { b.box(w + 0.2, h + 0.2, 0.1, frame, [x, y, z]); b.box(w, h, 0.12, color, [x, y, z + 0.02], undefined, { glow }); b.box(0.06, h, 0.15, frame, [x, y, z + 0.03]); b.box(w, 0.06, 0.15, frame, [x, y + h * 0.1, z + 0.03]); };
/** Something long and round that follows a curve. */
function limb(b: GeoBuilder, pts: [number, number, number][], r0: number, r1: number, color: string, surface: 'bark' | 'slab' | 'plain' = 'bark') {
  const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1], k = (i + 0.5) / (pts.length - 1), r = r0 + (r1 - r0) * k, dr = (r1 - r0) / (pts.length - 1) / 2; d.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); const len = d.length(); e.setFromQuaternion(q.setFromUnitVectors(up, d.normalize()), 'YXZ'); b.cyl(r + dr, r - dr, len * 1.12, color, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [e.x, e.y, e.z], { surface, shade: 0.8 }, 7); }
}
const crystal = (b: GeoBuilder, r: number, h: number, x: number, z: number, color: string, lean: number, turn: number, glow = 0.3) => { b.push(x, -0.2, z, turn, 1, lean); b.cyl(r * 0.75, r, h * 0.72, color, [0, h * 0.36, 0], undefined, { glow, smooth: false }, 5); b.cone(r * 0.75, h * 0.34, color, [0, h * 0.89, 0], undefined, { glow: glow * 1.4, smooth: false }, 5); b.pop(); };
const GLASS = ['#7fd8d0', '#d88a5a', '#b86ab0', '#e8c060'];

export const HOME_MAKERS: Record<HomeKind, Maker> = {
  /* ---- The Lantern Villages ---- */
  wheat: (b, s, plain) => { if (!plain) return; b.box(s.w, 0.8, s.d, '#c8a040', [0, 0.35, 0], undefined, { surface: 'grass' }); b.box(s.w * 0.9, 0.3, s.d * 0.9, '#e0bc58', [0, 0.85, 0], undefined, { surface: 'grass' }); },
  lanternpole: (b, s) => {
    b.cyl(0.07, 0.11, s.h, WOOD, [0, s.h / 2, 0], undefined, undefined, 6); b.rock(0.5, '#8a8078', [0, 0.05, 0], s.seed); b.box(0.09, 0.09, 0.9, WOOD, [0, s.h - 0.15, 0.35]); b.cone(0.12, 0.25, WOOD, [0, s.h + 0.1, 0], undefined, undefined, 5);
    b.box(0.03, 0.3, 0.03, IRON, [0, s.h - 0.35, 0.72]); b.cyl(0.17, 0.17, 0.36, AMBER, [0, s.h - 0.66, 0.72], undefined, { glow: 1.4 }, 6); b.cone(0.26, 0.2, IRON, [0, s.h - 0.4, 0.72], undefined, undefined, 6); b.cyl(0.2, 0.16, 0.06, IRON, [0, s.h - 0.87, 0.72], undefined, undefined, 6);
  },
  bench: (b, s) => { b.box(s.w, 0.1, 0.55, WOOD, [0, 0.48, 0]); b.box(s.w, 0.42, 0.08, WOOD, [0, 0.86, -0.28], [-0.12, 0, 0]); for (const x of EACH) b.box(0.14, 0.5, 0.5, DARKWOOD, [x * (s.w / 2 - 0.25), 0.23, 0]); },

  /* ---- The Rootward Reach ---- */
  treehome: (b, s, plain) => {
    const h = s.h, r = s.w / 2 - 0.35, rng = makeRng(s.seed), bark = '#7d6450', pale = '#d8d2b0';
    b.cyl(r * 0.62, r, h * 0.62, bark, [0, h * 0.3, 0], undefined, { surface: 'bark', shade: 0.6 }, 12); b.cyl(r * 0.3, r * 0.62, h * 0.24, bark, [0, h * 0.72, 0], [0.04, 0, 0.05], { surface: 'bark' }, 10);
    for (let i = 0; i < 7; i++) { const a = 0.55 + (i / 7) * TAU * 0.86, c = Math.sin(a), d = Math.cos(a), out = r + 1 + rng(); limb(b, [[c * r * 0.7, 2.4, d * r * 0.7], [c * r, 0.8, d * r], [c * out, 0.05, d * out], [c * (out + 0.9), -0.5, d * (out + 0.9)]], 0.75, 0.25, bark); }
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + rng(), c = Math.sin(a), d = Math.cos(a); limb(b, [[c * r * 0.3, h * 0.56, d * r * 0.3], [c * r * 1.1, h * 0.68, d * r * 1.1], [c * r * 1.7, h * 0.82, d * r * 1.7]], 0.5, 0.16, bark); }
    // A pointed door, a stoop, and windows that somebody asked the tree for
    b.arch(1.7, 3, pale, [0, 0.1, r * 0.92], undefined, undefined, 0.25); b.arch(1.25, 2.5, '#3f5a48', [0, 0.15, r * 0.92 + 0.22]); b.ball(0.07, '#e8c860', [0.35, 1.3, r + 0.2]); b.cyl(1.3, 1.5, 0.22, '#9a9484', [0, 0.02, r + 0.6], undefined, undefined, 10);
    for (const [a, y] of [[0.75, 3.6], [-0.7, 4.7], [0.2, 6.6], [2.6, 5], [-2.3, 6]] as const) { const q = r * (1 - (y / (h * 0.62)) * 0.38) - 0.12; b.push(Math.sin(a) * q, y, Math.cos(a) * q, a); b.arch(0.95, 1.5, pale, [0, -0.7, 0]); b.arch(0.66, 1.15, '#ffe39a', [0, -0.55, 0.06], undefined, { glow: 0.95 }); b.pop(); }
    // A walk around the trunk
    const y = h * 0.42, q = r * 0.76 + 0.9; b.cyl(q, q * 0.72, 0.4, '#8f7a5a', [0, y, 0], undefined, { surface: 'planks' }, 14); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.cyl(0.05, 0.05, 0.9, pale, [Math.sin(a) * (q - 0.12), y + 0.6, Math.cos(a) * (q - 0.12)], undefined, { fine: true }, 5); } b.ring(q - 0.12, 0.06, pale, [0, y + 1.05, 0], [Math.PI / 2, 0, 0]);
    if (plain) for (let i = 0; i < 6; i++) { const a = i * 1.05; b.ball(3.4, i % 2 ? '#3f7a44' : '#558f4c', [Math.sin(a) * 3.4, h * (0.86 + (i % 3) * 0.07), Math.cos(a) * 3.4], [1, 0.72, 1], { surface: 'grass' }); }
  },
  rootarch: (b, s) => { const w = s.w / 2, arc = (k: number, z: number): [number, number, number][] => Array.from({ length: 11 }, (_, i) => { const t = (i / 10) * Math.PI; return [Math.cos(t) * w * k, Math.sin(t) * s.h * k - 0.3, z + Math.sin(t * 3 + z) * 0.35]; }); limb(b, arc(1, 0), 0.7, 0.62, '#6e5a46'); limb(b, arc(0.93, 0.5), 0.34, 0.3, '#7d6852'); limb(b, arc(1.06, -0.45), 0.3, 0.34, '#5e4c3c'); for (let i = 0; i < 5; i++) { const t = 0.6 + i * 0.48; b.cyl(0.02, 0.02, 0.8 + (i % 2) * 0.5, '#6f8f5a', [Math.cos(t) * w * 0.9, Math.sin(t) * s.h * 0.9 - 0.8, 0.3], undefined, { fine: true }, 4); b.ball(0.13, '#c8ff9a', [Math.cos(t) * w * 0.9, Math.sin(t) * s.h * 0.9 - 1.25 - (i % 2) * 0.25, 0.3], [0.8, 1.3, 0.8], { glow: 1.5 }); } },
  leaflamp: (b, s) => { limb(b, [[0, -0.2, 0], [0.05, s.h * 0.5, 0], [0, s.h * 0.9, 0.15], [0, s.h, 0.55], [0, s.h * 0.92, 0.85]], 0.11, 0.05, '#6e5a46'); for (const x of EACH) b.taper(0.05, 0.02, 0.34, 0.03, 0.5, '#5fa050', [x * 0.12, s.h * 0.9, 0.86], [0, 0, x * 0.5], { surface: 'grass' }); b.ball(0.2, '#d8ffa0', [0, s.h * 0.84, 0.86], [0.85, 1.25, 0.85], { glow: 1.5 }); },
  moonwell: (b, s) => { const r = s.w / 2; b.cyl(r + 0.35, r + 0.5, 0.25, '#b8b4b0', [0, 0.05, 0], undefined, undefined, 16); b.ring(r, 0.22, '#d8d4cc', [0, 0.72, 0], [Math.PI / 2, 0, 0], undefined, 20); b.cyl(r, r * 0.8, 0.7, '#a8a49e', [0, 0.36, 0], undefined, undefined, 16); b.cyl(r - 0.16, r - 0.16, 0.08, '#9fe8ff', [0, 0.72, 0], undefined, { glow: 1.1 }, 18); b.ball(0.24, '#e8fbff', [0, 1.9, 0], undefined, { glow: 1.6 }); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; limb(b, [[Math.sin(a) * r, 0.7, Math.cos(a) * r], [Math.sin(a) * r * 0.9, 1.6, Math.cos(a) * r * 0.9], [Math.sin(a) * 0.35, 2.3, Math.cos(a) * 0.35]], 0.1, 0.05, '#cfc8b8', 'slab'); } },

  /* ---- The Carrow Marches ---- */
  manor: (b, s) => {
    const { w, d } = s, wall = '#5a5666', dark = '#34303e', slate = '#3a3148', wine = '#5a2030', H = 7;
    b.box(w * 0.72, H + 1, d * 0.8, wall, [0, H / 2 - 0.5, 0], undefined, { surface: 'blocks' }); b.push(0, H, 0, Math.PI / 2); b.roof(d * 0.8, w * 0.72, 4.6, slate, [0, 0, 0], 0.7, 6, wall); b.pop();
    for (const x of EACH) { b.push(x * w * 0.38, 0, 0.4); b.box(4.2, H + 3.4, d * 0.72, wall, [0, H / 2 + 0.7, 0], undefined, { surface: 'blocks' }); b.cone(3.7, 5.4, slate, [0, H + 5.1, 0], [0, Math.PI / 4, 0], { surface: 'shingles' }, 4); b.cone(0.1, 1.4, IRON, [0, H + 8.3, 0], undefined, undefined, 4); for (const y of [2.4, 5.4, 8]) lit(b, 0.9, 1.7, 0, y, d * 0.36 + 0.02, dark, '#ffb05a', 1); for (const y of [3.6, 6.8]) b.box(4.4, 0.18, d * 0.72 + 0.2, dark, [0, y + 0.3, 0]); b.pop(); }
    for (const x of [-3.6, -1.9, 1.9, 3.6]) for (const y of [2.2, 5.2]) lit(b, 0.8, 1.6, x, y, d * 0.4 + 0.02, dark, '#ffb05a', 1);
    b.push(0, 0, d * 0.4); for (const x of EACH) { b.cyl(0.28, 0.34, 4, '#7a7488', [x * 1.5, 2, 1.7], undefined, undefined, 10); } b.box(4.4, 0.45, 2.6, dark, [0, 4.15, 1]); b.arch(2, 3.4, wine, [0, 0.2, 0.05]); b.box(0.08, 3, 0.15, '#c8a04a', [0, 1.7, 0.1]); b.box(4.6, 0.3, 3.2, '#6b6678', [0, 0.02, 1.4]); b.box(1.3, 0.05, 6, wine, [0, 0.2, 4], undefined, { surface: 'cloth' }); lit(b, 1.6, 2.2, 0, 5.6, 0.02, dark, '#ff7a6a', 1); b.pop();
  },
  townhouse: (b, s) => {
    const { w, d, h } = s, wall = ['#6a6074', '#74606a', '#5c6070'][s.seed % 3], dark = '#30293a', H = h - 2.6;
    b.box(w, 2.8, d, '#5a5564', [0, 1.2, 0], undefined, { surface: 'blocks' }); b.box(w + 0.35, H - 2.4, d + 0.35, wall, [0, 2.6 + (H - 2.6) / 2, 0], undefined, { surface: 'plaster' }); b.roof(w + 0.35, d + 0.35, 4.4, s.seed % 2 ? '#3a3148' : '#4a2434', [0, H, 0], 0.55, 6, wall);
    for (const x of EACH) { for (const z of EACH) b.box(0.24, H - 2.4, 0.24, dark, [(x * (w + 0.3)) / 2, 2.6 + (H - 2.6) / 2, (z * (d + 0.3)) / 2]); lit(b, 0.85, 1.6, x * w * 0.27, 4, d / 2 + 0.2, dark, '#ffb468', 0.95); } b.box(w + 0.5, 0.2, d + 0.5, dark, [0, 2.65, 0]); lit(b, 0.75, 1.3, 0, H + 1.1, d / 2 + 0.22, dark, '#ffb468', 0.95);
    b.arch(1.5, 2.5, dark, [w * 0.16, 0, d / 2 + 0.02]); b.arch(1.15, 2.15, '#7a2434', [w * 0.16, 0.05, d / 2 + 0.1]); lit(b, 1.2, 1, -w * 0.24, 1.6, d / 2 + 0.03, dark, '#ffb468', 0.95); b.box(1.9, 0.2, 1, '#6b6678', [w * 0.16, 0.05, d / 2 + 0.6]);
    b.box(0.8, 3, 0.8, '#5a5564', [-w * 0.3, H + 3, -d * 0.2], undefined, { surface: 'blocks' }); b.box(0.24, 0.34, 0.24, AMBER, [w * 0.42, 2.2, d / 2 + 0.35], undefined, { glow: 1.2 }); b.cone(0.24, 0.2, IRON, [w * 0.42, 2.46, d / 2 + 0.35], [0, 0.78, 0], undefined, 4);
  },
  blacklamp: (b, s) => { b.cyl(0.07, 0.1, s.h, IRON, [0, s.h / 2, 0], undefined, undefined, 8); b.cyl(0.24, 0.3, 0.4, IRON, [0, 0.1, 0], undefined, undefined, 8); b.ring(0.17, 0.03, IRON, [0, s.h - 0.25, 0.2], [0, Math.PI / 2, 0]); b.taper(0.24, 0.24, 0.36, 0.36, 0.5, '#ffb45e', [0, s.h + 0.28, 0], undefined, { glow: 1.35 }); b.cone(0.36, 0.34, IRON, [0, s.h + 0.7, 0], [0, 0.78, 0], undefined, 4); for (const x of EACH) for (const z of EACH) b.box(0.03, 0.55, 0.03, IRON, [x * 0.16, s.h + 0.28, z * 0.16]); },
  ironfence: (b, s) => { for (const x of EACH) { b.box(0.5, 2, 0.5, '#5a5564', [x * s.w / 2, 0.8, 0], undefined, { surface: 'blocks' }); b.ball(0.24, '#6b6678', [x * s.w / 2, 1.95, 0]); } for (const y of [0.35, 1.45]) b.box(s.w, 0.06, 0.06, IRON, [0, y, 0]); for (let i = 1; i < 10; i++) { const x = -s.w / 2 + (i * s.w) / 10; b.cyl(0.025, 0.025, 1.7, IRON, [x, 0.8, 0], undefined, undefined, 4); b.cone(0.06, 0.2, IRON, [x, 1.75, 0], undefined, undefined, 4); } },

  /* ---- The Winter Run ---- */
  longhall: (b, s) => {
    const { w, d, h } = s, log = '#6a4a36', hide = '#8a7462', snow = '#e4ecf6';
    for (let i = 0; i < 4; i++) { for (const z of EACH) b.cyl(0.28, 0.28, w, i % 2 ? log : '#5a3e2e', [0, 0.3 + i * 0.5, (z * d) / 2 - z * 0.2], [0, 0, Math.PI / 2], { surface: 'bark' }, 7); }
    b.box(w - 0.5, 2.4, d - 0.6, '#4e382c', [0, 1, 0]); b.push(0, 1.7, 0, Math.PI / 2); b.roof(d + 0.6, w + 0.4, h - 1.6, hide, [0, 0, 0], 0.7, 5, log); b.pop(); b.box(w + 1.2, 0.35, 1.3, snow, [0, h + 0.15, 0], undefined, { surface: 'plaster' }); for (const z of EACH) b.box(w * 0.7, 0.2, 1.5, snow, [z, h - 1.25, z * 1.35], [z * 0.86, 0, 0], { surface: 'plaster' });
    // A door in the long side, under two crossed tusks
    b.push(0, 0, d / 2); b.box(2.6, 3, 1.3, log, [0, 1.4, 0.3]); b.box(1.7, 2.4, 0.2, '#2a1c18', [0, 1.2, 0.95]); b.box(1.5, 2.2, 0.08, '#a8482e', [0, 1.3, 1.08], undefined, { surface: 'cloth' }); for (const x of EACH) limb(b, [[x * 1.7, 0, 1.1], [x * 1.9, 2.2, 1.2], [x * 1.1, 3.7, 1.1], [-x * 0.4, 4.4, 1]], 0.24, 0.07, '#e4dac4', 'plain'); b.model('skull', {}, [0, 3.1, 1.1], [0, 0, 0], 1.5); b.pop();
    for (const x of EACH) { b.box(0.28, 0.34, 0.28, '#ff9a4a', [x * w * 0.36, 1.9, d / 2 + 0.35], undefined, { glow: 1.3 }); b.box(0.34, 0.08, 0.34, IRON, [x * w * 0.36, 2.12, d / 2 + 0.35]); }
  },
  hidetent: (b, s) => {
    const r = s.w / 2, h = s.h, rng = makeRng(s.seed), hide = ['#a08468', '#8a6c54', '#94806e'][s.seed % 3];
    b.cone(r, h, hide, [0, h / 2 - 0.1, 0], undefined, { surface: 'cloth', shade: 0.62, smooth: false }, 9); b.cone(r * 0.55, h * 0.5, '#e4ecf6', [0, h * 0.76, 0], undefined, { surface: 'plaster', smooth: false }, 9);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; b.cyl(0.05, 0.05, 1.5, WOOD, [Math.sin(a) * 0.24, h + 0.3, Math.cos(a) * 0.24], [Math.cos(a) * 0.32, 0, -Math.sin(a) * 0.32], undefined, 5); }
    b.push(0, 0, r * 0.68, 0, 1, -0.42); b.taper(1.7, 0.1, 0.2, 0.1, 2.5, '#2a1c18', [0, 1.2, 0.12]); for (const x of EACH) b.taper(0.5, 0.08, 0.1, 0.08, 2.5, '#c8b49a', [x * 0.85, 1.2, 0.2], [0, 0, x * 0.33], { surface: 'cloth' }); b.pop(); b.cyl(0.1, 0.16, 0.6, '#ff9a4a', [0.1, 0.4, r * 0.62], undefined, { glow: 0.9 }, 6);
    for (let i = 0; i < 6; i++) { const a = 0.8 + rng() * 4.6; b.rock(0.5 + rng() * 0.3, '#8f94a6', [Math.sin(a) * r, 0.05, Math.cos(a) * r], s.seed + i); }
  },
  totem: (b, s) => { const h = s.h; b.cyl(0.42, 0.52, h * 0.92, '#6a4a36', [0, h * 0.44, 0], undefined, { surface: 'bark' }, 9); for (const [y, c, k] of [[0.3, '#a8482e', 1], [0.56, '#46607a', 0.95], [0.82, '#c8b49a', 1.1]] as const) { b.ring(0.5 * k, 0.1, c, [0, h * y - 0.5, 0], [Math.PI / 2, 0, 0]); b.taper(0.5, 0.5, 0.26, 0.3, 0.55, c, [0, h * y, 0.5 * k], [1.3, 0, 0]); for (const x of EACH) { b.cone(0.17, 0.5, c, [x * 0.3, h * y + 0.42, 0.1], [0, 0, -x * 0.2], undefined, 4); b.ball(0.075, '#ffd87a', [x * 0.2, h * y + 0.14, 0.5 * k], undefined, { glow: 1.1 }); } } b.ball(0.4, '#e4ecf6', [0, h * 0.95, 0], [1.1, 0.5, 1.1], { surface: 'plaster' }); for (const x of EACH) limb(b, [[x * 0.3, h * 0.9, 0], [x * 0.9, h * 0.98, 0], [x * 1.1, h * 1.12, 0]], 0.12, 0.04, '#e4dac4', 'plain'); },

  /* ---- The Unfinished Stair ---- */
  whitehouse: (b, s) => {
    const r = s.w / 2 - 0.1, h = 3.6, white = '#ece6da', gold = '#e8c46a';
    b.cyl(r + 0.5, r + 0.7, 0.4, '#cfc8bc', [0, 0.05, 0], undefined, undefined, 20); b.cyl(r - 0.35, r - 0.3, h, white, [0, h / 2 + 0.2, 0], undefined, { surface: 'plaster' }, 20); b.cyl(r + 0.25, r + 0.1, 0.35, '#d8d0c2', [0, h + 0.3, 0], undefined, undefined, 20); b.add(new THREE.SphereGeometry(r, 22, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.78, 1), '#8fa8c8', [0, h + 0.4, 0], undefined, { smooth: true, surface: 'shingles' }); b.ring(r * 0.99, 0.1, gold, [0, h + 0.52, 0], [Math.PI / 2, 0, 0]); b.cyl(0.32, 0.4, 0.5, gold, [0, h + 0.4 + r * 0.78, 0]); b.ring(0.42, 0.05, gold, [0, h + 1.2 + r * 0.78, 0], undefined, { glow: 0.7 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + TAU / 16; b.cyl(0.17, 0.2, h, white, [Math.sin(a) * r, h / 2 + 0.2, Math.cos(a) * r], undefined, undefined, 9); }
    b.arch(1.6, 2.8, gold, [0, 0.25, r - 0.38]); b.arch(1.3, 2.5, '#5a6a8a', [0, 0.25, r - 0.3]); for (const a of [0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) { b.push(Math.sin(a) * (r - 0.36), 0, Math.cos(a) * (r - 0.36), a); b.arch(0.8, 1.7, '#fff0b8', [0, 1.2, 0], undefined, { glow: 0.9 }); b.pop(); }
  },
  whitecolumn: (b, s) => { b.box(1.6, 0.4, 1.6, '#cfc8bc', [0, 0.1, 0]); b.cyl(0.48, 0.58, s.h, '#ece6da', [0, s.h / 2 + 0.2, 0], undefined, { surface: 'slab' }, 12); for (const y of [0.4, s.h * 0.72]) b.ring(0.57, 0.08, '#e8c46a', [0, y, 0], [Math.PI / 2, 0, 0]); if (s.h > 4.5) { b.cyl(0.85, 0.5, 0.5, '#ece6da', [0, s.h + 0.4, 0], undefined, undefined, 12); b.box(1.8, 0.25, 1.8, '#d8d0c2', [0, s.h + 0.75, 0]); } else { b.rock(0.95, '#ddd6ca', [0, s.h + 0.1, 0], s.seed, undefined, { surface: 'slab' }); b.cyl(0.5, 0.52, 1.6, '#ddd6ca', [1.5, 0.3, 0.5], [1.5, 0.7, 0], { surface: 'slab' }, 10); } },
  brokenstair: (b, s) => { const n = Math.round(s.h / 0.5), white = '#f0ebe0'; for (let i = 0; i < n; i++) { const k = i / n, z = s.d / 2 - (i + 0.5) * (s.d / n), top = (i + 1) * 0.5, thick = k < 0.45 ? top + 0.8 : 1.5 - k * 0.7; b.box(s.w * (1 - Math.max(0, k - 0.75) * 0.9), thick, s.d / n + 0.05, i % 2 ? white : '#e2dccf', [Math.max(0, k - 0.75) * (i % 2 ? 0.6 : -0.3), top - thick / 2, z], undefined, { surface: 'slab' }); if (i % 3 === 0) for (const x of EACH) if (k < 0.7) b.box(0.3, 0.9, 0.3, '#e8c46a', [x * (s.w / 2 - 0.15), top + 0.4, z]); } for (let i = 0; i < 5; i++) b.box(0.6 + (i % 3) * 0.3, 0.3, 0.7, white, [(i % 2 ? 1 : -0.6) * (1 + i * 0.2), s.h + 0.9 + i * 0.7, -s.d / 2 - 0.8 - i * 0.8], [i * 0.2, i, 0.1 * i], { surface: 'slab' }); },
  haloarch: (b, s) => { for (const x of EACH) { b.box(1.4, 0.5, 1.4, '#cfc8bc', [(x * s.w) / 2, 0.1, 0]); b.cyl(0.5, 0.6, s.h * 0.55, '#ece6da', [(x * s.w) / 2, s.h * 0.28, 0], undefined, undefined, 12); } const y = s.h * 0.55; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; b.box(1.05, 0.9, 1, i % 2 ? '#ece6da' : '#ddd6ca', [Math.cos(a) * (s.w / 2), y + Math.sin(a) * (s.h * 0.42), 0], [0, 0, a + Math.PI / 2], { surface: 'slab' }); } b.ring(1.5, 0.09, '#ffe08a', [0, s.h * 0.72, 0], undefined, { glow: 1.4 }, 30); },
  starlamp: (b, s) => { b.cyl(0.07, 0.12, s.h, '#ece6da', [0, s.h / 2, 0], undefined, undefined, 8); b.cyl(0.25, 0.32, 0.3, '#cfc8bc', [0, 0.08, 0], undefined, undefined, 8); b.ring(0.3, 0.035, '#e8c46a', [0, s.h + 0.3, 0], [0, s.seed, 0]); b.add(new THREE.OctahedronGeometry(0.17).scale(1, 1.5, 1), '#fff4c8', [0, s.h + 0.3, 0], undefined, { glow: 1.7 }); },
  skyisle: (b, s) => { const k = 1 + (s.seed % 5) * 0.22; b.push(0, 0, 0, 0, k); b.cone(6, 9, '#b8b0a8', [0, -4.4, 0], [Math.PI, 0, 0], { surface: 'rock', smooth: false }, 9); b.cyl(6.2, 6, 1, '#a8bf80', [0, 0.3, 0], undefined, { surface: 'grass' }, 12); for (let i = 0; i < 5; i++) { const a = i * 1.25 + s.seed; b.rock(3 + (i % 3), '#c4bcb2', [Math.sin(a) * 4.2, -1.8 - (i % 3), Math.cos(a) * 4.2], s.seed + i); } for (let i = 0; i < 3; i++) { const a = i * 1.1; b.cyl(0.4, 0.5, 3 + i * 1.4, '#ece6da', [Math.sin(a) * 3, 2.2, Math.cos(a) * 3], undefined, undefined, 9); } b.box(3.6, 0.4, 1, '#ece6da', [1.4, 4, 2.4], [0, 0.6, 0.06]); b.pop(); },

  /* ---- The Cinder Wastes ---- */
  clayhouse: (b, s) => {
    const { w, d, h } = s, clay = ['#a8644a', '#b87858', '#94584a'][s.seed % 3], dark = '#4a2a28', H = h * 0.72;
    b.taper(w, d, w * 0.9, d * 0.9, H + 0.4, clay, [0, H / 2 - 0.1, 0], undefined, { surface: 'plaster' }); b.box(w * 0.94, 0.3, d * 0.94, dark, [0, H + 0.15, 0]); b.add(new THREE.SphereGeometry(w * 0.27, 18, 9, 0, TAU, 0, Math.PI / 2), clay, [-w * 0.14, H + 0.2, 0], undefined, { smooth: true, surface: 'plaster' }); b.taper(w * 0.3, d * 0.5, w * 0.26, d * 0.44, 1.2, '#c08464', [w * 0.24, H + 0.8, -d * 0.1], undefined, { surface: 'plaster' });
    for (let i = 0; i < 5; i++) b.cyl(0.09, 0.09, 0.9, WOOD, [-w * 0.36 + i * w * 0.18, H - 0.25, d * 0.46], [Math.PI / 2, 0, 0], undefined, 6);
    b.arch(1.5, 2.5, dark, [0.2, 0, d * 0.47 + 0.02]); b.box(1.1, 1.9, 0.08, '#c8582e', [0.2, 1, d * 0.47 + 0.14], undefined, { surface: 'cloth' });
    // Coloured panes. Dov has sold two of them.
    for (const [x, c] of [[-w * 0.28, 0], [w * 0.32, 1]] as const) for (let i = 0; i < 4; i++) b.box(0.38, 0.42, 0.12, GLASS[(i + c + s.seed) % 4], [x + (i % 2) * 0.42 - 0.21, 1.6 + (i >> 1) * 0.46, d * 0.46 + 0.06], undefined, { glow: 0.95 });
    for (let i = 0; i < 4; i++) b.cyl(0.2, 0.14, 0.5, ['#c08464', '#7a4a4a', '#d0a070'][i % 3], [w * 0.38 + (i % 2) * 0.5, 0.25, d * 0.5 + 0.3 + (i >> 1) * 0.45], undefined, undefined, 9);
  },
  kiln: (b, s) => { const r = s.w / 2, brick = '#8a4a3a'; b.cyl(r * 0.95, r, 1.4, brick, [0, 0.6, 0], undefined, { surface: 'blocks' }, 16); b.add(new THREE.SphereGeometry(r * 0.95, 20, 10, 0, TAU, 0, Math.PI / 2).scale(1, 1.15, 1), brick, [0, 1.25, 0], undefined, { smooth: true, surface: 'blocks' }); b.cyl(0.42, 0.6, 1.6, '#6a3a32', [0, s.h - 0.5, 0], undefined, { surface: 'blocks' }, 10); b.arch(1.9, 2.1, '#5a302c', [0, 0, r * 0.86], undefined, undefined, 0.35); b.arch(1.35, 1.65, '#ff8a3a', [0, 0.1, r * 0.86 + 0.3], undefined, { glow: 1.6 }); for (const y of [0.4, 1.35]) b.ring(r * 0.98, 0.09, '#4a2a28', [0, y, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 5; i++) b.cyl(0.2, 0.15, 0.5, ['#c08464', '#7a4a4a', '#d0a070'][i % 3], [1.7 + (i % 3) * 0.42, 0.25, r * 0.7 + (i >> 1) * 0.35], undefined, undefined, 9); },
  glassspire: (b, s) => { const c = GLASS[s.seed % 4], rng = makeRng(s.seed); crystal(b, 0.62, s.h, 0, 0, c, 0.08, s.seed, 0.42); for (let i = 0; i < 4; i++) { const a = rng() * TAU; crystal(b, 0.24 + rng() * 0.2, s.h * (0.3 + rng() * 0.35), Math.sin(a) * 0.7, Math.cos(a) * 0.7, GLASS[(s.seed + (i > 2 ? 1 : 0)) % 4], 0.35 + rng() * 0.3, a, 0.34); } b.rock(1.6, '#3a2830', [0, -0.15, 0], s.seed); },
  glasswall: (b, s) => { b.box(s.w, 0.5, 0.5, '#a8644a', [0, 0.15, 0], undefined, { surface: 'blocks' }); for (const x of EACH) b.box(0.34, s.h, 0.34, '#94584a', [(x * s.w) / 2, s.h / 2, 0], undefined, { surface: 'plaster' }); b.box(s.w + 0.6, 0.24, 0.4, '#94584a', [0, s.h, 0]); const n = 6; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) b.box(s.w / n - 0.1, (s.h - 0.6) / 4 - 0.08, 0.07, GLASS[(i * 3 + j * 2 + s.seed + ((i * j) % 3)) % 4], [-s.w / 2 + 0.2 + ((i + 0.5) * (s.w - 0.4)) / n, 0.62 + (j * (s.h - 0.7)) / 4, 0], undefined, { glow: 0.55 }); },
  emberlamp: (b, s) => { b.cyl(0.2, 0.34, s.h * 0.72, '#8a4a3a', [0, s.h * 0.36, 0], undefined, { surface: 'plaster' }, 9); b.cyl(0.42, 0.22, 0.36, '#6a3a32', [0, s.h * 0.82, 0], undefined, undefined, 10); b.ball(0.3, '#ff8a3a', [0, s.h * 0.94, 0], [1, 0.6, 1], { glow: 1.6 }); b.cone(0.16, 0.42, '#ffc85a', [0, s.h * 1.08, 0], undefined, { glow: 1.7 }, 6); },
};
/** The light each of them throws: where, colour and strength. */
export const HOME_LIGHTS: Partial<Record<HomeKind, (s: HomeStructure) => [x: number, y: number, z: number, color: number, power: number, kind?: 'fire' | 'soul']>> = {
  lanternpole: (s) => [0, s.h - 0.6, 0.9, 0xffb25e, 17], treehome: (s) => [0, 2.8, s.w / 2 + 1, 0xffe08a, 16], leaflamp: (s) => [0, s.h * 0.84, 1.1, 0xc8ff8a, 13], moonwell: () => [0, 2, 0, 0x9fe8ff, 26], rootarch: (s) => [0, s.h * 0.6, 0.6, 0xc8ff9a, 14],
  manor: (s) => [0, 3.2, s.d / 2 + 2.4, 0xffa05a, 40], townhouse: (s) => [s.w * 0.4, 2.3, s.d / 2 + 1, 0xffb05e, 17], blacklamp: (s) => [0, s.h + 0.3, 0.4, 0xffac58, 19], longhall: (s) => [0, 2.2, s.d / 2 + 1.8, 0xff9a4a, 26], hidetent: (s) => [0, 1, s.w / 2 + 0.6, 0xff9a4a, 9],
  whitehouse: (s) => [0, 2.4, s.w / 2 + 1, 0xffe6a0, 15], haloarch: (s) => [0, s.h * 0.72, 0.6, 0xffe08a, 22], starlamp: (s) => [0, s.h + 0.3, 0.3, 0xfff0b8, 15], clayhouse: (s) => [0, 1.9, s.d / 2 + 1, 0xffa860, 14], kiln: (s) => [0, 1.1, s.w / 2 + 0.9, 0xff7a30, 32, 'fire'], glassspire: (s) => [0, s.h * 0.6, 1, new THREE.Color(GLASS[s.seed % 4]).getHex(), 11], glasswall: () => [0, 1.6, 0.9, 0xffc080, 10], emberlamp: (s) => [0, s.h + 0.2, 0.3, 0xff8a3a, 17],
};
export const isHomeKind = (k: HomeStructure['kind']): k is HomeKind => Object.hasOwn(HOME_MAKERS, k);
export type AnyStructure = HomeStructure | Structure;
