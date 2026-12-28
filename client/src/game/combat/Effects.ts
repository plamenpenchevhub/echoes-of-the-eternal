import * as THREE from 'three';
import { heightAt, TAU, type School, type ShieldKind, type SimEvent } from '@echoes/shared';
import { Particles } from './Particles';
import { SCHOOL_COLOR } from './schools';
import { THROWN } from './Zones';

type Ev<K extends SimEvent['e']> = Extract<SimEvent, { e: K }>;
export interface Timed { t: number; life: number; update(k: number, dt: number): void; end(): void }

const decalShader = {
  vertexShader: 'varying vec2 vP; void main(){ vP = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  // vP.x is 0..1 from centre to rim, vP.y is 0..1 along the arc
  fragmentShader: `varying vec2 vP; uniform vec3 color; uniform float fill, alpha, mode, uTime, cone;
    void main(){ float r = vP.x, rim = smoothstep(0.93, 0.97, r); float a;
      if (mode < 0.5) { a = 0.16 + rim * 0.8 + step(r, fill) * 0.26 + smoothstep(fill - 0.07, fill, r) * step(r, fill) * 0.5; if (cone > 0.5) a += smoothstep(0.03, 0.0, min(vP.y, 1.0 - vP.y)) * 0.7; }
      else { float s = vP.y * 6.28318; float ringA = smoothstep(0.02, 0.0, abs(r - 0.94)) + smoothstep(0.012, 0.0, abs(r - 0.86)) + smoothstep(0.015, 0.0, abs(r - 0.42));
        float glyph = step(0.55, fract(s * 3.8197 + uTime * 0.1)) * step(0.88, r) * step(r, 0.92); float star = smoothstep(0.03, 0.0, abs(r - 0.42 / max(0.42, cos(mod(s + uTime * 0.25, 1.0472) - 0.5236)) ) ) * step(r, 0.86) * 0.8;
        a = ringA + glyph + star + 0.12 + 0.1 * sin(uTime * 5.0 + r * 9.0); }
      gl_FragColor = vec4(color * (1.0 + rim * 0.6), a * alpha);
      #include <colorspace_fragment>
    }`,
};

type Shape = 'circle' | 'cone' | 'line';
/** Disc, wedge or strip that hugs the terrain. Given a geometry it made before, it only moves the corners. */
export function groundGeometry(shape: Shape, x: number, z: number, r: number, yaw: number, arc: number, y: number, inner = 0, old?: THREE.BufferGeometry) {
  const nr = shape === 'line' ? 1 : 7, na = shape === 'line' ? 16 : shape === 'circle' ? 44 : 22, base = heightAt(x, z), flat = Math.abs(y - base) > 3, g = old ?? new THREE.BufferGeometry(), n = (na + 1) * (nr + 1), pos = old ? (old.attributes.position.array as Float32Array) : new Float32Array(n * 3), uv = old ? null : new Float32Array(n * 2); let p = 0, q = 0;
  for (let j = 0; j <= na; j++) for (let i = 0; i <= nr; i++) {
    let px: number, pz: number; const u = i / nr, v = j / na;
    if (shape === 'line') { const s = (u - 0.5) * arc * 2, d = v * r; px = x + Math.sin(yaw) * d + Math.cos(yaw) * s; pz = z + Math.cos(yaw) * d - Math.sin(yaw) * s; }
    else { const a = shape === 'circle' ? v * TAU : yaw - arc + v * arc * 2, d = r * (inner + (1 - inner) * u); px = x + Math.sin(a) * d; pz = z + Math.cos(a) * d; }
    pos[p++] = px; pos[p++] = (flat ? y : heightAt(px, pz)) + 0.09; pos[p++] = pz; if (uv) { uv[q++] = shape === 'line' ? 0.5 : inner + (1 - inner) * u; uv[q++] = v; }
  }
  if (old) { old.attributes.position.needsUpdate = true; return old; } const idx: number[] = [];
  for (let j = 0; j < na; j++) for (let i = 0; i < nr; i++) { const a = j * (nr + 1) + i, b = a + 1, c = a + nr + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv!, 2)); g.setIndex(idx); return g;
}

/** Shapes that every spell of a kind shares. */
const shapes = new Map<string, THREE.BufferGeometry>();
const shape = (name: string, make: () => THREE.BufferGeometry) => { let g = shapes.get(name); if (!g) { shapes.set(name, (g = make())); g.userData.shared = true; } return g; };
const RING = () => new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2);
/** Thin and dark at the tail, wide and bright where the blade is now. */
const CRESCENT = () => {
  const g = new THREE.RingGeometry(0.6, 1.12, 24, 3, 0, 2.7), at = g.attributes.position, c = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), a = Math.atan2(y, x) / 2.7, r = (Math.hypot(x, y) - 0.6) / 0.52, w = 1.12 - 0.5 * a * (1 - a) * 2.6 * (1 - r), l = Math.hypot(x, y); at.setXY(i, (x / l) * w, (y / l) * w); c.fill(Math.max(0, 1 - a) ** 1.6 * r * r * 1.5, i * 3, i * 3 + 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g.rotateX(-Math.PI / 2);
};
const STAR = () => { const g = new THREE.CircleGeometry(1, 12), at = g.attributes.position; for (let i = 2; i < at.count; i++) { const r = (i - 1) % 3 ? 0.14 : (i - 1) % 6 ? 0.55 : 1; at.setXY(i, at.getX(i) * r, at.getY(i) * r); } return g; };
const BEAM = () => { const g = new THREE.CylinderGeometry(0.55, 0.95, 4.2, 24, 8, true).translate(0, 2.1, 0), h = g.attributes.position, fade = new Float32Array(h.count * 3); for (let i = 0; i < h.count; i++) fade.fill((1 - h.getY(i) / 4.2) ** 1.8, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(fade, 3)); return g; };
const decalLook = (uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending) => new THREE.ShaderMaterial({ ...decalShader, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });

/** Everything that flashes, burns or warns. Driven only by simulation events. */
export class Effects {
  readonly group = new THREE.Group();
  readonly particles = new Particles();
  readonly flashLight = new THREE.PointLight(0xffffff, 0, 22, 1.8);
  /** One hidden example of every kind of look. Three throws a shader away with the last material that used it, so without these the next spell of that kind would stall the game while it is made again. */
  readonly warm = new THREE.Group();
  private flashes: { x: number; y: number; z: number; color: THREE.Color; power: number; left: number; life: number }[] = [];
  private active: Timed[] = []; private telegraphs = new Map<number, Timed>(); private time = 0;
  /** Resolves a living entity to a point on its body. */
  locate: (id: string | number, height?: number) => THREE.Vector3 | null = () => null;

  /** Whether an enemy is still standing. */
  alive: (id: number) => boolean = () => true;

  constructor(scene: THREE.Scene) {
    this.group.add(this.particles.points, this.flashLight, this.warm); scene.add(this.group); this.warm.visible = false;
    const g = new THREE.PlaneGeometry(), painted = new THREE.PlaneGeometry(), shaded = this.glow('#ffffff'); painted.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12), 3)); shaded.vertexColors = true;
    const many = (m: THREE.Material, tinted = false) => { const im = new THREE.InstancedMesh(g, m, 1); if (tinted) im.setColorAt(0, new THREE.Color()); return im; }, front = this.glow('#ffffff'); front.side = THREE.FrontSide; front.vertexColors = true;
    this.warm.add(new THREE.Mesh(g, this.glow('#ffffff')), new THREE.Mesh(painted, shaded), new THREE.Mesh(painted, front), new THREE.Mesh(g, decalLook({}, THREE.NormalBlending)), new THREE.Mesh(g, new THREE.MeshBasicMaterial()), new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide })),
      many(new THREE.MeshBasicMaterial()), many(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), many(this.glow('#ffffff'), true), many(new THREE.MeshLambertMaterial({ transparent: true, flatShading: true })));
  }

  add(life: number, update: Timed['update'], end: () => void = () => {}): Timed { const t = { t: 0, life, update, end }; this.active.push(t); return t; }
  mesh(g: THREE.BufferGeometry, m: THREE.Material, order = 3) { const o = new THREE.Mesh(g, m); o.renderOrder = order; o.frustumCulled = false; this.group.add(o); return o; }
  drop(o: THREE.Mesh | THREE.Line) { this.group.remove(o); if (!o.geometry.userData.shared) o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
  glow(color: THREE.ColorRepresentation, opacity = 1) { return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); }
  flash(x: number, y: number, z: number, color: THREE.ColorRepresentation, power: number, life = 0.25) { this.flashes.push({ x, y, z, color: new THREE.Color(color), power, left: life, life }); }
  /** There is one light for all flashes. The brightest one has it. */
  private shine(dt: number) {
    let best = null as (typeof this.flashes)[0] | null, most = 0; this.flashes = this.flashes.filter((f) => { const now = f.power * (f.left / f.life); if (now > most) { most = now; best = f; } f.left -= dt; return f.left > 0; });
    this.flashLight.intensity = most; if (best) { this.flashLight.position.set(best.x, best.y, best.z); this.flashLight.color.copy(best.color); }
  }

  decal(shape: 'circle' | 'cone' | 'line', x: number, z: number, r: number, yaw: number, arc: number, y: number, color: string, life: number, mode: 0 | 1, inner = 0): Timed & { mesh: THREE.Mesh } {
    const u = { color: { value: new THREE.Color(color) }, fill: { value: 0 }, alpha: { value: 0 }, mode: { value: mode }, uTime: { value: 0 }, cone: { value: shape === 'circle' ? 0 : 1 } };
    const m = this.mesh(groundGeometry(shape, x, z, r, yaw, arc, y, inner), decalLook(u, mode && color !== SCHOOL_COLOR.blood ? THREE.AdditiveBlending : THREE.NormalBlending), 2);
    return Object.assign(this.add(life, (k) => { u.fill.value = k; u.uTime.value = this.time; u.alpha.value = Math.min(1, k * 8) * (mode ? Math.min(1, (1 - k) * 6) : 1) * 0.9; }, () => this.drop(m)), { mesh: m });
  }
  telegraph(e: Ev<'telegraph'>) { const src = this.locate(e.source, 0), d = this.decal(e.shape, e.x, e.z, e.r, e.yaw, e.arc, src?.y ?? heightAt(e.x, e.z), e.shape === 'line' ? '#ffb040' : '#ff3b2a', e.time, 0, e.inner), end = d.end; d.end = () => { end(); this.telegraphs.delete(e.id); }; this.telegraphs.set(e.id, d); }
  telegraphEnd(id: number) { const t = this.telegraphs.get(id); if (t) { t.t = t.life; } }

  projectile(e: Ev<'projectile'>) {
    const from = new THREE.Vector3(...e.from), to = new THREE.Vector3(...e.to), at = new THREE.Vector3(), prev = from.clone();
    let m: THREE.Mesh; const arrow = e.kind === 'arrow' || e.kind === 'shot' || e.kind === 'swift_shot' || e.kind === 'venom_arrow' || e.kind === 'bone', thrown = THROWN[e.kind], usual = e.kind === 'venom_arrow' ? 'nature' : e.kind === 'fireball' ? 'fire' : e.kind === 'dagger' || e.kind === 'soul_lance' ? 'shadow' : e.kind === 'sanguine_bolt' ? 'blood' : e.kind === 'spear' ? 'nature' : e.kind === 'arcane_bolt' || e.kind === 'wand' ? 'arcane' : 'physical', color = e.school && e.school !== usual ? SCHOOL_COLOR[e.school] : e.kind === 'fireball' ? '#ff8a35' : e.kind === 'arrow' ? '#cfe8a0' : e.kind === 'wand' ? '#9f8bff' : e.kind === 'venom_arrow' || e.kind === 'spear' ? '#8ee06a' : e.kind === 'sanguine_bolt' ? '#ff3a4a' : e.kind === 'soul_lance' ? '#3dffc4' : e.kind === 'dagger' ? '#8f7ad8' : arrow ? '#ffe2b8' : '#c98bff';
    if (thrown) { m = thrown(); m.position.copy(from); this.group.add(m); } else if (arrow) { m = this.mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: e.school && e.school !== 'physical' ? SCHOOL_COLOR[e.school] : '#e8dcc0' })); m.lookAt(to.clone().sub(from).add(m.position)); }
    else m = this.mesh(new THREE.IcosahedronGeometry(e.kind === 'fireball' ? 0.3 : e.kind === 'wand' ? 0.13 : 0.19, 1), this.glow(new THREE.Color(color).multiplyScalar(1.6)), 4);
    const c = new THREE.Color(color);
    this.add(e.time, (k) => {
      if (e.target !== null) { const p = this.locate(e.target, 0.55); if (p) to.copy(p); }
      at.lerpVectors(from, to, k); if (e.kind === 'fireball') at.y += Math.sin(k * Math.PI) * 0.7; m.position.copy(at); if (e.kind === 'skull' || e.kind === 'dagger' || e.kind === 'spear') m.lookAt(to); else if (!arrow) { m.rotation.x += 0.3; m.rotation.y += 0.2; }
      const d = at.distanceTo(prev), n = Math.ceil(d * (e.kind === 'fireball' ? 7 : e.kind === 'venom_arrow' ? 4 : arrow ? 1.5 : 5) * this.particles.density);
      for (let i = 0; i < n; i++) { const u = i / n, j = e.kind === 'fireball' ? 0.3 : 0.1; this.particles.emit(prev.x + (at.x - prev.x) * u + (Math.random() - 0.5) * j, prev.y + (at.y - prev.y) * u + (Math.random() - 0.5) * j, prev.z + (at.z - prev.z) * u + (Math.random() - 0.5) * j, 0, e.kind === 'fireball' ? 0.8 : 0.1, 0, c.r, c.g, c.b, e.kind === 'fireball' ? 0.4 : 0.2, e.kind === 'fireball' ? 0.4 : 0.28); }
      prev.copy(at);
    }, () => { if (thrown) this.group.remove(m); else this.drop(m); if (!arrow) { this.particles.burst({ x: at.x, y: at.y, z: at.z, n: e.kind === 'fireball' ? 46 : 14, color, color2: e.kind === 'fireball' ? '#ffd86a' : '#ffffff', speed: e.kind === 'fireball' ? 6 : 3.4, size: e.kind === 'fireball' ? 0.42 : 0.2, life: 0.5 }); this.flash(at.x, at.y, at.z, color, e.kind === 'fireball' ? 60 : 16); } });
  }

  impact(x: number, z: number, r: number, school: School, y = heightAt(x, z)) {
    const c = SCHOOL_COLOR[school]; this.shockwave(x, y, z, r * 1.15, c, 0.45);
    this.particles.burst({ x, y: y + 0.3, z, n: 20 + r * 12, color: c, color2: '#ffffff', speed: 3 + r, up: 2.5, spread: r * 0.9, size: 0.34, life: 0.7, gravity: 6 }); this.flash(x, y + 1.5, z, c, 50, 0.3);
  }
  shockwave(x: number, y: number, z: number, r: number, color: string, life: number) {
    const m = this.mesh(shape('ring', RING), this.glow(color)); m.position.set(x, y + 0.22, z);
    this.add(life, (k) => { const s = r * (1 - (1 - k) ** 3); m.scale.set(s, 1, s); (m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.95; }, () => this.drop(m));
  }
  /** Bright crescent that follows a weapon swing. */
  slash(p: THREE.Vector3, yaw: number, color: string, scale = 1, tilt = 0.35) {
    const glow = this.glow(color); glow.vertexColors = true; const m = this.mesh(shape('crescent', CRESCENT), glow); m.position.set(p.x, p.y, p.z); m.scale.setScalar(1.7 * scale);
    this.add(0.24, (k) => { m.rotation.set(0, yaw + 0.9 - k * 2.6 - 1.4, 0, 'YXZ'); m.rotation.z = tilt; (m.material as THREE.MeshBasicMaterial).opacity = Math.sin(k * Math.PI) * 0.8; }, () => this.drop(m));
  }
  /** Dust thrown up by feet and falls. */
  dust(x: number, y: number, z: number, n: number, speed: number) { this.particles.burst({ x, y: y + 0.12, z, n, color: '#5a4c38', color2: '#3a3226', speed, ring: n > 10, spread: 0.35, size: 0.62, life: 0.55, gravity: -0.4, drag: 3.5 }); }
  /** A short star where a blow lands, larger for critical hits. */
  hit(p: THREE.Vector3, color: string, crit: boolean) {
    const m = this.mesh(shape('star', STAR), this.glow(color), 5), s = crit ? 1.25 : 0.65, turn = Math.random() * 3; m.position.copy(p); m.onBeforeRender = (_r, _s, cam) => { m.quaternion.copy(cam.quaternion); m.rotateZ(turn); m.updateMatrixWorld(); };
    this.add(crit ? 0.22 : 0.14, (k) => { m.scale.setScalar(s * (0.35 + 0.65 * (1 - (1 - k) ** 3))); (m.material as THREE.MeshBasicMaterial).opacity = 1 - k * k; }, () => this.drop(m));
  }
  lightning(p: THREE.Vector3) {
    for (let b = 0; b < 3; b++) {
      const pts: THREE.Vector3[] = []; let x = p.x + (b ? (Math.random() - 0.5) * 6 : 0.6), z = p.z + (b ? (Math.random() - 0.5) * 6 : -0.5); const n = 14, top = 24;
      for (let i = 0; i <= n; i++) { const u = i / n; pts.push(new THREE.Vector3(x + (p.x - x) * u * u + (i && i < n ? (Math.random() - 0.5) * 1.5 : 0), p.y + top * (1 - u), z + (p.z - z) * u * u + (i && i < n ? (Math.random() - 0.5) * 1.5 : 0))); }
      const m = this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 28, b ? 0.045 : 0.13, 4), this.glow(b ? '#8fb4ff' : '#eaf2ff'), 4);
      this.add(0.34, (k) => { m.visible = k < 0.25 || (k > 0.36 && k < 0.7); (m.material as THREE.MeshBasicMaterial).opacity = 1 - k; }, () => this.drop(m));
    }
    this.flash(p.x, p.y + 3, p.z, '#bcd2ff', 260, 0.35); this.particles.burst({ x: p.x, y: p.y + 0.4, z: p.z, n: 60, color: '#a9c8ff', color2: '#ffffff', speed: 9, size: 0.3, life: 0.5, gravity: 9 }); this.shockwave(p.x, p.y - 0.8, p.z, 3.4, '#a9c8ff', 0.4);
  }
  /** Spikes that rise out of the ground in a circle, then sink. */
  private spikes(x: number, z: number, r: number, count: number, color: string, emissive: string, life: number, width = 0.24, lean = 0.45) {
    const g = new THREE.ConeGeometry(width, 1.5, 4), im = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color, emissive, transparent: true, opacity: 0.9, flatShading: true }), count), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), size = new THREE.Vector3();
    const spots = Array.from({ length: count }, (_, i) => { const a = (i / count) * TAU + Math.random() * 0.2, d = r * (0.35 + (i % 3) * 0.29); return { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d, a, d: d / r, s: 0.6 + Math.random() * 0.8, y: heightAt(x + Math.sin(a) * d, z + Math.cos(a) * d) }; }); im.frustumCulled = false; this.group.add(im);
    this.add(life, (k) => { spots.forEach((s, i) => { const u = Math.min(1, Math.max(0, (k * life - s.d * 0.25) / 0.18)), f = 1 - Math.max(0, (k - 0.7) / 0.3); q.setFromEuler(e.set(Math.cos(s.a) * lean, 0, -Math.sin(s.a) * lean)); im.setMatrixAt(i, mt.compose(at.set(s.x, s.y - 0.6 + u * 1.1 * f, s.z), q, size.set(s.s, s.s * u, s.s))); }); im.instanceMatrix.needsUpdate = true; }, () => { this.group.remove(im); g.dispose(); (im.material as THREE.Material).dispose(); im.dispose(); });
  }
  brambles(x: number, y: number, z: number, r: number, life: number) { this.shockwave(x, y, z, r, '#8ee06a', 0.45); this.spikes(x, z, r, 26, '#5f7a3a', '#1f3a12', life, 0.13, -0.55); this.particles.burst({ x, y: y + 0.3, z, n: 40, color: '#8ee06a', color2: '#5a3f26', speed: r, ring: true, size: 0.28, life: 0.6, gravity: 5 }); }
  /** Arrows falling on a circle for as long as the ability lasts. */
  arrowRain(x: number, y: number, z: number, r: number, life: number, color = '#ffe9c4', follow: string | null = null) {
    if (!follow) this.decal('circle', x, z, r, 0, 0, y, '#ffcf8a', life, 1); const n = 22, g = new THREE.CylinderGeometry(0.03, 0.03, 1.5, 3), im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color }), n), mt = new THREE.Matrix4(); im.frustumCulled = false; this.group.add(im);
    const drops = Array.from({ length: n }, (_, i) => ({ x, z, t: -i / n })); const aim = (d: { x: number; z: number }) => { const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * r; d.x = x + Math.sin(a) * q; d.z = z + Math.cos(a) * q; }; drops.forEach(aim);
    this.add(life, (_k, dt) => { const c = follow ? this.locate(follow, 0) : null; if (c) { x = c.x; y = c.y; z = c.z; } drops.forEach((d, i) => { d.t += dt * 2.6; if (d.t > 1) { this.particles.emit(d.x, y + 0.2, d.z, 0, 1.2, 0, 1, 0.85, 0.6, 0.3, 0.3); d.t -= 1; aim(d); } im.setMatrixAt(i, mt.makeTranslation(d.x, d.t < 0 ? -500 : y + 13 * (1 - d.t), d.z)); }); im.instanceMatrix.needsUpdate = true; }, () => { this.group.remove(im); g.dispose(); (im.material as THREE.Material).dispose(); im.dispose(); });
  }
  /** Sweeping cuts around a spinning fighter. */
  whirl(id: string | THREE.Vector3, life: number) { let next = 0, turn = 0; this.add(life, (_k, dt) => { next -= dt; if (next > 0) return; next = 0.16; const p = typeof id === 'string' ? this.locate(id, 0.5) : id; if (!p) return; turn += 2.3; this.slash(p, turn, turn % 4.6 < 2.3 ? '#ff9a7a' : '#e0402e', 1.6, 0.08); }); }
  frostNova(x: number, y: number, z: number, r: number) {
    this.shockwave(x, y, z, r, '#9be8ff', 0.5); this.particles.burst({ x, y: y + 0.4, z, n: 90, color: '#8fe3ff', color2: '#ffffff', speed: r * 2.1, ring: true, size: 0.4, life: 0.6, gravity: 0, drag: 2.6 }); this.flash(x, y + 1, z, '#8fe3ff', 90, 0.4);
    this.spikes(x, z, r, 30, '#bfeeff', '#3f9fd0', 1.5);
  }
  consecration(x: number, y: number, z: number, r: number, life: number) { this.decal('circle', x, z, r, 0, 0, y, '#ffcf55', life, 1); this.shockwave(x, y, z, r, '#ffe08a', 0.5); this.add(life, (_k, dt) => { if (Math.random() < dt * 34 * this.particles.density) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r; this.particles.emit(x + Math.sin(a) * d, y + 0.15, z + Math.cos(a) * d, 0, 1.6 + Math.random(), 0, 1, 0.78, 0.3, 0.3, 1); } }); }
  column(id: string | number, color: string, color2: string, life = 0.9) {
    const beam = this.glow(color, 0.4), c1 = new THREE.Color(color), c2 = new THREE.Color(color2); beam.vertexColors = true; const m = this.mesh(shape('beam', BEAM), beam); const p0 = this.locate(id, 0); if (p0) { m.position.copy(p0); this.shockwave(p0.x, p0.y, p0.z, 2.2, color, 0.5); this.flash(p0.x, p0.y + 1.5, p0.z, color, 40, 0.5); }
    this.add(life, (k, dt) => { const p = this.locate(id, 0); if (p) { m.position.copy(p); for (let i = 0; i < 90 * dt * this.particles.density; i++) { const a = Math.random() * TAU, c = Math.random() < 0.5 ? c1 : c2; this.particles.emit(p.x + Math.sin(a) * 0.75, p.y + Math.random() * 0.8, p.z + Math.cos(a) * 0.75, 0, 2.6 + Math.random() * 1.6, 0, c.r, c.g, c.b, 0.24, 0.8); } } const s = 1 - k * 0.5; m.scale.set(s, 1, s); (m.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.min(1, k * 1.25) * Math.PI) * 0.3; }, () => this.drop(m));
  }
  /** A thread of light from a Grave Singer to whoever she heals, for as long as `on` says so. */
  song(source: number, target: number, life: number, on: () => boolean) {
    const m = this.mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 5, 1, true).rotateX(Math.PI / 2), this.glow('#8fd8ff', 0.75), 4); let over = false;
    this.add(life, (k, dt) => { const a = this.locate(source, 0.75), b = this.locate(target, 0.6); if (over || !a || !b || (k > 0.12 && !on())) { over = true; m.visible = false; return; } m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); m.scale.set(1 + Math.sin(k * 60) * 0.35, 1 + Math.sin(k * 60) * 0.35, a.distanceTo(b)); if (Math.random() < dt * 40 * this.particles.density) { const u = Math.random(); this.particles.emit(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u, 0, 0.8, 0, 0.5, 0.85, 1, 0.3, 0.7); } }, () => this.drop(m));
  }
  /** `viewHeight` is the height of the drawn picture in its own pixels. */
  update(dt: number, viewHeight: number) {
    this.time += dt; this.particles.setScale(viewHeight * 0.9); this.shine(dt);
    for (let i = this.active.length - 1; i >= 0; i--) { const a = this.active[i]; a.t += dt; if (a.t >= a.life) { this.active.splice(i, 1); a.update(1, dt); a.end(); } else a.update(a.t / a.life, dt); }
    this.particles.update(dt);
  }
  clear() { for (const a of this.active) a.end(); this.active = []; this.flashes = []; this.telegraphs.clear(); }
}

const SHIELDS = { divine: ['#ffce55', 1], arcane: ['#a06bff', 1], wind: ['#8ee06a', 0.6], rage: ['#ff3a3a', 0.28], spirit: ['#4fe8c8', 0.8] } as const;
/** Soft glowing bubble around a protected or enraged player. */
export function shieldMesh() {
  const u = { color: { value: new THREE.Color() }, uTime: { value: 0 }, power: { value: 0 } };
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 3), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN, vV, vO; void main(){ vO = position; vec4 m = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying vec3 vN, vV, vO; uniform vec3 color; uniform float uTime, power; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.4); vec2 g = vec2(atan(vO.x, vO.z) * 4.0, vO.y * 4.0); g.x += mod(floor(g.y), 2.0) * 0.5; vec2 c = abs(fract(g) - 0.5); float hex = smoothstep(0.42, 0.5, max(c.x, c.y)); float a = f * 1.1 + hex * (0.03 + f * 0.55) + 0.02 + (0.03 + f * 0.3) * smoothstep(0.1, 0.0, abs(fract(vO.y * 0.4 - uTime * 0.5) - 0.5)); gl_FragColor = vec4(color, a * power);\n#include <colorspace_fragment>\n}',
  }));
  m.renderOrder = 4; m.visible = false; m.scale.y = 1.12;
  return { mesh: m, update(dt: number, kind: ShieldKind) { u.uTime.value += dt; const s = kind === 'none' ? null : SHIELDS[kind]; if (s) u.color.value.set(s[0]); u.power.value += ((s ? s[1] : 0) - u.power.value) * Math.min(1, dt * 9); m.visible = u.power.value > 0.02; m.rotation.y += dt * 0.5; } };
}
/** Ground ring under the selected target. */
export function selectionRing() {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.frustumCulled = false; m.renderOrder = 3; m.visible = false;
  let last = '';
  return { mesh: m, update(x: number, y: number, z: number, r: number, color: string, show: boolean) { m.visible = show; if (!show) return; const k = `${x.toFixed(2)},${z.toFixed(2)},${r}`; if (k !== last) { last = k; m.geometry = groundGeometry('circle', x, z, r, 0, 0, y, 0.86, m.geometry.index ? m.geometry : undefined); } m.material.color.set(color); } };
}
