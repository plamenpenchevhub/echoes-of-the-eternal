import * as THREE from 'three';
import { clamp, dist2, distToPath, forestDensity, heightAt, isCarved, makeRng, PLACES, slopeAt, TAU, worldLayout, WORLD_HALF, type TreeKind } from '@echoes/shared';
import { GeoBuilder } from '../render/GeoBuilder';
import { bare, broadleaf, bush, fir, grandCrown, ivy, leafy, stone, undergrowth } from '../render/Foliage';
import { foliageMaterial } from '../render/materials';
import { still } from '../render/scenery';

/** The ready-made trees, rocks and bushes the Lowest preset draws. Better presets use the leafy ones from Foliage.ts. */
const old = (name: string, scale: number, paint: Record<string, string>, y = 0) => new GeoBuilder().model(name, paint, [0, y, 0], [0, 0, 0], scale, { lite: true }).build();
export type Shape = { near: THREE.BufferGeometry; far: THREE.BufferGeometry };
const shape = (make: (far: boolean) => THREE.BufferGeometry, lite: THREE.BufferGeometry): Shape => { const near = make(false); near.userData.lite = lite; return { near, far: make(true) }; };
export const MODELS: Record<TreeKind, (() => Shape)[]> = {
  pine: [1, 2].map((k) => () => shape(fir(k * 7, { leaf: k === 1 ? '#3f9160' : '#3a8268', bark: '#7d5b49', high: k === 1 ? 10.4 : 9.2, wide: k === 1 ? 2.9 : 3.2 }), old('tree.pine', 1.2, { leaf: '#2f7a63', bark: '#7d5b49' }))),
  oak: [() => shape(broadleaf(3, { leaf: '#62a53c', bark: '#8f6a50', high: 8.6, wide: 3.7, trunk: 0.62, clouds: 8 }), old('tree.oak', 1.95, { leaf: '#5a9340', bark: '#8f6a50' })), () => shape(broadleaf(11, { leaf: '#549a3e', bark: '#80604b', high: 7.4, wide: 3.9, trunk: 0.68, clouds: 7 }), old('tree.oak2', 1.3, { leaf: '#4d8a3e', bark: '#80604b' }))],
  dead: [() => shape(bare(5, { bark: '#7a6878', high: 7, trunk: 0.5, reach: 1.1 }), old('tree.dead', 2.4, { bark: '#6a5c6c' })), () => shape(bare(8, { bark: '#6e5f70', high: 6.4, trunk: 0.46, reach: 1.4 }), old('tree.dead2', 1.15, { bark: '#5e5160' }))],
  birch: [() => shape(broadleaf(6, { cell: 'birch', leaf: '#eab03a', bark: '#e6ddd0', high: 8, wide: 2.5, trunk: 0.3, clouds: 7, slim: true }), old('tree.birch', 1.3, { leaf: '#dba03c', bark: '#d0c6bd' }))],
};
/** Rocks and bushes about one metre across. */
export const rocks = ([['rock.a', 3], ['rock.d', 3.1], ['rock.k', 1.15]] as const).map(([n, k], i) => () => shape(stone(i + 2, '#8b8699'), old(n, k, { stone: '#7f798f' }, -0.15)));
const bushes = ([['bush', 1.5], ['bush2', 1.35]] as const).map(([n, k], i) => () => shape(bush(i + 2, i ? '#5b9a3e' : '#6ba648', i ? 'birch' : 'broad'), old(n, k, { leaf: '#5d9444' }, -0.12)));
export const small = { ...undergrowth, mushroom: () => { const b = new GeoBuilder(); for (const [x, z, s] of [[0, 0, 1], [0.24, 0.12, 0.65], [-0.18, 0.2, 0.5]]) { b.cyl(0.05 * s, 0.07 * s, 0.4 * s, '#cfe9e4', [x, 0.2 * s, z], undefined, { glow: 0.2 }, 8); b.ball(0.21 * s, '#3fd8d0', [x, 0.42 * s, z], [1, 0.62, 1], { glow: 0.95 }); } return leafy(b.build()); } };
type SmallKind = keyof typeof small;

/** Paving, ash and trodden earth, where little or nothing grows. */
const barren = (x: number, z: number, roll: number) => (Math.abs(x - PLACES.choir.x) < 9 && Math.abs(z - PLACES.choir.z) < 14 && roll < 0.8) || (dist2(x, z, PLACES.starfall.x, PLACES.starfall.z) < 17 && roll < 0.93) || (dist2(x, z, PLACES.boneyard.x, -6) < 20 && roll < 0.6) || (Math.abs(x) < 11 && z > 147) || (dist2(x, z, PLACES.keep.x, PLACES.keep.z) < 17 && roll < 0.55) || dist2(x, z, -50, -67) < 8;

interface Chunk { x: number; z: number; meshes: THREE.InstancedMesh[]; far: number; /** Up close, and the simpler shape for the distance. */ shapes?: [THREE.BufferGeometry, THREE.BufferGeometry] }
/** Squares whose middle is further away than this use the simpler trees. Shadows end long before it. */
const SIMPLE_FROM = 66;

/** Trees, rocks and undergrowth, instanced per 50 m chunk so whole chunks can be skipped. */
export class Vegetation {
  readonly group = new THREE.Group();
  private chunks: Chunk[] = [];
  private under: THREE.InstancedMesh[] = [];
  private size = 50;

  constructor() {
    const layout = worldLayout(), geos = Object.fromEntries(Object.entries(MODELS).map(([k, f]) => [k, f.map((m) => m())])) as Record<TreeKind, Shape[]>;
    const rng = makeRng(5), tint = new THREE.Color(), bins = new Map<string, { g: Shape; m: THREE.Matrix4[]; c: THREE.Color[]; x: number; z: number; far: number }>();
    const put = (key: string, g: Shape, m: THREE.Matrix4, c: THREE.Color, x: number, z: number, far: number) => {
      const i = Math.floor((x + WORLD_HALF) / this.size), j = Math.floor((z + WORLD_HALF) / this.size), id = `${key}:${i}:${j}`;
      let b = bins.get(id); if (!b) bins.set(id, (b = { g, m: [], c: [], x: (i + 0.5) * this.size - WORLD_HALF, z: (j + 0.5) * this.size - WORLD_HALF, far }));
      b.m.push(m); b.c.push(c);
    };
    const mat = (x: number, y: number, z: number, rot: number, s: number, sy = s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(s, sy, s));
    for (const t of layout.trees) {
      // Oaks near the crypt road and deep west turn crimson and violet.
      const mood = clamp((-t.z + 10) / 80, 0, 1), r = rng();
      if (t.kind === 'oak' && r < 0.18 + mood * 0.5) tint.setRGB(2.1, 0.5, 0.7); else { const b = 0.86 + rng() * 0.26; tint.setRGB(b * (0.88 + r * 0.3), b, b * (1.02 - r * 0.25)); }
      const n = Math.floor(rng() * geos[t.kind].length); put(t.kind + n, geos[t.kind][n], mat(t.x, t.y, t.z, t.rot, t.s * 1.12, t.s * (1.05 + rng() * 0.25)), tint.clone(), t.x, t.z, 1);
    }
    const stones = rocks.map((f) => f()), shrubs = bushes.map((f) => f());
    for (const r of layout.rocks) { const n = Math.floor(rng() * 3); put('rock' + n, stones[n], mat(r.x, r.y - r.s * 0.12, r.z, r.rot, r.s), tint.setScalar(0.85 + rng() * 0.25).clone(), r.x, r.z, 1); }
    // Bushes are only for looks, so nothing collides with them and they stay off the paths.
    for (let i = 0, left = 420; i < 6000 && left > 0; i++) {
      const x = (rng() * 2 - 1) * 170, z = (rng() * 2 - 1) * 170, s = 0.55 + rng() * 0.7, n = Math.floor(rng() * 2), y = heightAt(x, z), wild = forestDensity(x, z), pick = rng();
      if (pick > 0.12 + wild * 0.8 || Math.hypot(x, z - 48) < 26 || y < 0.4 || y > 24 || isCarved(x, z) || distToPath(x, z) < 3 || slopeAt(x, z) > 0.8 || layout.structures.some((o) => dist2(x, z, o.x, o.z) < Math.max(o.w, o.d) * 0.75 + 1.2)) continue;
      const dry = clamp((-z - 30) / 50, 0, 1); put('bush' + n, shrubs[n], mat(x, y, z, rng() * TAU, s), tint.setRGB(0.95 + dry * 0.35, 1 - dry * 0.25, 0.9 - dry * 0.1).clone(), x, z, 0.8); left--;
    }
    for (const s of layout.structures) if (s.kind === 'wall' && s.seed % 3 === 0) { const n = s.seed % 2, x = s.x + Math.cos(s.rot) + Math.sin(s.rot), z = s.z - Math.sin(s.rot) + Math.cos(s.rot); put('bush' + n, shrubs[n], mat(x, s.y - 0.1, z, s.seed, 1.25), tint.setScalar(0.95).clone(), x, z, 0.8); }
    for (const b of bins.values()) { this.addChunk({ ...b, g: b.g.near }, this.group, true); this.chunks[this.chunks.length - 1].shapes = [b.g.near, b.g.far]; }
    // Plants that belong to a building. The Lowest preset has its own version of them in Buildings.ts and Landmarks.ts.
    const one = (g: THREE.BufferGeometry, m: THREE.Matrix4, far: number) => { const o = this.addChunk({ g, m: [m], c: [new THREE.Color(1, 1, 1)], x: m.elements[12], z: m.elements[14], far }, this.group, true); o.userData.extra = true; };
    const vines = [ivy(2.3, 2.6), ivy(3.1, 3.4)]; let k = 0;
    for (const s of layout.structures) {
      const on = (lx: number, ly: number, lz: number, turn: number) => mat(s.x + Math.cos(s.rot) * lx + Math.sin(s.rot) * lz, s.y + ly, s.z - Math.sin(s.rot) * lx + Math.cos(s.rot) * lz, s.rot + turn, 1);
      if (s.kind === 'heartwood') one(grandCrown(), mat(s.x, s.y, s.z, s.rot, 1), 1);
      if (s.kind === 'wall' && s.seed % 4 === 1) one(vines[k++ % 2], on(((s.seed % 5) - 2) * 0.8, -0.35, 0.62, 0), 0.5);
      if (s.kind === 'keepwall' || s.kind === 'choirwall') one(vines[1], on(s.w * 0.2, s.h * 0.4, s.d / 2 + 0.02, 0), 0.5);
      if (s.kind === 'keeptower' || s.kind === 'belltower') one(vines[1], on(-s.w * 0.2, 2.5, s.d / 2 + 0.1, 0), 0.5);
    }
  }

  private addChunk(b: { g: THREE.BufferGeometry; m: THREE.Matrix4[]; c: THREE.Color[]; x: number; z: number; far: number }, parent: THREE.Group, shadow: boolean) {
    const im = new THREE.InstancedMesh(b.g, foliageMaterial, b.m.length);
    b.m.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, b.c[i]); });
    im.castShadow = shadow; im.receiveShadow = shadow; im.computeBoundingSphere();
    parent.add(im); this.chunks.push({ x: b.x, z: b.z, meshes: [im], far: b.far });
    return im;
  }

  /** The painted ground, so that grass takes the colour of the earth it grows from. */
  ground: { data: Uint8Array; size: number } | null = null;
  private earth(x: number, z: number, c: THREE.Color) { const g = this.ground; if (!g) return c.set('#5a7f42'); const at = (v: number) => clamp(Math.floor(((v + WORLD_HALF) / (WORLD_HALF * 2)) * g.size), 0, g.size - 1), k = (at(z) * g.size + at(x)) * 4; return c.setRGB(g.data[k] / 255, g.data[k + 1] / 255, g.data[k + 2] / 255, THREE.SRGBColorSpace); }

  /** Rebuilds grass, ferns, flowers and glowing mushrooms for the chosen density. */
  setDensity(density: number) {
    for (const m of this.under) { this.group.remove(m); m.dispose(); }
    this.chunks = this.chunks.filter((c) => !this.under.includes(c.meshes[0])); this.under = []; this.seen = '';
    if (density <= 0) { still(this.group); return; }
    const rng = makeRng(99), bins = new Map<string, { g: THREE.BufferGeometry; m: THREE.Matrix4[]; c: THREE.Color[]; x: number; z: number; far: number }>();
    const geos = Object.fromEntries(Object.entries(small).map(([k, f]) => [k, f()])) as Record<SmallKind, THREE.BufferGeometry>;
    const flowers = ['#e8b53c', '#d9628a', '#8f72e0', '#c9c2b6', '#55a5e0'].map((c) => new THREE.Color(c)), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), size = 33.4;
    const n = Math.round(52000 * density);
    for (let k = 0; k < n; k++) {
      const x = (rng() * 2 - 1) * 172, z = (rng() * 2 - 1) * 172, roll = rng(), s0 = rng(), rot = rng() * TAU;
      if (isCarved(x, z) || distToPath(x, z) < 2.3 || dist2(x, z, 0, 50) < 14.5 || dist2(x, z, PLACES.ruins.x, PLACES.ruins.z) < 9) continue;
      const y = heightAt(x, z), mire = dist2(x, z, PLACES.mire.x, PLACES.mire.z) < 46, shore = y > -0.55 && y < 0.55 && (mire || dist2(x, z, PLACES.lake.x, PLACES.lake.z) < 40);
      if ((y < 0.35 && !(shore && roll < 0.4)) || y > 26 || slopeAt(x, z) > 0.8 || barren(x, z, roll)) continue;
      const f = forestDensity(x, z), camp = dist2(x, z, PLACES.camp.x, PLACES.camp.z) < 21;
      if (camp && roll > 0.2) continue;
      const old = dist2(x, z, PLACES.heartwood.x, PLACES.heartwood.z), kind: SmallKind = shore && roll < 0.4 ? 'reed' : mire && roll > 0.4 && roll < 0.414 ? 'mushroom' : old < 24 && roll < 0.05 ? 'mushroom' : f > 0.35 && roll < 0.1 ? 'fern' : f > 0.3 && roll < 0.118 ? 'mushroom' : roll > 0.955 && z > -50 ? 'flower' : roll > 0.9 ? 'tuft' : 'grass';
      const s = kind === 'grass' ? 0.75 + s0 * 0.75 : 0.7 + s0 * 0.8, i = Math.floor((x + WORLD_HALF) / size), j = Math.floor((z + WORLD_HALF) / size), id = `${kind}:${i}:${j}`;
      let b = bins.get(id); if (!b) bins.set(id, (b = { g: geos[kind], m: [], c: [], x: (i + 0.5) * size - WORLD_HALF, z: (j + 0.5) * size - WORLD_HALF, far: kind === 'mushroom' ? 0.8 : 0.36 }));
      b.m.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.03, z), q.setFromAxisAngle(up, rot), new THREE.Vector3(s, s, s).multiplyScalar(kind === 'fern' ? 0.68 : 1)));
      const c = new THREE.Color(), lift = 0.98 + s0 * 0.3;
      b.c.push(kind === 'flower' ? c.copy(flowers[Math.floor(rng() * 5)]) : kind === 'mushroom' ? c.set('#ffffff') : kind === 'fern' ? c.setRGB(lift, lift, lift) : this.earth(x, z, c).multiplyScalar(kind === 'reed' ? 1.5 : lift * 1.02));
    }
    for (const b of bins.values()) this.under.push(this.addChunk(b, this.group, false)); still(this.group);
  }

  /** Trees and rocks in full detail, without the undergrowth. */
  get solid() { this.seen = ''; return this.chunks.filter((c) => c.shapes).map((c) => { c.meshes[0].geometry = c.shapes![0]; return c.meshes[0]; }); }

  private seen = '';
  update(cam: THREE.Vector3, far: number) {
    const at = `${Math.round(cam.x)},${Math.round(cam.z)},${far}`; if (at === this.seen) return; this.seen = at;
    for (const c of this.chunks) { const d = Math.hypot(c.x - cam.x, c.z - cam.z), m = c.meshes[0]; m.visible = d < far * c.far + this.size * 0.72; if (c.shapes) m.geometry = c.shapes[d > SIMPLE_FROM ? 1 : 0]; }
  }
}
