import RAPIER from '@dimforge/rapier3d-compat';
import { HOME_BOUND, HOME_CELL, HOME_GRID, HOME_HALF, homeGrid, homeLayout, homeX, type RaceId, CELL, CRYPT_ROOMS, DELVE_CEIL, DELVE_FLOOR, roomColliders, slotX, type Collider, type DelveRoom, GRID, heightGrid, isCarved, naturalHeight, worldLayout, WORLD_BOUND, WORLD_HALF } from '@echoes/shared';

const SOLID = 1, SMALL = 2, BODY = 4;
const groups = (member: number, filter: number) => ((member << 16) | filter) >>> 0;
let ready: Promise<void> | null = null;

/** Quads of the hill above the crypt, taken from the terrain before it was carved. */
export function cryptCap(): { positions: Float32Array; indices: Uint32Array } {
  const pos: number[] = [], idx: number[] = [], id = new Map<number, number>();
  const vert = (i: number, j: number) => {
    const k = j * GRID + i; let v = id.get(k);
    if (v === undefined) { const x = -WORLD_HALF + i * CELL, z = -WORLD_HALF + j * CELL; v = pos.length / 3; pos.push(x, naturalHeight(x, z), z); id.set(k, v); }
    return v;
  };
  const carved = (i: number, j: number) => isCarved(-WORLD_HALF + i * CELL, -WORLD_HALF + j * CELL);
  for (let j = 0; j < GRID - 1; j++) for (let i = 0; i < GRID - 1; i++) {
    if (-WORLD_HALF + (j + 1) * CELL > -108) break;
    if (!carved(i, j) && !carved(i + 1, j) && !carved(i, j + 1) && !carved(i + 1, j + 1)) continue;
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1);
    idx.push(a, c, b, b, c, d);
  }
  return { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
}

/** Static collision world plus the player's kinematic capsule. */
export class Physics {
  private world!: RAPIER.World;
  private controller!: RAPIER.KinematicCharacterController;
  private body!: RAPIER.Collider;
  private room: RAPIER.Collider[] = [];
  static readonly RADIUS = 0.42;
  static readonly HALF = 0.5;

  static async create() {
    ready ??= RAPIER.init();
    await ready;
    const p = new Physics();
    p.build();
    return p;
  }

  private build() {
    const w = (this.world = new RAPIER.World({ x: 0, y: -22, z: 0 }));
    const g = heightGrid(), verts = new Float32Array(GRID * GRID * 3), tris = new Uint32Array((GRID - 1) * (GRID - 1) * 6);
    for (let j = 0, n = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { verts[n++] = -WORLD_HALF + i * CELL; verts[n++] = g[j * GRID + i]; verts[n++] = -WORLD_HALF + j * CELL; }
    for (let j = 0, n = 0; j < GRID - 1; j++) for (let i = 0; i < GRID - 1; i++) { const a = j * GRID + i, b = a + 1, c = a + GRID, d = c + 1; tris.set([a, c, b, b, c, d], n); n += 6; }
    const solid = groups(SOLID, 0xffff), small = groups(SMALL, 0xffff);
    w.createCollider(RAPIER.ColliderDesc.trimesh(verts, tris).setCollisionGroups(solid));
    const cap = cryptCap();
    w.createCollider(RAPIER.ColliderDesc.trimesh(cap.positions, cap.indices).setCollisionGroups(solid));
    for (const c of worldLayout().colliders) this.put(c);
    for (const r of Object.values(CRYPT_ROOMS)) w.createCollider(RAPIER.ColliderDesc.cuboid((r.x1 - r.x0) / 2 + 1, 0.25, (r.z1 - r.z0) / 2).setTranslation((r.x0 + r.x1) / 2, r.ceil + 0.25, (r.z0 + r.z1) / 2).setCollisionGroups(solid));
    for (const [x, z, hx, hz] of [[WORLD_BOUND + 1, 0, 1, 200], [-WORLD_BOUND - 1, 0, 1, 200], [0, WORLD_BOUND + 1, 200, 1], [0, -WORLD_BOUND - 1, 200, 1]]) w.createCollider(RAPIER.ColliderDesc.cuboid(hx, 120, hz).setTranslation(x, 40, z).setCollisionGroups(small));
    this.body = w.createCollider(RAPIER.ColliderDesc.capsule(Physics.HALF, Physics.RADIUS).setCollisionGroups(groups(BODY, SOLID | SMALL)));
    const k = (this.controller = w.createCharacterController(0.04));
    k.setMaxSlopeClimbAngle((50 * Math.PI) / 180); k.setMinSlopeSlideAngle((56 * Math.PI) / 180);
    k.enableAutostep(0.45, 0.2, false); k.enableSnapToGround(0.45); k.setSlideEnabled(true);
    w.step();
  }

  private put(c: Collider) {
    const h = (c.y1 - c.y0) / 2, y = (c.y0 + c.y1) / 2, solid = groups(SOLID, 0xffff), small = groups(SMALL, 0xffff);
    return this.world.createCollider(c.k === 'cyl' ? RAPIER.ColliderDesc.cylinder(h, c.r).setTranslation(c.x, y, c.z).setCollisionGroups(small)
      : RAPIER.ColliderDesc.cuboid(c.hx, h, c.hz).setTranslation(c.x, y, c.z).setRotation({ x: 0, y: Math.sin(c.rot / 2), z: 0, w: Math.cos(c.rot / 2) }).setCollisionGroups(Math.max(c.hx, c.hz) > 1.2 && c.y1 - c.y0 > 2.6 ? solid : small));
  }
  /** Puts a room of the Deep in place of the one before, or takes it away. */
  setRoom(r: DelveRoom | null) {
    for (const c of this.room) this.world.removeCollider(c, false); this.room = [];
    if (r) { const slab = (y: number) => this.world.createCollider(RAPIER.ColliderDesc.cuboid(40, 0.5, 40).setTranslation(slotX(r.slot), y, 0).setCollisionGroups(groups(SOLID, 0xffff))); this.room = [...roomColliders(r).map((c) => this.put(c)), slab(DELVE_FLOOR - 0.5), slab(DELVE_CEIL + 0.5)]; }
    this.world.step();
  }

  private home: RAPIER.Collider[] = [];
  /** Puts the ground and walls of a homeland in place, or takes them away. */
  setHome(race: RaceId | null) {
    for (const c of this.home) this.world.removeCollider(c, false); this.home = [];
    if (race) {
      const g = homeGrid(race), N = HOME_GRID, ox = homeX(race), verts = new Float32Array(N * N * 3), tris = new Uint32Array((N - 1) * (N - 1) * 6), B = HOME_BOUND;
      for (let j = 0, n = 0; j < N; j++) for (let i = 0; i < N; i++) { verts[n++] = ox - HOME_HALF + i * HOME_CELL; verts[n++] = g[j * N + i]; verts[n++] = -HOME_HALF + j * HOME_CELL; }
      for (let j = 0, n = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + 1, c = a + N; tris.set([a, c, b, b, c, c + 1], n); n += 6; }
      this.home = [this.world.createCollider(RAPIER.ColliderDesc.trimesh(verts, tris).setCollisionGroups(groups(SOLID, 0xffff))), ...homeLayout(race).colliders.map((c) => this.put(c)), ...[[B + 1, 0, 1, 100], [-B - 1, 0, 1, 100], [0, B + 1, 100, 1], [0, -B - 1, 100, 1]].map(([x, z, hx, hz]) => this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, 120, hz).setTranslation(ox + x, 40, z).setCollisionGroups(groups(SMALL, 0xffff))))];
    }
    this.world.step();
  }

  /** Moves the capsule and returns the new foot position. */
  move(pos: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }) {
    const lift = Physics.HALF + Physics.RADIUS;
    this.body.setTranslation({ x: pos.x, y: pos.y + lift, z: pos.z });
    this.controller.computeColliderMovement(this.body, d, undefined, groups(BODY, SOLID | SMALL));
    const m = this.controller.computedMovement();
    return { x: pos.x + m.x, y: pos.y + m.y, z: pos.z + m.z, grounded: this.controller.computedGrounded() };
  }

  /** Distance to the first solid surface, ignoring trees and small props. */
  ray(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, max: number): number {
    const hit = this.world.castRay(new RAPIER.Ray(o, d), max, true, undefined, groups(0xffff, SOLID), this.body);
    return hit ? hit.timeOfImpact : max;
  }
  dispose() { this.world.free(); }
}
