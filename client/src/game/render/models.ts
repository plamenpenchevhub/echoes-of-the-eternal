import * as THREE from 'three';
import raw from '../../assets/models.json?raw';

/**
 * The free models from KayKit and Quaternius, slimmed down by scripts/bake-models.mjs.
 * Corners carry a paint number instead of a texture position, so armour, hair or roofs can take any colour.
 */
export interface Mesh { count: number; pos: Float32Array; nor: Int8Array; bone: Uint8Array; pal: Uint8Array; shade: Float32Array; idx: Uint16Array }
interface Swatch { region: string; color: THREE.Color; /** Brightness next to the other swatches of its region. */ tone: number; glow: number }
export interface Model { min: number[]; size: number[]; swatches: Swatch[]; full: Mesh; lite: Mesh }
/** New colours by region name. A pair adds a glow. Regions left out keep the model's own colour. */
export type Paint = Record<string, string | [string, number] | undefined>;

type Stored = [corners: number, indices: number, positions: number, rest: number, index: number];
interface File { rigs: Record<string, Record<string, [number, number, number]>>; models: Record<string, { min: number[]; step: number; size: number[]; pal: [string, number, number, number, number][]; full: Stored; lite: Stored }>; data: string }
const file = JSON.parse(raw) as File, text = atob(file.data), data = new Uint8Array(text.length); for (let i = 0; i < text.length; i++) data[i] = text.charCodeAt(i);
file.data = '';
const cache = new Map<string, Model>();

/** Joint positions of a skeleton: `medium` for people, `large` for the Guardian, or `wolf`. */
export const joints = (rig: 'medium' | 'large' | 'wolf') => Object.entries(file.rigs[rig]).map(([name, at]) => ({ name, at }));

export function model(name: string): Model {
  let m = cache.get(name); if (m) return m;
  const f = file.models[name]; if (!f) throw new Error(`No model called ${name}`);
  const lum = (c: THREE.Color) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11, mesh = ([n, ni, p, o, x]: Stored): Mesh => {
    const q = new Int16Array(data.buffer, p, n * 3), r = new Int8Array(data.buffer, o, n * 6), out: Mesh = { count: n, pos: new Float32Array(n * 3), nor: new Int8Array(n * 3), bone: new Uint8Array(n), pal: new Uint8Array(n), shade: new Float32Array(n), idx: new Uint16Array(data.buffer, x, ni) };
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { out.pos[i * 3 + k] = f.min[k] + (q[i * 3 + k] + 32767) * f.step; out.nor[i * 3 + k] = r[i * 6 + k]; } out.bone[i] = r[i * 6 + 3]; out.pal[i] = r[i * 6 + 4]; out.shade[i] = (r[i * 6 + 5] + 128) / 64; }
    return out;
  };
  const swatches = f.pal.map(([region, r, g, b, glow]) => ({ region, color: new THREE.Color(r, g, b), tone: 1, glow: glow * 1.6 }));
  for (const s of swatches) if (s.region) { const same = swatches.filter((o) => o.region === s.region), mean = same.reduce((a, o) => a + lum(o.color), 0) / same.length; s.tone = Math.min(1.5, Math.max(0.6, lum(s.color) / (mean || 1))); }
  cache.set(name, (m = { min: f.min, size: f.size, swatches, full: mesh(f.full), lite: mesh(f.lite) })); return m;
}

/** Works out the final colour of every swatch. */
export function mix(m: Model, paint: Paint) {
  return m.swatches.map((s) => { const p = paint[s.region]; if (!p) return { color: s.color, glow: s.glow }; const [c, glow] = typeof p === 'string' ? [p, 0] : p; return { color: new THREE.Color(c).multiplyScalar(glow ? 1 : s.tone), glow }; });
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
