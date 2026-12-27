import * as THREE from 'three';
import { heightAt, TAU, type SimEvent } from '@echoes/shared';
import { GeoBuilder } from '../render/GeoBuilder';
import { worldMaterial } from '../render/materials';
import { groundGeometry, type Effects, type Timed } from './Effects';
import { SCHOOL_COLOR } from './schools';

type Ev<K extends SimEvent['e']> = Extract<SimEvent, { e: K }>;
const hash = Math.random;
const model = (f: (b: GeoBuilder) => void) => { let g: THREE.BufferGeometry | null = null; return () => { if (!g) { const b = new GeoBuilder(); f(b); g = b.build(); } return new THREE.Mesh(g, worldMaterial); }; };
/** Things that are thrown whole. */
export const THROWN: Partial<Record<Ev<'projectile'>['kind'], () => THREE.Mesh>> = {
  hammer: model((b) => { b.model('hammer', {}, [0, -0.5, 0], [0, 0, 0], 1.2); b.ball(0.2, '#ffe28a', [0, 0.35, 0], [1.3, 0.8, 0.8], { glow: 1.4 }, 0); }),
  axe: model((b) => b.model('axe', {}, [0, -0.5, 0], [0, 0, 0], 1.3)),
  skull: model((b) => { b.model('skull', {}, [0, -0.12, 0], [0, 0, 0], 0.6); for (const x of [-0.05, 0.05]) b.ball(0.04, '#7dffd8', [x, 0.02, 0.14], [1, 1, 1], { glow: 2 }, 0); }),
  torch: model((b) => { b.cyl(0.05, 0.035, 0.5, '#5b3d28', [0, -0.15, 0]); b.ball(0.13, '#ffb04a', [0, 0.2, 0], [0.8, 1.6, 0.8], { glow: 1.8 }, 0); }),
};

/** Ground effects of runes, powers and traps, and jumps between enemies. Built from the same parts as `Effects`. */
export class Zones {
  private live = new Map<number, Timed>();
  constructor(private fx: Effects) {}

  start(e: Ev<'zone'>) {
    const { fx } = this, color = SCHOOL_COLOR[e.school], c = new THREE.Color(color), feet = e.follow ? fx.locate(e.source, 0) : null, y = feet?.y ?? heightAt(e.x, e.z); let x = e.x, z = e.z;
    if (e.look === 'mark') { fx.decal('circle', x, z, e.r, 0, 0, y, color, e.time, 0); return; }
    const wall = e.shape === 'wall', ax = Math.sin(e.yaw + Math.PI / 2), az = Math.cos(e.yaw + Math.PI / 2);
    const decal = wall ? fx.decal('line', x - ax * e.r, z - az * e.r, e.r * 2, e.yaw + Math.PI / 2, 1.2, y, color, e.time, 0) : fx.decal('circle', x, z, e.r, 0, 0, y, color, e.time, 1);
    const end = decal.end; decal.end = () => { end(); this.live.delete(e.id); }; this.live.set(e.id, decal); if (wall && e.school === 'nature') this.hedge(x, z, ax, az, e.r, e.time); if (wall && e.school === 'fire') this.flames(x, z, ax, az, e.r, e.time);
    let cx = x, cz = z, strike = 0.4; const p = fx.particles, cloud = e.look === 'cloud', trap = e.look === 'trap', rate = trap ? 5 : wall ? (e.school === 'fire' ? 170 : 12) : cloud ? 60 : 16 + e.r * e.r * 0.9;
    fx.add(e.time, (k, dt) => {
      if (decal.t >= decal.life) return;
      if (e.follow) { const at = fx.locate(e.source, 0); if (at) { x = at.x; z = at.z; if (Math.hypot(x - cx, z - cz) > 0.12) { cx = x; cz = z; const old = decal.mesh.geometry; decal.mesh.geometry = groundGeometry('circle', x, z, e.r, 0, 0, at.y); old.dispose(); } } }
      const n = rate * dt * p.density * (k > 0.94 ? 0.3 : 1), base = e.follow ? fx.locate(e.source, 0)?.y ?? y : y;
      for (let i = 0; i < n; i++) {
        if (i + hash() > n) break;
        if (wall) { const u = (hash() * 2 - 1) * e.r, s = (hash() - 0.5) * 1.6, px = x + ax * u + Math.sin(e.yaw) * s, pz = z + az * u + Math.cos(e.yaw) * s, hot = hash(); if (e.school === 'fire') p.emit(px, heightAt(px, pz) + 0.1, pz, 0, 1.2 + hot * 2.2, 0, 0.8, 0.22 + hot * 0.3, 0.04 + hot * 0.06, 1.25, 0.45 + hot * 0.4); else p.emit(px, heightAt(px, pz) + 0.8 + hash(), pz, 0, -0.4, 0, c.r, c.g, c.b, 0.2, 1.2); continue; }
        const a = hash() * TAU, d = Math.sqrt(hash()) * e.r, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, storm = e.school === 'storm';
        if (cloud) p.emit(px, base + (storm ? 5.4 + hash() * 0.9 : 0.3 + hash() * 1.1), pz, (hash() - 0.5) * 0.8, storm ? 0 : 0.25, (hash() - 0.5) * 0.8, c.r * (storm ? 0.3 : 0.32), c.g * (storm ? 0.3 : 0.32), c.b * (storm ? 0.42 : 0.32), 1.5, 1.3);
        else p.emit(px, base + 0.12, pz, 0, e.school === 'frost' ? 0.7 : 1.5 + hash(), 0, c.r, c.g, c.b, e.school === 'fire' ? 0.42 : 0.27, 0.95);
      }
      strike -= dt; if (cloud && e.school === 'storm' && strike < 0) { strike = 0.55; const a = hash() * TAU, d = Math.sqrt(hash()) * e.r, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; this.arc({ e: 'arc', from: [px, base + 5.6, pz], to: [px, base + 0.1, pz], school: 'storm' }); }
    });
  }
  stop(id: number) { const t = this.live.get(id); if (t) t.t = t.life; }

  /** A bramble hedge that grows, stands and withers. */
  private hedge(x: number, z: number, ax: number, az: number, half: number, life: number) {
    const b = new GeoBuilder(); for (let i = 0; i < 26; i++) { const u = (i / 25) * 2 - 1, s = (hash() - 0.5) * 1.3, px = ax * u * half + az * s, pz = az * u * half - ax * s, y = heightAt(x + px, z + pz), h = 1.3 + hash() * 0.9; b.cone(0.15, h, i % 3 ? '#4f6a34' : '#6b4a35', [px, y + h * 0.4, pz], [(hash() - 0.5) * 0.9, 0, (hash() - 0.5) * 0.9], undefined, 5); b.ball(0.42, i % 2 ? '#5c7c3a' : '#48622f', [px, y + 0.45 + hash() * 0.5, pz], [1.1, 0.8, 1.1], undefined, 0); if (i % 4 === 0) b.ball(0.09, '#ff6a7a', [px, y + 1.1, pz + 0.3], [1, 1, 1], { glow: 0.6 }, 0); }
    const g = b.build(), m = new THREE.Mesh(g, worldMaterial), y0 = heightAt(x, z); m.position.set(x, 0, z); m.castShadow = true; m.frustumCulled = false; this.fx.group.add(m);
    this.fx.add(life, (k) => { const s = Math.min(1, (k * life) / 0.35) * Math.min(1, (1 - k) * life * 2); m.scale.y = Math.max(0.01, s); m.position.y = y0 * (1 - m.scale.y); }, () => { this.fx.group.remove(m); g.dispose(); });
  }
  /** Tongues of fire along a wall. */
  private flames(x: number, z: number, ax: number, az: number, half: number, life: number) {
    const n = 46, g = new THREE.ConeGeometry(0.42, 1, 6, 1, true).translate(0, 0.5, 0), mat = this.fx.glow(new THREE.Color('#ffffff')), im = new THREE.InstancedMesh(g, mat, n), o = new THREE.Object3D(); im.frustumCulled = false; this.fx.group.add(im);
    const at = Array.from({ length: n }, (_, i) => { const u = (i / (n - 1)) * 2 - 1, s = (hash() - 0.5) * 1.1, px = x + ax * u * half + az * s, pz = z + az * u * half - ax * s; im.setColorAt(i, new THREE.Color(i % 3 ? '#ff5a10' : '#ffb02e')); return { x: px, y: heightAt(px, pz) - 0.05, z: pz, h: 0.9 + hash() * 1.3, p: hash() * TAU }; }); let t = 0;
    this.fx.add(life, (k, dt) => { t += dt; const grow = Math.min(1, (k * life) / 0.4) * Math.min(1, (1 - k) * life * 2); at.forEach((f, i) => { const w = Math.sin(t * 9 + f.p) * 0.3 + Math.sin(t * 17 + f.p * 2) * 0.15; o.position.set(f.x, f.y, f.z); o.rotation.set(w * 0.3, f.p + t, w * 0.35); o.scale.set(1 - w * 0.3, Math.max(0.01, f.h * (1 + w) * grow), 1 - w * 0.3); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.instanceMatrix.needsUpdate = true; }, () => { this.fx.group.remove(im); g.dispose(); mat.dispose(); im.dispose(); });
  }
  /** A jagged flash between two points. Chains of physical hits get a thin, straight streak. */
  arc(e: Ev<'arc'>) {
    const from = new THREE.Vector3(...e.from), to = new THREE.Vector3(...e.to), steel = e.school === 'physical', len = from.distanceTo(to), n = steel ? 2 : Math.max(4, Math.ceil(len * 0.9)), wild = steel ? 0 : Math.min(0.7, len * 0.07);
    const pts = Array.from({ length: n + 1 }, (_, i) => { const p = from.clone().lerp(to, i / n); if (i && i < n) p.add(new THREE.Vector3((hash() - 0.5) * 2, (hash() - 0.5) * 2, (hash() - 0.5) * 2).multiplyScalar(wild)); return p; }), color = SCHOOL_COLOR[e.school];
    const m = this.fx.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), n * 2, steel ? 0.03 : 0.07, 4), this.fx.glow(new THREE.Color(color).multiplyScalar(1.5)), 4);
    this.fx.add(0.26, (k) => { (m.material as THREE.MeshBasicMaterial).opacity = 1 - k; }, () => this.fx.drop(m)); this.fx.particles.burst({ x: to.x, y: to.y, z: to.z, n: 12, color, color2: '#ffffff', speed: 4, size: 0.22, life: 0.35 });
  }
  crows(id: string | number, life: number) {
    const g = new THREE.BufferGeometry().setFromPoints([[0, 0, 0.22], [0.5, 0.16, -0.1], [0, 0, -0.2], [0, 0, 0.22], [0, 0, -0.2], [-0.5, 0.16, -0.1]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#1c1428', side: THREE.DoubleSide }), 14), o = new THREE.Object3D(); im.frustumCulled = false; this.fx.group.add(im); let t = 0;
    this.fx.add(life, (k, dt) => { t += dt; const p = this.fx.locate(id, 0.7); im.visible = !!p; if (!p) return; for (let i = 0; i < 14; i++) { const a = t * (2.4 + (i % 4) * 0.5) + i * 1.7, r = 0.8 + (i % 5) * 0.35 + (k < 0.08 ? (0.08 - k) * 60 : 0); o.position.set(p.x + Math.sin(a) * r, p.y + 0.3 + Math.sin(t * 3 + i) * 0.6, p.z + Math.cos(a) * r); o.rotation.set(Math.sin(t * 5 + i) * 0.4, a + Math.PI / 2, Math.sin(t * 16 + i) * 0.7); o.scale.setScalar(Math.min(1, (1 - k) * 12)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.instanceMatrix.needsUpdate = true; }, () => { this.fx.group.remove(im); g.dispose(); (im.material as THREE.Material).dispose(); im.dispose(); });
  }
  dash(e: Ev<'dash'>) { const n = 26, y0 = heightAt(e.fx, e.fz); for (let i = 0; i < n; i++) { const u = i / n; this.fx.particles.emit(e.fx + (e.x - e.fx) * u, y0 + (e.y - y0) * u + 0.5 + hash(), e.fz + (e.z - e.fz) * u, 0, 0.5, 0, 0.9, 0.85, 0.75, 0.55, 0.3 + u * 0.35); } this.fx.shockwave(e.x, e.y, e.z, 2.4, '#ffe9c0', 0.35); }
  /** One arrow the size of a tree. */
  greatArrow(x: number, z: number, after: number) {
    const b = new GeoBuilder(); b.cone(0.75, 2, '#ffe9c4', [0, 1, 0], [Math.PI, 0, 0], { glow: 0.9 }); b.cyl(0.2, 0.2, 7, '#8a6a48', [0, 5, 0]); for (const r of [0, Math.PI / 2]) b.box(1.8, 1.8, 0.08, '#c2483f', [0, 8, 0], [0, r, 0]);
    const g = b.build(), m = new THREE.Mesh(g, worldMaterial), y = heightAt(x, z); m.position.set(x, y + 60, z); this.fx.group.add(m);
    this.fx.add(after + 0.5, (k) => { const t = k * (after + 0.5), u = Math.max(0, 1 - t / after); m.position.y = y - 0.4 + 60 * u; if (t > after) m.scale.setScalar(Math.max(0.01, 1 - (t - after) * 2)); }, () => { this.fx.group.remove(m); g.dispose(); });
  }
  /** Drifting traces around players who are changed by a god or a curse. */
  aura(p: { x: number; y: number; z: number }, form: string | null, torches: boolean, dt: number) {
    const f = this.fx.particles, some = (n: number) => hash() < n * dt * f.density;
    if (form === 'mist') for (let i = 0; i < 4; i++) if (some(40)) f.emit(p.x + (hash() - 0.5) * 2.4, p.y + hash() * 1.7, p.z + (hash() - 0.5) * 2.4, (hash() - 0.5) * 1.5, 0.3, (hash() - 0.5) * 1.5, 0.5, 0.04, 0.08, 1.2, 0.8);
    if (form === 'beast' && some(22)) f.emit(p.x + (hash() - 0.5), p.y + 0.4 + hash(), p.z + (hash() - 0.5), 0, 0.6, 0, 0.55, 0.7, 1, 0.24, 0.8);
    if (torches && some(30)) { const a = hash() * TAU; f.emit(p.x + Math.sin(a) * 1.25, p.y + 1.9, p.z + Math.cos(a) * 1.25, 0, 1.3, 0, 1, 0.55, 0.18, 0.3, 0.5); }
  }
}
