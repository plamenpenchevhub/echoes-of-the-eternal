import * as THREE from 'three';

export interface Burst { x: number; y: number; z: number; n: number; color: THREE.ColorRepresentation; color2?: THREE.ColorRepresentation; speed?: number; up?: number; spread?: number; size?: number; life?: number; gravity?: number; drag?: number; ring?: boolean }
const MAX = 2600;

/** One additive point cloud shared by every effect in the game. */
export class Particles {
  readonly points: THREE.Points;
  /** Drawn in turn, so new data never waits for a frame the graphics card is still drawing. */
  private buffers: THREE.BufferGeometry[] = []; private turn = 0;
  density = 1;
  private pos = new Float32Array(MAX * 3); private vel = new Float32Array(MAX * 3);
  private life = new Float32Array(MAX); private max = new Float32Array(MAX); private base = new Float32Array(MAX); private grav = new Float32Array(MAX); private drag = new Float32Array(MAX);
  private head = 0; private c1 = new THREE.Color(); private c2 = new THREE.Color(); private rgb = new Float32Array(MAX * 3);
  private u = { scale: { value: 600 } };

  constructor() {
    for (let i = 0; i < 3; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(MAX), 1).setUsage(THREE.DynamicDrawUsage)); this.buffers.push(g);
    }
    this.points = new THREE.Points(this.buffers[0], new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float size; attribute vec3 color; varying vec3 vC; varying float vCore; uniform float scale; void main(){ vC = color; vCore = step(size, 1.0); vec4 m = modelViewMatrix * vec4(position,1.0); gl_PointSize = clamp(size * scale / max(0.1, -m.z), 0.0, 90.0); gl_Position = size <= 0.0 ? vec4(2.0,2.0,2.0,1.0) : projectionMatrix * m; }',
      // Sparks have a bright core, large puffs of smoke do not
      fragmentShader: 'varying vec3 vC; varying float vCore; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); a = a * a * 0.8 + smoothstep(0.35, 0.0, d) * vCore; gl_FragColor = vec4(vC * a, a);\n#include <colorspace_fragment>\n}',
    }));
    this.points.frustumCulled = false; this.points.renderOrder = 5;
  }
  setScale(h: number) { this.u.scale.value = h; }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, g: number, b: number, size: number, life: number, gravity = 0, drag = 0) {
    const i = this.head; this.head = (this.head + 1) % MAX; const k = i * 3;
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z; this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz; this.rgb[k] = r; this.rgb[k + 1] = g; this.rgb[k + 2] = b;
    this.base[i] = size; this.life[i] = this.max[i] = life; this.grav[i] = gravity; this.drag[i] = drag;
  }
  burst(o: Burst) {
    const n = Math.ceil(o.n * this.density); this.c1.set(o.color); this.c2.set(o.color2 ?? o.color); const sp = o.speed ?? 3, spread = o.spread ?? 0.2;
    for (let i = 0; i < n; i++) {
      const a = o.ring ? (i / n) * Math.PI * 2 : Math.random() * Math.PI * 2, e = o.ring ? 0.08 : Math.acos(1 - Math.random() * 1.6) - Math.PI / 2 + 0.4, v = sp * (o.ring ? 0.9 + Math.random() * 0.2 : 0.35 + Math.random() * 0.65), t = Math.random();
      this.emit(o.x + (Math.random() - 0.5) * spread, o.y + (Math.random() - 0.5) * spread, o.z + (Math.random() - 0.5) * spread, Math.sin(a) * Math.cos(e) * v, Math.sin(e) * v + (o.up ?? 0), Math.cos(a) * Math.cos(e) * v,
        this.c1.r + (this.c2.r - this.c1.r) * t, this.c1.g + (this.c2.g - this.c1.g) * t, this.c1.b + (this.c2.b - this.c1.b) * t, (o.size ?? 0.22) * (0.6 + Math.random() * 0.8), (o.life ?? 0.7) * (0.6 + Math.random() * 0.8), o.gravity ?? 4, o.drag ?? 1.5);
    }
  }
  update(dt: number) {
    const g = (this.points.geometry = this.buffers[(this.turn = (this.turn + 1) % 3)]), a = g.attributes as Record<string, THREE.BufferAttribute>, pos = a.position.array, col = a.color.array, size = a.size.array; let n = 0;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt; const k = i * 3, d = Math.max(0, 1 - this.drag[i] * dt), f = Math.max(0, this.life[i] / this.max[i]), fade = Math.min(1, f * 2.2);
      this.vel[k] *= d; this.vel[k + 1] = this.vel[k + 1] * d - this.grav[i] * dt; this.vel[k + 2] *= d;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      if (this.life[i] <= 0) continue;
      const o = n * 3; pos[o] = this.pos[k]; pos[o + 1] = this.pos[k + 1]; pos[o + 2] = this.pos[k + 2];
      col[o] = this.rgb[k] * fade; col[o + 1] = this.rgb[k + 1] * fade; col[o + 2] = this.rgb[k + 2] * fade; size[n++] = this.base[i] * (0.4 + 0.6 * f);
    }
    g.setDrawRange(0, n); this.points.visible = n > 0; if (!n) return;
    for (const x of [a.position, a.color, a.size]) { x.clearUpdateRanges(); x.addUpdateRange(0, n * x.itemSize); x.needsUpdate = true; }
  }
}
