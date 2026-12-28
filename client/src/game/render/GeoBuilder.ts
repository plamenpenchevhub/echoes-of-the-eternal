import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { guessSurface, regionSurface, SURFACE, type SurfaceName } from './surfaces';
import { mix, model, PATTERNS, type Mesh, type Model, type Paint } from './models';

export interface PartOpts {
  /** 0 = lit normally, 1 = shines with its own colour. Below 0 = polished metal, on characters. */
  glow?: number;
  /** Bone index, for skinned characters. */
  bone?: number;
  /** A second bone that pulls just as hard, for things worn on a joint. */
  also?: number;
  /** Brightness at the bottom of the part. The gradient gives surfaces a hand-painted look. */
  shade?: number;
  /** Random brightness per triangle. */
  jitter?: number;
  /** 0..1 how much wind moves the part. */
  sway?: number;
  /** Light the part as if it faced the sky. Keeps thin grass from turning black. */
  up?: boolean;
  /** Shade round shapes smoothly instead of showing every face. */
  smooth?: boolean;
  /** A pattern from the painting, for characters. */
  tex?: keyof typeof PATTERNS;
  /** What the part is made of. Left out, the colour and size decide. */
  surface?: SurfaceName;
  /** Not drawn on the Lowest preset. */
  fine?: boolean;
}
/** A ready-made model inside a merged mesh. The Lowest preset draws its light version instead. */
export interface Placed { mesh: Mesh; matrix: THREE.Matrix4; colors: ReturnType<typeof mix>; bone?: number; size: number; /** Wind at the top, and where bottom and top are. */ sway: number; low: number; tall: number; /** Cloth that hangs past a joint and should not bend with it. */ loose?: boolean }
/** Moves a corner that hangs on a bone. Corners of the bone `detailed` also turn with the bend, which faces need. */
export type Warp = ((p: THREE.Vector3, bone: number) => void) & { detailed: number; /** Hands and feet are not in the stored models. This says which bone takes over from `bone` near `p`, and how much of it. */ split?(p: THREE.Vector3, bone: number): [bone: number, share: number] | null };
/** Passes the pull of forearms and shins on to hands and feet. Changes the four bones and weights of one corner, and tells whether it did. */
export function rebind(warp: Warp, p: THREE.Vector3, bones: number[], pull: number[]) {
  let done = false;
  for (let k = 0; k < 4; k++) {
    const s = pull[k] > 0 && warp.split?.(p, bones[k]); if (!s || s[1] <= 0) continue; const [to, share] = s; done = true;
    if (share >= 1) { bones[k] = to; continue; } let free = 0; for (let j = 1; j < 4; j++) if (pull[j] < pull[free]) free = j;
    if (free === k || pull[free] > pull[k] * Math.min(share, 1 - share)) { if (share > 0.5) bones[k] = to; continue; } const lost = pull[free]; bones[free] = to; pull[free] = pull[k] * share + lost; pull[k] *= 1 - share; if (free > k) k = free;
  }
  return done;
}
/** Where one part starts and ends in a merged mesh. */
export interface Part { from: number; to: number; smooth: boolean; /** For a block with worn edges: which of its eight corners each point belongs to. */ corners?: number[] }
type BoneDef = { name: string; parent: string | null; at: [number, number, number] };
type V3 = [number, number, number];
const tmpC = new THREE.Color(), LOOSE = /skirt|cuffs|kilt|cape/;
/** Turns a point so that its longest side, 0 to 2, points up. Wood grain runs that way. */
const along = (v: THREE.Vector3, axis: number) => (axis === 0 ? v.set(v.z, v.x, v.y) : axis === 2 ? v.set(v.y, v.z, v.x) : v);
const longest = (x: number, y: number, z: number) => (y >= x && y >= z ? 1 : x >= z ? 0 : 2);
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();

/**
 * Collects ready-made models and simple primitives into one vertex-coloured mesh,
 * so a whole character or a street of houses costs one draw call.
 */
export class GeoBuilder {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = [];
  private glow: number[] = []; private bone: number[] = []; private sway: number[] = []; /** Where each corner is on its own model, which way it looks there, and its surface. */ private place: number[] = []; private face: number[] = [];
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private seed = 1; private parts: Part[] = []; private idx: number[] = []; private models: Placed[] = []; private extra: { at: number; uv?: ArrayLike<number>; skin?: Uint8Array; loose?: boolean }[] = [];
  /** The bones this body was made for, if it is a character. */
  bones?: BoneDef[];
  /** Bends the finished body. The corners before `bent` have been through it already. */
  warp?: Warp; private bent = 0;
  defaults: PartOpts = {};

  private rand() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  get empty() { return this.pos.length === 0; }

  push(x: number, y: number, z: number, ry = 0, s = 1, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    return this;
  }
  pop() { this.stack.pop(); return this; }

  add(g: THREE.BufferGeometry, color: string | number, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], opts: PartOpts = {}) {
    const o = { ...this.defaults, ...opts }, first = this.pos.length / 3;
    const src = g.index ? g.toNonIndexed() : g;
    const at = src.getAttribute('position'), sn = o.smooth ? src.getAttribute('normal') : null; if (!o.fine) this.parts.push({ from: first, to: first + at.count, smooth: !!sn, corners: g.userData.worn ? Array.from({ length: at.count }, (_, i) => (at.getX(i) > 0 ? 1 : 0) + (at.getY(i) > 0 ? 2 : 0) + (at.getZ(i) > 0 ? 4 : 0)) : undefined });
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YXZ')), new THREE.Vector3(1, 1, 1)).premultiply(this.stack[this.stack.length - 1]);
    src.computeBoundingBox(); const nm = new THREE.Matrix3().getNormalMatrix(m);
    const { min, max } = src.boundingBox!, h = max.y - min.y || 1;
    const shade = o.shade ?? 0.72, jitter = o.jitter ?? 0.06, whole = !this.bones, tone = 1 + (this.rand() - 0.5) * 2 * jitter;
    const dx = max.x - min.x, dy = max.y - min.y, dz = max.z - min.z, kind = (o.glow ?? 0) > 0.05 ? 'none' : o.surface ?? guessSurface(color, Math.max(dx, dy, dz), Math.min(dx, dy, dz) < 0.12), layer = whole ? SURFACE[kind] : 0, axis = kind === 'planks' || kind === 'bark' ? longest(dx, dy, dz) : 1, size = this.stack[this.stack.length - 1].getMaxScaleOnAxis();
    // Masonry lines up between neighbours. Everything else starts at a different spot of the painting each time.
    const off = kind === 'blocks' && !r[0] && !r[2] ? new THREE.Vector3(...p) : new THREE.Vector3(this.rand(), this.rand(), this.rand()).multiplyScalar(9), P = new THREE.Vector3();
    tmpC.set(color);
    if (o.tex) { const [x, y, w, h] = PATTERNS[o.tex], uv = src.getAttribute('uv'), out = new Float32Array(at.count * 2); for (let i = 0; i < at.count; i++) { out[i * 2] = x + uv.getX(i) * w; out[i * 2 + 1] = y + uv.getY(i) * h; } this.extra.push({ at: first, uv: out }); }
    if (o.also !== undefined) { const skin = new Uint8Array(at.count * 8); for (let i = 0; i < at.count; i++) skin.set([o.bone ?? 0, o.also, 0, 0, 128, 127, 0, 0], i * 8); this.extra.push({ at: first, skin, loose: true }); }
    for (let i = 0; i < at.count; i += 3) {
      A.fromBufferAttribute(at, i); B.fromBufferAttribute(at, i + 1); C.fromBufferAttribute(at, i + 2);
      if (whole) {
        N.subVectors(C, B).cross(P.subVectors(A, B)).normalize(); const flat = N.clone();
        [A, B, C].forEach((v, k) => { along(P.copy(v), axis).multiplyScalar(size).add(off); this.place.push(P.x, P.y, P.z); if (sn) P.fromBufferAttribute(sn, i + k); else P.copy(flat); along(P, axis); this.face.push(P.x, P.y, P.z, layer); });
      }
      const f = [A, B, C].map((v) => shade + (1 - shade) * ((v.y - min.y) / h));
      A.applyMatrix4(m); B.applyMatrix4(m); C.applyMatrix4(m);
      N.subVectors(C, B).cross(new THREE.Vector3().subVectors(A, B)).normalize();
      const j = whole ? tone : 1 + (this.rand() - 0.5) * 2 * jitter;
      [A, B, C].forEach((v, k) => {
        this.idx.push(this.pos.length / 3); this.pos.push(v.x, v.y, v.z); if (sn) N.fromBufferAttribute(sn, i + k).applyMatrix3(nm).normalize(); if (o.up) this.nor.push(0, 1, 0); else this.nor.push(N.x, N.y, N.z);
        const b = (o.glow ?? 0) > 0 ? 1 : f[k] * j;
        this.col.push(tmpC.r * b, tmpC.g * b, tmpC.b * b);
        this.glow.push(o.glow ?? 0); this.bone.push(o.bone ?? 0); this.sway.push(o.sway ?? 0);
      });
    }
    g.dispose();
    return this;
  }

  /** Adds a ready-made model. `bone` overrides the bones stored in it; `sway` bends it in the wind, more towards the top. */
  model(name: string, paint: Paint = {}, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: number | V3 = 1, opts: { bone?: number; sway?: number; /** A pattern from the painting, for characters. */ tex?: keyof typeof PATTERNS; /** Only drawn on the Lowest preset, because better ones have something richer there. */ lite?: boolean } = {}) {
    const m: Model = model(name), scale = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s), base = this.pos.length / 3, colors = mix(m, paint), { full } = m;
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YXZ')), scale).premultiply(this.stack[this.stack.length - 1]), nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const placed = { mesh: m.lite, matrix, colors, bone: opts.bone, size: Math.max(...m.size) * matrix.getMaxScaleOnAxis(), sway: opts.sway ?? 0, low: m.min[1], tall: m.size[1] || 1, loose: LOOSE.test(name) };
    if (opts.lite) { this.models.push(placed); return this; }
    if (!this.bones && name.startsWith('rock.')) {
      // Better presets carve a real boulder in place of the ready-made one
      this.models.push(placed); let seed = 0; for (const c of name) seed += c.charCodeAt(0); this.stack.push(matrix); this.add(boulder(seed, 0.5, placed.size > 1.4 ? 7 : 4, 1).scale(m.size[0], m.size[1], m.size[2]).translate(0, m.min[1] + m.size[1] / 2, 0), typeof paint.stone === 'string' ? paint.stone : '#7f798f', [0, 0, 0], undefined, { smooth: true, shade: 0.62, surface: 'rock', fine: true }); this.stack.pop(); return this;
    }
    if (!this.bones) {
      const e = scale.clone().multiplyScalar(this.stack[this.stack.length - 1].getMaxScaleOnAxis()), layers = m.swatches.map((w, k) => (colors[k].glow > 0.05 ? 'none' : regionSurface(name, w.region, colors[k].color))), { of, size } = pieces(name, m), ox = this.rand() * 9;
      for (let i = 0; i < full.count; i++) {
        const kind = layers[full.pal[i]], piece = of[i], axis = kind === 'planks' || kind === 'bark' ? longest(size[piece * 3] * e.x, size[piece * 3 + 1] * e.y, size[piece * 3 + 2] * e.z) : 1, apart = kind === 'planks' ? piece * 0.77 : 0;
        along(A.fromArray(full.pos, i * 3).multiply(e), axis); this.place.push(A.x + ox + apart, A.y + (kind === 'blocks' ? 0 : apart * 1.7), A.z + ox + apart); along(N.fromArray(full.nor, i * 3).divide(e).normalize(), axis); this.face.push(N.x, N.y, N.z, SURFACE[kind]);
      }
    }
    for (let i = 0; i < full.count; i++) {
      A.fromArray(full.pos, i * 3); const up = (A.y - m.min[1]) / (m.size[1] || 1); A.applyMatrix4(matrix); N.fromArray(full.nor, i * 3).applyMatrix3(nm).normalize(); const c = colors[full.pal[i]], b = c.glow > 0 ? 1 : full.shade[i];
      this.pos.push(A.x, A.y, A.z); this.nor.push(N.x, N.y, N.z); this.col.push(c.color.r * b, c.color.g * b, c.color.b * b); this.glow.push(c.glow); this.bone.push(opts.bone ?? full.bone[i]); this.sway.push((opts.sway ?? 0) * up * up);
    }
    for (const i of full.idx) this.idx.push(base + i);
    if (opts.tex) { const [u0, v0, w, h] = PATTERNS[opts.tex], far = Math.max(...m.size) || 1, uv = new Float32Array(full.count * 2); for (let i = 0; i < full.count; i++) { uv[i * 2] = u0 + (w * (full.pos[i * 3] - m.min[0] + full.pos[i * 3 + 2] - m.min[2])) / far / 2; uv[i * 2 + 1] = v0 + (h * (full.pos[i * 3 + 1] - m.min[1])) / far; } this.extra.push({ at: base, uv }); }
    if (full.uv) this.extra.push({ at: base, uv: full.uv, skin: opts.bone === undefined ? full.skin : undefined, loose: placed.loose });
    this.models.push(placed);
    return this;
  }

  /** Boxes above ground have worn edges. Small, thin and glowing ones stay plain. */
  box(w: number, h: number, d: number, color: string | number, p: V3, r?: V3, o?: PartOpts) { return this.add(this.worn(w, h, d, o) ? chiselled(w, d, w, d, h) : new THREE.BoxGeometry(w, h, d), color, p, r, o); }
  /** Leaves edges sharp, for rooms built from thousands of bricks. */
  sharp = false;
  private worn(w: number, h: number, d: number, o?: PartOpts) { return !this.sharp && !this.bones && !((o?.glow ?? 0) > 0) && Math.min(w, h, d) > 0.1; }
  /** Box with a different size at the top, for tapered limbs, towers and plinths. */
  taper(w: number, d: number, tw: number, td: number, h: number, color: string | number, p: V3, r?: V3, o?: PartOpts) {
    if (this.worn(Math.min(w, tw * 2), h, Math.min(d, td * 2), o)) return this.add(chiselled(w, d, tw, td, h), color, p, r, o);
    const g = new THREE.BoxGeometry(1, h, 1), a = g.getAttribute('position');
    for (let i = 0; i < a.count; i++) { const up = a.getY(i) > 0; a.setX(i, a.getX(i) * (up ? tw : w)); a.setZ(i, a.getZ(i) * (up ? td : d)); }
    return this.add(g, color, p, r, o);
  }
  cyl(rt: number, rb: number, h: number, color: string | number, p: V3, r?: V3, o?: PartOpts, seg = 7) { return this.add(new THREE.CylinderGeometry(rt, rb, h, this.round(seg, Math.max(rt, rb))), color, p, r, this.soft(seg, o)); }
  cone(rad: number, h: number, color: string | number, p: V3, r?: V3, o?: PartOpts, seg = 6) { return this.add(new THREE.ConeGeometry(rad, h, this.round(seg, rad)), color, p, r, this.soft(seg, o)); }
  ball(rad: number, color: string | number, p: V3, scale: V3 = [1, 1, 1], o?: PartOpts, detail = 1, r?: V3) { return this.add(new THREE.IcosahedronGeometry(rad, this.bones ? detail : rad > 0.8 ? 5 : rad > 0.18 ? 3 : 1).scale(...scale), color, p, r, { smooth: true, ...o }); }
  ring(rad: number, tube: number, color: string | number, p: V3, r?: V3, o?: PartOpts, seg = 14) { return this.add(new THREE.TorusGeometry(rad, tube, tube > 0.09 ? 8 : 5, rad > 1 ? Math.max(32, seg) : Math.max(18, seg)), color, p, r, { smooth: true, ...o }); }
  /** A boulder about `size` metres across, with chipped faces and soft edges. */
  rock(size: number, color: string | number, p: V3, seed = 1, r?: V3, o?: PartOpts) { return this.add(boulder(seed, size / 2, size > 1.4 ? 7 : size > 0.5 ? 4 : 2), color, p, r, { smooth: true, shade: 0.62, surface: 'rock', ...o }); }
  /** More sides for round things. Four sides are meant to be square. */
  private round(seg: number, rad: number) { return seg <= 4 || this.bones ? seg : rad < 0.12 ? Math.max(8, seg) : rad < 0.6 ? Math.max(14, seg) : Math.max(24, seg); }
  private soft(seg: number, o?: PartOpts): PartOpts { return seg <= 4 ? { ...o } : { smooth: true, ...o }; }

  /** Flat pointed arch, facing +z. Used for gothic windows and doors. */
  arch(w: number, h: number, color: string | number, p: V3, r?: V3, o?: PartOpts, depth = 0.08) {
    const s = new THREE.Shape(), y = h - w * 0.85;
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, y); s.quadraticCurveTo(w / 2, y + w * 0.5, 0, h); s.quadraticCurveTo(-w / 2, y + w * 0.5, -w / 2, y); s.closePath();
    return this.add(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 4 }), color, p, r, { shade: 1, ...o });
  }

  /** Steep roof with flared eaves and a ridge that overhangs at both gables. Ridge runs along z. */
  roof(w: number, d: number, h: number, color: string, p: V3, over = 0.7, rows = 6, wallColor?: string) {
    const lean = 0.5, pos: number[] = [], dark = new THREE.Color(color).multiplyScalar(0.78).getStyle();
    const pt = (t: number): [number, number, number] => [(w / 2 + over) * (1 - t), h * Math.pow(t, 1.28), d / 2 + over * 0.7 + lean * t];
    for (let i = 0; i < rows; i++) {
      const strip: number[] = [], [x0, y0, z0] = pt(i / rows), [x1, y1, z1] = pt((i + 1) / rows), lift = 0.09;
      for (const s of [-1, 1]) {
        const quad = [[s * (x0 + 0.05), y0 + lift, z0], [s * (x0 + 0.05), y0 + lift, -z0], [s * x1, y1 + 0.02, -z1], [s * x1, y1 + 0.02, z1]];
        const q = s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        for (const k of q) strip.push(...quad[k]);
        // Butt end of the shingle course
        const e = [[s * (x0 + 0.05), y0 + lift, z0], [s * (x0 + 0.05), y0 + lift, -z0], [s * x0, y0 - 0.06, -z0], [s * x0, y0 - 0.06, z0]];
        for (const k of s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) strip.push(...e[k]);
        // Underside, so the overhang reads as solid from below
        const u = [[s * x0, y0 - 0.1, z0], [s * x0, y0 - 0.1, -z0], [s * x1, y1 - 0.1, -z1], [s * x1, y1 - 0.1, z1]];
        for (const k of s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) pos.push(...u[k]);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3));
      this.add(g, i % 2 ? color : dark, p, undefined, { shade: 0.85, jitter: 0.1 });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.add(g, '#3a2a22', p, undefined, { shade: 0.9 });
    if (wallColor) {
      const gable: number[] = [];
      for (const s of [1, -1]) for (let i = 0; i < rows; i++) {
        const a = pt(i / rows), b = pt((i + 1) / rows), z = s * (d / 2), ax = Math.max(0, a[0] - over * (1 - i / rows)), bx = Math.max(0, b[0] - over * (1 - (i + 1) / rows));
        const q = [[-ax, a[1], z], [ax, a[1], z], [bx, b[1], z], [-bx, b[1], z]];
        for (const k of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) gable.push(...q[k]);
      }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gable, 3));
      this.add(gg, wallColor, p, undefined, { shade: 0.9 });
    }
    // Ridge beam with a finial at each end
    this.box(0.2, 0.2, d + over * 1.4 + lean * 2 + 0.3, '#2c2028', [p[0], p[1] + h + 0.05, p[2]]);
    for (const s of [-1, 1]) this.cone(0.13, 0.8, '#2c2028', [p[0], p[1] + h + 0.4, p[2] + s * (d / 2 + over * 0.7 + lean)], undefined, undefined, 4);
    return this;
  }

  /** Displaces shared corners the same way so facets stay closed. */
  static wobble(g: THREE.BufferGeometry, amount: number, seed = 1) {
    const a = g.getAttribute('position');
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
      const n = (k: number) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + k * 11.13 + seed * 3.7) * 43758.5453; return (s - Math.floor(s) - 0.5) * 2 * amount; };
      a.setXYZ(i, x + n(1), y + n(2), z + n(3));
    }
    return g;
  }

  /**
   * A version of a finished geometry for things in the distance, with the same materials and colours and about a sixth of the triangles.
   * Ready-made models swap to their light version, and primitives smaller than `min` metres are left out.
   */
  static distant(g: THREE.BufferGeometry, min: number): THREE.BufferGeometry {
    const b = new GeoBuilder(), src = Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, a.array])) as Record<string, ArrayLike<number>>, skinned = !!src.skinIndex, box = new THREE.Box3(), v = new THREE.Vector3(), n = new THREE.Vector3();
    for (const { from, to } of g.userData.parts as Part[]) {
      box.makeEmpty(); for (let i = from; i < to; i++) box.expandByPoint(v.fromArray(src.position, i * 3)); if (box.getSize(v).length() < min) continue;
      const at = b.pos.length / 3; if (skinned) b.extra.push({ at, uv: Array.prototype.slice.call(src.uv, from * 2, to * 2) as number[] });
      for (let i = from; i < to; i++) { b.idx.push(b.pos.length / 3); for (let k = 0; k < 3; k++) { b.pos.push(src.position[i * 3 + k]); b.nor.push(src.normal[i * 3 + k]); b.col.push(src.color[i * 3 + k]); } b.glow.push(src.glow[i]); b.bone.push(skinned ? src.skinIndex[i * 4] : 0); b.sway.push(src.sway?.[i] ?? 0); b.place.push(0, 0, 0); b.face.push(0, 1, 0, 0); }
    }
    b.bent = b.pos.length / 3; b.warp = g.userData.warp;
    for (const { mesh: m, matrix, colors, bone, sway, low, tall, loose } of g.userData.models as Placed[]) {
      const base = b.pos.length / 3, nm = new THREE.Matrix3().getNormalMatrix(matrix); if (m.uv) b.extra.push({ at: base, uv: m.uv, skin: bone === undefined ? m.skin : undefined, loose });
      for (let i = 0; i < m.count; i++) { v.fromArray(m.pos, i * 3); const up = (v.y - low) / tall; v.applyMatrix4(matrix); n.fromArray(m.nor, i * 3).applyMatrix3(nm).normalize(); const c = colors[m.pal[i]], k = c.glow > 0 ? 1 : m.shade[i]; b.pos.push(v.x, v.y, v.z); b.nor.push(n.x, n.y, n.z); b.col.push(c.color.r * k, c.color.g * k, c.color.b * k); b.glow.push(c.glow); b.bone.push(bone ?? m.bone[i]); b.sway.push(sway * up * up); b.place.push(0, 0, 0); b.face.push(0, 1, 0, 0); }
      for (const i of m.idx) b.idx.push(base + i);
    }
    return b.build(skinned);
  }

  /** The four bones of every corner and how much each one pulls. */
  private weights() {
    const n = this.bone.length, idx = new Uint16Array(n * 4), w = new Float32Array(n * 4); for (let i = 0; i < n; i++) { idx[i * 4] = this.bone[i]; w[i * 4] = 1; }
    for (const e of this.extra) if (e.skin) for (let i = 0; i < e.skin.length / 8; i++) for (let k = 0; k < 4; k++) { idx[(e.at + i) * 4 + k] = e.skin[i * 8 + k]; w[(e.at + i) * 4 + k] = e.skin[i * 8 + 4 + k] / 255; }
    if (this.warp?.split) {
      const held = new Uint8Array(n), p = new THREE.Vector3(), i4 = [0, 0, 0, 0], w4 = [0, 0, 0, 0]; for (const e of this.extra) if (e.loose && e.skin) held.fill(1, e.at, e.at + e.skin.length / 8);
      for (let i = this.bent; i < n; i++) if (!held[i]) { p.fromArray(this.pos, i * 3); for (let k = 0; k < 4; k++) { i4[k] = idx[i * 4 + k]; w4[k] = w[i * 4 + k]; } if (rebind(this.warp, p, i4, w4)) { idx.set(i4, i * 4); w.set(w4, i * 4); } }
    }
    return { idx, w };
  }
  private bend(idx: Uint16Array, w: Float32Array) {
    const warp = this.warp!, P = new THREE.Vector3(), at = (x: number, y: number, z: number, i: number, out: THREE.Vector3) => { out.set(0, 0, 0); let sum = 0; for (let k = 0; k < 4; k++) { const f = w[i * 4 + k]; if (f > 0) { P.set(x, y, z); warp(P, idx[i * 4 + k]); out.addScaledVector(P, f); sum += f; } } return out.multiplyScalar(1 / (sum || 1)); };
    const X = [0, 1, 2].map(() => new THREE.Vector3()), J = new THREE.Matrix3(), n = new THREE.Vector3(), o = new THREE.Vector3(), E = 0.002;
    for (let i = this.bent; i < this.pos.length / 3; i++) {
      const [x, y, z] = [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]]; at(x, y, z, i, o);
      if (idx[i * 4] === warp.detailed) { at(x + E, y, z, i, X[0]).sub(o); at(x, y + E, z, i, X[1]).sub(o); at(x, y, z + E, i, X[2]).sub(o); J.set(X[0].x, X[1].x, X[2].x, X[0].y, X[1].y, X[2].y, X[0].z, X[1].z, X[2].z); if (Math.abs(J.determinant()) > 1e-12) { n.fromArray(this.nor, i * 3).applyMatrix3(J.invert().transpose()).normalize(); if (n.lengthSq() > 0.5) { this.nor[i * 3] = n.x; this.nor[i * 3 + 1] = n.y; this.nor[i * 3 + 2] = n.z; } } }
      this.pos[i * 3] = o.x; this.pos[i * 3 + 1] = o.y; this.pos[i * 3 + 2] = o.z;
    }
    this.bent = this.pos.length / 3;
  }

  build(skinned = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); const bones = skinned ? this.weights() : null; if (bones && this.warp) this.bend(bones.idx, bones.w);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.glow, 1));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.userData.parts = this.parts; g.userData.models = this.models; g.userData.warp = this.warp;
    if (bones) {
      const uv = new Float32Array(this.bone.length * 2); for (const e of this.extra) if (e.uv) uv.set(e.uv, e.at * 2);
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(bones.idx, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(bones.w, 4));
    } else {
      g.setAttribute('place', new THREE.Float32BufferAttribute(this.place, 3)); g.setAttribute('face', new THREE.BufferAttribute(new Int8Array(this.face.map((v, i) => (i % 4 === 3 ? v : Math.round(v * 127)))), 4));
      if (this.sway.some((v) => v > 0)) g.setAttribute('sway', new THREE.Float32BufferAttribute(this.sway, 1));
    }
    return g;
  }
}

/** The separate pieces of a model, such as the beams of a house: which one each corner belongs to, and how large each is. */
const pieceCache = new Map<string, { of: Uint16Array; size: number[] }>();
function pieces(name: string, m: Model) {
  let c = pieceCache.get(name); if (c) return c;
  const { count, pos, pal, idx } = m.full, up = Array.from({ length: count }, (_, i) => i), root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map<string, number>();
  for (let i = 0; i < count; i++) { const k = `${pal[i]}|${[0, 1, 2].map((a) => Math.round(pos[i * 3 + a] * 1000)).join()}`, o = seen.get(k); if (o === undefined) seen.set(k, i); else up[root(i)] = root(o); }
  for (let i = 0; i < idx.length; i += 3) { up[root(idx[i])] = root(idx[i + 1]); up[root(idx[i + 1])] = root(idx[i + 2]); }
  const ids = new Map<number, number>(), of = new Uint16Array(count), box: THREE.Box3[] = []; for (let i = 0; i < count; i++) { const r = root(i); let n = ids.get(r); if (n === undefined) { n = box.length; ids.set(r, n); box.push(new THREE.Box3()); } of[i] = n; box[n].expandByPoint(A.fromArray(pos, i * 3)); }
  c = { of, size: box.flatMap((b) => b.getSize(new THREE.Vector3()).toArray()) }; pieceCache.set(name, c); return c;
}

/** A box or tapered block whose edges are cut off, as if by a chisel and years of weather. */
function chiselled(w: number, d: number, tw: number, td: number, h: number) {
  const c = Math.min(0.07, Math.min(w, d, h, tw || w, td || d) * 0.16), at = (x: number, y: number, z: number, inX: number, inY: number, inZ: number): V3 => { const top = y > 0, bw = top ? tw : w, bd = top ? td : d; return [x * (bw / 2 - inX * c), y * (h / 2 - inY * c), z * (bd / 2 - inZ * c)]; };
  const X = (x: number, y: number, z: number) => at(x, y, z, 0, 1, 1), Y = (x: number, y: number, z: number) => at(x, y, z, 1, 0, 1), Z = (x: number, y: number, z: number) => at(x, y, z, 1, 1, 0), pos: number[] = [], o = new THREE.Vector3();
  // Every triangle is turned to face away from the middle
  const tri = (a: V3, b: V3, e: V3) => { A.set(...a); B.set(...b); C.set(...e); N.subVectors(C, B).cross(o.subVectors(A, B)); if (N.dot(o.copy(A).add(B).add(C)) < 0) pos.push(...a, ...e, ...b); else pos.push(...a, ...b, ...e); }, quad = (a: V3, b: V3, e: V3, f: V3) => { tri(a, b, e); tri(a, e, f); };
  for (const s of [-1, 1]) {
    quad(X(s, -1, -1), X(s, -1, 1), X(s, 1, 1), X(s, 1, -1)); quad(Y(-1, s, -1), Y(-1, s, 1), Y(1, s, 1), Y(1, s, -1)); quad(Z(-1, -1, s), Z(1, -1, s), Z(1, 1, s), Z(-1, 1, s));
    for (const t of [-1, 1]) { quad(X(s, t, -1), X(s, t, 1), Y(s, t, 1), Y(s, t, -1)); quad(X(s, -1, t), X(s, 1, t), Z(s, 1, t), Z(s, -1, t)); quad(Y(-1, s, t), Y(1, s, t), Z(1, s, t), Z(-1, s, t)); for (const u of [-1, 1]) tri(X(s, t, u), Y(s, t, u), Z(s, t, u)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.userData.worn = true; return g;
}

/** A stone with a dozen chipped faces that run into each other softly. */
export function boulder(seed: number, rad: number, detail: number, flat = 0.82) {
  let s = Math.floor(seed * 7919 + 13) % 2147483647 || 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, cuts: [THREE.Vector3, number][] = [];
  for (let i = 0; i < 15; i++) { const y = 1 - (2 * (i + 0.5)) / 15, a = i * 2.4 + rnd() * 1.1, q = Math.sqrt(1 - y * y); cuts.push([new THREE.Vector3(Math.cos(a) * q, y + (rnd() - 0.5) * 0.4, Math.sin(a) * q).normalize(), 0.7 + rnd() * 0.26]); }
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv')), a = g.getAttribute('position'), v = new THREE.Vector3();
  for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).normalize(); let sum = 0; for (const [n, c] of cuts) { const k = v.dot(n); if (k > 0.05) sum += Math.pow(k / c, 14); } const r = Math.pow(sum + 0.35, -1 / 14) * rad; a.setXYZ(i, v.x * r * 1.12, v.y * r * flat, v.z * r); }
  g.computeVertexNormals(); return g;
}
