import * as THREE from 'three';
import { heightAt, makeRng, STAIR, worldLayout, type Structure } from '@echoes/shared';
import { GeoBuilder } from '../render/GeoBuilder';
import { worldMaterial } from '../render/materials';
import { gap, still } from '../render/scenery';
import type { Paint } from '../render/models';
import { LANDMARKS } from './Landmarks';

const P = { stone: '#979095', stoneDark: '#6b6469', plaster: '#d8c7a6', plaster2: '#c9b0a0', timber: '#4a3029', timberLight: '#7a5238', window: '#ffc35c', iron: '#3a3742', slate: '#4b4f7d', teal: '#2f6670', wine: '#7e3340', plum: '#5a3c6c', gold: '#d9a94a', bone: '#d8cfb8', canvas: '#8c5f4a' };
const ROOFS = [P.slate, P.wine, P.teal, P.plum];

export interface LightSource { x: number; y: number; z: number; color: number; power: number; kind: 'lamp' | 'fire' | 'soul' | 'forge'; indoor?: boolean; /** Colour of its sparks, if not the usual one. */ sparks?: [number, number, number] }
export const lightSources: LightSource[] = [];
/** Tops of the chimneys that smoke. */
export const chimneys: { x: number; y: number; z: number }[] = [];

function lantern(b: GeoBuilder, x: number, y: number, z: number) { b.box(0.05, 0.3, 0.05, P.iron, [x, y + 0.32, z]); b.box(0.24, 0.32, 0.24, '#ffc65c', [x, y, z], undefined, { glow: 1.1 }); b.cone(0.24, 0.2, P.iron, [x, y + 0.24, z], [0, Math.PI / 4, 0], undefined, 4); b.box(0.28, 0.05, 0.28, P.iron, [x, y - 0.18, z]); }

/** Colours for the ready-made buildings, darker and warmer than the originals. */
const paint = (roof: string, plaster = P.plaster): Paint => ({ roof, plaster, stone: '#7f7884', wood: '#8a5c42', timber: '#8a6a4c', window: ['#ffc35c', 0.75] });

/** Half-timbered house, stretched to its plot. The front faces +z. */
function house(b: GeoBuilder, s: Structure, roof: string, kind = s.seed % 2 ? 'house.a' : 'house.b') {
  const { w, d } = s, colors = paint(roof, s.seed % 3 ? P.plaster : P.plaster2);
  if (kind === 'house.a') b.model(kind, colors, [0, -0.15, 0], [0, 0, 0], [w / 0.7, 9.4, d / 0.74]); else b.model(kind, colors, [0, -0.15, 0.3], [0, 0, 0], [w / 0.8, 8.2, d / 0.86]);
  lantern(b, w * 0.3, 2.4, d / 2 + 0.75);
  b.model('barrel', {}, [w * 0.44, 0, d / 2 + 0.9], [0, 1, 0], 0.7);
}

type Maker = (b: GeoBuilder, s: Structure) => void;
export const MAKERS: Record<Structure['kind'], Maker> = {
  ...LANDMARKS,
  house: (b, s) => house(b, s, ROOFS[s.seed % 4]),
  elder: (b, s) => { house(b, s, P.plum, 'house.b'); for (const x of [-1, 1]) { b.cyl(0.09, 0.12, 4, P.timber, [x * 3.2, 2, 4.6], undefined, undefined, 5); b.box(0.8, 1.7, 0.06, '#7b3f93', [x * 3.2, 2.9, 4.6]); b.ball(0.16, P.gold, [x * 3.2, 4.1, 4.6]); } },
  inn: (b, s) => {
    // Two houses grown together, with a hanging sign: a stag
    const { w, d } = s; b.model('house.b', paint(P.wine), [-w * 0.24, -0.15, 0.2], [0, 0, 0], [w * 0.62, 9.6, d / 0.9]); b.model('house.a', paint(P.wine, P.plaster2), [w * 0.27, -0.15, 0], [0, 0, 0], [w * 0.66, 9.2, d / 0.8]);
    b.box(0.16, 0.16, 1.9, P.timber, [-0.4, 4.1, d / 2 + 1]); b.box(0.12, 1.1, 1.3, P.timberLight, [-0.4, 3.3, d / 2 + 1.3]);
    for (const k of [-1, 1]) { b.ring(0.24, 0.05, P.gold, [-0.4 + k * 0.08, 3.45, d / 2 + 1.3], [0, Math.PI / 2, 0]); b.cone(0.16, 0.4, P.gold, [-0.4 + k * 0.08, 3.1, d / 2 + 1.3], [Math.PI, 0, 0]); }
    b.model('keg', {}, [-w / 2 + 0.8, 0, d / 2 + 1.1], [0, 0.4, 0], 0.9); b.model('barrel', {}, [w / 2 - 0.4, 0, d / 2 + 1.2], undefined, 0.8); b.model('crates', {}, [w / 2 + 0.9, 0, d / 2 - 0.6], [0, 0.5, 0], 0.8); lantern(b, 1.25, 2.5, d / 2 + 0.9);
  },
  smithy: (b, s) => { b.model('smithy', { ...paint(P.slate), stone: '#6d6772' }, [0, -0.1, 0], [0, 0, 0], [s.w / 1.24, 8.2, s.d / 1.16]); b.add(new THREE.SphereGeometry(0.75, 9, 6).scale(1, 0.8, 0.5), '#ff7a2a', [2.2, 1.3, 2.4], undefined, { glow: 1.6, smooth: true }); b.model('barrel', {}, [-s.w / 2 + 0.4, 0, s.d / 2 + 0.7], undefined, 0.75); },
  chapel: (b, s) => {
    b.model('chapel', { ...paint(P.slate, '#b3acbd'), wood: '#453443' }, [0, -0.2, 0], [0, 0, 0], [s.w / 0.92, 11.5, s.d / 1.08]);
    lantern(b, -s.w / 2 + 0.6, 2.8, s.d / 2 + 0.7); lantern(b, s.w * 0.1, 2.8, s.d / 2 + 0.9);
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
  well: (b) => { b.model('well', paint(P.teal), [0, 0, 0], [0, 0, 0], 3); },
  stall: (b, s) => { const c = ['#c2483f', '#3f7fa8', '#d08a2e'][s.seed % 3]; b.box(3.2, 0.9, 1.3, P.timberLight, [0, 0.45, 0.2]); for (const x of [-1.5, 1.5]) for (const z of [-0.8, 0.9]) b.box(0.12, 2.5, 0.12, P.timber, [x, 1.25, z]); for (let i = 0; i < 6; i++) b.box(0.58, 0.07, 2.5, i % 2 ? '#e8dcc0' : c, [-1.45 + i * 0.58, 2.62, 0.1], [0.16, 0, 0], { shade: 1 }); for (let i = 0; i < 6; i++) b.taper(0.5, 0.05, 0.56, 0.05, 0.34, i % 2 ? '#e8dcc0' : c, [-1.45 + i * 0.58, 2.24, 1.32]); const rng = makeRng(s.seed); for (let i = 0; i < 9; i++) b.ball(0.15, ['#d8543a', '#e6b13c', '#7fae45', '#8fa9b8'][Math.floor(rng() * 4)], [-1.2 + (i % 5) * 0.6, 1.02, 0 + Math.floor(i / 5) * 0.35], undefined, undefined, 0); },
  cart: (b) => { b.model('cart', paint(P.wine), [0, 0, 0], [0, 0, 0], 2); b.model('haybale', {}, [1.6, 0, 0.4], [0, 0.4, 0], 3); },
  crates: (b) => { b.model('crates', {}, [0, 0, 0], [0, 0, 0], 1); b.model('barrel', {}, [1.35, 0, 0.3], [0, 0, 0], 0.75); },
  gate: (b, s) => {
    for (const x of [-1, 1]) { b.push((x * s.w) / 2, 0, 0); b.model('tower', paint(P.slate), [0, -0.3, 0], [0, 0, 0], [3.4, 5, 3.4]); b.box(1.1, 2.6, 0.08, '#7b3f93', [0, 3, -1.75]); b.add(new THREE.OctahedronGeometry(0.28), P.gold, [0, 3.3, -1.82]); b.pop(); lantern(b, x * 2.7, 3, 0); }
    b.box(s.w - 2, 1.3, 1.8, P.stone, [0, 6.7, 0], undefined, { jitter: 0.12 }); for (let i = 0; i < 5; i++) b.box(0.8, 0.7, 1.8, P.stoneDark, [-2.6 + i * 1.3, 7.6, 0]);
    for (const x of [-1, 1]) b.box(2.4, 0.7, 1.5, P.stoneDark, [x * 2.4, 5.7, 0], [0, 0, x * -0.55]);
  },
  wall: (b, s) => { b.model('wall', { stone: '#8b8490', wood: '#5b4436' }, [0, -0.7, 0], [0, 0, 0], [s.w / 1.95, 3.5, 1.7]); if (s.seed % 3 === 0) b.model('bush2', { leaf: '#4f8448' }, [1, -0.1, 1], [0, s.seed, 0], 1.5, { lite: true }); },
  palisade: (b, s) => { const rng = makeRng(s.seed); for (let i = 0; i < 9; i++) { const h = 3.4 + rng() * 0.9; b.cyl(0.26, 0.3, h, i % 2 ? '#5b4334' : '#6a4d3a', [-2.2 + i * 0.55, h / 2 - 0.6, 0], [0, rng() * 3, (rng() - 0.5) * 0.08], undefined, 5); b.cone(0.27, 0.6, '#4a3529', [-2.2 + i * 0.55, h - 0.32, 0], undefined, undefined, 5); } b.box(5, 0.16, 0.12, P.timber, [0, 1.8, 0.32]); if (s.seed % 4 === 0) { b.ball(0.24, P.bone, [0.4, 3.9, 0.1], [1, 1.1, 1]); } },
  tent: (b, s) => { b.model('tent', { ...paint('#7e2c28'), plaster: P.canvas, timber: P.canvas }, [0, -0.05, 0], [0, 0, 0], [s.w / 1.35, s.h / 0.85, s.w / 1.3]); },
  campfire: (b) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; b.ball(0.24, P.stoneDark, [Math.sin(a) * 0.85, 0.1, Math.cos(a) * 0.85], undefined, undefined, 0); } for (let i = 0; i < 4; i++) b.cyl(0.09, 0.11, 1.3, P.timber, [0, 0.35, 0], [0.9, i * 1.57, 0], undefined, 5); b.cone(0.42, 1.1, '#ff8a2a', [0, 0.65, 0], undefined, { glow: 1.6 }, 6); b.cone(0.24, 0.8, '#ffd45a', [0.05, 0.6, 0.05], undefined, { glow: 1.8 }, 5); for (const a of [0.6, 2.8, 4.6]) b.cyl(0.28, 0.28, 1.8, P.timberLight, [Math.sin(a) * 2.6, 0.25, Math.cos(a) * 2.6], [0, a, Math.PI / 2], undefined, 7); },
  watchtower: (b) => { for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) b.box(0.28, 7, 0.28, P.timber, [x, 3.3, z]); for (const y of [1.6, 3.8]) for (const r of [0, Math.PI / 2]) { b.push(0, y, 0, r); b.box(0.14, 3.3, 0.12, P.timberLight, [0, 0, 1.35], [0, 0, 0.9]); b.box(0.14, 3.3, 0.12, P.timberLight, [0, 0, -1.35], [0, 0, -0.9]); b.pop(); } b.box(3.6, 0.22, 3.6, P.timberLight, [0, 5.6, 0]); for (const r of [0, 1, 2, 3]) { b.push(0, 0, 0, (r * Math.PI) / 2); b.box(3.6, 0.9, 0.12, P.timber, [0, 6.1, 1.72]); b.pop(); } b.cone(3.1, 2.6, P.wine, [0, 8.2, 0], [0, Math.PI / 4, 0], { shade: 0.6 }, 4); lantern(b, 0, 6.6, 0); },
  column: (b, s) => { const c = '#b7b0a4'; if (s.h > 4.5) { b.model('pillar', { stone: c }, [0, -0.1, 0], [0, 0, 0], [1.5, s.h / 4.2, 1.5]); b.ring(0.72, 0.06, '#5fe0c0', [0, s.h * 0.55, 0], [Math.PI / 2, 0, 0], { glow: 0.8 }); return; } b.box(1.7, 0.4, 1.7, P.stoneDark, [0, 0.1, 0]); b.cyl(0.55, 0.65, s.h, c, [0, s.h / 2, 0], undefined, { jitter: 0.1 }, 9); b.cyl(0.5, 0.55, 1.6, c, [1.3, 0.5, 0.9], [1.4, 0.6, 0], undefined, 9); b.rock(1.2, '#4f8448', [0, s.h, 0], s.seed, undefined, { surface: 'grass' }); },
  arch: (b, s) => { b.model('arch', { stone: '#a49d9e' }, [0, -0.3, 0], [0, 0, 0], [s.w / 3.7, s.h / 4.2, 1.9]); b.add(new THREE.OctahedronGeometry(0.35), '#5fffd0', [0, s.h + 0.6, 0], undefined, { glow: 1.4 }); },
  grave: (b, s) => { const n = ['grave.cross', 'grave.stone', 'grave.a', 'grave.b'][s.seed % 4], k = s.h * (n === 'grave.stone' ? 0.8 : n === 'grave.cross' ? 1.1 : 0.62); b.model(n, { stone: s.seed % 3 ? '#8d8a9a' : '#777386', wood: '#5c4a48' }, [0, -0.06, 0], [0.05 * ((s.seed % 3) - 1), 0, 0.04 * ((s.seed % 5) - 2)], k); if (s.seed % 5 === 0) { b.model('candles', {}, [0.5, 0, 0.45], undefined, 0.5); b.cone(0.05, 0.14, '#ffc65c', [0.5, 0.42, 0.45], undefined, { glow: 1.6 }, 4); } if (s.seed % 7 === 0) b.model('skull', {}, [-0.5, 0, 0.6], [0, s.seed, 0.3], 0.35); },
  mausoleum: (b, s) => { b.model('crypt', { stone: '#827d95', roof: '#54496e' }, [0, -0.1, 0], [0, 0, 0], [s.w / 5.2, 0.82, s.d / 7]); b.add(new THREE.OctahedronGeometry(0.24), '#59ffd0', [0, 3.9, s.d / 2 + 0.5], undefined, { glow: 1.4 }); },
  shrine: (b) => { b.model('shrine', { stone: '#8f8aa2' }, [0, 0, 0], [0, 0, 0], [1.6, 1.5, 1.6]); b.add(new THREE.OctahedronGeometry(0.26).scale(0.8, 1.6, 0.8), '#7fd8ff', [0, 3.05, 0], undefined, { glow: 1.3 }); for (const [x, z] of [[-0.75, 0.75], [0.8, 0.6]]) { b.model('candles', {}, [x, 0, z], undefined, 0.6); b.cone(0.05, 0.16, '#ffd070', [x, 0.52, z], undefined, { glow: 1.7 }, 4); } },
  lamp: (b) => { b.model('lamp', { flame: ['#ffb84a', 1.4], wood: '#4a3a34', timber: '#6b5346' }, [0, -0.1, 0], [0, Math.PI / 2, 0], 1.05); },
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

/** The way down to the Restless Deep: a door frame that stands alone among the graves, with steps going down inside it. */
function stair(b: GeoBuilder) {
  b.box(5.2, 0.5, 2.6, P.stoneDark, [0, -0.1, 0.1]); for (const s of [-1, 1]) { b.model('pillar', { stone: P.stone }, [s * 1.9, 0, 0], [0, 0, 0], [1, 0.86, 1]); b.model('candles', {}, [s * 1.5, 0.15, 1], [0, s, 0], 0.7); b.cone(0.06, 0.2, '#c8a0ff', [s * 1.5, 0.78, 1], undefined, { glow: 1.8 }, 4); }
  b.box(5.2, 0.7, 1.2, P.stone, [0, 4.1, 0]); b.box(4.2, 0.45, 1.05, P.stoneDark, [0, 4.65, 0], [0, 0, 0.03]); b.model('skull', {}, [0, 4.05, 0.62], [0, 0, 0], 0.8);
  // The dark inside, and the steps that catch a light from below
  b.box(3.1, 3.7, 0.2, '#07050d', [0, 1.95, -0.3]); for (let i = 0; i < 5; i++) b.box(2.7 - i * 0.36, 0.09 - i * 0.008, 0.06, '#9a6cff', [0, 0.36 + i * 0.36, -0.17], undefined, { glow: 1.5 - i * 0.26 }); for (const s of [-1, 1]) b.box(0.09, 3.6, 0.08, '#9a6cff', [s * 1.42, 1.95, -0.14], undefined, { glow: 0.9 });
  for (const [x, z, r] of [[-3.1, 0.9, 0.3], [3.2, 0.6, -0.4]]) b.model('grave.stone', {}, [x, -0.15, z], [0.08, r, r * 0.3], 0.75);
}

const TILE = 40;
/** Every structure, merged into one mesh per square. Squares further away are drawn from simpler shapes, and those past the fog not at all. */
export class Structures {
  readonly group = new THREE.Group(); private tiles: { mesh: THREE.Mesh; full: THREE.BufferGeometry; far: THREE.BufferGeometry | null }[] = [];
  constructor() { for (const g of merge()) { const mesh = new THREE.Mesh(g, worldMaterial); mesh.castShadow = mesh.receiveShadow = true; g.computeBoundingSphere(); this.group.add(mesh); this.tiles.push({ mesh, full: g, far: null }); } still(this.group); }
  get shapes() { return this.tiles.map((t) => t.full); }
  /** Makes the simpler shapes. The Lowest preset has its own and never needs these. */
  prepare() { for (const t of this.tiles) if (!t.far) { t.far = GeoBuilder.distant(t.full, 0.3); t.far.boundingSphere = t.full.boundingSphere; } }
  update(cam: THREE.Vector3, far: number) { const near = Math.max(40, far * 0.3); for (const t of this.tiles) { const d = gap(t.mesh, cam); t.mesh.visible = d < far; /* A few metres between the two limits keep a house from flickering. */ t.mesh.geometry = t.far && d > (t.mesh.geometry === t.far ? near - 3 : near) ? t.far : t.full; } }
}
/** Lights and chimneys of one building. */
export function shine(s: Structure) {
  const at = (lx: number, ly: number, lz: number) => ({ x: s.x + Math.cos(s.rot) * lx + Math.sin(s.rot) * lz, y: s.y + ly, z: s.z - Math.sin(s.rot) * lx + Math.cos(s.rot) * lz });
  if (s.kind === 'elder' || (s.kind === 'house' && s.seed % 2 === 0)) chimneys.push(at(s.w * 0.176, 10.5, 0.3 - s.d * 0.488)); else if (s.kind === 'house') chimneys.push(at(0, 8.75, -s.d * 0.473)); else if (s.kind === 'inn') chimneys.push(at(s.w * 0.27, 8.6, -s.d * 0.437));
  if (s.kind === 'lamp') lightSources.push({ ...at(1.05, 2.1, 0), color: 0xffb25e, power: 16, kind: 'lamp' });
  if (s.kind === 'campfire') lightSources.push({ ...at(0, 1.2, 0), color: 0xff7a30, power: 42, kind: 'fire' });
  if (s.kind === 'smithy') lightSources.push({ ...at(2.2, 1.7, 4.6), color: 0xff7a30, power: 34, kind: 'forge' });
  if (s.kind === 'statue') lightSources.push({ ...at(0, 5.9, 0.9), color: 0x66ffe0, power: 26, kind: 'lamp' });
  if (s.kind === 'cryptgate') for (const x of [-4.2, 4.2]) lightSources.push({ ...at(x, 2.8, 3.1), color: 0x3dffd0, power: 30, kind: 'soul' });
  if (s.kind === 'shrine') lightSources.push({ ...at(0, 1.6, 0.8), color: 0x7fd0ff, power: 14, kind: 'lamp' });
  if (s.kind === 'heartwood') lightSources.push({ ...at(0, 1.8, 4.2), color: 0xffb950, power: 34, kind: 'lamp' });
  if (s.kind === 'meteor') lightSources.push({ ...at(0, 4, 0), color: 0xa080ff, power: 44, kind: 'lamp' });
  if (s.kind === 'shack') lightSources.push({ ...at(1.6, 2.5, 3.2), color: 0x66ff90, power: 26, kind: 'lamp' });
  if (s.kind === 'rosewall') lightSources.push({ ...at(0, 5, 5), color: 0xc09aff, power: 34, kind: 'lamp' });
  if (s.kind === 'shutgate') for (const x of [-4, 4]) lightSources.push({ ...at(x, 3, 5), color: 0xff8a40, power: 30, kind: 'lamp' });
  if (s.kind === 'waystone') lightSources.push({ ...at(0, 2, 0.9), color: 0x7fd8ff, power: 12, kind: 'lamp' });
  if (s.kind === 'house' || s.kind === 'inn' || s.kind === 'elder') lightSources.push({ ...at(s.kind === 'inn' ? 1.25 : s.w * 0.3, 2.4, s.d / 2 + 1.1), color: 0xffb25e, power: 14, kind: 'lamp' });
}
function merge(): THREE.BufferGeometry[] {
  const tiles = new Map<string, GeoBuilder>(), square = (x: number, z: number) => { const id = `${Math.floor((x + TILE / 2) / TILE)}:${Math.floor(z / TILE)}`; let b = tiles.get(id); if (!b) tiles.set(id, (b = new GeoBuilder())); return b; };
  lightSources.length = chimneys.length = 0;
  for (const s of worldLayout().structures) {
    const b = square(s.x, s.z); b.push(s.x, s.y, s.z, s.rot); MAKERS[s.kind](b, s); b.pop();
    shine(s);
  }
  { const b = square(STAIR.x, STAIR.z), y = heightAt(STAIR.x, STAIR.z); b.push(STAIR.x, y, STAIR.z, STAIR.rot); stair(b); b.pop(); lightSources.push({ x: STAIR.x + Math.sin(STAIR.rot) * 1.6, y: y + 2, z: STAIR.z + Math.cos(STAIR.rot) * 1.6, color: 0xa078ff, power: 26, kind: 'lamp' }); }
  return [...tiles.values()].map((b) => b.build());
}
