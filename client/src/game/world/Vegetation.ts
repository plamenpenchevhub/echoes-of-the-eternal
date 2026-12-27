import * as THREE from 'three';
import { clamp, dist2, distToPath, forestDensity, heightAt, isCarved, makeRng, PLACES, slopeAt, TAU, worldLayout, WORLD_HALF, type TreeKind } from '@echoes/shared';
import { GeoBuilder } from '../render/GeoBuilder';
import { foliageMaterial } from '../render/materials';

const wob = GeoBuilder.wobble;
function leafBlob(b: GeoBuilder, r: number, color: string, x: number, y: number, z: number, sq = 0.78, seed = 1) {
  b.add(wob(new THREE.IcosahedronGeometry(r, 1), r * 0.13, seed).scale(1, sq, 1), color, [x, y, z], undefined, { shade: 0.5, jitter: 0.1, sway: 0.07 });
}
function branch(b: GeoBuilder, x: number, y: number, z: number, yaw: number, pitch: number, len: number, r: number, color: string, depth: number) {
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const mid = new THREE.Vector3(x, y, z).addScaledVector(dir, len / 2), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
  b.cyl(r * 0.5, r, len, color, [mid.x, mid.y, mid.z], [e.x, e.y, e.z], { shade: 0.8 }, 5);
  if (depth) for (const s of [-1, 1]) branch(b, x + dir.x * len * 0.92, y + dir.y * len * 0.92, z + dir.z * len * 0.92, yaw + s * 0.8, pitch + 0.25 * s, len * 0.66, r * 0.5, color, depth - 1);
}

const MODELS: Record<TreeKind, () => THREE.BufferGeometry> = {
  pine: () => {
    const b = new GeoBuilder();
    b.cyl(0.16, 0.42, 3, '#5a4036', [0, 1.4, 0]);
    const tones = ['#1f5b50', '#26695a', '#2f7a63', '#3d8d6d', '#58a57c'];
    for (let i = 0; i < 5; i++) {
      const r = 2.35 - i * 0.42, g = new THREE.ConeGeometry(r, 2.5 - i * 0.16, 9, 1), a = g.getAttribute('position');
      // Every other tip droops, which gives the skirt a jagged edge.
      for (let k = 0; k < a.count; k++) if (a.getY(k) < 0 && Math.hypot(a.getX(k), a.getZ(k)) > 0.2) { const id = Math.round((Math.atan2(a.getZ(k), a.getX(k)) / TAU) * 9 + 9) % 2; a.setY(k, a.getY(k) - (id ? 0.32 : -0.12)); if (!id) { a.setX(k, a.getX(k) * 0.8); a.setZ(k, a.getZ(k) * 0.8); } }
      b.add(g, tones[i], [0, 2.7 + i * 1.32, 0], [0.03 * (i % 2 ? 1 : -1), i * 0.7, 0], { shade: 0.5, sway: 0.03 + i * 0.035 });
    }
    return b.build();
  },
  oak: () => {
    const b = new GeoBuilder();
    b.taper(1.05, 1.05, 0.55, 0.55, 2.8, '#5b4436', [0, 1.3, 0], [0.05, 0.4, 0.05]);
    for (const a of [0.4, 2.3, 4.4]) b.taper(0.5, 0.34, 0.12, 0.12, 1.1, '#5b4436', [Math.sin(a) * 0.62, 0.32, Math.cos(a) * 0.62], [0.9, a + Math.PI, 0]);
    branch(b, 0, 2.4, 0, 0.7, 0.9, 1.9, 0.26, '#5b4436', 0); branch(b, 0, 2.3, 0, 3.4, 0.8, 1.9, 0.24, '#5b4436', 0);
    leafBlob(b, 1.75, '#4a7f3a', 0.2, 4.7, 0, 0.8, 1); leafBlob(b, 1.35, '#5a9340', 1.35, 4, 0.8, 0.75, 2); leafBlob(b, 1.3, '#3f7038', -1.35, 4.1, -0.6, 0.75, 3); leafBlob(b, 1.1, '#6fa648', -0.3, 5.7, 0.5, 0.8, 4); leafBlob(b, 1.05, '#3b6a3a', 0.2, 3.8, -1.35, 0.7, 5);
    return b.build();
  },
  dead: () => {
    const b = new GeoBuilder(), c = '#5e5160';
    b.taper(0.8, 0.8, 0.36, 0.36, 3, c, [0, 1.4, 0], [0.08, 0.3, -0.06]);
    branch(b, -0.1, 2.6, 0.1, 0.4, 1, 2.1, 0.2, c, 2); branch(b, -0.1, 2.4, 0.1, 2.6, 0.75, 1.8, 0.17, c, 2); branch(b, 0, 2, 0, 4.6, 0.55, 1.6, 0.15, c, 1);
    for (const a of [0, 2.1, 4.2]) b.taper(0.4, 0.26, 0.08, 0.08, 1.1, c, [Math.sin(a) * 0.5, 0.25, Math.cos(a) * 0.5], [1, a + Math.PI, 0]);
    return b.build();
  },
  birch: () => {
    const b = new GeoBuilder();
    b.cyl(0.13, 0.24, 4.2, '#d9d3cd', [0, 2, 0], [0.03, 0, 0.05], { shade: 0.85 }, 6);
    for (let i = 0; i < 5; i++) b.box(0.4, 0.09, 0.2, '#3d3640', [0.04, 0.7 + i * 0.7, 0.13], [0, i * 1.7, 0]);
    leafBlob(b, 1.15, '#d99a3a', 0, 4.4, 0, 1.05, 6); leafBlob(b, 0.85, '#e8b64a', 0.65, 3.6, 0.35, 0.95, 7); leafBlob(b, 0.8, '#c97d33', -0.6, 3.8, -0.35, 0.95, 8); leafBlob(b, 0.7, '#f0c862', 0.1, 5.5, 0.1, 1, 9);
    return b.build();
  },
};

const small = {
  rock: () => { const b = new GeoBuilder(); b.add(wob(new THREE.IcosahedronGeometry(1, 1), 0.2, 3).scale(1.1, 0.8, 1), '#77718c', [0, 0.2, 0], undefined, { shade: 0.5, jitter: 0.12 }); b.add(wob(new THREE.IcosahedronGeometry(0.72, 1), 0.14, 5).scale(1.1, 0.35, 1), '#5f8150', [-0.1, 0.86, 0], undefined, { shade: 0.8 }); return b.build(); },
  grass: () => {
    const b = new GeoBuilder();
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = 0.05 + (i % 3) * 0.12, h = 0.34 + (i % 4) * 0.11, g = new THREE.BufferGeometry(), lean = 0.16;
      g.setAttribute('position', new THREE.Float32BufferAttribute([-0.045, 0, 0, 0.045, 0, 0, lean, h, 0.05], 3));
      b.add(g, i % 2 ? '#7d9f4c' : '#668d42', [Math.sin(a) * r, 0, Math.cos(a) * r], [0, a, 0], { shade: 0.55, sway: 0.05, up: true });
    }
    return b.build();
  },
  fern: () => { const b = new GeoBuilder(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.17, 0.45, 0.42, 0, 0.32, 1, 0, 0, 0, 0, 0.32, 1, -0.17, 0.45, 0.42], 3)); b.add(g, i % 2 ? '#3f8a58' : '#317048', [0, 0, 0], [0, a, 0], { shade: 0.5, sway: 0.03, up: true }); } return b.build(); },
  mushroom: () => { const b = new GeoBuilder(); for (const [x, z, s] of [[0, 0, 1], [0.24, 0.12, 0.65], [-0.18, 0.2, 0.5]]) { b.cyl(0.05 * s, 0.07 * s, 0.4 * s, '#cfe9e4', [x, 0.2 * s, z], undefined, { glow: 0.2 }, 5); b.cone(0.22 * s, 0.2 * s, '#3fd8d0', [x, 0.46 * s, z], undefined, { glow: 0.95 }, 7); } return b.build(); },
  flower: () => { const b = new GeoBuilder(); for (const [x, z, h] of [[0, 0, 0.42], [0.2, 0.1, 0.32], [-0.14, 0.16, 0.36]]) { b.cyl(0.012, 0.016, h, '#4f8a3f', [x, h / 2, z], undefined, { sway: 0.03 }, 3); b.ball(0.085, '#ffffff', [x, h + 0.03, z], [1, 0.6, 1], { shade: 0.8, sway: 0.03 }, 0); } return b.build(); },
};
type SmallKind = keyof typeof small;

interface Chunk { x: number; z: number; meshes: THREE.InstancedMesh[]; far: number }

/** Trees, rocks and undergrowth, instanced per 50 m chunk so whole chunks can be skipped. */
export class Vegetation {
  readonly group = new THREE.Group();
  private chunks: Chunk[] = [];
  private under: THREE.InstancedMesh[] = [];
  private size = 50;

  constructor() {
    const layout = worldLayout(), geos = Object.fromEntries(Object.entries(MODELS).map(([k, f]) => [k, f()])) as Record<TreeKind, THREE.BufferGeometry>;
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
      put(t.kind, geos[t.kind], mat(t.x, t.y, t.z, t.rot, t.s * 1.12, t.s * (1.05 + rng() * 0.25)), tint.clone(), t.x, t.z, 1);
    }
    const rock = small.rock();
    for (const r of layout.rocks) put('rock', rock, mat(r.x, r.y - r.s * 0.12, r.z, r.rot, r.s), tint.setScalar(0.85 + rng() * 0.25).clone(), r.x, r.z, 1);
    for (const b of bins.values()) this.addChunk(b, this.group, true);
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
    const geos = { grass: small.grass(), fern: small.fern(), mushroom: small.mushroom(), flower: small.flower() };
    const flowers = ['#ffd45e', '#f27ba0', '#a78bfa', '#f4efe6', '#6fc5ff'].map((c) => new THREE.Color(c)), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), size = 33.4;
    const n = Math.round(70000 * density);
    for (let k = 0; k < n; k++) {
      const x = (rng() * 2 - 1) * 172, z = (rng() * 2 - 1) * 172, roll = rng(), s0 = rng(), rot = rng() * TAU;
      if (isCarved(x, z) || distToPath(x, z) < 2.3 || dist2(x, z, 0, 50) < 14.5 || dist2(x, z, PLACES.ruins.x, PLACES.ruins.z) < 9) continue;
      const y = heightAt(x, z); if (y < 0.35 || y > 26 || slopeAt(x, z) > 0.8) continue;
      const f = forestDensity(x, z), camp = dist2(x, z, PLACES.camp.x, PLACES.camp.z) < 21;
      if (camp && roll > 0.2) continue;
      const kind: Exclude<SmallKind, 'rock'> = f > 0.35 && roll < 0.1 ? 'fern' : f > 0.3 && roll < 0.118 ? 'mushroom' : roll > 0.955 && z > -50 ? 'flower' : 'grass';
      const s = kind === 'grass' ? 0.75 + s0 * 0.75 : 0.7 + s0 * 0.8, i = Math.floor((x + WORLD_HALF) / size), j = Math.floor((z + WORLD_HALF) / size), id = `${kind}:${i}:${j}`;
      let b = bins.get(id); if (!b) bins.set(id, (b = { g: geos[kind], m: [], c: [], x: (i + 0.5) * size - WORLD_HALF, z: (j + 0.5) * size - WORLD_HALF, far: kind === 'mushroom' ? 0.8 : 0.42 }));
      b.m.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.03, z), q.setFromAxisAngle(up, rot), new THREE.Vector3(s, s, s)));
      const dry = clamp((-z - 30) / 40, 0, 1);
      b.c.push(kind === 'flower' ? flowers[Math.floor(rng() * 5)] : kind === 'grass' ? new THREE.Color(0.9 + s0 * 0.25 + dry * 0.2, 1 - dry * 0.12, 0.85 - dry * 0.05) : new THREE.Color(1, 1, 1));
    }
    for (const b of bins.values()) this.under.push(this.addChunk(b, this.group, false));
  }

  /** Trees and rocks, without the undergrowth. */
  get solid() { return this.chunks.filter((c) => !this.under.includes(c.meshes[0])).map((c) => c.meshes[0]); }

  update(cam: THREE.Vector3, far: number) {
    for (const c of this.chunks) c.meshes[0].visible = Math.hypot(c.x - cam.x, c.z - cam.z) < far * c.far + this.size * 0.72;
  }
}
