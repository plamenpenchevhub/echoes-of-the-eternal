import * as THREE from 'three';
import { clamp, lerp } from '@echoes/shared';
import type { Input } from '../core/Input';
import type { Physics } from '../physics/Physics';

/** Third-person camera: drag to orbit, wheel to zoom, pulls in when a wall is in the way. */
export class CameraRig {
  yaw = 0; pitch = 0.3; private dist = 7.5; private shown = 7.5; private pivot = new THREE.Vector3(); private ready = false; private shakeT = 0; private shakeP = 0;
  sensitivity = 1; invertY = false; shakeEnabled = true;
  constructor(private cam: THREE.PerspectiveCamera, private physics: Physics) {}
  shake(power: number) { if (this.shakeEnabled) { this.shakeP = Math.max(this.shakeP * this.shakeT, power); this.shakeT = 1; } }
  snap(yaw: number) { this.yaw = yaw; this.ready = false; }

  update(dt: number, input: Input, target: THREE.Vector3, tight: boolean) {
    const { dx, dy, wheel } = input.takeLook();
    this.yaw -= dx * 0.0042 * this.sensitivity; this.pitch = clamp(this.pitch + dy * 0.0036 * this.sensitivity * (this.invertY ? -1 : 1), -0.45, 1.35);
    if (input.down('ArrowLeft')) this.yaw += dt * 2.4; if (input.down('ArrowRight')) this.yaw -= dt * 2.4;
    this.dist = clamp(this.dist * Math.exp(wheel * 0.0011), 2.2, 15);
    const px = target.x, py = target.y + 1.62, pz = target.z;
    if (!this.ready) { this.pivot.set(px, py, pz); this.ready = true; }
    // Follow sideways motion tightly and smooth out steps and jumps.
    this.pivot.x = lerp(this.pivot.x, px, 1 - Math.exp(-dt * 26)); this.pivot.z = lerp(this.pivot.z, pz, 1 - Math.exp(-dt * 26)); this.pivot.y = lerp(this.pivot.y, py, 1 - Math.exp(-dt * 12));
    const cp = Math.cos(this.pitch), d = { x: -Math.sin(this.yaw) * cp, y: Math.sin(this.pitch), z: -Math.cos(this.yaw) * cp };
    const want = Math.min(this.dist, tight ? 8 : 15), free = Math.max(0.7, this.physics.ray(this.pivot, d, want + 0.35) - 0.35);
    const goal = Math.min(want, free); this.shown = goal < this.shown ? lerp(this.shown, goal, 1 - Math.exp(-dt * 30)) : lerp(this.shown, goal, 1 - Math.exp(-dt * 6));
    this.cam.position.set(this.pivot.x + d.x * this.shown, this.pivot.y + d.y * this.shown, this.pivot.z + d.z * this.shown);
    this.cam.lookAt(this.pivot);
    if (this.shakeT > 0) { this.shakeT = Math.max(0, this.shakeT - dt * 2.6); const s = this.shakeP * this.shakeT * this.shakeT, t = performance.now() * 0.045; this.cam.position.x += Math.sin(t * 1.3) * s; this.cam.position.y += Math.sin(t * 1.9 + 1) * s; this.cam.rotateZ(Math.sin(t * 1.1) * s * 0.05); }
    return this.shown;
  }
}
