import * as THREE from 'three';
import { angleDiff, distToPath, heightAt, makeRng, resolveCircle, slopeAt, TAU } from '@echoes/shared';
import type { Particles } from '../combat/Particles';
import { GeoBuilder } from '../render/GeoBuilder';
import { worldMaterial } from '../render/materials';

/** Animals are painted with soft strokes instead of wood or stone. */
const fur = () => { const b = new GeoBuilder(); b.defaults = { surface: 'plain' }; return b; };

/** Where deer graze, and how many. */
const HERDS = [[-46, 88, 4], [70, 24, 4], [44, 112, 3], [-122, 74, 3]] as const;
const RABBITS = [[-18, 82], [30, 76], [52, 42], [-46, 28], [76, 118], [-84, 104], [24, 6], [-28, -26]] as const;
/** Crows that sit on the ground until somebody comes close. */
const FLOCKS = [[-55, -67], [-128, -40], [10, -74], [62, -44], [122, -10], [-80, -14]] as const;
const ROOST = 7, FEET = [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const;

interface Beast { x: number; y: number; z: number; yaw: number; home: readonly [number, number]; goal: [number, number] | null; pause: number; fear: number; beat: number; speed: number; size: number }
interface Crow { x: number; y: number; z: number; yaw: number; flock: number; turn: number }

const open = (x: number, z: number) => { const y = heightAt(x, z); return y > 0.4 && slopeAt(x, z) < 0.6; };

/** Deer, rabbits and crows. They only exist on this screen, harm nobody, and run or fly from whoever comes near. */
export class Wildlife {
  readonly group = new THREE.Group();
  private deer: Beast[] = []; private rabbits: Beast[] = []; private crows: Crow[] = []; private up = FLOCKS.map(() => ({ t: 0, calm: 0 })); private time = 0;
  private bodies: THREE.InstancedMesh; private legs: THREE.InstancedMesh; private hares: THREE.InstancedMesh; private sitting: THREE.InstancedMesh; private flying: THREE.InstancedMesh;
  private m = new THREE.Matrix4(); private n = new THREE.Matrix4(); private p = new THREE.Vector3(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private s = new THREE.Vector3();

  constructor() {
    const rng = makeRng(23), near = (hx: number, hz: number, r: number): [number, number] => { for (let i = 0; i < 24; i++) { const x = hx + (rng() - 0.5) * r * 2, z = hz + (rng() - 0.5) * r * 2; if (open(x, z)) return [x, z]; } return [hx, hz]; };
    const beast = (home: readonly [number, number], size: number, speed: number): Beast => { const [x, z] = near(home[0], home[1], 6); return { x, z, y: heightAt(x, z), yaw: rng() * TAU, home, goal: null, pause: rng() * 6, fear: 0, beat: rng() * 6, speed, size }; };
    for (const [x, z, n] of HERDS) for (let i = 0; i < n; i++) this.deer.push(beast([x, z], i === 0 ? 1.1 : 0.78 + rng() * 0.18, 9.2));
    for (const h of RABBITS) for (let i = 0; i < 2; i++) this.rabbits.push(beast(h, 0.85 + rng() * 0.3, 7));
    FLOCKS.forEach(([x, z], flock) => { for (let i = 0; i < ROOST; i++) { const [a, b] = near(x, z, 3.4); this.crows.push({ x: a, z: b, y: heightAt(a, b), yaw: rng() * TAU, flock, turn: rng() * TAU }); } });
    const many = (g: THREE.BufferGeometry, n: number, mat: THREE.Material = worldMaterial) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m); return m; };
    this.bodies = many(deer(), this.deer.length); this.bodies.castShadow = true; this.legs = many(fur().taper(0.1, 0.12, 0.17, 0.2, 0.42, '#7d5a40', [0, -0.18, 0]).taper(0.07, 0.07, 0.08, 0.08, 0.46, '#4a3628', [0, -0.58, 0]).build(), this.deer.length * 4);
    this.hares = many(rabbit(), this.rabbits.length); this.sitting = many(crow(), this.crows.length);
    const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, 0, 0, -0.3, 0.6, 0.3, -0.12, 0, 0, 0.3, -0.6, 0.3, -0.12, 0, 0, -0.3], 3)); this.flying = many(wing, this.crows.length, new THREE.MeshBasicMaterial({ color: '#1d1826', side: THREE.DoubleSide }));
  }

  private set(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, yaw: number, pitch: number, sx: number, sy = sx, sz = sx) { this.e.set(pitch, yaw, 0); mesh.setMatrixAt(i, this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e), this.s.set(sx, sy, sz))); }

  /** Wander, stop, and bolt away from the player. Returns the speed of the step. */
  private roam(b: Beast, dt: number, focus: THREE.Vector3, shy: number, range: number) {
    const d = Math.hypot(b.x - focus.x, b.z - focus.z); if (d < shy && b.fear <= 0) { b.fear = 2.2 + Math.random() * 1.6; b.goal = null; } b.fear = Math.max(0, b.fear - dt);
    let want = b.yaw, v = 0;
    if (b.fear > 0) { want = Math.atan2(b.x - focus.x, b.z - focus.z) + Math.sin(b.beat * 0.3) * 0.5; v = b.speed; }
    else if (b.goal) { const gx = b.goal[0] - b.x, gz = b.goal[1] - b.z; want = Math.atan2(gx, gz); const home = Math.hypot(b.x - b.home[0], b.z - b.home[1]) > range * 2; v = home && d > shy * 2 ? b.speed * 0.45 : b.speed * 0.13; if (Math.hypot(gx, gz) < 0.6) { b.goal = null; b.pause = 3 + Math.random() * 8; } }
    else if ((b.pause -= dt) <= 0) b.goal = [b.home[0] + (Math.random() - 0.5) * range * 2, b.home[1] + (Math.random() - 0.5) * range * 2];
    if (v) {
      b.yaw += angleDiff(b.yaw, want) * Math.min(1, dt * (b.fear > 0 ? 7 : 3)); const x = b.x + Math.sin(b.yaw) * v * dt, z = b.z + Math.cos(b.yaw) * v * dt, r = resolveCircle(x, heightAt(x, z), z, 0.35 * b.size);
      if (open(r.x, r.z)) { b.x = r.x; b.z = r.z; if (r.hit) b.yaw += dt * 5; } else { b.yaw += dt * 6; b.goal = null; b.pause = 0; } b.beat += dt * (b.fear > 0 ? 13 : 5);
    }
    b.y += (heightAt(b.x, b.z) - b.y) * Math.min(1, dt * 12); return v;
  }

  update(dt: number, focus: THREE.Vector3, night: number, indoors: boolean, far: number, fx: Particles, flap: (at: { x: number; z: number }) => void) {
    this.group.visible = !indoors; if (indoors) return; this.time += dt; const reach = Math.min(110, far * 0.9), t = this.time; let deer = 0, hares = 0, sitting = 0, flying = 0; // only those in reach are drawn
    this.deer.forEach((b, i) => {
      if (Math.hypot(b.x - focus.x, b.z - focus.z) > reach) return;
      const v = this.roam(b, dt, focus, 15, 13), run = v > 5, hop = run ? Math.abs(Math.sin(b.beat * 0.5)) * 0.5 : 0, k = b.size, y = b.y + hop, grazing = !v && Math.sin(t * 0.35 + i * 1.7) > -0.2;
      this.set(this.bodies, deer, b.x, y + 0.86 * k, b.z, b.yaw, run ? Math.cos(b.beat * 0.5) * 0.12 : grazing ? 0.16 : 0, k); this.n.copy(this.m);
      FEET.forEach(([fx0, fz], j) => { const swing = v ? Math.sin(b.beat * (run ? 0.5 : 1) + (run ? (fz > 0 ? 0 : 2) : j * 1.6)) * (run ? 0.85 : 0.35) : 0; this.e.set(swing, 0, 0); this.m.compose(this.p.set(fx0 * 0.13, 0.02, fz * 0.36), this.q.setFromEuler(this.e), this.s.set(1, 1, 1)).premultiply(this.n); this.legs.setMatrixAt(deer * 4 + j, this.m); }); deer++;
    });
    this.rabbits.forEach((b, i) => { if (Math.hypot(b.x - focus.x, b.z - focus.z) > reach * 0.55) return; const v = this.roam(b, dt, focus, 7, 7), hop = v ? Math.abs(Math.sin(b.beat * 0.6)) : 0; this.set(this.hares, hares++, b.x, b.y + hop * (v > 3 ? 0.3 : 0.12), b.z, b.yaw, v ? -Math.cos(b.beat * 0.6) * 0.25 : 0, b.size); });
    // A flock leaves together, circles, and comes back once it has been quiet for a while
    this.up.forEach((f, i) => { const d = Math.hypot(FLOCKS[i][0] - focus.x, FLOCKS[i][1] - focus.z); if (f.t === 0 && d < 9) { f.t = 0.001; f.calm = 0; flap({ x: FLOCKS[i][0], z: FLOCKS[i][1] }); for (let k = 0; k < 9; k++) fx.emit(FLOCKS[i][0] + (Math.random() - 0.5) * 5, focus.y + 0.6, FLOCKS[i][1] + (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 2, 1.2, (Math.random() - 0.5) * 2, 0.03, 0.025, 0.05, 0.16, 2.4, 0.4, 1.4); } if (f.t > 0) { f.calm = d > 26 ? f.calm + dt : 0; f.t = f.calm > 8 ? Math.max(0, Math.min(f.t, 5) - dt) : f.t + dt; } });
    this.crows.forEach((c, i) => {
      const f = this.up[c.flock], [hx, hz] = FLOCKS[c.flock], late = Math.max(0, f.t - (i % ROOST) * 0.07); if (Math.hypot(hx - focus.x, hz - focus.z) > reach || night > 0.8) return;
      if (late === 0) { const peck = Math.sin(t * 2.3 + i * 2.7) > 0.6 ? 0.5 : 0, look = Math.floor(t * 0.4 + i * 0.37) * 1.7; this.set(this.sitting, sitting++, c.x, c.y, c.z, c.yaw + look, peck, 1); return; }
      const rise = Math.min(1, late / 5), k = 1 - (1 - rise) ** 2, a = c.turn + late * (0.75 + (i % 3) * 0.08), r = k * (8 + (i % 4) * 2.2), x = c.x + (hx - c.x) * k + Math.sin(a) * r, z = c.z + (hz - c.z) * k + Math.cos(a) * r;
      this.set(this.flying, flying++, x, c.y + 0.25 + k * (11 + (i % 3) * 1.5) + Math.sin(t + i) * 0.4 * k, z, a + Math.PI / 2, -0.3, 1, Math.sin(t * (rise < 1 ? 17 : 10) + i) * 1.5, 1);
    });
    for (const [m, n] of [[this.bodies, deer], [this.legs, deer * 4], [this.hares, hares], [this.sitting, sitting], [this.flying, flying]] as const) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
  }
  /** Used by the world check: no animal may live on a road or in the water. */
  static homes() { return [...HERDS.map(([x, z]) => [x, z]), ...RABBITS, ...FLOCKS].map(([x, z]) => ({ x, z, dry: open(x, z), road: distToPath(x, z) })); }
}

function deer() {
  const b = fur(), c = '#8d6647', d = '#6d4c35', w = '#d9c7ad';
  b.taper(0.34, 0.92, 0.42, 1.02, 0.44, c, [0, 0.14, 0], undefined, { shade: 0.72 }); b.taper(0.3, 0.34, 0.24, 0.26, 0.3, c, [0, 0.1, 0.5]); b.ball(0.12, w, [0, 0.24, -0.54], [0.8, 1.1, 0.6], undefined, 0);
  b.cyl(0.1, 0.17, 0.66, c, [0, 0.5, 0.62], [0.55, 0, 0], undefined, 6); b.taper(0.16, 0.2, 0.2, 0.24, 0.24, c, [0, 0.84, 0.82]); b.taper(0.12, 0.13, 0.15, 0.17, 0.2, d, [0, 0.78, 0.97], [1.35, 0, 0]);
  for (const x of [-1, 1]) { b.cone(0.06, 0.2, d, [x * 0.16, 0.94, 0.74], [-0.2, 0, -x * 1.1], undefined, 4); b.cyl(0.015, 0.024, 0.46, w, [x * 0.13, 1.14, 0.7], [-0.3, 0, -x * 0.4], undefined, 4); b.cyl(0.012, 0.018, 0.26, w, [x * 0.24, 1.22, 0.74], [0.6, 0, -x * 0.5], undefined, 4); b.cyl(0.01, 0.016, 0.24, w, [x * 0.2, 1.36, 0.6], [-0.9, 0, -x * 0.2], undefined, 4); b.ball(0.025, '#0c0a10', [x * 0.105, 0.87, 0.87], undefined, undefined, 0); }
  return b.build();
}
function rabbit() {
  const b = fur(), c = '#8f7a66'; b.ball(0.15, c, [0, 0.16, -0.03], [0.85, 0.95, 1.25]); b.ball(0.095, c, [0, 0.27, 0.17], [0.85, 0.95, 1.1]); b.ball(0.055, '#efe6d6', [0, 0.17, -0.22], undefined, undefined, 0);
  for (const x of [-1, 1]) { b.box(0.045, 0.2, 0.025, '#a08a76', [x * 0.045, 0.42, 0.12], [-0.25, 0, -x * 0.12]); b.box(0.06, 0.05, 0.17, c, [x * 0.09, 0.03, 0]); } return b.build();
}
function crow() {
  const b = fur(), c = '#231e2e'; b.ball(0.13, c, [0, 0.2, 0], [0.8, 0.85, 1.35], undefined, 0); b.ball(0.08, c, [0, 0.33, 0.13], undefined, undefined, 0); b.cone(0.028, 0.12, '#4a4555', [0, 0.32, 0.24], [Math.PI / 2, 0, 0], undefined, 4); b.taper(0.1, 0.03, 0.07, 0.03, 0.2, c, [0, 0.18, -0.23], [-1.3, 0, 0]);
  for (const x of [-1, 1]) b.cyl(0.01, 0.01, 0.12, '#4a4555', [x * 0.04, 0.05, 0], undefined, undefined, 3); return b.build();
}
