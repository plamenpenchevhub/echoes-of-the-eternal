import * as THREE from 'three';
import { KEEP_STAIR, makeRng, type LandmarkKind, type Structure } from '@echoes/shared';
import { boulder, GeoBuilder } from '../render/GeoBuilder';

const C = { stone: '#8d8794', dark: '#625d6b', pale: '#b5aea6', timber: '#4a3429', plank: '#7a5a42', char: '#2b2427', bone: '#d9d0ba', boneDark: '#a99f8a', moss: '#4f7a44', gold: '#d9a94a', star: '#b48cff', bark: '#5d4a3f', iron: '#3a3742' };
const TAU = Math.PI * 2;
type Maker = (b: GeoBuilder, s: Structure) => void;

/** A stone block wall from -w/2 to w/2 whose top is broken. `holes` keeps gothic windows open. */
function brokenWall(b: GeoBuilder, w: number, h: number, d: number, seed: number, color: string, holes = false) {
  const rng = makeRng(seed), n = Math.max(3, Math.round(w / 1.5)), bw = w / n;
  for (let i = 0; i < n; i++) {
    const edge = i === 0 || i === n - 1, top = h * (edge ? 0.7 + rng() * 0.3 : 0.78 + rng() * 0.28), x = -w / 2 + (i + 0.5) * bw, open = holes && !edge && i % 2 === 1 && h > 6;
    if (open) { b.box(bw + 0.02, 2.2, d, color, [x, 0.9, 0], undefined, { jitter: 0.12 }); if (top > 7.4) b.box(bw + 0.02, top - 7, d, color, [x, 7 + (top - 7) / 2, 0], undefined, { jitter: 0.12 }); b.box(bw * 0.12, 5, d * 0.4, C.dark, [x, 4.5, 0]); b.box(bw, 0.18, d + 0.3, C.dark, [x, 2.05, 0]); }
    else b.box(bw + 0.02, top + 0.8, d, color, [x, top / 2 - 0.4, 0], undefined, { jitter: 0.12 });
    b.box(bw * (0.5 + rng() * 0.4), 0.55, d * 0.96, C.dark, [x + (rng() - 0.5) * 0.4, top + 0.2, 0], [0, (rng() - 0.5) * 0.2, 0]);
  }
  for (let y = 1.2; y < h * 0.7; y += 1.9) b.box(w * 0.98, 0.14, d + 0.1, C.dark, [0, y, 0]);
  for (let i = 0; i < 4; i++) b.rock(0.6 + rng() * 0.8, i % 2 ? color : C.dark, [(rng() - 0.5) * w, 0.1, d / 2 + 0.3 + rng() * 1.4], seed + i);
}
/** The pointed end of a roof, standing on a wall. */
function gable(b: GeoBuilder, w: number, h: number, d: number, color: string, y: number) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]); b.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), color, [0, y, 0], undefined, { shade: 0.75 });
  const l = Math.hypot(w / 2, h), a = Math.atan2(h, w / 2); for (const x of [-1, 1]) b.box(l, 0.4, d + 0.4, C.dark, [x * w / 4, y + h / 2, 0], [0, 0, -x * a]); b.cone(0.45, 2, C.dark, [0, y + h + 0.9, 0], undefined, undefined, 4);
}
/** A root or bough through a line of points, thinner towards its end. */
function limb(b: GeoBuilder, pts: [number, number, number][], r0: number, r1: number, color: string) {
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), e = new THREE.Euler(), n = pts.length - 1;
  for (let i = 0; i < n; i++) { const a = new THREE.Vector3(...pts[i]), c = new THREE.Vector3(...pts[i + 1]), l = a.distanceTo(c), ra = r0 + (r1 - r0) * (i / n), rb = r0 + (r1 - r0) * ((i + 1) / n), m = a.clone().add(c).multiplyScalar(0.5); e.setFromQuaternion(q.setFromUnitVectors(up, c.sub(a).normalize())); b.cyl(rb, ra, l * 1.08, color, [m.x, m.y, m.z], [e.x, e.y, e.z], { surface: 'bark' }, 7); }
}
/** A robed stone figure of any size, facing +z. */
function robed(b: GeoBuilder, h: number, color: string, eyes?: string) {
  const k = h / 10;
  b.taper(3.4 * k, 2.6 * k, 2.2 * k, 1.7 * k, 6.4 * k, color, [0, 3.2 * k, 0]); b.taper(2.2 * k, 1.7 * k, 3 * k, 1.6 * k, 2 * k, color, [0, 7.3 * k, 0]);
  for (let i = -2; i <= 2; i++) b.box(0.18 * k, 5.8 * k, 0.2 * k, C.dark, [i * 0.55 * k, 3 * k, 1.12 * k], [-0.07, 0, 0]);
  b.ball(0.85 * k, C.dark, [0, 9.1 * k, 0.12 * k], [0.8, 1.05, 0.85]); b.cone(1.15 * k, 2.3 * k, color, [0, 9.4 * k, -0.2 * k], [-0.18, 0, 0], undefined, 7);
  for (const x of [-1, 1]) { b.taper(0.95 * k, 0.95 * k, 0.75 * k, 0.75 * k, 3 * k, color, [x * 1.5 * k, 6.7 * k, 0.55 * k], [0.55, 0, -x * 0.18]); if (eyes) b.ball(0.12 * k, eyes, [x * 0.26 * k, 9.2 * k, 0.86 * k], [1.4, 0.7, 0.6], { glow: 1.8 }, 0); }
}

/** The trunk of the Heartwood tree, ridged and twisted. */
function oldTrunk() {
  const g = new THREE.CylinderGeometry(1.15, 2.9, 10.5, 40, 14), a = g.getAttribute('position'); for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), t = Math.atan2(z, x) + y * 0.12, foot = Math.max(0, -y / 5.25), k = 1 + Math.sin(t * 5) * (0.05 + foot * 0.12) + Math.sin(t * 9 + 1) * 0.035 + Math.sin(y * 1.3) * 0.03; a.setX(i, x * k); a.setZ(i, z * k); }
  g.computeVertexNormals(); return g;
}

/** The far places. Local +z is the front. Moving parts are in `Wilds.ts`. */
export const LANDMARKS: Record<LandmarkKind, Maker> = {
  windmill: (b) => {
    b.cyl(2, 2.8, 7.4, '#9d9388', [0, 3.5, 0], undefined, { jitter: 0.1 }, 10); b.cyl(2.95, 3, 0.7, C.dark, [0, 0.2, 0], undefined, undefined, 10); b.cyl(2.35, 2.35, 0.3, C.timber, [0, 7.2, 0], undefined, undefined, 10);
    b.cone(2.7, 3, '#5a3a3c', [0, 8.8, 0], undefined, { shade: 0.55 }, 10); b.box(0.5, 0.5, 3.4, C.timber, [0, 8, 1.2]);
    b.arch(1.3, 2.3, C.char, [0, 0, 2.62], [-0.1, 0, 0], undefined, 0.12); b.box(1.6, 0.18, 0.3, C.timber, [0, 2.35, 2.55]);
    for (const [a, y] of [[0.9, 3], [-1.2, 4.6], [2.6, 3.8]]) b.box(0.6, 0.9, 0.2, '#e0b060', [Math.sin(a) * 2.36, y, Math.cos(a) * 2.36], [0, a, 0], { glow: 0.35 });
    b.model('barrel', {}, [2.6, 0, 2], undefined, 0.8); b.model('crates', {}, [-2.6, 0, 1.9], [0, 0.6, 0], 0.8);
  },
  ruin: (b, s) => {
    const { w, d, h } = s; for (const [x, z, r, l, k] of [[-w / 2, 0, Math.PI / 2, d, 1], [0, -d / 2, 0, w, 0.85], [w / 2, -d / 4, Math.PI / 2, d / 2, 0.5]] as const) { b.push(x, 0, z, r); brokenWall(b, l, h * k, 0.5, s.seed + l, '#8a7a6c'); b.pop(); }
    for (let i = 0; i < 5; i++) b.cyl(0.13, 0.16, 5 - i * 0.4, C.char, [-w / 2 + 1 + i * 1.6, 2 + (i % 2), -d / 4 + 0.6], [0.7 + (i % 3) * 0.25, i * 0.2, 0.2], undefined, 5);
    b.box(1.9, 0.12, 1, C.plank, [-1.4, 0.85, -0.6]); for (const x of [-2.2, -0.6]) b.box(0.12, 0.85, 0.8, C.timber, [x, 0.42, -0.6]); for (let i = 0; i < 3; i++) b.cyl(0.17, 0.1, 0.09, C.pale, [-2 + i * 0.6, 0.96, -0.6 + (i % 2) * 0.25]);
    b.box(1.3, 4.6, 1.3, C.dark, [w / 2 - 0.7, 2.2, -d / 2 + 0.7], undefined, { jitter: 0.14 });
  },
  fence: (b, s) => { const r = makeRng(s.seed); for (let i = 0; i < 4; i++) b.box(0.16, 1.4, 0.16, C.timber, [-1.9 + i * 1.27, 0.5, 0], [(r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25]); for (const y of [0.5, 0.95]) if (r() < 0.85) b.box(4, 0.12, 0.08, C.plank, [0, y, 0.1], [0, 0, (r() - 0.5) * 0.12]); },
  crops: (b, s) => { b.box(s.d, 0.2, s.w * 0.8, '#54402f', [0, -0.02, 0]); const r = makeRng(s.seed); for (let i = 0; i < 13; i++) { const h = 0.7 + r() * 0.7; b.cone(0.09, h, i % 3 ? '#a08a4c' : '#7d6c42', [(i / 12 - 0.5) * s.d * 0.95, h / 2, (r() - 0.5) * 0.4], [(r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7], undefined, 4); } },
  scarecrow: (b) => { b.box(0.13, 2.4, 0.13, C.timber, [0, 1.1, 0]); b.box(1.9, 0.11, 0.11, C.timber, [0, 1.65, 0], [0, 0, 0.06]); b.taper(0.7, 0.35, 0.95, 0.35, 1.1, '#5a4a6a', [0, 1.25, 0]); for (const x of [-1, 1]) b.taper(0.3, 0.1, 0.36, 0.14, 0.7, '#4c3f5a', [x * 0.75, 1.42, 0], [0, 0, x * 0.2]); b.ball(0.27, '#c9b07a', [0, 2.12, 0.03]); for (const x of [-1, 1]) b.ball(0.05, '#ff9a3a', [x * 0.1, 2.16, 0.28], undefined, { glow: 1.2 }, 0); b.cone(0.5, 0.1, '#3a2f2a', [0, 2.33, 0], undefined, undefined, 8); b.cone(0.26, 0.6, '#3a2f2a', [0, 2.6, 0], [0.2, 0, 0.15], undefined, 6); },
  hay: (b) => { b.model('haybale', {}, [0, 0, 0], undefined, 4.6); },
  keepwall: (b, s) => { brokenWall(b, s.w, s.h, s.d, s.seed, '#76717f'); if (s.h > 4.8) b.model('banner', { cloth: '#7e2c28' }, [0, s.h * 0.35, s.d / 2 + 0.12], undefined, 1.4); },
  keeptower: (b, s) => {
    const { steps, rise, run, half } = KEEP_STAIR, stone = '#7d7786';
    b.box(s.w, s.h + 1, s.d, stone, [0, s.h / 2 - 0.5, 0], undefined, { jitter: 0.12, shade: 0.55 }); for (let y = 1; y < s.h; y += 1.5) b.box(s.w + 0.14, 0.16, s.d + 0.14, C.dark, [0, y, 0]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(1, s.h + 1.6, 1, C.dark, [x * (s.w / 2 - 0.2), s.h / 2 - 0.3, z * (s.d / 2 - 0.2)]);
    for (let i = 0; i < steps; i++) { const h = (i + 1) * rise, z = s.d / 2 + (steps - i - 0.5) * run; b.box(half * 2, h + 0.6, run + 0.02, i % 2 ? stone : '#87818f', [0, h / 2 - 0.3, z], undefined, { shade: 0.6 }); }
    for (let i = 0; i < 4; i++) for (const [x, z] of [[-s.w / 2 + 0.6 + i * 1.6, -s.d / 2 + 0.2], [-s.w / 2 + 0.2, -s.d / 2 + 0.6 + i * 1.6], [s.w / 2 - 0.2, -s.d / 2 + 0.6 + i * 1.6]]) b.box(0.9, 0.9 + (i % 2) * 0.25, 0.4, stone, [x, s.h + 0.45, z], [0, Math.abs(x) > s.w / 2 - 0.4 ? Math.PI / 2 : 0, 0]);
    b.cyl(0.08, 0.1, 6, C.timber, [-s.w / 2 + 0.7, s.h + 3, -s.d / 2 + 0.7], [0, 0, 0.05], undefined, 5); b.box(1.8, 1.1, 0.05, '#8a2a2a', [-s.w / 2 + 1.5, s.h + 5.2, -s.d / 2 + 0.7], [0, 0.2, -0.06]);
    b.box(1.4, 0.1, 0.8, C.plank, [1.2, s.h + 0.75, -1.4], [0, 0.3, 0]); b.box(0.9, 0.7, 0.5, C.timber, [1.2, s.h + 0.35, -1.4], [0, 0.3, 0]); b.model('candles', {}, [1.4, s.h + 0.8, -1.4], undefined, 0.5);
  },
  choirwall: (b, s) => { brokenWall(b, s.w, s.h, s.d, s.seed, '#918b9c', true); for (const x of [-1, 1]) { b.taper(1, 1.7, 0.8, 0.7, s.h * 0.72, C.dark, [x * s.w * 0.5, s.h * 0.36, -s.d / 2 - 0.5]); b.cone(0.5, 1.7, C.dark, [x * s.w * 0.5, s.h * 0.72 + 0.8, -s.d / 2 - 0.3], undefined, undefined, 4); } },
  choirfront: (b, s) => {
    const c = '#918b9c', side = s.w / 2 - 2.8; for (const x of [-1, 1]) { b.push(x * (2.8 + side / 2), 0, 0); brokenWall(b, side, x < 0 ? s.h : s.h * 0.62, s.d, s.seed + x, c, false); b.arch(1.7, 6, '#2a2433', [0, 2.6, s.d / 2 + 0.02]); b.arch(1.3, 5.2, '#4b5b9c', [0, 2.9, s.d / 2 + 0.06], undefined, { glow: 0.35 }); b.pop(); b.taper(2, 2.2, 1.3, 1.3, s.h * (x < 0 ? 1.1 : 0.72), C.dark, [x * (s.w / 2), s.h * (x < 0 ? 0.52 : 0.34), 0]); }
    b.cone(1.1, 5, C.dark, [-s.w / 2, s.h * 1.07 + 2.4, 0], undefined, undefined, 4);
    // Pointed doorway
    for (let i = 0; i < 9; i++) { const t = i / 8, a = t * Math.PI, y = 5 + Math.sin(a) * 3.4 + (0.5 - Math.abs(t - 0.5)) * 1.2; b.box(1.35, 1, s.d + 0.7, i % 2 ? C.dark : c, [Math.cos(a) * 3.3, y, 0], [0, 0, a + Math.PI / 2]); } for (const x of [-1, 1]) b.box(0.8, 5.4, s.d + 0.7, C.dark, [x * 3.3, 2.6, 0]);
    b.box(5.8, 2.4, s.d, c, [0, 10.4, 0], undefined, { jitter: 0.1 }); b.ring(0.8, 0.16, C.gold, [0, 10.4, s.d / 2 + 0.1], undefined, undefined, 12);
  },
  rosewall: (b, s) => {
    const c = '#918b9c', R = 3.6, y = 8.4; for (const x of [-1, 1]) { b.box(s.w / 2 - R, s.h - 1, s.d, c, [x * (R + (s.w / 2 - R) / 2), s.h / 2 - 0.9, 0], undefined, { jitter: 0.1, shade: 0.55 }); b.taper(1.8, 2, 1.1, 1.1, s.h + 2, C.dark, [x * s.w * 0.5, s.h / 2, 0]); b.cone(1, 4.4, C.dark, [x * s.w * 0.5, s.h + 3, 0], undefined, undefined, 4); }
    b.box(R * 2, y - R + 0.4, s.d + 0.06, c, [0, (y - R) / 2 - 0.2, 0], undefined, { jitter: 0.1, shade: 0.55 }); b.box(R * 2, s.h - y - R + 1.4, s.d + 0.06, c, [0, (s.h + y + R) / 2 + 0.4, 0]); gable(b, s.w - 1, 5.6, s.d, c, s.h - 1.45);
    // The rose: glass still in some of its petals, and the evening behind it
    b.ring(R, 0.4, C.dark, [0, y, 0.2], undefined, undefined, 20); b.ring(R * 0.34, 0.2, C.dark, [0, y, 0.2], undefined, undefined, 12); b.ball(R * 0.3, '#ffd98a', [0, y, 0.1], [1, 1, 0.15], { glow: 1.1 });
    for (const [x, k] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) b.box(1.7, 1.7, s.d - 0.06, c, [x * R * 0.92, y + k * R * 0.92, 0], [0, 0, 0.78]);
    const glass = ['#7a4fd0', '#c2406a', '#3f7fd0', '#d08a3a']; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, m = a + TAU / 24; b.box(0.14, R * 0.7, 0.3, C.dark, [Math.sin(a) * R * 0.66, y + Math.cos(a) * R * 0.66, 0.2], [0, 0, -a]); if (i % 5 !== 2) b.ball(0.62, glass[i % 4], [Math.sin(m) * R * 0.68, y + Math.cos(m) * R * 0.68, 0.1], [0.95, 1.6, 0.12], { glow: 0.95 }, 1, [0, 0, -m]); }
    // What is left of the organ
    for (let i = 0; i < 11; i++) { const h = 2.4 + Math.abs(i - 5) * 0.42 - (i === 3 || i === 8 ? 1.3 : 0); b.cyl(0.24, 0.24, h, i % 2 ? '#8f8a78' : '#a59f88', [-3 + i * 0.6, 1.2 + h / 2, s.d / 2 + 0.6], [0, 0, i === 8 ? 0.2 : 0], undefined, 7); } b.box(7.4, 1.5, 1.6, C.timber, [0, 0.6, s.d / 2 + 0.8]); b.box(3, 0.16, 0.6, C.bone, [0, 1.4, s.d / 2 + 1.7]);
  },
  mourner: (b, s) => { b.box(0.9, 0.25, 1.1, C.dark, [0, 0.05, 0]); b.push(0, 0.1, 0, 0, 1, s.seed % 5 === 0 ? 0.35 : 0.08); b.taper(0.75, 0.95, 0.5, 0.42, 0.9, '#8a8599', [0, 0.45, 0]); b.ball(0.2, '#a09bb0', [0, 1.14, 0.1]); b.cone(0.3, 0.55, '#8a8599', [0, 1.18, -0.02], [-0.3, 0, 0], undefined, 6); for (const x of [-1, 1]) b.box(0.14, 0.14, 0.55, '#8a8599', [x * 0.13, 0.78, 0.4], [-0.35, -x * 0.25, 0]); if (s.seed % 3 === 0) b.cone(0.06, 0.18, '#7fd8ff', [0, 0.95, 0.66], undefined, { glow: 1.5 }, 4); b.pop(); },
  rib: (b, s) => {
    // A curved bone that rises outwards and bends in over the path
    const n = 9, R = s.h * 0.66, broken = s.seed % 5 === 0 ? 5 : n; let px = 0, py = -0.8; const at = (t: number): [number, number] => [Math.sin(t * Math.PI * 0.86) * R * 0.32 - t * t * 8.2, -0.8 + s.h * Math.sin(t * Math.PI * 0.5)];
    for (let i = 1; i <= broken; i++) { const [x, y] = at(i / n), len = Math.hypot(x - px, y - py), r = 0.6 - i * 0.045; b.push((x + px) / 2, 0, 0); b.cyl(r - 0.04, r, len * 1.1, i % 3 ? C.bone : C.boneDark, [0, (y + py) / 2, 0], [0, 0, -Math.atan2(x - px, y - py)], undefined, 7); b.pop(); [px, py] = [x, y]; }
    b.ball(1, C.boneDark, [0, -0.1, 0], [1, 0.5, 1], undefined, 0); b.ball(0.5, C.moss, [0.2, 0.2, 0.5], [1.4, 0.4, 1], undefined, 0);
  },
  bigskull: (b) => { b.model('skull', {}, [0, -0.7, 0], [0.12, 0, 0.05], 7); for (const x of [-1, 1]) { b.cone(0.45, 3.4, C.bone, [x * 1.6, 0.3, 3.4], [2.7, 0, x * 0.2], undefined, 6); for (let i = 0; i < 4; i++) b.cyl(0.42 - i * 0.09, 0.52 - i * 0.09, 1.7, C.boneDark, [x * (2.9 + i * 0.95), 4.4 + i * 0.75, -0.4 - i * 0.3], [0, 0, -x * (1.25 - i * 0.25)], undefined, 6); } for (let i = 0; i < 6; i++) b.ball(0.6, C.boneDark, [0, 0.2, -4 - i * 1.3], [1.3, 1, 0.8], undefined, 0); },
  heartwood: (b, s) => {
    b.model('tree.oak2', { leaf: '#d8952f', bark: C.bark }, [0, 2.4, 0], [0, 0, 0], [4.6, 4.2, 4.6], { lite: true }); b.model('tree.oak2', { leaf: '#b9612c', bark: C.bark }, [0.6, 5.5, -0.8], [0, 2.1, 0], [3.4, 3.9, 3.4], { lite: true });
    b.add(oldTrunk(), C.bark, [0, 4.6, 0], undefined, { smooth: true, shade: 0.6, surface: 'bark' });
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.5; limb(b, [[0, 8, 0], [Math.sin(a) * 1.9, 10.4, Math.cos(a) * 1.9], [Math.sin(a) * 4.4, 12.4 + (i % 2), Math.cos(a) * 4.4]], 0.8, 0.3, C.bark); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.35, l = 1 + (i % 3) * 0.22, w = ((i * 5) % 7) / 7 - 0.5; b.push(0, 0, 0, a); limb(b, [[0, 2.6, 1.7], [w * 0.4, 1.1, 3], [w, 0.35, 4.2 * l], [w * 2.6, 0.1, 5.6 * l], [w * 4, -0.5, 7 * l]], 1.05, 0.16, i % 2 ? C.bark : '#6a5548'); b.ball(0.5, C.moss, [w * 0.3, 1.9, 2.75], [1.1, 0.4, 1.5], undefined, 0); b.pop(); }
    b.arch(2, 3.4, '#140f12', [0, 0.1, 2.72], [-0.13, 0, 0], undefined, 0.2); b.arch(1.3, 2.4, '#ffbf5a', [0, 0.1, 2.9], [-0.13, 0, 0], { glow: 0.8 }, 0.05);
    for (let i = 0; i < 7; i++) { const a = 0.8 + i * 0.74, y = 2.6 + (i % 4) * 1.15, r = 2.95 - y * 0.12; b.push(Math.sin(a) * r, y, Math.cos(a) * r, a); b.box(0.1, 0.9, 0.12, '#ffcf6a', [0, 0, 0], undefined, { glow: 1.3 }); b.box(0.09, 0.5, 0.12, '#ffcf6a', [0.17, 0.18, 0], [0, 0, i % 2 ? 0.8 : -0.8], { glow: 1.3 }); b.pop(); }
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 3.8 + (i % 4) * 1.5, y = 6.8 + (i % 3) * 1.3; b.box(0.03, 3.6, 0.03, C.timber, [Math.sin(a) * r, y + 2, Math.cos(a) * r]); b.add(new THREE.OctahedronGeometry(0.2).scale(1, 1.5, 1), i % 2 ? '#ffd070' : '#8affc8', [Math.sin(a) * r, y, Math.cos(a) * r], undefined, { glow: 1.6 }); }
    void s;
  },
  menhir: (b, s) => { const l = ((s.seed % 7) / 7 - 0.5) * 0.24; b.push(0, 0, 0, 0, 1, l * 0.6, l); b.taper(s.w, s.d, s.w * 0.66, s.d * 0.7, s.h + 0.4, '#837e8e', [0, s.h / 2 - 0.2, 0], undefined, { jitter: 0.1 }); b.ball(0.4, C.moss, [s.w * 0.3, 0.1, s.d * 0.5], [1.2, 0.5, 1], undefined, 0); if (s.seed % 2) { b.ring(0.24, 0.035, '#8fd8ff', [0, s.h * 0.6, s.d * 0.43], [-0.05, 0, 0], { glow: 0.8 }, 10); b.box(0.05, 0.5, 0.05, '#8fd8ff', [0, s.h * 0.36, s.d * 0.46], undefined, { glow: 0.8 }); } b.pop(); },
  meteor: (b) => { b.rock(5, '#3a3448', [0, 0.9, 0], 4, [0.4, 0.3, 0.2]); for (let i = 0; i < 9; i++) { const a = i * 0.72, y = 0.5 + (i % 4) * 0.75; b.box(0.13, 1.5, 0.13, C.star, [Math.sin(a) * 2.35 * Math.cos((y - 0.9) * 0.36), y, Math.cos(a) * 2.35 * Math.cos((y - 0.9) * 0.36)], [0.3 + (i % 3) * 0.4, a, (i % 2 ? 1 : -1) * 0.7], { glow: 1.8 }); } b.add(new THREE.OctahedronGeometry(0.75).scale(0.7, 2.6, 0.7), '#d6c2ff', [0.3, 3.7, 0], [0.1, 0, -0.15], { glow: 1.4 }); b.cyl(4.6, 5, 0.12, '#3a3244', [0, 0, 0], undefined, undefined, 12); },
  crystal: (b, s) => { const r = makeRng(s.seed); for (let i = 0; i < 4; i++) { const k = i ? 0.35 + r() * 0.35 : 1, a = r() * TAU, d = i ? s.w * 1.1 : 0, h = s.h * k; b.add(new THREE.OctahedronGeometry(s.w * 0.55 * Math.sqrt(k)).scale(0.75, h / (s.w * 0.9), 0.75), i % 2 ? '#8a62e0' : '#a98af0', [Math.sin(a) * d, h * 0.35, Math.cos(a) * d], [Math.cos(a) * 0.4 * (i ? 1 : 0.3), r() * 3, -Math.sin(a) * 0.4 * (i ? 1 : 0.3)], { glow: 0.75 }); } },
  kinghead: (b) => {
    const m = '#a29aa8', d = '#6f6877'; b.push(0, 0.9, 0, 0, 1, -0.35, 0.5);
    b.ball(3, m, [0, 0.6, 0], [0.82, 1.08, 0.95]); b.taper(2.6, 1.6, 4, 2.4, 2.6, m, [0, -1.2, 1.1]); b.taper(0.7, 0.9, 0.5, 0.4, 1.9, m, [0, 0.55, 3]); b.box(3.8, 0.55, 0.8, m, [0, 1.7, 2.5], [0.2, 0, 0]);
    for (const x of [-1, 1]) { b.ball(0.5, d, [x * 1.05, 0.95, 2.62], [1.2, 0.75, 0.4]); b.ball(0.62, m, [x * 1.35, -0.1, 2.35], [1, 0.8, 0.6]); b.ball(0.6, m, [x * 2.5, 0.5, 0.1], [0.4, 1.2, 0.8]); } b.box(1.6, 0.22, 0.4, d, [0, -0.95, 2.72]);
    for (let i = 0; i < 7; i++) b.taper(0.75, 0.6, 0.35, 0.3, 2.2 - (i % 2) * 0.4, i % 2 ? d : m, [-1.5 + i * 0.5, -2.7, 1.9 - Math.abs(i - 3) * 0.16], [2.9, 0, 0]);
    b.cyl(2.75, 2.65, 0.8, '#7a6a4a', [0, 2.6, -0.1], [-0.08, 0, 0], undefined, 12); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; if (i === 4) continue; b.cone(0.5, 1.8, '#8a7852', [Math.sin(a) * 2.5, 3.8, Math.cos(a) * 2.5 - 0.1], undefined, undefined, 4); } b.ball(1.3, C.moss, [1.2, 3, 1.4], [1.5, 0.35, 1.2], undefined, 1); b.pop();
  },
  kinghand: (b) => { const m = '#a29aa8'; b.taper(2.2, 1.4, 2.4, 1.2, 2.2, m, [0, 0.7, 0], [-0.25, 0, 0.1]); for (let i = 0; i < 4; i++) { const x = -0.95 + i * 0.62, k = 1 - Math.abs(i - 1.5) * 0.12; b.push(x, 1.9, -0.25, 0, 1, 0.25 + i * 0.1); b.taper(0.52, 0.55, 0.48, 0.5, 1.2 * k, m, [0, 0.45, 0]); if (i !== 3) b.taper(0.47, 0.5, 0.36, 0.36, 1.1 * k, m, [0, 1.3 * k, 0.3], [0.65, 0, 0]); b.pop(); } b.taper(0.55, 0.6, 0.42, 0.45, 1.5, m, [1.45, 1.1, 0.3], [0.3, 0, -0.75]); b.ball(0.7, C.moss, [-0.6, 0.1, 0.9], [1.6, 0.4, 1], undefined, 0); },
  kingsword: (b, s) => { b.push(0, 0, 0, 0, 1, 0.1, 0.13); b.taper(1.5, 0.35, 1.7, 0.4, s.h * 0.72, '#7f8596', [0, s.h * 0.34, 0], undefined, { jitter: 0.03 }); b.box(0.35, s.h * 0.6, 0.46, '#5fd8c0', [0, s.h * 0.36, 0], undefined, { glow: 0.25 }); b.box(4.6, 0.6, 0.8, '#7a6a4a', [0, s.h * 0.72, 0]); for (const x of [-1, 1]) b.ball(0.55, '#8a7852', [x * 2.4, s.h * 0.72, 0], undefined, undefined, 0); b.cyl(0.26, 0.3, 2.8, C.timber, [0, s.h * 0.83, 0]); b.ball(0.6, '#8a7852', [0, s.h * 0.95, 0]); b.pop(); b.ball(1.5, '#6b6358', [0, 0, 0], [1.3, 0.4, 1], undefined, 1); },
  shutgate: (b, s) => {
    const c = '#77718a', dk = '#4b475a', { h } = s; b.box(s.w, h, s.d, c, [0, h / 2 - 1, -0.6], undefined, { jitter: 0.09, shade: 0.5 }); for (const x of [-1, 1]) { b.taper(4.4, 4, 2.8, 2.4, h + 6, dk, [x * 11.5, h / 2 + 1.6, 0.4]); b.cone(2.2, 7, dk, [x * 11.5, h + 7.6, 0.4], [0, 0.785, 0], undefined, 4); }
    b.arch(12.6, 19.5, dk, [0, 0, 0.7], undefined, undefined, 0.9); for (const x of [-1, 1]) b.push(x * 2.55, 0, 0), b.box(5, 13, 0.7, '#3c3a48', [0, 6.4, 1.5], undefined, { shade: 0.6, jitter: 0.04 }), b.pop(); b.arch(10, 5.4, '#3c3a48', [0, 12.9, 1.15], undefined, undefined, 0.7);
    for (let y = 1.4; y < 13; y += 2.7) for (const x of [-1, 1]) { b.box(4.7, 0.4, 0.24, '#8a7852', [x * 2.6, y, 1.95]); for (let i = 0; i < 4; i++) b.ball(0.2, C.gold, [x * (0.8 + i * 1.2), y, 2.1], undefined, undefined, 0); }
    // A cold sun, split by the gap between the doors
    b.ring(2.2, 0.24, C.gold, [0, 8, 2.2], undefined, { glow: 0.3 }, 24); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.cone(0.3, i % 2 ? 1.1 : 1.8, C.gold, [Math.sin(a) * 3.1, 8 + Math.cos(a) * 3.1, 2.15], [0, 0, -a], undefined, 4); } b.box(0.16, 13.6, 0.5, '#ff9a4a', [0, 6.6, 1.62], undefined, { glow: 1.5 });
    for (let i = 0; i < 15; i++) b.box(0.2, 0.7 + (i % 3) * 0.25, 0.14, '#ff9a4a', [-9.6 + i * 1.37, h - 2.2, 1.02], [0, 0, ((i * 7) % 5) * 0.25 - 0.5], { glow: 0.7 });
    for (const y of [4.4, 11]) for (let i = 0; i < 9; i++) b.ring(0.42, 0.13, C.iron, [-4.4 + i * 1.1, y - Math.sin((i / 8) * Math.PI) * 0.8, 2.4], [i % 2 ? 1.2 : 0, 0, 0.3], undefined, 8); b.box(22, 0.5, 5, dk, [0, 0, 3.2]);
  },
  colossus: (b, s) => { b.box(5, 1.8, 5, '#5b566a', [0, 0.4, 0], undefined, { jitter: 0.1 }); b.push(0, 1.3, 0); robed(b, s.h - 1.4, '#837d94', '#ff9a4a'); b.taper(0.9, 0.5, 1.1, 0.4, 7.4, '#6a657a', [0, 4.6, 2.5]); b.box(3, 0.5, 0.7, '#6a657a', [0, 7.4, 2.5]); b.pop(); },
  plank: (b, s) => { const r = makeRng(Math.round(s.x * 91 + s.z * 37)); for (let i = 0; i < 4; i++) b.box(s.w + (r() - 0.5) * 0.3, 0.12, s.d / 4 - 0.05, i % 2 ? '#6d5a48' : '#5d4b3d', [(r() - 0.5) * 0.14, 0.07, (i - 1.5) * (s.d / 4)], [0, (r() - 0.5) * 0.08, 0]); for (const x of [-1, 1]) if (r() < 0.6) b.cyl(0.11, 0.13, 2.4 + r(), C.timber, [x * s.w * 0.48, -0.5, 0], [0, 0, (r() - 0.5) * 0.12], undefined, 6); },
  boat: (b) => { const c = '#6a4d3a'; b.box(1, 0.1, 3, c, [0, 0.06, 0]); for (const x of [-1, 1]) { b.box(0.09, 0.5, 2.7, c, [x * 0.62, 0.3, 0], [0, 0, -x * 0.3]); for (const z of [-1, 1]) b.box(0.09, 0.5, 0.95, c, [x * 0.36, 0.33, z * 1.65], [0, -x * z * 0.72, -x * 0.25]); } for (const z of [-0.7, 0.6]) b.box(1.3, 0.07, 0.3, '#8a6a4c', [0, 0.4, z]); b.box(0.07, 0.07, 2.6, C.plank, [0.3, 0.5, 0.2], [0.12, 0.3, 0]); },
  belltower: (b, s) => {
    b.push(0, -1.6, 0, 0, 1, 0.12, -0.16); const c = '#8a8a94'; b.box(4.2, s.h, 4.2, c, [0, s.h / 2 - 1, 0], undefined, { jitter: 0.12, shade: 0.4 }); for (let y = 2; y < s.h; y += 3) b.box(4.5, 0.25, 4.5, C.dark, [0, y, 0]);
    for (let r = 0; r < 4; r++) { b.push(0, 0, 0, (r * Math.PI) / 2); b.arch(1.3, 3, '#231f2c', [0, 5.4, 2.08]); b.box(0.75, 4, 0.75, c, [1.75, s.h + 0.6, 1.75]); b.pop(); } b.box(4.6, 0.4, 4.6, C.dark, [0, s.h + 2.7, 0]); b.cone(3.5, 5, '#3f4a5e', [0, s.h + 5.3, 0], [0, Math.PI / 4, 0], { shade: 0.6 }, 4);
    b.cyl(0.5, 1.05, 1.5, '#a8854a', [0, s.h + 0.7, 0], undefined, undefined, 10); b.ball(0.3, '#7fe8ff', [0, s.h - 0.15, 0], undefined, { glow: 1.6 }, 0); for (let i = 0; i < 5; i++) b.ball(0.7, C.moss, [Math.sin(i * 1.3) * 2.2, 1.4 + (i % 2), Math.cos(i * 1.3) * 2.2], [1, 0.8, 1], undefined, 0); b.pop();
  },
  shack: (b, s) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(0.16, 0.2, 5, C.timber, [x * 2, 0.6, z * 2], [z * 0.06, 0, x * 0.06], undefined, 6); b.box(5, 0.2, 5, C.plank, [0, 0.9, 0]); b.push(0, 1, 0, 0, 1, 0, 0.05);
    for (let i = 0; i < 9; i++) for (const z of [-1.8, 1.8]) if (z < 0 || Math.abs(i - 4) > 1) b.box(0.42, 2.5 + (i % 3) * 0.12, 0.1, i % 2 ? '#5c4a3c' : '#4d3e33', [-1.75 + i * 0.44, 1.2, z]); for (const x of [-1, 1]) for (let i = 0; i < 9; i++) b.box(0.1, 2.5, 0.42, i % 2 ? '#5c4a3c' : '#4d3e33', [x * 1.9, 1.2, -1.75 + i * 0.44]);
    b.box(1.3, 2, 0.06, '#77ff9a', [0, 1, 1.5], undefined, { glow: 0.55 }); b.cone(3.6, 2.4, '#4c4a34', [0, 3.6, 0], [0, 0.78, 0.04], { shade: 0.5 }, 4); b.pop(); b.box(0.08, 1.4, 0.08, C.timber, [1.6, 3.2, 2.7]); b.add(new THREE.OctahedronGeometry(0.3).scale(1, 1.4, 1), '#77ff9a', [1.6, 2.5, 2.8], undefined, { glow: 1.8 });
    for (let i = 0; i < 4; i++) b.model(i % 2 ? 'skull' : 'bone', {}, [-1.6 + i * 0.5, 2.6 + (i % 2) * 0.2, 2.1], [0, i, 0], 0.32); void s;
  },
  sunkchapel: (b, s) => { b.push(0, -2.4, 0, 0, 1, 0.13, 0.1); b.model('chapel', { roof: '#3c4a4a', plaster: '#7f8a7c', stone: '#5f6a62', wood: '#3a3530', timber: '#4a4438', window: ['#6affb0', 0.7] }, [0, 0, 0], [0, 0, 0], [s.w / 0.92, 11, s.d / 1.08]); b.pop(); for (let i = 0; i < 6; i++) b.ball(0.8, C.moss, [Math.sin(i * 1.05) * s.w * 0.55, 0.3, Math.cos(i * 1.05) * s.d * 0.55], [1.2, 0.5, 1], undefined, 0); },
  crag: (b, s) => { b.model(s.seed % 2 ? 'rock.k' : 'rock.a', { stone: '#746e84' }, [0, -s.w * 0.4, 0], [0, 0, 0], s.w * (s.seed % 2 ? 0.75 : 1.9)); },
  log: (b, s) => { b.cyl(s.d * 0.42, s.d * 0.5, s.w, C.bark, [0, s.d * 0.36, 0], [0, 0, Math.PI / 2 + 0.03], { surface: 'bark' }, 8); b.cyl(s.d * 0.34, s.d * 0.34, 0.06, '#b58e62', [s.w / 2, s.d * 0.38, 0], [0, 0, Math.PI / 2], undefined, 8); b.cyl(0.08, 0.14, 1, C.bark, [-s.w * 0.2, s.d * 0.8, 0.2], [0.5, 0, 0.3], undefined, 5); b.ball(0.45, C.moss, [0.3, s.d * 0.75, 0], [2, 0.35, 0.8], undefined, 0); for (let i = 0; i < 3; i++) b.cone(0.16, 0.12, '#ffae7a', [-0.6 + i * 0.3, s.d * 0.55, s.d * 0.46], [0.4, 0, 0], { glow: 0.2 }, 6); },
  stump: (b, s) => { b.cyl(0.55, 0.75, 0.8, C.bark, [0, 0.3, 0], undefined, { surface: 'bark' }, 9); b.cyl(0.5, 0.5, 0.05, '#c09a6c', [0, 0.72, 0], undefined, undefined, 9); for (let i = 0; i < 4; i++) b.cyl(0.08, 0.2, 1, C.bark, [Math.sin(i * 1.6 + 0.4) * 0.8, 0.05, Math.cos(i * 1.6 + 0.4) * 0.8], [Math.cos(i * 1.6 + 0.4) * 1.3, 0, -Math.sin(i * 1.6 + 0.4) * 1.3], undefined, 5); if (s.seed % 2) { b.box(0.06, 0.9, 0.06, C.plank, [0.15, 1.1, 0], [0, 0, -0.5]); b.box(0.3, 0.22, 0.05, '#8f97a3', [-0.03, 0.78, 0], [0, 0, -0.5]); } },
  cairn: (b, s) => { const r = makeRng(s.seed); for (let i = 0; i < 5; i++) b.add(boulder(s.seed + i, 0.58 - i * 0.08, 4, 0.55), i % 2 ? '#8a8494' : '#77718a', [(r() - 0.5) * 0.14, 0.12 + i * 0.34, (r() - 0.5) * 0.14], [0, r() * 6, 0], { smooth: true, surface: 'rock' }); b.box(0.5, 0.05, 0.02, '#a8404a', [0.2, 1.5, 0], [0, 0.4, -0.5]); },
  oldwall: (b, s) => { brokenWall(b, s.w, s.h, s.d * 0.7, s.seed, '#847d8c'); },
  waystone: (b) => { b.cyl(1.7, 1.9, 0.3, '#5f5a70', [0, 0.03, 0], undefined, undefined, 8); b.taper(0.95, 0.62, 0.62, 0.42, 2.7, '#8b859b', [0, 1.4, 0], undefined, { jitter: 0.05 }); b.taper(0.62, 0.42, 0.2, 0.2, 0.45, '#9a94aa', [0, 2.95, 0]); for (const z of [-1, 1]) for (let i = 0; i < 4; i++) b.box(0.28 - (i % 2) * 0.12, 0.06, 0.04, '#7fe0ff', [(i % 2) * 0.06, 0.8 + i * 0.3, z * (0.29 - i * 0.012)], [0, 0, (i % 2) * 0.7], { glow: 0.9 }); },
  signpost: (b) => { b.box(0.17, 3.2, 0.17, C.timber, [0, 1.45, 0], [0.02, 0.3, 0.02]); b.cone(0.17, 0.25, C.timber, [0, 3.15, 0], [0, 0.78, 0], undefined, 4); for (let i = 0; i < 4; i++) b.ball(0.24, C.dark, [Math.sin(i * 1.57) * 0.28, 0.05, Math.cos(i * 1.57) * 0.28], undefined, undefined, 0); },
};
