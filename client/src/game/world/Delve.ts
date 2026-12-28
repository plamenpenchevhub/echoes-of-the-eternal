import * as THREE from 'three';
import { DELVE_CEIL, DELVE_FLOOR, delveRoom, doorColor, doorLabel, doorPlaces, makeRng, TAU, THEMES, type DelveRoom, type Door, type RoomKind, type RunView, type SimEvent, type ThemeId } from '@echoes/shared';
import type { Particles } from '../combat/Particles';
import { GeoBuilder } from '../render/GeoBuilder';
import { LiteCells, liteMaterial } from '../render/Lite';
import { worldMaterial } from '../render/materials';
import { lightSources, type LightSource } from './Buildings';

type RoomEvent = Extract<SimEvent, { e: 'delve'; what: 'room' }>;
/** Words that float above a place. */
export interface Label { id: string; x: number; y: number; z: number; text: string; color: string }
const F = DELVE_FLOOR, TALL = DELVE_CEIL - DELVE_FLOOR, DOOR = 3.3;

/** The room of the Restless Deep the player stands in. Only one exists at a time. */
export class Delve {
  readonly group = new THREE.Group(); room: DelveRoom | null = null; labels: Label[] = [];
  private full: THREE.Mesh | null = null; private lite: THREE.Group | null = null; private lights: LightSource[] = []; private gates: THREE.Mesh[] = []; private made = ''; private altar: THREE.Mesh | null = null; private altarKind: RunView['altar'] = null; private liteLook: THREE.Material | null = null; private time = 0; private glow = '#ffffff';

  enter(e: RoomEvent) {
    this.leave(); const room = (this.room = delveRoom(e.seed, e.n, e.kind, e.slot)), theme = THEMES[e.theme], c = new THREE.Color(theme.light); this.glow = theme.glow;
    this.full = new THREE.Mesh(roomGeometry(room, e.theme, e.kind, e.seed + e.n, (x, y, z, power) => this.lights.push({ x, y, z, color: theme.light, power, kind: 'soul', indoor: true, sparks: [c.r, c.g, c.b] })), worldMaterial); this.full.receiveShadow = true; this.group.add(this.full); lightSources.push(...this.lights);
    return room;
  }
  leave() {
    for (const l of this.lights) { const i = lightSources.indexOf(l); if (i >= 0) lightSources.splice(i, 1); } this.lights = [];
    this.full?.geometry.dispose(); this.lite?.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); this.closeDoors(); this.setAltar(null); this.group.clear(); this.full = this.lite = null; this.room = null; this.labels = [];
  }
  private closeDoors() { for (const g of this.gates) { g.geometry.dispose(); (g.material as THREE.Material).dispose(); this.group.remove(g); } this.gates = []; this.made = ''; }
  private openDoors(doors: Door[]) {
    this.closeDoors(); if (!this.room) return; this.made = JSON.stringify(doors); if (!doors.length) return;
    doorPlaces(this.room, doors.length).forEach((at, i) => {
      const d = doors[i], color = doorColor(d), g = new THREE.PlaneGeometry(2.3, DOOR, 1, 6).translate(0, DOOR / 2, 0), n = g.attributes.position.count, shade = new Float32Array(n * 3); for (let k = 0; k < n; k++) shade.fill(1 - (g.attributes.position.getY(k) / DOOR) * 0.72, k * 3, k * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(shade, 3));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.position.set(at.x + Math.sin(at.yaw) * 0.24, F, at.z + Math.cos(at.yaw) * 0.24); m.rotation.y = at.yaw; m.renderOrder = 2; this.group.add(m); this.gates.push(m);
      this.labels.push({ id: `door${i}`, x: at.x + Math.sin(at.yaw) * 0.3, y: F + DOOR + 0.75, z: at.z + Math.cos(at.yaw) * 0.3, text: doorLabel(d), color });
    });
  }
  private setAltar(kind: RunView['altar']) {
    this.altarKind = kind; if (this.altar) { this.altar.geometry.dispose(); this.group.remove(this.altar); this.altar = null; } if (!kind || !this.room) return; const b = new GeoBuilder();
    if (kind === 'fire') { for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; b.model('rock.a', {}, [Math.sin(a) * 0.85, 0, Math.cos(a) * 0.85], [0, a, 0], 0.55); } for (let i = 0; i < 4; i++) b.cyl(0.09, 0.11, 1.3, '#5b3d28', [0, 0.2, 0], [1.25, (i / 4) * Math.PI, 0], undefined, 5); for (const [x, z, h] of [[0, 0, 1.2], [0.2, 0.12, 0.8], [-0.18, 0.1, 0.85], [0.02, -0.22, 0.7]]) b.cone(0.22, h, '#ffa040', [x, 0.2 + h / 2, z], undefined, { glow: 1.9 }, 5); }
    else { b.cyl(0.75, 0.95, 0.35, '#5c566c', [0, 0.17, 0], undefined, undefined, 8); b.cyl(0.32, 0.45, 0.75, '#6e6880', [0, 0.7, 0], undefined, undefined, 6); b.cyl(0.62, 0.4, 0.18, '#7d7690', [0, 1.13, 0], undefined, undefined, 8); b.ring(1.25, 0.04, this.glow, [0, 0.05, 0], [Math.PI / 2, 0, 0], { glow: 1.4 }, 24); b.ball(0.24, '#ffe6a0', [0, 1.75, 0], [1, 1.5, 1], { glow: 1.9 }, 0); }
    this.altar = new THREE.Mesh(b.build(), worldMaterial); this.altar.position.set(this.room.heart.x, F, this.room.heart.z); this.group.add(this.altar);
  }

  update(dt: number, run: RunView | null, plain: boolean, fx: Particles) {
    this.group.visible = !!this.room; if (!this.room || !this.full) return; this.time += dt;
    // A snapshot from before the last door can still arrive after it.
    const now = run && delveRoom(run.seed, run.n, run.kind, run.slot) === this.room ? run : null;
    if (plain && !this.lite) { const cells = new LiteCells(24); cells.add(this.full.geometry, 1.15, 3); this.lite = cells.build((this.liteLook ??= liteMaterial('world'))); this.group.add(this.lite); }
    this.full.visible = !plain; if (this.lite) this.lite.visible = plain;
    if (!now) return; if (now.altar !== this.altarKind) this.setAltar(now.altar); if (JSON.stringify(now.doors) !== (this.made || '[]')) { this.labels = []; this.openDoors(now.doors); }
    this.labels = this.labels.filter((l) => l.id !== 'altar'); const h = this.room.heart;
    if (now.altar) { this.labels.push({ id: 'altar', x: h.x, y: F + 2.5, z: h.z, text: now.altar === 'fire' ? 'A quiet fire' : now.offer?.of === 'bargain' ? 'A bargain' : 'A blessing', color: now.altar === 'fire' ? '#ffb27a' : now.offer?.of === 'bargain' ? '#ff6fd0' : '#ffe38a' }); if (Math.random() < dt * 18 * fx.density) { const hot = now.altar === 'fire'; fx.emit(h.x + (Math.random() - 0.5) * 0.7, F + (hot ? 0.6 : 1.5), h.z + (Math.random() - 0.5) * 0.7, 0, 1 + Math.random(), 0, 1, hot ? 0.5 : 0.85, hot ? 0.15 : 0.45, 0.2, 1.1, -0.2); } }
    this.gates.forEach((g, i) => { (g.material as THREE.MeshBasicMaterial).opacity = 0.75 + Math.sin(this.time * 2.4 + i) * 0.13; if (Math.random() < dt * 9 * fx.density) { const c = (g.material as THREE.MeshBasicMaterial).color, s = (Math.random() - 0.5) * 2, a = g.rotation.y; fx.emit(g.position.x + Math.cos(a) * s, F + Math.random() * 2.4, g.position.z - Math.sin(a) * s, Math.sin(a) * 0.5, 0.5, Math.cos(a) * 0.5, c.r, c.g, c.b, 0.16, 1.4); } });
  }
  dispose() { this.leave(); this.liteLook?.dispose(); }
}

/** Builds everything that does not change while the player is in the room. */
function roomGeometry(r: DelveRoom, id: ThemeId, kind: RoomKind, seed: number, light: (x: number, y: number, z: number, power: number) => void) {
  const b = new GeoBuilder(), rng = makeRng(seed + 5), t = THEMES[id], any = (l: string[]) => l[Math.floor(rng() * l.length)], mid = F + TALL / 2;
  b.sharp = true;
  for (const f of r.floors) { for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(1.94, 0.3, 1.94, any(t.floor), [f.x + dx, F - 0.15 + rng() * 0.02, f.z + dz], undefined, { shade: 1, jitter: 0.05 }); b.box(4, 0.3, 4, t.dark, [f.x, F - 0.24, f.z], undefined, { shade: 1 }); b.box(4, 0.4, 4, t.dark, [f.x, DELVE_CEIL + 0.2, f.z], undefined, { shade: 1 }); }
  const gates = r.doors, blocked = (x: number, z: number, pad: number) => gates.some((d) => Math.hypot(d.x - x, d.z - z) < pad) || (Math.abs(r.start.x - x) < 1.8 && z > r.start.z); // Nothing hangs where the camera starts.
  // `u` runs along the wall, `out` comes away from it.
  for (const w of r.walls) {
    const alongX = w.nx === 0, half = alongX ? w.hx : w.hz, fx = w.x + w.nx * 0.5, fz = w.z + w.nz * 0.5, yaw = Math.atan2(w.nx, w.nz), at = (u: number, out: number): [number, number] => (alongX ? [fx + u, fz + w.nz * out] : [fx + w.nx * out, fz + u]);
    b.box(alongX ? half * 2 : 1, TALL, alongX ? 1 : half * 2, t.dark, [w.x, mid, w.z], undefined, { shade: 0.75 });
    const bh = 1.05, bw = 2.05; for (let row = 0; row * bh < TALL; row++) for (let u = -half - (row % 2 ? bw / 2 : 0); u < half - 0.05; u += bw) {
      const a = Math.max(-half, u), z = Math.min(half, u + bw), len = z - a - 0.08; if (len < 0.15) continue; const [x, y] = at((a + z) / 2, 0.02 + rng() * 0.05), h = Math.min(bh, TALL - row * bh) - 0.08, fade = 1 - Math.min(0.62, Math.max(0, row - 2) * 0.13);
      b.box(alongX ? len : 0.16, h, alongX ? 0.16 : len, new THREE.Color(any(t.brick)).multiplyScalar(fade).getHex(), [x, F + row * bh + h / 2 + 0.04, y], undefined, { shade: 0.82, jitter: 0.03 });
    }
    const [sx, sz] = at(0, 0.14); b.box(alongX ? half * 2 : 0.3, 0.34, alongX ? 0.3 : half * 2, any(t.brick), [sx, F + 0.17, sz], undefined, { shade: 0.8 });
    // Lights, a rib of stone beside each, and what lies along the wall
    const n = Math.max(1, Math.round((half * 2) / 8)); for (let i = 0; i < n; i++) { const u = -half + ((i + 0.5) / n) * half * 2, [x, z] = at(u, 0.3); if (blocked(x, z, 2.1)) continue; b.box(0.13, 0.55, 0.13, '#33303c', [x, F + 2.55, z], [w.nz * 0.4, 0, -w.nx * 0.4]); const [cx, cz] = at(u, 0.48); b.cone(0.2, 0.6, t.glow, [cx, F + 3.1, cz], undefined, { glow: 1.9 }, 5); const [lx, lz] = at(u, 0.9); light(lx, F + 3.2, lz, 27); }
    for (let i = 0, n = Math.floor(half * 0.9); i < n; i++) { const [x, z] = at((rng() * 2 - 1) * (half - 0.7), 0.6 + rng() * 0.7); if (!blocked(x, z, 2.2)) litter(b, id, x, z, yaw, rng); }
    if (id === 'roots') for (let i = 0; i < half / 2; i++) { const [x, z] = at((rng() * 2 - 1) * (half - 0.6), 0.14); if (blocked(x, z, 2.2)) continue; const lean = (rng() - 0.5) * 0.7; b.cyl(0.1, 0.24 + rng() * 0.14, TALL * 0.9, '#5a4432', [x, F + TALL * 0.44, z], alongX ? [0, 0, lean] : [lean, 0, 0], undefined, 5); }
  }
  for (const c of r.blocks) for (let k = 0; k < 4; k++) { const g = k % 2 ? 0.02 : 0.07; b.box((c.hx - g) * 2, TALL / 4 - 0.05, (c.hz - g) * 2, any(t.brick), [c.x, F + (k + 0.5) * (TALL / 4), c.z], undefined, { shade: 0.8, jitter: 0.03 }); }
  for (const p of r.pillars) { b.model('pillar', { stone: t.brick[1] }, [p.x, F, p.z], [0, 0, 0], [p.r * 1.95, TALL / 4.4, p.r * 1.95]); b.ring(p.r * 0.95, 0.07, t.glow, [p.x, F + 2.4, p.z], [Math.PI / 2, 0, 0], { glow: 1 }, 8); }
  for (const o of r.tombs) {
    if (id === 'ossuary') b.model('coffin', { wood: '#6b5a66', timber: '#6b5a66', stone: '#8c88a5' }, [o.x, F, o.z], [0, o.rot, 0], 0.93);
    else if (id === 'roots') { b.push(o.x, F, o.z, o.rot); b.model('rock.k', { stone: '#6a7060' }, [0, 0, 0], [0, 0, 0], [1, 0.72, 1.6]); b.model('bush', {}, [0.3, 0.95, 0.4], [0, 1, 0], 0.7); b.pop(); }
    else { b.push(o.x, F, o.z, o.rot); b.box(1.8, 1, 3, any(t.brick), [0, 0.5, 0], undefined, { shade: 0.75 }); b.box(1.9, 0.14, 3.1, t.floor[0], [0, 1.02, 0]); b.box(1.45, 0.06, 2.6, t.glow, [0, 1.09, 0], undefined, { glow: id === 'forge' ? 0.9 : 0.45 }); b.pop(); }
  }
  // Every door has its frame from the start, and is a wall of stone until it opens.
  for (const d of gates) {
    b.push(d.x, F, d.z, d.yaw); for (const s of [-1, 1]) { b.box(0.6, DOOR + 0.3, 0.7, '#8a8398', [s * 1.45, (DOOR + 0.3) / 2, 0.1], undefined, { shade: 0.75 }); b.box(0.8, 0.3, 0.9, '#6c667a', [s * 1.45, 0.15, 0.12]); }
    b.box(3.7, 0.65, 0.85, '#9a93a8', [0, DOOR + 0.35, 0.1]); b.box(2.3, DOOR, 0.16, '#0b0910', [0, DOOR / 2, 0.12], undefined, { shade: 1 }); b.ball(0.2, t.glow, [0, DOOR + 0.36, 0.55], [1.2, 1, 0.5], { glow: 1.2 }, 0); b.pop();
  }
  if (kind === 'boss') for (const [q, h] of [[7.4, 0.08], [6.9, 0.045], [3.2, 0.06]]) b.ring(q, h, t.glow, [r.heart.x, F + 0.03, r.heart.z], [Math.PI / 2, 0, 0], { glow: 0.8 }, 36);
  if (kind === 'threshold') { b.push(r.start.x, F, Math.max(...r.floors.map((f) => f.z)) + 1.4); for (let i = 0; i < 5; i++) b.box(2.8, 0.36, 0.5, any(t.brick), [0, 0.18 + i * 0.36, i * 0.34 - 0.6]); b.pop(); }
  return b.build();
}
/** Small things on the floor, different on every kind of floor. */
function litter(b: GeoBuilder, id: ThemeId, x: number, z: number, yaw: number, rng: () => number) {
  const k = rng(), turn = rng() * TAU, wax = () => { b.model('candles', {}, [x, F, z], [0, turn, 0], 0.6); b.cone(0.05, 0.16, '#ffd070', [x, F + 0.56, z], undefined, { glow: 1.8 }, 4); };
  if (k < 0.14) return wax();
  if (id === 'ossuary') { if (k < 0.62) { for (let i = 0; i < 3; i++) b.model('skull', {}, [x + (i - 1) * 0.34, F + (i === 1 ? 0.3 : 0), z], [0, yaw + (rng() - 0.5), 0], 0.36); } else if (k < 0.8) b.model('ribcage', {}, [x, F, z], [1.2, turn, 0], 0.7); else b.model('bone', {}, [x, F + 0.03, z], [0, turn, 0], 0.9); }
  else if (id === 'cistern') { if (k < 0.5) b.model(k < 0.35 ? 'barrel' : 'keg', {}, [x, F, z], [0, turn, 0], 0.6); else b.cyl(0.9, 0.9, 0.02, '#2f6a86', [x, F + 0.03, z], undefined, { glow: 0.35, shade: 1 }, 10); }
  else if (id === 'forge') { if (k < 0.45) b.model('crates', {}, [x, F, z], [0, yaw, 0], 0.62); else if (k < 0.7) b.model('keg', {}, [x, F, z], [0, turn, 0], 0.55); else b.box(0.12, 0.03, 1.5, '#ff7a30', [x, F + 0.03, z], [0, turn, 0], { glow: 1.1 }); }
  else if (k < 0.55) b.model('rock.a', {}, [x, F, z], [0, turn, 0], 0.9); else if (k < 0.8) b.model('grass', {}, [x, F, z], [0, turn, 0], 1); else { b.cyl(0.05, 0.08, 0.35, '#d8cfb0', [x, F + 0.17, z], undefined, undefined, 5); b.cone(0.24, 0.2, '#a8e06a', [x, F + 0.42, z], undefined, { glow: 1.1 }, 7); }
}
