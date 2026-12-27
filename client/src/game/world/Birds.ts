import * as THREE from 'three';
import { heightAt, TAU } from '@echoes/shared';

const COUNT = 14, X = 0, Z = 42;
/** A few crows that circle over the village by day. All of them together are one draw call of 28 triangles. */
export class Birds {
  readonly mesh: THREE.InstancedMesh; private time = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  private birds = Array.from({ length: COUNT }, (_, i) => ({ r: 14 + (i % 5) * 7 + Math.random() * 5, h: 15 + (i % 4) * 2.6 + Math.random() * 3, a: (i / COUNT) * TAU * 0.6 + Math.random(), v: 0.16 + (i % 3) * 0.035, beat: 8 + Math.random() * 3 }));
  constructor() {
    // Two wings with raised tips. Squeezing the height of the whole bird makes it flap.
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.32, 0, 0, -0.34, 0.95, 0.42, -0.2, 0, 0, 0.32, -0.95, 0.42, -0.2, 0, 0, -0.34], 3));
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#1d1826', side: THREE.DoubleSide }), COUNT); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  update(dt: number, focus: THREE.Vector3, night: number, indoors: boolean) {
    const show = !indoors && night < 0.7 && Math.hypot(focus.x - X, focus.z - Z) < 110; this.mesh.visible = show; if (!show) return; this.time += dt; const t = this.time, ground = heightAt(X, Z), up = night * 40;
    this.birds.forEach((b, i) => { const a = b.a + t * b.v, r = b.r + Math.sin(t * 0.21 + i) * 5, glide = Math.sin(t * 0.7 + i * 1.9) > 0.25; this.p.set(X + Math.sin(a) * r, ground + b.h + Math.sin(t * 0.5 + i) * 1.6 + up, Z + Math.cos(a) * r); this.e.set(0, a + Math.PI / 2, -0.35); this.s.set(1, glide ? 0.35 : Math.sin(t * b.beat + i) * 1.3, 1); this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q.setFromEuler(this.e), this.s)); });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
