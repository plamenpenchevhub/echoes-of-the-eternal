import * as THREE from 'three';
import raw from '../../assets/models.json?raw';
import heroes from '../../assets/heroes.json?raw';
import painting from '../../assets/heroes.webp';
import bolder from '../../assets/heroes-painted.webp';

/**
 * The free models from KayKit and Quaternius, slimmed down by scripts/bake-models.mjs and scripts/bake-heroes.mjs.
 * Corners carry a paint number, so armour, hair or roofs can take any colour. People also carry a place in one shared painting, which adds the brush strokes.
 */
export interface Mesh { count: number; pos: Float32Array; nor: Int8Array; bone: Uint8Array; pal: Uint8Array; shade: Float32Array; idx: Uint16Array; /** Place in the painting. */ uv?: Float32Array; /** Four bones and four weights (0 to 255) per corner, for bodies that bend smoothly. */ skin?: Uint8Array }
interface Swatch { region: string; color: THREE.Color; /** Brightness next to the other swatches of its region. */ tone: number; glow: number }
export interface Model { min: number[]; size: number[]; swatches: Swatch[]; full: Mesh; lite: Mesh }
/** New colours by region name. A pair adds a glow, or a polish below zero. Regions left out keep the model's own colour. */
export type Paint = Record<string, string | [string, number] | undefined>;

type Stored = [corners: number, indices: number, positions: number, rest: number, index: number, uv?: number, skin?: number];
interface File { rigs: Record<string, Record<string, [number, number, number]>>; models: Record<string, { min: number[]; step: number; size: number[]; pal: [string, number, number, number, number][]; full: Stored; lite: Stored }>; data: string }
const open = (json: string) => { const f = JSON.parse(json) as File, text = atob(f.data), data = new Uint8Array(text.length); for (let i = 0; i < text.length; i++) data[i] = text.charCodeAt(i); f.data = ''; return { ...f, data }; };
const world = open(raw), people = open(heroes);
/** The brush strokes of every body and outfit. Stored at half strength, so strokes can also brighten. The top left corner is plain, for everything without a painting. */
const picture = () => { const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t; };
export const heroPainting = picture();
/** The same with stronger light and shadow on the muscles, for the Vargr. */
export const beastPainting = picture();
/** Resolves once both paintings can be used. */
export const paintingReady = Promise.all(([[heroPainting, painting], [beastPainting, bolder]] as const).map(([t, src]) => new Promise<void>((done) => { const i = new Image(); i.onload = () => { t.image = i; t.needsUpdate = true; done(); }; i.onerror = () => done(); i.src = src; })));
/** Plain patterns inside the painting: left, top, width and height. */
export const PATTERNS = { metal: [0.0012, 0.1265, 0.0976, 0.122], fur: [0.1012, 0.1265, 0.0976, 0.122], cloth: [0.1012, 0.0015, 0.0976, 0.122] } as const;
const cache = new Map<string, Model>();

/** Joint positions of a skeleton. */
export const joints = (rig: 'man' | 'woman' | 'wolf') => Object.entries(people.rigs[rig] ?? world.rigs[rig]).map(([name, at]) => ({ name, at }));

export function model(name: string): Model {
  let m = cache.get(name); if (m) return m;
  const hero = !!people.models[name], { data } = hero ? people : world, f = people.models[name] ?? world.models[name]; if (!f) throw new Error(`No model called ${name}`);
  const lum = (c: THREE.Color) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11, mesh = ([n, ni, p, o, x, u, s]: Stored): Mesh => {
    const w = hero ? 5 : 6, q = new Int16Array(data.buffer, p, n * 3), r = new Int8Array(data.buffer, o, n * w), out: Mesh = { count: n, pos: new Float32Array(n * 3), nor: new Int8Array(n * 3), bone: new Uint8Array(n), pal: new Uint8Array(n), shade: new Float32Array(n), idx: new Uint16Array(data.buffer, x, ni) };
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { out.pos[i * 3 + k] = f.min[k] + (q[i * 3 + k] + 32767) * f.step; out.nor[i * 3 + k] = r[i * w + k]; } if (hero) { out.pal[i] = r[i * w + 3]; out.shade[i] = (r[i * w + 4] & 255) / 127.5; } else { out.bone[i] = r[i * w + 3]; out.pal[i] = r[i * w + 4]; out.shade[i] = (r[i * w + 5] + 128) / 64; } }
    // The light versions were stored without directions. Smooth-lit materials need them, or those corners turn into blinding white spots.
    if (!out.nor.some((v) => v)) { const sum = new Float32Array(n * 3), [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()), at = out.idx; for (let i = 0; i < at.length; i += 3) { a.fromArray(out.pos, at[i] * 3); b.fromArray(out.pos, at[i + 1] * 3).sub(a); c.fromArray(out.pos, at[i + 2] * 3).sub(a); b.cross(c); for (let k = 0; k < 3; k++) { const j = at[i + k] * 3; sum[j] += b.x; sum[j + 1] += b.y; sum[j + 2] += b.z; } } for (let i = 0; i < n; i++) { a.fromArray(sum, i * 3); if (!a.lengthSq()) a.set(0, 1, 0); a.normalize().multiplyScalar(127).toArray(out.nor, i * 3); } }
    if (u !== undefined) out.uv = Float32Array.from(new Uint16Array(data.buffer, u, n * 2), (v) => v / 65535); if (s !== undefined) { out.skin = new Uint8Array(data.buffer, s, n * 8); for (let i = 0; i < n; i++) out.bone[i] = out.skin[i * 8]; }
    return out;
  };
  const swatches = f.pal.map(([region, r, g, b, glow]) => ({ region, color: new THREE.Color(r, g, b), tone: 1, glow: glow * 1.6 }));
  for (const s of swatches) if (s.region) { const same = swatches.filter((o) => o.region === s.region), mean = same.reduce((a, o) => a + lum(o.color), 0) / same.length; s.tone = Math.min(1.5, Math.max(0.6, lum(s.color) / (mean || 1))); }
  cache.set(name, (m = { min: f.min, size: f.size, swatches, full: mesh(f.full), lite: mesh(f.lite) })); return m;
}

/** Adds a model that is made in code, the first time somebody asks for it. */
export function register(name: string, make: () => Model) { if (!cache.has(name)) cache.set(name, make()); }

/** Works out the final colour of every swatch. */
export function mix(m: Model, paint: Paint) {
  return m.swatches.map((s) => { const p = paint[s.region]; if (!p) return { color: s.color, glow: s.glow }; const [c, glow] = typeof p === 'string' ? [p, 0] : p; return { color: new THREE.Color(c).multiplyScalar(glow > 0 ? 1 : s.tone), glow }; });
}

/** Makes a bent copy of a model under a new name. `bend` moves one point; `bone` is the bone it belongs to. */
export function reshape(from: string, name: string, bend: (p: THREE.Vector3, bone: number) => void) {
  if (cache.has(name)) return name;
  const m = model(from), P = new THREE.Vector3(), N = new THREE.Vector3(), X = [0, 1, 2].map(() => new THREE.Vector3()), J = new THREE.Matrix3(), E = 0.004;
  const mesh = (s: Mesh): Mesh => {
    const pos = s.pos.slice(), nor = s.nor.slice();
    for (let i = 0; i < s.count; i++) {
      // The directions follow from how the three axes around the point are bent
      for (let k = 0; k < 3; k++) { P.fromArray(s.pos, i * 3); P.setComponent(k, P.getComponent(k) + E); bend(P, s.bone[i]); X[k].copy(P); P.fromArray(s.pos, i * 3); P.setComponent(k, P.getComponent(k) - E); bend(P, s.bone[i]); X[k].sub(P).divideScalar(2 * E); }
      P.fromArray(s.pos, i * 3); bend(P, s.bone[i]); P.toArray(pos, i * 3);
      N.fromArray(s.nor, i * 3); if (N.lengthSq()) { J.set(X[0].x, X[1].x, X[2].x, X[0].y, X[1].y, X[2].y, X[0].z, X[1].z, X[2].z).invert().transpose(); N.applyMatrix3(J).normalize().multiplyScalar(127).toArray(nor, i * 3); }
    }
    return { ...s, pos, nor };
  };
  cache.set(name, { ...m, full: mesh(m.full), lite: mesh(m.lite) }); return name;
}
