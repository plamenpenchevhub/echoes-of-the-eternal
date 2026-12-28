import * as THREE from 'three';
import { clamp, dist2, distToPath, forestDensity, heightAt, isCarved, makeRng, PLACES, slopeAt, TAU, worldLayout, WORLD_HALF, type TreeKind } from '@echoes/shared';
import { GeoBuilder } from '../render/GeoBuilder';
import { foliageMaterial } from '../render/materials';

/** Ready-made trees, several shapes per kind. Real trees grow to 6 to 10 metres. */
const tree = (name: string, scale: number, sway: number, leaf: string, bark: string) => () => new GeoBuilder().model(name, { leaf, bark }, [0, 0, 0], [0, 0, 0], scale, { sway }).build();
const MODELS: Record<TreeKind, (() => THREE.BufferGeometry)[]> = {
  pine: [tree('tree.pine', 1.2, 0.2, '#2f7a63', '#7d5b49')],
  oak: [tree('tree.oak', 1.95, 0.12, '#5a9340', '#8f6a50'), tree('tree.oak2', 1.3, 0.12, '#4d8a3e', '#80604b')],
  dead: [tree('tree.dead', 2.4, 0.05, '', '#6a5c6c'), tree('tree.dead2', 1.15, 0.08, '', '#5e5160')],
  birch: [tree('tree.birch', 1.3, 0.16, '#dba03c', '#d0c6bd')],
};
/** Rocks and bushes about one metre across. */
const rocks = ([['rock.a', 3], ['rock.d', 3.1], ['rock.k', 1.15]] as const).map(([n, k]) => () => new GeoBuilder().model(n, { stone: '#7f798f' }, [0, -0.15, 0], [0, 0, 0], k).build());
const bushes = ([['bush', 1.5], ['bush2', 1.35]] as const).map(([n, k]) => () => new GeoBuilder().model(n, { leaf: '#5d9444' }, [0, -0.12, 0], [0, 0, 0], k, { sway: 0.05 }).build());

const small = {
  grass: () => {
    const b = new GeoBuilder();
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = 0.05 + (i % 3) * 0.12, h = 0.34 + (i % 4) * 0.11, g = new THREE.BufferGeometry(), lean = 0.16;
      g.setAttribute('position', new THREE.Float32BufferAttribute([-0.045, 0, 0, 0.045, 0, 0, lean, h, 0.05], 3));
      b.add(g, i % 2 ? '#7d9f4c' : '#668d42', [Math.sin(a) * r, 0, Math.cos(a) * r], [0, a, 0], { shade: 0.55, sway: 0.05, up: true });
    }
    return b.build();
  },
  tuft: () => new GeoBuilder().model('grass', { leaf: '#77a04a' }, [0, 0, 0], [0, 0, 0], 0.9, { sway: 0.08 }).build(),
  fern: () => { const b = new GeoBuilder(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.17, 0.45, 0.42, 0, 0.32, 1, 0, 0, 0, 0, 0.32, 1, -0.17, 0.45, 0.42], 3)); b.add(g, i % 2 ? '#3f8a58' : '#317048', [0, 0, 0], [0, a, 0], { shade: 0.5, sway: 0.03, up: true }); } return b.build(); },
  mushroom: () => { const b = new GeoBuilder(); for (const [x, z, s] of [[0, 0, 1], [0.24, 0.12, 0.65], [-0.18, 0.2, 0.5]]) { b.cyl(0.05 * s, 0.07 * s, 0.4 * s, '#cfe9e4', [x, 0.2 * s, z], undefined, { glow: 0.2 }, 5); b.cone(0.22 * s, 0.2 * s, '#3fd8d0', [x, 0.46 * s, z], undefined, { glow: 0.95 }, 7); } return b.build(); },
  reed: () => { const b = new GeoBuilder(); for (let i = 0; i < 6; i++) { const a = i * 2.4, r = 0.06 + (i % 3) * 0.13, h = 0.9 + (i % 4) * 0.28; b.cone(0.035, h, i % 2 ? '#6f7a3c' : '#566132', [Math.sin(a) * r, h / 2, Math.cos(a) * r], [Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12], { shade: 0.5, sway: 0.09 }, 3); if (i % 2) b.cyl(0.04, 0.04, 0.22, '#5a3d2a', [Math.sin(a) * r * 1.6, h * 0.93, Math.cos(a) * r * 1.6], undefined, { sway: 0.09 }, 5); } return b.build(); },
  flower: () => { const b = new GeoBuilder(); for (const [x, z, h] of [[0, 0, 0.42], [0.2, 0.1, 0.32], [-0.14, 0.16, 0.36]]) { b.cyl(0.012, 0.016, h, '#4f8a3f', [x, h / 2, z], undefined, { sway: 0.03 }, 3); b.ball(0.085, '#ffffff', [x, h + 0.03, z], [1, 0.6, 1], { shade: 0.8, sway: 0.03 }, 0); } return b.build(); },
};
type SmallKind = keyof typeof small;

/** Paving, ash and trodden earth, where little or nothing grows. */
const bare = (x: number, z: number, roll: number) => (Math.abs(x - PLACES.choir.x) < 9 && Math.abs(z - PLACES.choir.z) < 14 && roll < 0.8) || (dist2(x, z, PLACES.starfall.x, PLACES.starfall.z) < 17 && roll < 0.93) || (dist2(x, z, PLACES.boneyard.x, -6) < 20 && roll < 0.6) || (Math.abs(x) < 11 && z > 147) || (dist2(x, z, PLACES.keep.x, PLACES.keep.z) < 17 && roll < 0.55) || dist2(x, z, -50, -67) < 8;

interface Chunk { x: number; z: number; meshes: THREE.InstancedMesh[]; far: number; /** Up close, and the simpler shape for the distance. */ shapes?: [THREE.BufferGeometry, THREE.BufferGeometry] }
/** Squares whose middle is further away than this use the simpler trees. Shadows end long before it. */
const SIMPLE_FROM = 88;

/** Trees, rocks and undergrowth, instanced per 50 m chunk so whole chunks can be skipped. */
export class Vegetation {
  readonly group = new THREE.Group();
  private chunks: Chunk[] = [];
  private under: THREE.InstancedMesh[] = [];
  private size = 50;

  constructor() {
    const layout = worldLayout(), geos = Object.fromEntries(Object.entries(MODELS).map(([k, f]) => [k, f.map((m) => m())])) as Record<TreeKind, THREE.BufferGeometry[]>;
    const rng = makeRng(5), tint = new THREE.Color(), bins = new Map<string, { g: THREE.BufferGeometry; m: THREE.Matrix4[]; c: THREE.Color[]; x: number; z: number; far: number }>();
    const put = (key: string, g: THREE.BufferGeometry, m: THREE.Matrix4, c: THREE.Color, x: number, z: number, far: number) => {
      const i = Math.floor((x + WORLD_HALF) / this.size), j = Math.floor((z + WORLD_HALF) / this.size), id = `${key}:${i}:${j}`;
      let b = bins.get(id); if (!b) bins.set(id, (b = { g, m: [], c: [], x: (i + 0.5) * this.size - WORLD_HALF, z: (j + 0.5) * this.size - WORLD_HALF, far }));
      b.m.push(m); b.c.push(c);
    };
    const mat = (x: number, y: number, z: number, rot: number, s: number, sy = s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(s, sy, s));
    for (const t of layout.trees) {
      // Oaks near the crypt road and deep west turn crimson and violet.
      const mood = clamp((-t.z + 10) / 80, 0, 1), r = rng();
      if (t.kind === 'oak' && r < 0.18 + mood * 0.5) tint.setRGB(1.7, 0.55, 0.75); else tint.setHSL(0.1 + r * 0.12, 0.25, 0.8 + rng() * 0.12);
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
    const simple = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
    for (const b of bins.values()) { if (!simple.has(b.g)) simple.set(b.g, GeoBuilder.distant(b.g, 0.3)); this.addChunk(b, this.group, true); this.chunks[this.chunks.length - 1].shapes = [b.g, simple.get(b.g)!]; }
  }

  private addChunk(b: { g: THREE.BufferGeometry; m: THREE.Matrix4[]; c: THREE.Color[]; x: number; z: number; far: number }, parent: THREE.Group, shadow: boolean) {
    const im = new THREE.InstancedMesh(b.g, foliageMaterial, b.m.length);
    b.m.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, b.c[i]); });
    im.castShadow = shadow; im.receiveShadow = shadow; im.computeBoundingSphere();
    parent.add(im); this.chunks.push({ x: b.x, z: b.z, meshes: [im], far: b.far });
    return im;
  }

  /** Rebuilds grass, ferns, flowers and glowing mushrooms for the chosen density. */
  setDensity(density: number) {
    for (const m of this.under) { this.group.remove(m); m.dispose(); }
    this.chunks = this.chunks.filter((c) => !this.under.includes(c.meshes[0])); this.under = [];
    if (density <= 0) return;
    const rng = makeRng(99), bins = new Map<string, { g: THREE.BufferGeometry; m: THREE.Matrix4[]; c: THREE.Color[]; x: number; z: number; far: number }>();
    const geos = { grass: small.grass(), tuft: small.tuft(), fern: small.fern(), mushroom: small.mushroom(), reed: small.reed(), flower: small.flower() };
    const flowers = ['#ffd45e', '#f27ba0', '#a78bfa', '#f4efe6', '#6fc5ff'].map((c) => new THREE.Color(c)), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), size = 33.4;
    const n = Math.round(70000 * density);
    for (let k = 0; k < n; k++) {
      const x = (rng() * 2 - 1) * 172, z = (rng() * 2 - 1) * 172, roll = rng(), s0 = rng(), rot = rng() * TAU;
      if (isCarved(x, z) || distToPath(x, z) < 2.3 || dist2(x, z, 0, 50) < 14.5 || dist2(x, z, PLACES.ruins.x, PLACES.ruins.z) < 9) continue;
      const y = heightAt(x, z), mire = dist2(x, z, PLACES.mire.x, PLACES.mire.z) < 46, shore = y > -0.55 && y < 0.55 && (mire || dist2(x, z, PLACES.lake.x, PLACES.lake.z) < 40);
      if ((y < 0.35 && !(shore && roll < 0.4)) || y > 26 || slopeAt(x, z) > 0.8 || bare(x, z, roll)) continue;
      const f = forestDensity(x, z), camp = dist2(x, z, PLACES.camp.x, PLACES.camp.z) < 21;
      if (camp && roll > 0.2) continue;
      const old = dist2(x, z, PLACES.heartwood.x, PLACES.heartwood.z), kind: SmallKind = shore && roll < 0.4 ? 'reed' : mire && roll > 0.4 && roll < 0.414 ? 'mushroom' : old < 24 && roll < 0.05 ? 'mushroom' : f > 0.35 && roll < 0.1 ? 'fern' : f > 0.3 && roll < 0.118 ? 'mushroom' : roll > 0.955 && z > -50 ? 'flower' : roll > 0.9 ? 'tuft' : 'grass';
      const s = kind === 'grass' ? 0.75 + s0 * 0.75 : 0.7 + s0 * 0.8, i = Math.floor((x + WORLD_HALF) / size), j = Math.floor((z + WORLD_HALF) / size), id = `${kind}:${i}:${j}`;
      let b = bins.get(id); if (!b) bins.set(id, (b = { g: geos[kind], m: [], c: [], x: (i + 0.5) * size - WORLD_HALF, z: (j + 0.5) * size - WORLD_HALF, far: kind === 'mushroom' ? 0.8 : 0.42 }));
      b.m.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.03, z), q.setFromAxisAngle(up, rot), new THREE.Vector3(s, s, s)));
      const dry = clamp((-z - 30) / 40, 0, 1);
      b.c.push(kind === 'flower' ? flowers[Math.floor(rng() * 5)] : kind === 'grass' || kind === 'tuft' ? old < 24 ? new THREE.Color(1.5 + s0 * 0.3, 0.92, 0.5) : mire ? new THREE.Color(0.72 + s0 * 0.2, 0.78, 0.5) : new THREE.Color(0.9 + s0 * 0.25 + dry * 0.2, 1 - dry * 0.12, 0.85 - dry * 0.05) : new THREE.Color(1, 1, 1));
    }
    for (const b of bins.values()) this.under.push(this.addChunk(b, this.group, false));
  }

  /** Trees and rocks in full detail, without the undergrowth. */
  get solid() { return this.chunks.filter((c) => c.shapes).map((c) => { c.meshes[0].geometry = c.shapes![0]; return c.meshes[0]; }); }

  update(cam: THREE.Vector3, far: number) {
    for (const c of this.chunks) { const d = Math.hypot(c.x - cam.x, c.z - cam.z), m = c.meshes[0]; m.visible = d < far * c.far + this.size * 0.72; if (c.shapes) m.geometry = c.shapes[d > SIMPLE_FROM ? 1 : 0]; }
  }
}
