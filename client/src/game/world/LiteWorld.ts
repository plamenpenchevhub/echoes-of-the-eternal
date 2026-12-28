import * as THREE from 'three';
import { CELL, GRID, heightGrid, WORLD_HALF } from '@echoes/shared';
import { LiteCells, liteMaterial, liteModel } from '../render/Lite';
import { gap, still } from '../render/scenery';
import type { Vegetation } from './Vegetation';

const SQUARE = 50, TILE = 20;

/** The whole region again for the Lowest preset, with a small fraction of the corners. Made the first time it is needed. */
export class LiteWorld {
  readonly group = new THREE.Group(); private squares: { o: THREE.Mesh; i: number; j: number; wide: THREE.Mesh | null }[]; private seen = '';
  private outside: THREE.Group; /** The same squares with only the biggest parts, for those further away. */ private distant: THREE.Group; private inside: THREE.Group; private land = new THREE.Group(); private tiles: { mesh: THREE.Mesh; fine: THREE.BufferGeometry; coarse: THREE.BufferGeometry; x: number; z: number }[] = [];

  constructor(terrain: THREE.Object3D, buildings: THREE.BufferGeometry[], crypt: THREE.BufferGeometry, veg: Vegetation) {
    const world = liteMaterial('world'), out = new LiteCells(SQUARE), away = new LiteCells(SQUARE), within = new LiteCells(30), m = new THREE.Matrix4(), tint = new THREE.Color(), models = new Map<THREE.BufferGeometry, ReturnType<typeof liteModel>[]>();
    for (const g of buildings) { out.add(g, 0.6); away.add(g, 1.08); }
    for (const im of veg.solid) { let l = models.get(im.geometry); const old = im.geometry.userData.lite as THREE.BufferGeometry; if (!l) models.set(im.geometry, (l = [liteModel(old, 1.3), liteModel(old, 2)])); for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); im.getColorAt(i, tint); out.instance(l[0], m, tint); away.instance(l[1], m, tint); } }
    within.add(crypt, 1.75, 3);
    this.outside = out.build(world); this.distant = away.build(world); this.inside = within.build(world);
    let map: THREE.Texture | null = null; terrain.traverse((o) => { if (o.name === 'terrain') map = ((o as THREE.Mesh).material as THREE.MeshLambertMaterial).map; });
    const mat = liteMaterial('ground', { map: { value: map } }), g = heightGrid();
    for (let j = 0; j < GRID - 1; j += TILE) for (let i = 0; i < GRID - 1; i += TILE) {
      const fine = tile(g, i, j, 1), mesh = new THREE.Mesh(fine, mat); this.land.add(mesh); this.tiles.push({ mesh, fine, coarse: tile(g, i, j, 4), x: -WORLD_HALF + (i + TILE / 2) * CELL, z: -WORLD_HALF + (j + TILE / 2) * CELL });
    }
    terrain.traverse((o) => { if (o.name === 'cap') this.land.add(new THREE.Mesh((o as THREE.Mesh).geometry, (o as THREE.Mesh).material)); });
    this.group.add(this.outside, this.distant, this.inside, this.land); still(this.group);
    this.squares = this.outside.children.map((o) => { const [i, j] = o.name.split(':').map(Number); return { o: o as THREE.Mesh, i, j, wide: (this.distant.children.find((w) => w.name === o.name) as THREE.Mesh | undefined) ?? null }; });
  }
  update(cam: THREE.Vector3, far: number, inCrypt: boolean, nearCrypt: boolean) {
    this.outside.visible = this.distant.visible = !inCrypt || cam.z > -118; this.inside.visible = nearCrypt;
    // What is in reach only changes when the camera has moved a little
    const at = `${Math.round(cam.x)},${Math.round(cam.z)},${far}`; if (at === this.seen) return; this.seen = at;
    for (const g of [this.outside, this.distant, this.inside]) for (const o of g.children) o.visible = gap(o as THREE.Mesh, cam) < far * 0.9;
    for (const { o, i, j, wide } of this.squares) { const dx = Math.max(i * SQUARE - cam.x, 0, cam.x - (i + 1) * SQUARE), dz = Math.max(j * SQUARE - cam.z, 0, cam.z - (j + 1) * SQUARE); if (Math.hypot(dx, dz) >= 14) o.visible = false; else if (wide) wide.visible = false; }
    for (const t of this.tiles) { const d = Math.hypot(t.x - cam.x, t.z - cam.z); t.mesh.visible = d < far + TILE * CELL * 0.75; t.mesh.geometry = d < TILE * CELL ? t.fine : t.coarse; }
  }
}

/** One square of ground. `step` 1 keeps every height, 4 keeps every fourth. A short skirt hides the seams between them. */
function tile(g: Float32Array, i0: number, j0: number, step: number) {
  const n = TILE / step + 1, pos: number[] = [], nor: number[] = [], idx: number[] = [], h = (i: number, j: number) => g[Math.min(GRID - 1, Math.max(0, j)) * GRID + Math.min(GRID - 1, Math.max(0, i))], edge: number[] = [];
  const put = (a: number, b: number, drop: number) => { const i = i0 + a * step, j = j0 + b * step, v = new THREE.Vector3(h(i - 1, j) - h(i + 1, j), 2 * CELL, h(i, j - 1) - h(i, j + 1)).normalize(); pos.push(-WORLD_HALF + i * CELL, h(i, j) - drop, -WORLD_HALF + j * CELL); nor.push(v.x, v.y, v.z); return pos.length / 3 - 1; };
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) put(a, b, 0);
  for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) { const k = b * n + a; idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
  if (step > 1) {
    for (let a = 0; a < n - 1; a++) edge.push(a); for (let b = 0; b < n - 1; b++) edge.push(b * n + n - 1); for (let a = n - 1; a > 0; a--) edge.push((n - 1) * n + a); for (let b = n - 1; b > 0; b--) edge.push(b * n);
    const low = edge.map((k) => put(k % n, Math.floor(k / n), 1.2)); edge.forEach((k, e) => { const f = (e + 1) % edge.length; idx.push(k, edge[f], low[e], edge[f], low[f], low[e]); });
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setIndex(idx); o.computeBoundingSphere(); return o;
}
