import * as THREE from 'three';
import { homeOf, HOME_NPCS, inHome, type LandId, HIDDEN, HIDDEN_IDS, ALTAR, SEAL, WARDS, CHESTS, CRATES, CRYPT_FLOOR, dist2, heightAt, NPCS, isAvailable, QUEST_LIST, SPOT_IDS, SPOT_QUEST, SPOTS, type NpcDef, type SelfState, type SpotId, type SpotLook } from '@echoes/shared';
import { buildHumanoid, npcLook } from '../characters/humanoid';
import { animateHumanoid, newAnim, type AnimState } from '../characters/animate';
import type { Rig } from '../characters/Rig';
import type { Particles } from '../combat/Particles';
import { GeoBuilder } from '../render/GeoBuilder';
import { worldMaterial } from '../render/materials';
import { restful } from '../render/scenery';

const LID: [number, number, number] = [0, 0.36, -0.46];
export function chestGeometry() {
  const base = new GeoBuilder().model('chest', {}, [0, 0, 0], [0, 0, 0], 0.85), lid = new GeoBuilder().model('chest.lid', {}, [-LID[0], -LID[1], -LID[2]], [0, 0, 0], 0.85);
  base.box(1, 0.08, 0.7, '#ffcf55', [0, 0.32, 0], undefined, { glow: 0.9 }); return { base: base.build(), lid: lid.build() };
}
interface NpcView { def: NpcDef; rig: Rig; anim: AnimState; mark: THREE.Mesh; y: number }
/** Small things to find, each about knee high. */
const SPOT_SHAPES: Record<SpotLook, () => THREE.BufferGeometry> = {
  candle: () => { const b = new GeoBuilder(); b.cyl(0.42, 0.5, 0.18, '#7d7894', [0, 0.06, 0], undefined, undefined, 8); b.cyl(0.13, 0.15, 0.5, '#f2e6c8', [0, 0.38, 0], undefined, undefined, 8); b.cyl(0.08, 0.09, 0.3, '#e8d9b4', [0.24, 0.28, 0.1], undefined, undefined, 7); b.cyl(0.07, 0.09, 0.2, '#e8d9b4', [-0.2, 0.24, 0.16], undefined, undefined, 7); return b.build(); },
  stone: () => { const b = new GeoBuilder().model('grave.stone', { stone: '#8f8aa2' }, [0, -0.05, 0], [-0.06, 0, 0], 1.1); for (const [x, y, r] of [[-0.12, 0.62, 0.4], [0.1, 0.62, -0.4], [0, 0.42, 0]] as const) b.box(0.05, 0.24, 0.05, '#8fd8ff', [x, y, 0.16], [0, 0, r], { glow: 1.3 }); return b.build(); },
  satchel: () => { const b = new GeoBuilder(); b.box(0.62, 0.42, 0.3, '#8a5a34', [0, 0.23, 0], [-0.15, 0, 0]); b.box(0.66, 0.2, 0.34, '#6d4426', [0, 0.38, 0.02], [-0.15, 0, 0]); b.box(0.1, 0.12, 0.06, '#ffcf5a', [0, 0.27, 0.19], undefined, { glow: 0.5 }); b.ring(0.3, 0.035, '#5b3d28', [0.1, 0.46, -0.05], [0.5, 0.3, 0]); return b.build(); },
  lantern: () => { const b = new GeoBuilder(); b.cyl(0.2, 0.24, 0.08, '#3b3340', [0, 0.05, 0], undefined, undefined, 8); b.cyl(0.14, 0.14, 0.34, '#ffb84a', [0, 0.26, 0], undefined, { glow: 1.2 }, 8); for (const [x, z] of [[-0.17, 0], [0.17, 0], [0, -0.17], [0, 0.17]]) b.box(0.035, 0.38, 0.035, '#3b3340', [x, 0.27, z]); b.cyl(0.06, 0.24, 0.14, '#3b3340', [0, 0.52, 0], undefined, undefined, 8); b.ring(0.1, 0.02, '#3b3340', [0, 0.66, 0]); return b.build(); },
  blade: () => { const b = new GeoBuilder(); b.cyl(0.45, 0.6, 0.16, '#6a5f55', [0, 0.03, 0], undefined, undefined, 7); b.box(0.12, 0.9, 0.035, '#c9d2de', [0, 0.5, 0], [0.12, 0, 0.16]); b.box(0.42, 0.07, 0.09, '#b98a3e', [-0.15, 0.95, 0.11], [0.12, 0, 0.16]); b.box(0.07, 0.28, 0.07, '#5b3d28', [-0.18, 1.12, 0.13], [0.12, 0, 0.16]); return b.build(); },
  ribbon: () => { const b = new GeoBuilder(); b.cyl(0.05, 0.08, 1.15, '#5b4436', [0, 0.55, 0], [0, 0, 0.08], undefined, 6); b.cyl(0.03, 0.05, 0.5, '#5b4436', [0.15, 0.95, 0], [0, 0, -0.9], undefined, 5); b.ball(0.08, '#d8323c', [-0.03, 0.88, 0.05], undefined, { glow: 0.3 }, 1); b.box(0.09, 0.42, 0.02, '#d8323c', [-0.12, 0.68, 0.07], [0, 0, -0.3], { glow: 0.3 }); b.box(0.09, 0.36, 0.02, '#b8242e', [0.05, 0.7, 0.07], [0, 0, 0.35], { glow: 0.3 }); return b.build(); },
  page: () => { const b = new GeoBuilder(); b.cyl(0.05, 0.07, 1, '#5b3d28', [0, 0.48, 0], undefined, undefined, 6); b.box(0.6, 0.05, 0.46, '#6d4426', [0, 0.98, 0], [0.5, 0, 0]); b.box(0.46, 0.02, 0.36, '#fff1cf', [0, 1.02, 0.01], [0.5, 0, 0], { glow: 0.45 }); return b.build(); },
};
export type Marker = 'offer' | 'ready' | 'active' | null;

export function npcMarker(id: string, self: SelfState | null): Marker {
  if (!self) return null; let best: Marker = null;
  for (const q of QUEST_LIST) { const st = self.save.quests[q.id]?.status; if (q.turnIn === id && st === 'ready') return 'ready'; if (q.giver === id && isAvailable(self.save, q.id)) best = 'offer'; else if (!best && q.turnIn === id && st === 'active') best = 'active'; if (st === 'active' && q.objectives.some((o, i) => o.type === 'talk' && !!o.line && o.npc === id && self.save.quests[q.id]!.progress[i] < o.count)) return 'ready'; }
  return best;
}

/** NPCs, chests, crates and the relic. */
export class Props {
  readonly group = new THREE.Group(); readonly npcs: NpcView[] = [];
  private spots: { id: SpotId; mesh: THREE.Mesh }[] = []; private hidden: THREE.Mesh[] = []; private chests: { id: string; all: THREE.Group; lid: THREE.Mesh; open: number; x: number; y: number; z: number }[] = []; private crates: { i: number; mesh: THREE.Mesh }[] = []; private heart: THREE.Mesh; private flames: THREE.Mesh[]; private seal: THREE.Mesh; private marks: Record<'offer' | 'ready' | 'active', THREE.BufferGeometry>; private time = 0;

  constructor() {
    const mark = (q: boolean, c: string) => { const b = new GeoBuilder(), o = { glow: 1.3 }; if (q) { b.add(new THREE.TorusGeometry(0.15, 0.055, 5, 10, Math.PI * 1.35).rotateZ(-Math.PI * 0.42), c, [0, 0.36, 0], undefined, o); b.box(0.1, 0.2, 0.1, c, [0.02, 0.13, 0], undefined, o); } else b.taper(0.1, 0.1, 0.19, 0.12, 0.44, c, [0, 0.3, 0], undefined, o); b.ball(0.075, c, [0, -0.06, 0], undefined, o, 0); return b.build(); };
    this.marks = { offer: mark(false, '#ffcb3d'), ready: mark(true, '#ffcb3d'), active: mark(true, '#8b8a99') };
    for (const def of NPCS) if (!inHome(def.x)) this.person(def);
    const geo = chestGeometry();
    for (const c of CHESTS) { const y = inHome(c.x) ? 0 : heightAt(c.x, c.z), g = new THREE.Group(), base = new THREE.Mesh(geo.base, worldMaterial), lid = new THREE.Mesh(geo.lid, worldMaterial); base.castShadow = lid.castShadow = true; lid.position.set(...LID); g.position.set(c.x, y, c.z); g.rotation.y = c.rot; g.add(base, lid); this.group.add(g); this.chests.push({ id: c.id, all: restful(g), lid, open: 0, x: c.x, y, z: c.z }); }
    const cb = new GeoBuilder(); cb.box(0.9, 0.8, 0.9, '#a5733f', [0, 0.42, 0]); for (const y of [0.08, 0.76]) cb.box(0.98, 0.12, 0.98, '#5b3d28', [0, y, 0]); for (const x of [-0.43, 0.43]) for (const z of [-0.43, 0.43]) cb.box(0.13, 0.8, 0.13, '#5b3d28', [x, 0.42, z]); cb.box(0.4, 0.4, 0.04, '#3f7fa8', [0, 0.42, 0.46], [0, 0, 0.785]); cb.box(0.2, 0.2, 0.05, '#ffcf5a', [0, 0.42, 0.47], [0, 0, 0.785], { glow: 0.6 });
    const cg = cb.build(); CRATES.forEach((c, i) => { const mesh = new THREE.Mesh(cg, worldMaterial); mesh.castShadow = true; mesh.position.set(c.x, heightAt(c.x, c.z), c.z); mesh.rotation.y = i * 1.3; this.group.add(mesh); this.crates.push({ i, mesh }); });
    const shapes = new Map<SpotLook, THREE.BufferGeometry>(); for (const id of SPOT_IDS) { const s = SPOTS[id]; if (!shapes.has(s.look)) shapes.set(s.look, SPOT_SHAPES[s.look]()); const mesh = new THREE.Mesh(shapes.get(s.look)!, worldMaterial); mesh.castShadow = true; mesh.position.set(s.x, inHome(s.x) ? 0 : heightAt(s.x, s.z), s.z); mesh.rotation.y = (s.x * 7 + s.z) % 6; mesh.visible = false; this.group.add(mesh); this.spots.push({ id, mesh }); }
    // No light and no mark: whoever finds these was looking.
    for (const id of HIDDEN_IDS) { const h = HIDDEN[id]; if (!shapes.has(h.look)) shapes.set(h.look, SPOT_SHAPES[h.look]()); const mesh = new THREE.Mesh(shapes.get(h.look)!, worldMaterial); mesh.castShadow = true; mesh.scale.setScalar(0.7); mesh.position.set(h.x, heightAt(h.x, h.z) - 0.05, h.z); mesh.rotation.y = h.x % 6; this.group.add(mesh); this.hidden.push(mesh); }
    const hb = new GeoBuilder(); hb.add(new THREE.OctahedronGeometry(0.34).scale(0.85, 1.25, 0.6), '#58ffd0', [0, 0, 0], undefined, { glow: 1.8 }); hb.ring(0.48, 0.04, '#ffcf5a', [0, 0, 0], [0.4, 0, 0], { glow: 0.7 }); hb.ring(0.56, 0.03, '#ffcf5a', [0, 0, 0], [-0.6, 0, 0.9], { glow: 0.7 });
    this.heart = new THREE.Mesh(hb.build(), worldMaterial); this.group.add(this.heart);
    const fg = new GeoBuilder(); fg.add(new THREE.OctahedronGeometry(0.3).scale(0.7, 1.6, 0.7), '#ffc85a', [0, 0, 0], undefined, { glow: 1.8 }); const flame = fg.build(); this.flames = WARDS.map((w) => { const m = new THREE.Mesh(flame, worldMaterial); m.position.set(w.x, heightAt(w.x, w.z) + 4.4, w.z); this.group.add(m); return m; });
    const sg = new GeoBuilder(); sg.cyl(1.5, 1.7, 0.16, '#5d5872', [0, 0.05, 0], undefined, undefined, 9); sg.ring(1.15, 0.06, '#c08bff', [0, 0.16, 0], [Math.PI / 2, 0, 0], { glow: 1.6 }, 12); for (let i = 0; i < 3; i++) { const a = i * 2.094; sg.box(0.1, 0.05, 1.1, '#c08bff', [Math.sin(a) * 0.5, 0.15, Math.cos(a) * 0.5], [0, a, 0], { glow: 1.4 }); } sg.taper(0.34, 0.34, 0.2, 0.2, 0.9, '#7d7894', [0, 0.5, 0]);
    this.seal = new THREE.Mesh(sg.build(), worldMaterial); this.seal.position.set(SEAL.x, heightAt(SEAL.x, SEAL.z), SEAL.z); this.group.add(this.seal);
  }
  heartVisible(self: SelfState | null) { const q = self?.save.quests.q5; return !q || (q.status === 'active' && q.progress[2] < 1); }
  /** Where the player is. */ focus = new THREE.Vector3();
  private person(def: NpcDef) { const rig = buildHumanoid(npcLook(def)), y = heightAt(def.x, def.z), m = new THREE.Mesh(this.marks.offer, worldMaterial); rig.root.position.set(def.x, y, def.z); rig.root.rotation.y = def.facing; m.position.set(def.x, y + 2.35, def.z); m.visible = false; this.group.add(rig.root, m); const anim = newAnim(); anim.idleStyle = def.look.kind === 'smith' ? 'smith' : 'npc'; this.npcs.push({ def, rig, anim, mark: m, y }); }
  /** The people of a homeland are only there while the player is. */
  setHome(race: LandId | null) {
    for (let i = this.npcs.length - 1; i >= 0; i--) { const n = this.npcs[i]; if (!inHome(n.def.x)) continue; this.group.remove(n.mark); n.rig.dispose(); this.npcs.splice(i, 1); }
    if (!race) return; for (const c of this.chests) if (homeOf(c.x) === race) { c.y = heightAt(c.x, c.z); c.all.position.y = c.y; c.all.updateMatrixWorld(true); } for (const def of HOME_NPCS) if (homeOf(def.x) === race) this.person(def); for (const { mesh } of this.spots) if (homeOf(mesh.position.x) === race) mesh.position.y = heightAt(mesh.position.x, mesh.position.z);
  }
  /** There while its quest runs, and until it is handed in. */
  spotVisible(id: SpotId, self: SelfState | null) { const st = self?.save.quests[SPOT_QUEST[id]]?.status; return st === 'active' || st === 'ready'; }
  crateVisible(i: number, self: SelfState | null) { const st = self?.save.quests.q3?.status; return st !== 'ready' && st !== 'done' && !self?.save.crates.includes(i); }

  update(dt: number, focus: THREE.Vector3, cam: THREE.Vector3, self: SelfState | null, far: number, fx: Particles) {
    // Small things vanish well before the fog does
    this.focus.copy(focus); this.time += dt; const reach = Math.min(90, far), small = Math.min(72, far), close = (o: { x: number; z: number }) => dist2(focus.x, focus.z, o.x, o.z) < small; for (const m of this.hidden) m.visible = close(m.position);
    for (const n of this.npcs) {
      const d = dist2(focus.x, focus.z, n.def.x, n.def.z); n.rig.root.visible = d < reach; const k = npcMarker(n.def.id, self); n.mark.visible = !!k && d < reach; if (!n.rig.root.visible) continue; const away = dist2(cam.x, cam.z, n.def.x, n.def.z); n.rig.shadow = away < 48; n.rig.distance = away;
      if (k) { n.mark.geometry = this.marks[k]; n.mark.position.y = n.y + 2.32 + Math.sin(this.time * 2.4) * 0.06; n.mark.rotation.y = this.time * 1.6; }
      // Turn to face a nearby player
      const want = d < 5 ? Math.atan2(focus.x - n.def.x, focus.z - n.def.z) : n.def.facing, cur = n.rig.root.rotation.y; let df = (want - cur) % (Math.PI * 2); if (df > Math.PI) df -= Math.PI * 2; if (df < -Math.PI) df += Math.PI * 2; n.rig.root.rotation.y = cur + df * Math.min(1, dt * 4);
      n.anim.near = d < 5; animateHumanoid(n.rig, n.anim, dt); n.rig.tick(dt);
    }
    for (const c of this.chests) { if (!(c.all.visible = close(c))) continue; const left = self?.save.chests[c.id], opened = !!left; c.open += ((opened ? 1 : 0) - c.open) * Math.min(1, dt * 5); c.lid.rotation.x = -c.open * 1.7; if ((!opened || left!.length) && Math.random() < dt * 5 && dist2(focus.x, focus.z, c.x, c.z) < 45) fx.emit(c.x + (Math.random() - 0.5), c.y + 0.7, c.z + (Math.random() - 0.5), 0, 0.7, 0, 1, 0.8, 0.35, 0.22, 1.3); }
    for (const c of this.crates) { c.mesh.visible = close(c.mesh.position) && this.crateVisible(c.i, self); if (c.mesh.visible && self?.save.quests.q3?.status === 'active' && Math.random() < dt * 4) fx.emit(c.mesh.position.x + (Math.random() - 0.5), c.mesh.position.y + 1, c.mesh.position.z + (Math.random() - 0.5), 0, 0.8, 0, 1, 0.8, 0.35, 0.24, 1.2); }
    for (const { id, mesh } of this.spots) { mesh.visible = close(mesh.position) && this.spotVisible(id, self); if (!mesh.visible || dist2(focus.x, focus.z, mesh.position.x, mesh.position.z) > 60) continue; const found = self!.save.found.includes(id), candle = SPOTS[id].look === 'candle', p = mesh.position; if (candle && found) { if (Math.random() < dt * 16) fx.emit(p.x, p.y + 0.72, p.z, 0, 0.5, 0, 1, 0.75, 0.3, 0.3, 0.7); } else if (!found && Math.random() < dt * 7) fx.emit(p.x + (Math.random() - 0.5) * 0.9, p.y + 0.6, p.z + (Math.random() - 0.5) * 0.9, 0, 0.9, 0, 1, 0.82, 0.4, 0.26, 1.4); }
    this.heart.visible = this.heartVisible(self); if (this.heart.visible) { const beat = 1 + Math.max(0, Math.sin(this.time * 3)) ** 8 * 0.18; this.heart.position.set(ALTAR.x, CRYPT_FLOOR + 2.1 + Math.sin(this.time) * 0.1, ALTAR.z); this.heart.rotation.y = this.time * 0.7; this.heart.scale.setScalar(beat); if (dist2(focus.x, focus.z, ALTAR.x, ALTAR.z) < 40 && Math.random() < dt * 12) fx.emit(ALTAR.x + (Math.random() - 0.5) * 1.2, CRYPT_FLOOR + 1.4, ALTAR.z + (Math.random() - 0.5) * 0.8, 0, 0.9, 0, 0.3, 1, 0.8, 0.26, 1.5); }
  }
  /** Wardstone flames for everyone who has lit them, and the seal while its quest is running. */
  updateStory(self: SelfState | null, focus: THREE.Vector3, dt: number, fx: Particles) {
    const q7 = self?.save.quests.q7?.status;
    this.flames.forEach((m, i) => { const w = WARDS[i], lit = q7 === 'ready' || q7 === 'done' || !!self?.save.wards.includes(i), near = dist2(focus.x, focus.z, w.x, w.z) < 90; m.visible = lit && near; m.rotation.y = this.time * 0.9; if (near && (lit || q7 === 'active') && Math.random() < dt * 9) fx.emit(w.x + (Math.random() - 0.5) * 1.4, m.position.y - (lit ? 0.4 : 3.4), w.z + (Math.random() - 0.5) * 1.4, 0, 1, 0, lit ? 1 : 0.45, lit ? 0.75 : 0.65, lit ? 0.3 : 1, 0.26, 1.2); });
    const q8 = self?.save.quests.q8; this.seal.visible = q8?.status === 'done' || (q8?.status === 'active' && q8.progress[1] < 1); if (this.seal.visible && dist2(focus.x, focus.z, SEAL.x, SEAL.z) < 60 && Math.random() < dt * 14) fx.emit(SEAL.x + (Math.random() - 0.5) * 2.4, this.seal.position.y + 0.2, SEAL.z + (Math.random() - 0.5) * 2.4, 0, 1.3, 0, 0.75, 0.5, 1, 0.28, 1.4);
  }
  dispose() { for (const n of this.npcs) n.rig.dispose(); }
}
