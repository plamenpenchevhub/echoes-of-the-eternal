import * as THREE from 'three';
import { ALTAR, SEAL, WARDS, CHESTS, CRATES, CRYPT_FLOOR, dist2, heightAt, NPCS, isAvailable, QUEST_LIST, type NpcDef, type SelfState } from '@echoes/shared';
import { buildHumanoid, npcLook } from '../characters/humanoid';
import { animateHumanoid, newAnim, type AnimState } from '../characters/animate';
import type { Rig } from '../characters/Rig';
import type { Particles } from '../combat/Particles';
import { GeoBuilder } from '../render/GeoBuilder';
import { worldMaterial } from '../render/materials';

export function chestGeometry() {
  const base = new GeoBuilder(), lid = new GeoBuilder(), w = '#7a4a2c', g = '#d9a94a';
  base.box(1.1, 0.55, 0.7, w, [0, 0.28, 0]); for (const x of [-0.42, 0.42]) base.box(0.12, 0.6, 0.76, g, [x, 0.29, 0]); base.box(1.16, 0.08, 0.76, g, [0, 0.52, 0]); base.box(0.96, 0.1, 0.56, '#ffcf55', [0, 0.51, 0], undefined, { glow: 0.9 });
  lid.add(new THREE.CylinderGeometry(0.36, 0.36, 1.1, 9, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), w, [0, 0, 0.35]); for (const x of [-0.42, 0.42]) lid.add(new THREE.CylinderGeometry(0.39, 0.39, 0.12, 9, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), g, [x, 0, 0.35]); lid.box(0.2, 0.24, 0.1, g, [0, 0, 0.74]);
  return { base: base.build(), lid: lid.build() };
}
interface NpcView { def: NpcDef; rig: Rig; anim: AnimState; mark: THREE.Mesh; y: number }
export type Marker = 'offer' | 'ready' | 'active' | null;

export function npcMarker(id: string, self: SelfState | null): Marker {
  if (!self) return null; let best: Marker = null;
  for (const q of QUEST_LIST) { const st = self.save.quests[q.id]?.status; if (q.turnIn === id && st === 'ready') return 'ready'; if (q.giver === id && isAvailable(self.save, q.id)) best = 'offer'; else if (!best && q.turnIn === id && st === 'active') best = 'active'; }
  return best;
}

/** NPCs, chests, crates and the relic. */
export class Props {
  readonly group = new THREE.Group(); readonly npcs: NpcView[] = [];
  private chests: { id: string; lid: THREE.Mesh; open: number; x: number; y: number; z: number }[] = []; private crates: { i: number; mesh: THREE.Mesh }[] = []; private heart: THREE.Mesh; private flames: THREE.Mesh[]; private seal: THREE.Mesh; private marks: Record<'offer' | 'ready' | 'active', THREE.BufferGeometry>; private time = 0;

  constructor() {
    const mark = (q: boolean, c: string) => { const b = new GeoBuilder(), o = { glow: 1.3 }; if (q) { b.add(new THREE.TorusGeometry(0.15, 0.055, 5, 10, Math.PI * 1.35).rotateZ(-Math.PI * 0.42), c, [0, 0.36, 0], undefined, o); b.box(0.1, 0.2, 0.1, c, [0.02, 0.13, 0], undefined, o); } else b.taper(0.1, 0.1, 0.19, 0.12, 0.44, c, [0, 0.3, 0], undefined, o); b.ball(0.075, c, [0, -0.06, 0], undefined, o, 0); return b.build(); };
    this.marks = { offer: mark(false, '#ffcb3d'), ready: mark(true, '#ffcb3d'), active: mark(true, '#8b8a99') };
    for (const def of NPCS) { const rig = buildHumanoid(npcLook(def)), y = heightAt(def.x, def.z), m = new THREE.Mesh(this.marks.offer, worldMaterial); rig.root.position.set(def.x, y, def.z); rig.root.rotation.y = def.facing; m.position.set(def.x, y + 2.35, def.z); m.visible = false; this.group.add(rig.root, m); const anim = newAnim(); anim.idleStyle = def.look.kind === 'smith' ? 'smith' : 'npc'; this.npcs.push({ def, rig, anim, mark: m, y }); }
    const geo = chestGeometry();
    for (const c of CHESTS) { const y = heightAt(c.x, c.z), g = new THREE.Group(), base = new THREE.Mesh(geo.base, worldMaterial), lid = new THREE.Mesh(geo.lid, worldMaterial); base.castShadow = lid.castShadow = true; lid.position.set(0, 0.55, -0.35); g.position.set(c.x, y, c.z); g.rotation.y = c.rot; g.add(base, lid); this.group.add(g); this.chests.push({ id: c.id, lid, open: 0, x: c.x, y, z: c.z }); }
    const cb = new GeoBuilder(); cb.box(0.9, 0.8, 0.9, '#a5733f', [0, 0.42, 0]); for (const y of [0.08, 0.76]) cb.box(0.98, 0.12, 0.98, '#5b3d28', [0, y, 0]); for (const x of [-0.43, 0.43]) for (const z of [-0.43, 0.43]) cb.box(0.13, 0.8, 0.13, '#5b3d28', [x, 0.42, z]); cb.box(0.4, 0.4, 0.04, '#3f7fa8', [0, 0.42, 0.46], [0, 0, 0.785]); cb.box(0.2, 0.2, 0.05, '#ffcf5a', [0, 0.42, 0.47], [0, 0, 0.785], { glow: 0.6 });
    const cg = cb.build(); CRATES.forEach((c, i) => { const mesh = new THREE.Mesh(cg, worldMaterial); mesh.castShadow = true; mesh.position.set(c.x, heightAt(c.x, c.z), c.z); mesh.rotation.y = i * 1.3; this.group.add(mesh); this.crates.push({ i, mesh }); });
    const hb = new GeoBuilder(); hb.add(new THREE.OctahedronGeometry(0.34).scale(0.85, 1.25, 0.6), '#58ffd0', [0, 0, 0], undefined, { glow: 1.8 }); hb.ring(0.48, 0.04, '#ffcf5a', [0, 0, 0], [0.4, 0, 0], { glow: 0.7 }); hb.ring(0.56, 0.03, '#ffcf5a', [0, 0, 0], [-0.6, 0, 0.9], { glow: 0.7 });
    this.heart = new THREE.Mesh(hb.build(), worldMaterial); this.group.add(this.heart);
    const fg = new GeoBuilder(); fg.add(new THREE.OctahedronGeometry(0.3).scale(0.7, 1.6, 0.7), '#ffc85a', [0, 0, 0], undefined, { glow: 1.8 }); const flame = fg.build(); this.flames = WARDS.map((w) => { const m = new THREE.Mesh(flame, worldMaterial); m.position.set(w.x, heightAt(w.x, w.z) + 4.4, w.z); this.group.add(m); return m; });
    const sg = new GeoBuilder(); sg.cyl(1.5, 1.7, 0.16, '#5d5872', [0, 0.05, 0], undefined, undefined, 9); sg.ring(1.15, 0.06, '#c08bff', [0, 0.16, 0], [Math.PI / 2, 0, 0], { glow: 1.6 }, 12); for (let i = 0; i < 3; i++) { const a = i * 2.094; sg.box(0.1, 0.05, 1.1, '#c08bff', [Math.sin(a) * 0.5, 0.15, Math.cos(a) * 0.5], [0, a, 0], { glow: 1.4 }); } sg.taper(0.34, 0.34, 0.2, 0.2, 0.9, '#7d7894', [0, 0.5, 0]);
    this.seal = new THREE.Mesh(sg.build(), worldMaterial); this.seal.position.set(SEAL.x, heightAt(SEAL.x, SEAL.z), SEAL.z); this.group.add(this.seal);
  }
  heartVisible(self: SelfState | null) { const q = self?.save.quests.q5; return !q || (q.status === 'active' && q.progress[2] < 1); }
  crateVisible(i: number, self: SelfState | null) { const st = self?.save.quests.q3?.status; return st !== 'ready' && st !== 'done' && !self?.save.crates.includes(i); }

  update(dt: number, focus: THREE.Vector3, self: SelfState | null, fx: Particles) {
    this.time += dt;
    for (const n of this.npcs) {
      const d = dist2(focus.x, focus.z, n.def.x, n.def.z); n.rig.root.visible = d < 90; const k = npcMarker(n.def.id, self); n.mark.visible = !!k && d < 90; if (!n.rig.root.visible) continue;
      if (k) { n.mark.geometry = this.marks[k]; n.mark.position.y = n.y + 2.32 + Math.sin(this.time * 2.4) * 0.06; n.mark.rotation.y = this.time * 1.6; }
      // Turn to face a nearby player
      const want = d < 5 ? Math.atan2(focus.x - n.def.x, focus.z - n.def.z) : n.def.facing, cur = n.rig.root.rotation.y; let df = (want - cur) % (Math.PI * 2); if (df > Math.PI) df -= Math.PI * 2; if (df < -Math.PI) df += Math.PI * 2; n.rig.root.rotation.y = cur + df * Math.min(1, dt * 4);
      animateHumanoid(n.rig, n.anim, dt); n.rig.tick(dt);
    }
    for (const c of this.chests) { const left = self?.save.chests[c.id], opened = !!left; c.open += ((opened ? 1 : 0) - c.open) * Math.min(1, dt * 5); c.lid.rotation.x = -c.open * 1.7; if ((!opened || left!.length) && Math.random() < dt * 5 && dist2(focus.x, focus.z, c.x, c.z) < 45) fx.emit(c.x + (Math.random() - 0.5), c.y + 0.7, c.z + (Math.random() - 0.5), 0, 0.7, 0, 1, 0.8, 0.35, 0.22, 1.3); }
    for (const c of this.crates) { c.mesh.visible = this.crateVisible(c.i, self); if (c.mesh.visible && self?.save.quests.q3?.status === 'active' && Math.random() < dt * 4) fx.emit(c.mesh.position.x + (Math.random() - 0.5), c.mesh.position.y + 1, c.mesh.position.z + (Math.random() - 0.5), 0, 0.8, 0, 1, 0.8, 0.35, 0.24, 1.2); }
    this.heart.visible = this.heartVisible(self); if (this.heart.visible) { const beat = 1 + Math.max(0, Math.sin(this.time * 3)) ** 8 * 0.18; this.heart.position.set(ALTAR.x, CRYPT_FLOOR + 2.1 + Math.sin(this.time) * 0.1, ALTAR.z); this.heart.rotation.y = this.time * 0.7; this.heart.scale.setScalar(beat); if (dist2(focus.x, focus.z, ALTAR.x, ALTAR.z) < 40 && Math.random() < dt * 12) fx.emit(ALTAR.x + (Math.random() - 0.5) * 1.2, CRYPT_FLOOR + 1.4, ALTAR.z + (Math.random() - 0.5) * 0.8, 0, 0.9, 0, 0.3, 1, 0.8, 0.26, 1.5); }
  }
  /** Wardstone flames for everyone who has lit them, and the seal while its quest is running. */
  updateStory(self: SelfState | null, focus: THREE.Vector3, dt: number, fx: Particles) {
    const q7 = self?.save.quests.q7?.status;
    this.flames.forEach((m, i) => { const w = WARDS[i], lit = q7 === 'ready' || q7 === 'done' || !!self?.save.wards.includes(i), near = dist2(focus.x, focus.z, w.x, w.z) < 90; m.visible = lit && near; m.rotation.y = this.time * 0.9; if (near && (lit || q7 === 'active') && Math.random() < dt * 9) fx.emit(w.x + (Math.random() - 0.5) * 1.4, m.position.y - (lit ? 0.4 : 3.4), w.z + (Math.random() - 0.5) * 1.4, 0, 1, 0, lit ? 1 : 0.45, lit ? 0.75 : 0.65, lit ? 0.3 : 1, 0.26, 1.2); });
    const q8 = self?.save.quests.q8; this.seal.visible = q8?.status === 'active' && q8.progress[1] < 1; if (this.seal.visible && dist2(focus.x, focus.z, SEAL.x, SEAL.z) < 60 && Math.random() < dt * 14) fx.emit(SEAL.x + (Math.random() - 0.5) * 2.4, this.seal.position.y + 0.2, SEAL.z + (Math.random() - 0.5) * 2.4, 0, 1.3, 0, 0.75, 0.5, 1, 0.28, 1.4);
  }
  dispose() { for (const n of this.npcs) n.rig.dispose(); }
}
