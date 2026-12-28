import * as THREE from 'three';
import { makeRng, TAU } from '@echoes/shared';
import { boulder } from './GeoBuilder';
import { SURFACE } from './surfaces';

/** Cells of the leaf picture, four across and two down. */
const CELL = { broad: [0, 0], birch: [1, 0], fir: [2, 0], fern: [3, 0], grass: [0, 1], tall: [1, 1], flower: [2, 1], ivy: [3, 1] } as const;
type CellName = keyof typeof CELL;
/** A solid spot of the leaf picture, for bark and stone in the same mesh. */
const SOLID = [3.05 / 4, 1.05 / 2];
type V = THREE.Vector3; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = v3(0, 1, 0);
interface Look { color: THREE.Color; /** Brightness. */ b: number; sway: number }

/** Builds plants from bark tubes and leaf cards. Cards are lit as if they were part of a round crown, which makes them read as one soft mass. */
export class Foliage {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private uv: number[] = []; private sway: number[] = []; private place: number[] = []; private face: number[] = []; private idx: number[] = [];
  constructor(readonly rnd = makeRng(1)) {}
  private corner(p: V, n: V, uv: readonly number[], l: Look, layer: number = SURFACE.none, at = p) {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(uv[0], uv[1]); this.col.push(l.color.r * l.b, l.color.g * l.b, l.color.b * l.b); this.sway.push(l.sway); this.place.push(at.x, at.y, at.z); this.face.push(Math.round(n.x * 127), Math.round(n.y * 127), Math.round(n.z * 127), layer); return this.pos.length / 3 - 1;
  }
  /** A strip of leaves through a line of points, each with half its width sideways. The first point is the upper edge of the picture. */
  strip(cell: CellName, line: { p: V; half: V; n: V; b: number; sway: number; t: number }[], color: THREE.Color, flip = false) {
    const [cx, cy] = CELL[cell], pad = 0.012; let last: [number, number] | null = null;
    for (const { p, half, n, b, sway, t } of line) {
      const u = (s: number) => (cx + pad + (flip ? 1 - s : s) * (1 - 2 * pad)) / 4, y = (cy + pad + t * (1 - 2 * pad)) / 2, l = { color, b, sway }, now: [number, number] = [this.corner(p.clone().sub(half), n, [u(0), y], l), this.corner(p.clone().add(half), n, [u(1), y], l)];
      if (last) this.idx.push(last[0], now[0], last[1], last[1], now[0], now[1]); last = now;
    }
  }
  /** A flat card with its middle at `c`, spanned by `x` and `y`. */
  card(cell: CellName, c: V, x: V, y: V, n: V, color: THREE.Color, top: number, low: number, sway: number, flip = false) {
    this.strip(cell, [{ p: c.clone().add(y), half: x, n, b: top, sway, t: 0 }, { p: c.clone().sub(y), half: x, n, b: low, sway: sway * 0.8, t: 1 }], color, flip);
  }
  /** A round limb through a line of points. `lobes` makes the foot of a trunk spread into roots. */
  limb(pts: V[], rad: number[], color: THREE.Color, o: { sides?: number; roots?: number; sway?: number; low?: number } = {}) {
    const { sides = 8, roots = 0, sway = 0, low = 0.7 } = o, curve = new THREE.CatmullRomCurve3(pts), rings = pts.length > 2 ? (pts.length - 1) * 2 : 1, spin = this.rnd() * TAU, off = this.rnd() * 9; let x = v3(1, 0, 0), len = 0, before = pts[0], prev: number[] | null = null;
    for (let i = 0; i <= rings; i++) {
      const t = i / rings, p = curve.getPoint(t), d = curve.getTangent(t), f = t * (rad.length - 1), k = Math.min(rad.length - 2, Math.floor(f)), r = rad[k] + (rad[k + 1] - rad[k]) * (f - k); x = x.addScaledVector(d, -x.dot(d)).normalize(); const z = v3().crossVectors(x, d); len += p.distanceTo(before); before = p;
      const ring: number[] = [], foot = roots * Math.pow(Math.max(0, 1 - t * 3.2), 2);
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * TAU, lobe = 1 + foot * (0.55 + 0.75 * Math.cos(a * 5 + spin)) + 0.07 * Math.sin(a * 3 + t * 5 + spin), n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a));
        // The bark goes once around, a whole number of times, so there is no seam
        const wide = Math.max(1, Math.round((rad[0] * TAU) / 1.8)) * 1.8, at = v3((s / sides) * wide + off, len + off, 0), q = p.clone().addScaledVector(n, r * lobe), k2 = this.corner(q, n, SOLID, { color, b: low + (1 - low) * Math.min(1, t * 1.6 + 0.15), sway: sway * t }, SURFACE.bark, at); this.face[k2 * 4] = 0; this.face[k2 * 4 + 1] = 0; this.face[k2 * 4 + 2] = 127; ring.push(k2);
      }
      if (prev) for (let s = 0; s < sides; s++) this.idx.push(prev[s], ring[s], prev[s + 1], prev[s + 1], ring[s], ring[s + 1]); prev = ring;
    }
    return curve;
  }
  /** A dark lump inside a crown, so that no sky shows through its middle. */
  core(c: V, r: V, color: THREE.Color, b: number, sway: number) {
    const g = new THREE.IcosahedronGeometry(1.1, 0), a = g.getAttribute('position'); for (let i = 0; i < a.count; i++) { const d = v3().fromBufferAttribute(a, i).normalize(); this.idx.push(this.corner(d.clone().multiply(r).add(c), d, SOLID, { color, b: b * (0.75 + 0.35 * d.y), sway })); }
  }
  /** A cloud of leaves. `mid` and `big` are the middle and size of the whole crown, which decide where light falls. */
  cloud(cell: CellName, c: V, r: number, color: THREE.Color, n: number, mid: V, big: V, sway: number, size = 0.95) {
    this.core(c, v3(r * 0.7, r * 0.6, r * 0.7), color, 0.5, sway);
    for (let i = 0; i < n; i++) {
      const y = 1 - (1.72 * (i + 0.5)) / n, a = i * 2.39996 + this.rnd() * 0.9, q = Math.sqrt(Math.max(0, 1 - y * y)), d = v3(Math.cos(a) * q, y, Math.sin(a) * q), p = c.clone().addScaledVector(d, r * (0.62 + this.rnd() * 0.16)), s = r * size * (0.85 + this.rnd() * 0.3);
      const look = d.clone().add(v3(this.rnd() - 0.5, this.rnd() * 0.5, this.rnd() - 0.5).multiplyScalar(0.9)).normalize(), right = v3().crossVectors(UP, look); if (right.lengthSq() < 0.01) right.set(1, 0, 0); right.normalize().applyAxisAngle(look, (this.rnd() - 0.5) * 0.9); const rise = v3().crossVectors(look, right);
      const n3 = p.clone().sub(mid).divide(big).multiplyScalar(0.7).addScaledVector(d, 0.5).add(v3(0, 0.42, 0)).normalize(), high = THREE.MathUtils.clamp(((p.y - mid.y) / big.y + 1) / 2, 0, 1), b = 0.66 + high * 0.48 + (this.rnd() - 0.5) * 0.12;
      this.card(cell, p, right.multiplyScalar(s), rise.multiplyScalar(s), n3, color, b * 1.08, b * 0.8, sway, this.rnd() < 0.5);
    }
  }
  /** Stones between the roots, or anything else made elsewhere. */
  solid(g: THREE.BufferGeometry, m: THREE.Matrix4, color: THREE.Color, layer: number) { const a = g.getAttribute('position'), nn = g.getAttribute('normal'), nm = new THREE.Matrix3().getNormalMatrix(m), base = this.pos.length / 3; for (let i = 0; i < a.count; i++) { const o = v3().fromBufferAttribute(a, i), n = v3().fromBufferAttribute(nn, i); this.corner(o.clone().applyMatrix4(m), n.applyMatrix3(nm).normalize(), SOLID, { color, b: 0.75 + 0.25 * Math.max(0, n.y), sway: 0 }, layer); } if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i)); else for (let i = 0; i < a.count; i++) this.idx.push(base + i); g.dispose(); }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), f = (name: string, a: number[], n: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n)); f('position', this.pos, 3); f('normal', this.nor, 3); f('color', this.col, 3); f('uv', this.uv, 2); f('sway', this.sway, 1); f('place', this.place, 3); f('glow', this.sway.map(() => 0), 1);
    g.setAttribute('face', new THREE.BufferAttribute(new Int8Array(this.face), 4)); g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1)); return g;
  }
}

/** Lets a plain shape from GeoBuilder be drawn with the leaf material. */
export function leafy(g: THREE.BufferGeometry) { const n = g.attributes.position.count, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) uv.set(SOLID, i * 2); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (!g.attributes.sway) g.setAttribute('sway', new THREE.BufferAttribute(new Float32Array(n), 1)); return g; }

const C = (c: string) => new THREE.Color(c);
/** Everything below comes in two versions: near, and `far` with a third of the corners. */
type Maker = (far: boolean) => THREE.BufferGeometry;

/** A broad tree with a stout trunk, spreading roots and a crown of several clouds. */
export const broadleaf = (seed: number, o: { cell?: CellName; leaf: string; bark: string; high: number; wide: number; trunk: number; clouds: number; slim?: boolean }): Maker => (far) => {
  const f = new Foliage(makeRng(seed)), r = f.rnd, leaf = C(o.leaf), bark = C(o.bark), { high: H, wide: W, trunk: T } = o, fork = H * (o.slim ? 0.55 : 0.4), lean = v3((r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9), top = v3(lean.x, fork, lean.z), mid = v3(lean.x, H * 0.7, lean.z), big = v3(W, H * 0.36, W);
  f.limb([v3(0, -0.5, 0), v3(lean.x * 0.1, fork * 0.3, lean.z * 0.5), v3(lean.x * 0.9, fork * 0.7, lean.z * 0.6), top, v3(lean.x, H * 0.7, lean.z)], [T * 1.15, T * 0.78, T * 0.68, T * 0.6, T * 0.2], bark, { sides: far ? 6 : 12, roots: o.slim ? 0.35 : 0.85 });
  for (let i = 0; i < o.clouds; i++) {
    const last = i === o.clouds - 1, a = i * 2.39996 + r() * 0.7, ring = last ? 0 : 0.5 + (i % 2) * 0.16, y = last ? H * 0.84 : H * (o.slim ? 0.5 + (i / o.clouds) * 0.36 : 0.56 + (i % 3) * 0.095), c = v3(lean.x + Math.cos(a) * W * ring, y, lean.z + Math.sin(a) * W * ring), size = W * (o.slim ? 0.5 : last ? 0.62 : 0.48 + r() * 0.12);
    if (!far && !last && i < 6) { const from = v3(lean.x, fork * (0.78 + r() * 0.25), lean.z); f.limb([from, from.clone().lerp(c, 0.5).add(v3(0, -0.2, 0)), c], [T * 0.34, T * 0.22, T * 0.1], bark, { sides: 6 }); }
    f.cloud(o.cell ?? 'broad', c, size, leaf, far ? 7 : 15, mid, big, 0.13, far ? 1.12 : 0.92);
  }
  return f.build();
};

/** A fir: rings of drooping boughs around a straight trunk. */
export const fir = (seed: number, o: { leaf: string; bark: string; high: number; wide: number }): Maker => (far) => {
  const f = new Foliage(makeRng(seed)), r = f.rnd, leaf = C(o.leaf), bark = C(o.bark), { high: H, wide: W } = o, tiers = far ? 6 : 11;
  f.limb([v3(0, -0.5, 0), v3(0.05, H * 0.35, 0), v3(0, H * 0.95, 0)], [0.46, 0.3, 0.04], bark, { sides: far ? 6 : 10, roots: 0.7 });
  // A dark cone in the middle keeps the sky out
  const cone = 7, tip = v3(0, H * 0.93, 0); for (let i = 0; i < cone; i++) { const at = (k: number) => v3(Math.cos((k / cone) * TAU) * W * 0.42, H * 0.2, Math.sin((k / cone) * TAU) * W * 0.42); f.strip('fir', [{ p: tip, half: v3(), n: UP, b: 0.4, sway: 0.1, t: 0.3 }, { p: at(i).add(at(i + 1)).multiplyScalar(0.5), half: at(i).sub(at(i + 1)).multiplyScalar(0.62), n: at(i).normalize(), b: 0.26, sway: 0, t: 0.55 }], leaf); }
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1), y = H * (0.24 + 0.66 * Math.pow(k, 0.92)), len = W * (1.04 - 0.86 * Math.pow(k, 0.85)) * (0.92 + r() * 0.16), n = Math.max(4, Math.round((far ? 6 : 8.5) - k * 4)), turn = r() * TAU;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU + (r() - 0.5) * 0.3, out = v3(Math.cos(a), 0, Math.sin(a)), side = v3(-out.z, 0, out.x), L = len * (0.86 + r() * 0.28), wide = L * (far ? 0.72 : 0.6), drop = 0.36 + (1 - k) * 0.24 + r() * 0.12, sway = 0.05 + k * 0.12, b = 0.66 + k * 0.32 + (r() - 0.5) * 0.12, norm = (up: number) => out.clone().multiplyScalar(0.75).add(v3(0, up, 0)).normalize(), at = (s: number, down: number) => out.clone().multiplyScalar(L * s).add(v3(0, y - L * down, 0));
      f.strip('fir', [{ p: at(0.02, -0.12), half: side.clone().multiplyScalar(wide * 0.85), n: norm(0.75), b: b * 0.5, sway: sway * 0.3, t: 0.03 }, { p: at(0.55, drop * 0.4), half: side.clone().multiplyScalar(wide), n: norm(0.7), b: b * 0.95, sway, t: 0.5 }, { p: at(0.98, drop * 1.2), half: side.clone().multiplyScalar(wide * 0.9), n: norm(0.5), b: b * 1.3, sway: sway * 1.4, t: 0.98 }], leaf, i % 2 > 0);
    }
  }
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI, h = v3(Math.cos(a) * W * 0.24, 0, Math.sin(a) * W * 0.24); f.strip('fir', [{ p: v3(0, H * 1.04, 0), half: h, n: UP, b: 1.25, sway: 0.2, t: 0.02 }, { p: v3(0, H * 0.8, 0), half: h, n: UP, b: 0.8, sway: 0.15, t: 0.75 }], leaf); }
  return f.build();
};

/** A bare, crooked tree. Each bough splits into smaller ones. */
export const bare = (seed: number, o: { bark: string; high: number; trunk: number; reach: number }): Maker => (far) => {
  const f = new Foliage(makeRng(seed)), r = f.rnd, bark = C(o.bark);
  const grow = (from: V, dir: V, len: number, rad: number, depth: number) => {
    const pts = [from], d = dir.clone(), n = depth === 0 ? 4 : 3; let p = from; for (let i = 0; i < n; i++) { d.add(v3((r() - 0.5) * 0.75, depth ? 0.12 : 0.1, (r() - 0.5) * 0.75)).normalize(); p = p.clone().addScaledVector(d, len / n); pts.push(p); }
    const c = f.limb(pts, [rad, rad * 0.72, rad * 0.5, rad * (depth > 1 ? 0.08 : 0.32)], bark, { sides: far ? 4 : depth ? 6 : 11, roots: depth ? 0 : 1, sway: depth * 0.03 }); if (depth > (far ? 0 : 1)) return;
    const kids = depth ? 3 : 5; for (let i = 0; i < kids; i++) { const t = depth ? 0.4 + (i / kids) * 0.6 : 0.42 + (i / kids) * 0.56, a = i * 2.4 + r() * 1.2; grow(c.getPoint(Math.min(1, t)), v3(Math.cos(a) * o.reach, 0.45 + r() * 0.5, Math.sin(a) * o.reach).normalize().addScaledVector(d, 0.25).normalize(), len * (0.62 - t * 0.12) * (0.8 + r() * 0.4), rad * (0.62 - t * 0.2), depth + 1); }
  };
  grow(v3(0, -0.4, 0), v3(0, 1, 0), o.high * 0.72, o.trunk, 0); return f.build();
};

export const bush = (seed: number, leaf: string, cell: CellName = 'broad'): Maker => (far) => { const f = new Foliage(makeRng(seed)), c = C(leaf), big = v3(1, 0.7, 1), mid = v3(0, 0.3, 0); f.cloud(cell, v3(0, 0.34, 0), 0.72, c, far ? 6 : 11, mid, big, 0.05, 0.8); if (!far) for (let i = 0; i < 3; i++) f.cloud(cell, v3(Math.cos(i * 2.1 + seed) * 0.52, 0.2, Math.sin(i * 2.1 + seed) * 0.52), 0.42, c, 6, mid, big, 0.04, 0.9); return f.build(); };

/** The oldest tree there is, for the Heartwood: only its crown. The trunk with its runes is part of the landmark. */
export function grandCrown() {
  const f = new Foliage(makeRng(41)), mid = v3(0, 14, 0), big = v3(10, 6, 10), gold = C('#e0a030'), rust = C('#c9662a'); for (let i = 0; i < 17; i++) { const last = i > 13, a = i * 2.39996, q = last ? 2 : 5.4 + (i % 3) * 1.5; f.cloud(i % 4 === 2 ? 'broad' : 'birch', v3(Math.cos(a) * q, last ? 17.5 + (i % 2) : 12 + (i % 4) * 1.35, Math.sin(a) * q), 3 + (i % 3) * 0.4, i % 4 === 2 ? rust : gold, 22, mid, big, 0.16, 0.6); }
  return f.build();
}

const cross = (f: Foliage, cell: CellName, planes: number, wide: number, high: number, low: number, top: number, sway: number, tilt = 0) => { const c = C('#ffffff'); for (let i = 0; i < planes; i++) { const a = (i / planes) * Math.PI + 0.3, s = v3(Math.cos(a) * wide * 0.5, 0, Math.sin(a) * wide * 0.5), lean = v3(-Math.sin(a) * tilt * (i % 2 ? 1 : -1), 0, Math.cos(a) * tilt * (i % 2 ? 1 : -1)); f.strip(cell, [{ p: v3(0, high, 0).add(lean), half: s, n: UP, b: top, sway, t: 0 }, { p: v3(0, -0.03, 0), half: s, n: UP, b: low, sway: 0, t: 1 }], c, i % 2 > 0); } return f; };
/** Small plants are white here. Each one gets its colour from the ground it stands on. */
export const undergrowth = {
  grass: () => cross(new Foliage(), 'grass', 3, 0.95, 0.56, 0.8, 1.16, 0.07, 0.1).build(),
  tuft: () => cross(new Foliage(), 'tall', 3, 0.95, 0.95, 0.74, 1.18, 0.12, 0.12).build(),
  reed: () => cross(new Foliage(), 'tall', 3, 1, 1.9, 0.5, 1.2, 0.14, 0.1).build(),
  flower: () => cross(new Foliage(), 'flower', 2, 0.62, 0.62, 0.62, 0.8, 0.05).build(),
  fern: () => { const f = new Foliage(), c = C('#3f8440'); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, out = v3(Math.cos(a), 0, Math.sin(a)), s = v3(-out.z, 0, out.x).multiplyScalar(0.62); f.strip('fern', [{ p: out.clone().multiplyScalar(1.02).add(v3(0, 0.42, 0)), half: s, n: UP, b: 1.25, sway: 0.06, t: 0 }, { p: out.clone().multiplyScalar(0.55).add(v3(0, 0.58, 0)), half: s, n: UP, b: 0.95, sway: 0.04, t: 0.5 }, { p: v3(0, 0, 0), half: s, n: UP, b: 0.5, sway: 0, t: 1 }], c); } return f.build(); },
};
/** Ivy that hangs down a wall. Local +z is away from the wall. */
export function ivy(wide: number, high: number) { const f = new Foliage(), c = C('#4f8c3c'); for (const [x, z, k] of [[0, 0.05, 1], [wide * 0.22, 0.13, 0.7]]) f.strip('ivy', [{ p: v3(x, high, z + 0.1), half: v3(wide / 2, 0, 0), n: v3(0, 0.5, 0.87), b: 1.15, sway: 0, t: 0.0 }, { p: v3(x, high * (1 - k), z), half: v3(wide / 2, 0, 0), n: v3(0, 0.2, 0.98), b: 0.8, sway: 0.03, t: 1 }], c, k < 1); return f.build(); }
/** A mossy boulder about one metre across. */
export const stone = (seed: number, color: string): Maker => (far) => { const f = new Foliage(makeRng(seed)); f.solid(boulder(seed, 0.95, far ? 2 : 6), new THREE.Matrix4().makeTranslation(0, 0.35, 0), C(color), SURFACE.rock); if (seed % 2) f.solid(boulder(seed + 3, 0.45, far ? 1 : 3), new THREE.Matrix4().makeTranslation(0.95, 0.08, 0.35), C(color), SURFACE.rock); return f.build(); };
