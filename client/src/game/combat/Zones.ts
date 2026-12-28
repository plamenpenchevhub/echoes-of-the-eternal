import * as THREE from 'three';
import { heightAt, TAU, type AbilityDef, type SimEvent } from '@echoes/shared';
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
  dagger: model((b) => { b.cone(0.05, 0.42, '#b8a8e8', [0, 0, 0.16], [Math.PI / 2, 0, 0], { glow: 0.5 }, 4); b.box(0.16, 0.03, 0.04, '#2a2238', [0, 0, -0.06]); b.cyl(0.02, 0.02, 0.16, '#2a2238', [0, 0, -0.14], [Math.PI / 2, 0, 0]); }),
  spear: model((b) => { b.cyl(0.025, 0.025, 1.7, '#7a5a34', [0, 0, -0.3], [Math.PI / 2, 0, 0]); b.cone(0.07, 0.36, '#d8f0b8', [0, 0, 0.7], [Math.PI / 2, 0, 0], { glow: 0.4 }, 4); }),
  torch: model((b) => { b.cyl(0.05, 0.035, 0.5, '#5b3d28', [0, -0.15, 0]); b.ball(0.13, '#ffb04a', [0, 0.2, 0], [0.8, 1.6, 0.8], { glow: 1.8 }, 0); }),
};

/** Ground effects of runes, powers and traps, and jumps between enemies. Built from the same parts as `Effects`. */
export class Zones {
  private live = new Map<number, Timed>();
  constructor(private fx: Effects) {}

  start(e: Ev<'zone'>) {
    const { fx } = this, color = SCHOOL_COLOR[e.school], c = new THREE.Color(color), feet = e.follow ? fx.locate(e.source, 0) : null, y = feet?.y ?? heightAt(e.x, e.z); let x = e.x, z = e.z;
    if (e.look === 'mark') { fx.decal('circle', x, z, e.r, 0, 0, y, color, e.time, 0); return; }
    if (e.look === 'lantern' || e.look === 'stake' || e.look === 'shadow' || e.look === 'spear' || e.look === 'candle') { this.post(e, y); return; }
    const wall = e.shape === 'wall', ax = Math.sin(e.yaw + Math.PI / 2), az = Math.cos(e.yaw + Math.PI / 2);
    const decal = wall ? fx.decal('line', x - ax * e.r, z - az * e.r, e.r * 2, e.yaw + Math.PI / 2, 1.2, y, color, e.time, 0) : fx.decal('circle', x, z, e.r, 0, 0, y, color, e.time, 1);
    const end = decal.end; decal.end = () => { end(); /* A spell that lasts longer than planned is drawn again under the same number. */ if (this.live.get(e.id) === decal) this.live.delete(e.id); }; this.live.set(e.id, decal); if (wall && e.school === 'nature') this.hedge(x, z, ax, az, e.r, e.time); if (wall && e.school === 'fire') this.flames(x, z, ax, az, e.r, e.time);
    let cx = x, cz = z, strike = 0.4; const p = fx.particles, cloud = e.look === 'cloud', trap = e.look === 'trap', rate = trap ? 5 : wall ? (e.school === 'fire' ? 170 : 12) : cloud ? 60 : 16 + e.r * e.r * 0.9;
    fx.add(e.time, (k, dt) => {
      if (decal.t >= decal.life) return;
      if (e.follow) { const at = fx.locate(e.source, 0); if (at) { x = at.x; z = at.z; if (Math.hypot(x - cx, z - cz) > 0.12) { cx = x; cz = z; groundGeometry('circle', x, z, e.r, 0, 0, at.y, 0, decal.mesh.geometry); } } }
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
  /** A lantern, a stake, a shadow, a spear or a candle, waiting for the second half of the spell. */
  private post(e: Ev<'zone'>, y: number) {
    const lamp = e.look === 'lantern' || e.look === 'candle', top = e.look === 'candle' ? 0.95 : e.look === 'shadow' ? 1 : 1.7, color = SCHOOL_COLOR[e.school], c = new THREE.Color(color), b = new GeoBuilder();
    if (e.look === 'candle') { b.cyl(0.16, 0.2, 0.08, '#4a4438', [0, 0.04, 0]); b.cyl(0.08, 0.1, 0.72, '#f0ead6', [0, 0.42, 0]); b.ball(0.09, '#a8ffe8', [0, 0.92, 0], [0.8, 1.9, 0.8], { glow: 2.2 }, 0); }
    else if (e.look === 'shadow') { const d = '#171026'; b.ball(0.17, d, [0, 1.62, 0], [1, 1.15, 1], { glow: 0.1 }, 1); b.cone(0.36, 1.5, d, [0, 0.76, 0], undefined, { glow: 0.1 }, 9); for (const s of [-1, 1]) { b.cyl(0.05, 0.04, 0.6, d, [s * 0.3, 1.05, 0.1], [0.3, 0, s * 0.35]); b.ball(0.028, '#5fe8d0', [s * 0.065, 1.65, 0.15], [1, 1, 1], { glow: 2.4 }, 0); } }
    else if (e.look === 'spear') { b.cyl(0.035, 0.035, 1.9, '#7a5a34', [0, 0.95, 0], [0.08, 0, 0.05]); b.cone(0.09, 0.42, '#e8f6c8', [0.1, 2.08, 0.15], [0.08, 0, 0.05], { glow: 0.7 }, 4); b.ball(0.12, '#8ee06a', [0.08, 1.75, 0.12], [1, 0.5, 1], { glow: 0.5 }, 0); for (let i = 0; i < 7; i++) b.cone(0.05, 0.34, '#5c7c3a', [Math.sin(i * 0.9) * 0.22, 0.1, Math.cos(i * 0.9) * 0.22], [Math.cos(i * 0.9) * 0.7, 0, -Math.sin(i * 0.9) * 0.7]); }
    else if (lamp) { b.cyl(0.05, 0.07, 1.5, '#4a3a2a', [0, 0.75, 0]); b.box(0.36, 0.06, 0.36, '#3a2c20', [0, 1.45, 0]); b.ball(0.19, '#ffe08a', [0, 1.68, 0], [1, 1.25, 1], { glow: 2 }, 0); b.cone(0.27, 0.2, '#3a2c20', [0, 2, 0]); }
    else { b.cyl(0.05, 0.09, 1.3, '#6b4a30', [0, 0.6, 0], [0.12, 0, 0.08]); for (let i = 0; i < 6; i++) b.cone(0.05, 0.3, '#5c7c3a', [Math.sin(i * 2) * 0.12, 0.3 + i * 0.16, Math.cos(i * 2) * 0.12], [Math.cos(i * 2) * 1.2, 0, -Math.sin(i * 2) * 1.2]); b.ball(0.1, '#ff6a7a', [0, 1.3, 0], [1, 1, 1], { glow: 0.8 }, 0); }
    const g = b.build(), m = new THREE.Mesh(g, worldMaterial); m.position.set(e.x, y, e.z); if (e.look === 'shadow') m.rotation.y = hash() * TAU; this.fx.group.add(m); this.fx.shockwave(e.x, y, e.z, 1.6, color, 0.4);
    const t = this.fx.add(e.time, (k, dt) => { m.scale.setScalar(Math.min(1, (k * e.time) / 0.2)); if ((lamp || e.look === 'shadow') && hash() < (lamp ? 24 : 40) * dt * this.fx.particles.density) this.fx.particles.emit(e.x + (hash() - 0.5) * 0.5, y + top * (lamp ? 1 : hash() * 1.6), e.z + (hash() - 0.5) * 0.5, 0, 0.9, 0, c.r, c.g, c.b, 0.2, 0.9); }, () => { this.fx.group.remove(m); g.dispose(); if (this.live.get(e.id) === t) this.live.delete(e.id); }); this.live.set(e.id, t);
  }
  /** What a deep spell looks like as it is cast. How it went is shown by its outcome. */
  deepCast(e: Ev<'ability'>, a: AbilityDef) {
    const { fx } = this, color = SCHOOL_COLOR[a.school], p = fx.locate(e.source, 0), t = e.target === null ? null : fx.locate(e.target, 0.5); if (!p) return;
    if (a.deep!.kind === 'answer') { this.guard(e.source, color); return; }
    if (e.id === 'verdict' && t) { fx.column(e.target!, '#ffd76a', '#ffffff', 0.7); this.scales(t); }
    else if (e.id === 'final_sentence' && t) { fx.column(e.target!, '#c08bff', '#8fe3ff', 0.6); fx.decal('circle', t.x, t.z, 2.4, 0, 0, fx.locate(e.target!, 0)?.y ?? t.y, color, 0.8, 1); }
    else if (e.id === 'red_reckoning' && t) { for (const [s, tilt] of [[1.7, 0.9], [1.7, -0.9]]) fx.slash(t, Math.atan2(t.x - p.x, t.z - p.z), '#ff3a4a', s, tilt); fx.particles.burst({ x: t.x, y: t.y, z: t.z, n: 30, color: '#ff3a4a', color2: '#7a1020', speed: 6, size: 0.26, life: 0.55, gravity: 10 }); }
    else if (e.id === 'quiet_work' && t) { fx.slash(t, Math.atan2(t.x - p.x, t.z - p.z), '#5fe8d0', 1.9, 0.15); fx.particles.burst({ x: t.x, y: t.y, z: t.z, n: 26, color: '#a48ae8', color2: '#0c0818', speed: 4, size: 0.3, life: 0.6 }); }
    else if (e.id === 'boiling_point' && t) { const y = fx.locate(e.target!, 0)?.y ?? t.y; fx.decal('circle', t.x, t.z, 2, 0, 0, y, '#ff4a3a', 0.7, 1); fx.particles.burst({ x: t.x, y: y + 0.3, z: t.z, n: 70, color: '#ff4a4a', color2: '#ffd0c0', speed: 3, up: 7, size: 0.34, life: 0.8, gravity: 6 }); }
    else if (e.id === 'even_trade' && t) { for (const v of [p, t]) fx.shockwave(v.x, v.y, v.z, 2.2, '#ff3a4e', 0.45); fx.particles.burst({ x: t.x, y: t.y, z: t.z, n: 40, color: '#ff3a4e', color2: '#ffffff', speed: 6, size: 0.26, life: 0.5 }); }
    else if (e.id === 'closing_hedge' && t) { const yaw = Math.atan2(t.x - p.x, t.z - p.z); for (const s of [0.8, -0.8]) fx.slash(t, yaw, '#b8f07a', 1.8, s); fx.particles.burst({ x: t.x, y: t.y, z: t.z, n: 44, color: '#8ee06a', color2: '#5a4a2a', speed: 6, size: 0.3, life: 0.6, gravity: 12 }); }
    else if (e.id === 'true_name' && t) { fx.column(e.target!, '#7dffe0', '#ffffff', 0.8); fx.decal('circle', t.x, t.z, 2.2, 0, 0, fx.locate(e.target!, 0)?.y ?? t.y, color, 0.9, 1); }
    else if (e.id === 'falling_star') fx.column(e.source, '#ff7a2e', '#ffe0a0', 0.5);
  }
  /** Two bright bars that tilt and settle over a judged enemy. */
  private scales(t: THREE.Vector3) {
    const m = this.fx.mesh(new THREE.BoxGeometry(2.6, 0.07, 0.07), this.fx.glow('#ffe9a0'), 5), l = [-1.3, 1.3].map(() => this.fx.mesh(new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2), this.fx.glow('#ffd76a'), 5));
    this.fx.add(0.9, (k) => { const tilt = Math.sin(k * 14) * 0.45 * (1 - k); m.position.set(t.x, t.y + 2, t.z); m.rotation.z = tilt; l.forEach((o, i) => { const s = i ? 1.3 : -1.3; o.position.set(t.x + Math.cos(tilt) * s, t.y + 1.6 + Math.sin(tilt) * s, t.z); }); for (const o of [m, ...l]) (o.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.min(1, k * 1.1) * Math.PI); }, () => { for (const o of [m, ...l]) this.fx.drop(o); });
  }
  /** A ring that closes on the player while they wait for a blow. When it has closed, the moment is over. */
  private guard(id: string, color: string) {
    const ring = this.fx.mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), this.fx.glow(color), 4), g = new THREE.SphereGeometry(1.15, 20, 14), shell = this.fx.mesh(g, this.fx.glow(color, 0.2), 4);
    this.fx.add(0.9, (k) => { const p = this.fx.locate(id, 0); if (!p) return; const s = 3.2 - 2.4 * k; ring.position.set(p.x, p.y + 0.15, p.z); ring.scale.set(s, 1, s); shell.position.set(p.x, p.y + 1, p.z); (shell.material as THREE.MeshBasicMaterial).opacity = 0.24 * (1 - k * 0.6); (ring.material as THREE.MeshBasicMaterial).opacity = 0.95; }, () => { this.fx.drop(ring); this.fx.drop(shell); });
  }
  /** A star on its way down. The mark shows where, and fills up as it comes. */
  star(e: Ev<'star'>) {
    const y = heightAt(e.x, e.z), ball = this.fx.mesh(new THREE.IcosahedronGeometry(0.9, 1), this.fx.glow('#ffd9a0'), 4), halo = this.fx.mesh(new THREE.IcosahedronGeometry(1.6, 1), this.fx.glow('#ff6a20', 0.4), 4); this.fx.decal('circle', e.x, e.z, e.r, 0, 0, y, '#ff8a35', e.time, 0); this.fx.decal('circle', e.x, e.z, 1.5, 0, 0, y, '#fff0c0', e.time, 1);
    this.fx.add(e.time, (k, dt) => { const u = (1 - k) ** 0.8, x = e.x + 26 * u, h = y + 70 * u, z = e.z - 18 * u; for (const o of [ball, halo]) { o.position.set(x, h, z); o.rotation.y += dt * 5; } for (let i = 0; i < 150 * dt * this.fx.particles.density; i++) this.fx.particles.emit(x + (hash() - 0.5) * 1.4, h + (hash() - 0.5) * 1.4, z + (hash() - 0.5) * 1.4, 5, 8, -4, 1, 0.45 + hash() * 0.3, 0.12, 0.75, 0.6); }, () => { this.fx.drop(ball); this.fx.drop(halo); this.fx.flash(e.x, y + 2, e.z, '#ffb060', 260, 0.5); this.fx.particles.burst({ x: e.x, y: y + 0.6, z: e.z, n: 120, color: '#ff7a2e', color2: '#ffe0a0', speed: 11, up: 5, size: 0.5, life: 0.9, gravity: 9 }); });
  }
  road(e: Ev<'road'>) {
    const len = Math.hypot(e.tx - e.x, e.tz - e.z), yaw = Math.atan2(e.tx - e.x, e.tz - e.z); if (len < 0.5) return; this.fx.decal('line', e.x, e.z, len, yaw, 1.5, heightAt(e.x, e.z), '#ffd76a', 0.9, 1);
    const g = new THREE.PlaneGeometry(len, 3).translate(len / 2, 1.5, 0).rotateY(yaw - Math.PI / 2), n = g.attributes.position.count, shade = new Float32Array(n * 3); for (let i = 0; i < n; i++) shade.fill(g.attributes.position.getY(i) > 1 ? 0 : 1, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    const glow = this.fx.glow('#ffe28a'); glow.vertexColors = true; const m = this.fx.mesh(g, glow, 4); m.position.set(e.x, Math.min(heightAt(e.x, e.z), heightAt(e.tx, e.tz)), e.z); this.fx.add(0.8, (k) => { glow.opacity = (1 - k) * 0.9; }, () => this.fx.drop(m));
    for (let i = 0; i < len * 7 * this.fx.particles.density; i++) { const u = hash(), s = (hash() - 0.5) * 2.6, x = e.x + (e.tx - e.x) * u + Math.cos(yaw) * s, z = e.z + (e.tz - e.z) * u - Math.sin(yaw) * s; this.fx.particles.emit(x, heightAt(x, z) + 0.2, z, 0, 2.5 + hash() * 3, 0, 1, 0.85, 0.42, 0.32, 0.5 + hash() * 0.5); }
  }
  /** Red threads between bound enemies, for as long as at least two of them live. */
  bond(e: Ev<'bond'>) {
    const n = e.targets.length, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 18), 3)); const m = this.fx.mesh(g, this.fx.glow('#ff4a5a', 0.8), 4);
    this.fx.add(e.time, (k) => {
      const at = e.targets.map((id) => (this.fx.alive(id) ? this.fx.locate(id, 0.55) : null)).filter((p): p is THREE.Vector3 => !!p), pos = g.attributes.position as THREE.BufferAttribute; pos.array.fill(0);
      if (at.length > 1) at.forEach((p, i) => { if (at.length === 2 && i) return; const q = at[(i + 1) % at.length], w = 0.045; [[p, -w], [q, -w], [p, w], [p, w], [q, -w], [q, w]].forEach(([v, o], j) => { const c = v as THREE.Vector3; pos.setXYZ(i * 6 + j, c.x, c.y + (o as number), c.z); }); });
      pos.needsUpdate = true; (m.material as THREE.MeshBasicMaterial).opacity = 0.6 + Math.sin(k * 60) * 0.25;
    }, () => this.fx.drop(m));
  }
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
