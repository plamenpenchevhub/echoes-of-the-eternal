import * as THREE from 'three';
import { angleDiff, clamp, DODGE, lerp } from '@echoes/shared';
import type { Input } from '../core/Input';
import type { Physics } from '../physics/Physics';

const JOG = 5.4, RUN = 7.3, JUMP = 8.4, GRAVITY = 23;
export interface MoveEvents { jumped: boolean; dodged: boolean; landed: number }

/** Local movement. It responds at once and the simulation checks the result afterwards. */
export class PlayerController {
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  yaw = 0;
  grounded = true;
  dodgeT = 0;
  autorun = false;
  /** Running speed multiplier from abilities. */
  boost = 1;
  /** Body heading requested by an attack, held briefly. */
  private face: { yaw: number; until: number } | null = null;
  private dodgeDir = new THREE.Vector2();
  private coyote = 0;
  private jumpBuffer = 0;
  /** A dodge pressed just before it is ready still happens. */
  private dodgeBuffer = 0;
  private now = 0;
  constructor(private physics: Physics) {}

  teleport(x: number, y: number, z: number) { this.pos.set(x, y + 0.05, z); this.vel.set(0, 0, 0); this.dodgeT = 0; }
  faceTowards(x: number, z: number, hold = 0.45) { this.face = { yaw: Math.atan2(x - this.pos.x, z - this.pos.z), until: this.now + hold }; }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }

  update(dt: number, input: Input, camYaw: number, active: boolean, canDodge: boolean): MoveEvents {
    this.now += dt;
    const ev: MoveEvents = { jumped: false, dodged: false, landed: 0 };
    let mx = 0, mz = 0;
    if (active) {
      if (input.down('KeyW') || input.down('ArrowUp')) mz += 1;
      if (input.down('KeyS') || input.down('ArrowDown')) mz -= 1;
      if (input.down('KeyA')) mx += 1;
      if (input.down('KeyD')) mx -= 1;
      if (input.leftHeld && input.rightHeld) mz = 1;
      if (input.pressed('KeyR')) this.autorun = !this.autorun;
      if (mz !== 0) this.autorun = false;
      if (this.autorun) mz = 1;
      if (input.pressed('Space')) this.jumpBuffer = 0.14;
      if (input.pressed('KeyQ')) this.dodgeBuffer = 0.25;
    } else { this.autorun = false; this.dodgeBuffer = 0; }
    const len = Math.hypot(mx, mz) || 1, sin = Math.sin(camYaw), cos = Math.cos(camYaw);
    // Camera looks along (sin, cos); left of it is (cos, -sin).
    const wx = (sin * mz + cos * mx) / len, wz = (cos * mz - sin * mx) / len, moving = mx !== 0 || mz !== 0;
    const top = (input.down('ShiftLeft') || input.down('ShiftRight') ? RUN : JOG) * this.boost * (mz < 0 && !this.autorun ? 0.8 : 1);

    this.dodgeBuffer -= dt;
    if (this.dodgeBuffer > -dt && this.dodgeT <= 0 && canDodge) {
      this.dodgeBuffer = -1; this.dodgeT = DODGE.time; ev.dodged = true;
      if (moving) this.dodgeDir.set(wx, wz); else this.dodgeDir.set(Math.sin(this.yaw), Math.cos(this.yaw));
      this.yaw = Math.atan2(this.dodgeDir.x, this.dodgeDir.y); this.face = null;
    }
    if (this.dodgeT > 0) {
      this.dodgeT -= dt; const u = clamp(this.dodgeT / DODGE.time, 0, 1), v = (DODGE.distance / DODGE.time) * (0.55 + 0.75 * u);
      this.vel.x = this.dodgeDir.x * v; this.vel.z = this.dodgeDir.y * v;
    } else {
      const k = 1 - Math.exp(-dt * (this.grounded ? (moving ? 14 : 17) : 4));
      this.vel.x = lerp(this.vel.x, moving ? wx * top : 0, k); this.vel.z = lerp(this.vel.z, moving ? wz * top : 0, k);
      if (!moving && this.speed < 0.05) this.vel.x = this.vel.z = 0;
    }

    this.coyote = this.grounded ? 0.1 : this.coyote - dt; this.jumpBuffer -= dt;
    if (this.jumpBuffer > 0 && this.coyote > 0 && this.dodgeT <= 0) { this.vel.y = JUMP; this.jumpBuffer = this.coyote = 0; this.grounded = false; ev.jumped = true; }
    else this.vel.y = this.grounded && this.vel.y <= 0 ? -2 : Math.max(-38, this.vel.y - GRAVITY * dt);

    const was = this.grounded, vy = this.vel.y, m = this.physics.move(this.pos, { x: this.vel.x * dt, y: this.vel.y * dt, z: this.vel.z * dt });
    if (this.vel.y > 0 && m.y - this.pos.y < this.vel.y * dt * 0.4) this.vel.y = 0;
    this.pos.set(m.x, m.y, m.z); this.grounded = m.grounded && this.vel.y <= 0.01;
    if (this.grounded && !was) { ev.landed = -vy; this.vel.y = 0; }

    // The body turns into the movement, except while an attack holds its facing.
    let want = this.yaw;
    if (this.face && this.now < this.face.until && this.dodgeT <= 0) want = this.face.yaw; else { this.face = null; if (moving && this.dodgeT <= 0) want = Math.atan2(wx, wz); }
    this.yaw += angleDiff(this.yaw, want) * (1 - Math.exp(-dt * 13));
    return ev;
  }
}
