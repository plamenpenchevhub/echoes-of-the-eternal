import * as THREE from 'three';
import { PATTERNS, register, type Mesh } from '../render/models';

/**
 * The head of a Werekin, sculpted from soft blobs that melt into each other. Origin at the head joint, looking along +z, in metres.
 * It is made once, when the first one appears.
 */
const V = THREE.Vector3, v = (x: number, y: number, z: number) => new V(x, y, z), clamp = THREE.MathUtils.clamp, S = THREE.MathUtils.smoothstep;
const melt = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const cut = (a: number, b: number, k: number) => -melt(-a, b, k);
const egg = (p: THREE.Vector3, c: THREE.Vector3, r: THREE.Vector3) => { const x = (p.x - c.x) / r.x, y = (p.y - c.y) / r.y, z = (p.z - c.z) / r.z, l = Math.sqrt(x * x + y * y + z * z), g = Math.sqrt((x / r.x) ** 2 + (y / r.y) ** 2 + (z / r.z) ** 2); return g < 1e-6 ? -Math.min(r.x, r.y, r.z) : (l * (l - 1)) / g; };
const tube = (p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, flat = 1) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t, (p.z - a.z - dz * t) / flat) - ra - (rb - ra) * t; };
const EYE = v(0.043, 0.15, 0.092);
const at = { skull: v(0, 0.135, 0.015), skullR: v(0.086, 0.082, 0.1), brow: v(0.04, 0.173, 0.094), browR: v(0.036, 0.0135, 0.026), cheek: v(0.062, 0.082, 0.02), cheekR: v(0.044, 0.062, 0.056), tuft: v(0.094, 0.06, 0), tuftR: v(0.026, 0.062, 0.036), nose: v(0, 0.121, 0.243), noseR: v(0.021, 0.0155, 0.015), lip: v(0.022, 0.085, 0.2), lipR: v(0.017, 0.016, 0.034), ear0: v(0.058, 0.18, -0.012), ear1: v(0.098, 0.302, -0.03), cup0: v(0.065, 0.2, 0.019), cup1: v(0.094, 0.278, -0.004), n0: v(0, -0.07, -0.02), n1: v(0, 0.1, -0.005), s0: v(0, 0.122, 0.07), s1: v(0, 0.108, 0.215), b0: v(0, 0.16, 0.09), b1: v(0, 0.123, 0.225), j0: v(0, 0.062, 0.05), j1: v(0, 0.06, 0.185), m0: v(0.03, 0.074, 0.08), m1: v(0.012, 0.079, 0.24) };
const nose = (q: THREE.Vector3) => egg(q, at.nose, at.noseR), cup = (q: THREE.Vector3) => tube(q, at.cup0, at.cup1, 0.024, 0.003, 0.9);
function shape(p: THREE.Vector3, q = new V()) {
  q.set(Math.abs(p.x), p.y, p.z);
  let d = melt(egg(q, at.skull, at.skullR), tube(q, at.n0, at.n1, 0.092, 0.08), 0.05); d = melt(d, egg(q, at.cheek, at.cheekR), 0.035); d = melt(d, egg(q, at.tuft, at.tuftR), 0.02);
  d = melt(d, tube(q, at.s0, at.s1, 0.052, 0.034), 0.045); d = melt(d, tube(q, at.b0, at.b1, 0.02, 0.013), 0.025); d = melt(d, tube(q, at.j0, at.j1, 0.036, 0.017), 0.015); d = melt(d, egg(q, at.lip, at.lipR), 0.014); d = melt(d, egg(q, at.brow, at.browR), 0.022);
  d = cut(d, tube(q, at.m0, at.m1, 0.0035, 0.004), 0.012); d = cut(d, Math.hypot(q.x - EYE.x, q.y - EYE.y, q.z - EYE.z - 0.012) - 0.0165, 0.01);
  d = melt(d, tube(q, at.ear0, at.ear1, 0.045, 0.006, 0.62), 0.03); d = cut(d, cup(q), 0.01); return melt(d, nose(q), 0.005);
}
const SWATCH = ['skin', 'muzzle', 'nose', 'ear', 'half'];
/** Surface nets: one corner in every cell the surface passes through. */
function sculpt(cell: number): Mesh {
  const lo = v(-0.13, -0.085, -0.125), n = [Math.ceil(0.26 / cell / 2) * 2 + 1, Math.ceil(0.44 / cell), Math.ceil(0.4 / cell)], X = n[0], XY = n[0] * n[1], f = new Float32Array(XY * n[2]), p = new V(); lo.x = (-(X - 1) * cell) / 2;
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i <= (X - 1) / 2; i++) { p.set(lo.x + i * cell, lo.y + j * cell, lo.z + k * cell); const d = shape(p), o = k * XY + j * X; f[o + i] = d; f[o + X - 1 - i] = d; }
  const at3 = (i: number, j: number, k: number) => f[k * XY + j * X + i], id = new Int32Array(f.length).fill(-1), pos: number[] = [], idx: number[] = [];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < X - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0; for (let a = 0; a < 3; a++) for (let u = 0; u < 2; u++) for (let w = 0; w < 2; w++) { const o = [0, 0, 0], e = [0, 0, 0]; o[(a + 1) % 3] = e[(a + 1) % 3] = u; o[(a + 2) % 3] = e[(a + 2) % 3] = w; e[a] = 1; const s = at3(i + o[0], j + o[1], k + o[2]), t = at3(i + e[0], j + e[1], k + e[2]); if (s < 0 === t < 0) continue; o[a] = s / (s - t); x += o[0]; y += o[1]; z += o[2]; c++; }
    if (!c) continue; id[k * XY + j * X + i] = pos.length / 3; pos.push(lo.x + (i + x / c) * cell, lo.y + (j + y / c) * cell, lo.z + (k + z / c) * cell);
  }
  const step = [1, X, XY]; for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < X - 1; i++) { const o = k * XY + j * X + i; for (let a = 0; a < 3; a++) { const s = f[o], t = f[o + step[a]]; if (s < 0 === t < 0) continue; const u = step[(a + 1) % 3], w = step[(a + 2) % 3], q = [id[o], id[o - u], id[o - u - w], id[o - w]]; if (q.some((e) => e < 0)) continue; if (s < 0) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  const count = pos.length / 3, nor = new Int8Array(count * 3), pal = new Uint8Array(count), shade = new Float32Array(count), uv = new Float32Array(count * 2), g = new V(), q = new V(), e = 0.002, [u0, v0, w, h] = PATTERNS.fur;
  for (let i = 0; i < count; i++) {
    p.fromArray(pos, i * 3); for (let a = 0; a < 3; a++) { q.copy(p); q.setComponent(a, q.getComponent(a) + e); const up = shape(q); q.setComponent(a, q.getComponent(a) - 2 * e); g.setComponent(a, up - shape(q)); }
    g.normalize(); g.clone().multiplyScalar(127).toArray(nor, i * 3); q.set(Math.abs(p.x), p.y, p.z);
    const eye = Math.hypot(q.x - EYE.x, q.y - EYE.y, q.z - EYE.z), mouth = tube(q, at.m0, at.m1, 0.0035, 0.004), snout = S(p.z, 0.08, 0.16), pale = snout * (1 - S(p.y, 0.092, 0.132 - 0.02 * S(q.x, 0, 0.03))) + (1 - S(p.y, 0.03, 0.09)) * S(p.z, 0, 0.05);
    pal[i] = nose(q) < 0.0045 ? 2 : p.y > 0.2 && cup(q) < 0.007 && p.z > -0.03 ? 3 : pale > 0.62 ? 1 : pale > 0.22 ? 4 : 0;
    // Painted light and shadow: dark around eyes and mouth, a light bridge of the nose, dark tips of the ears
    let b = 0.82 + 0.3 * S(g.y, -0.6, 0.9); b *= 1 - 0.62 * (1 - S(eye, 0.018, 0.034)); b *= 1 - 0.72 * (1 - S(mouth, 0.001, 0.009)) * snout; b *= 1 - 0.45 * S(p.y, 0.235, 0.3); b *= 1 + 0.22 * snout * S(g.y, 0.5, 1); b *= 1 + 0.24 * (1 - S(Math.hypot(q.x - 0.036, q.y - 0.19), 0.01, 0.03)) * S(p.z, 0.05, 0.08); b *= 1 - 0.25 * (1 - S(q.x, 0.004, 0.022)) * S(p.y, 0.19, 0.21) * S(g.y, 0.2, 0.8); shade[i] = b;
    uv[i * 2] = u0 + w * (0.05 + 0.9 * clamp((q.x + p.z * 0.6 + 0.09) / 0.4, 0, 1)); uv[i * 2 + 1] = v0 + h * (0.05 + 0.9 * clamp((p.y + 0.1) / 0.46, 0, 1));
  }
  return { count, pos: Float32Array.from(pos), nor, bone: new Uint8Array(count), pal, shade, idx: Uint16Array.from(idx), uv };
}
/** Where the eyeballs go. */
export const WOLF_EYE = EYE;
export function wolfHead() { register('head.werekin', () => ({ min: [-0.13, -0.085, -0.125], size: [0.26, 0.44, 0.4], swatches: SWATCH.map((region) => ({ region, color: new THREE.Color('#888888'), tone: 1, glow: 0 })), full: sculpt(0.0082), lite: sculpt(0.026) })); return 'head.werekin'; }
