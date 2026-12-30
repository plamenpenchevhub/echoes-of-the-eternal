import * as THREE from 'three';
import { DUELS, foeWaits, HIDDEN, HIDDEN_IDS, ALTAR, DELVE_FLOOR, doorLabel, doorPlaces, STAIR, CHESTS, CRATES, CRYPT_FLOOR, CURSES, dist2, GODS, heightAt, OATH_STONES, ENEMIES, enemyName, INTERACT_RANGE, MEMORIES, PLACE_BY_ID, SEAL, homeOf, isFar, homeStone, WAYSTONES, SPOT_IDS, SPOTS, WARDS, type SelfState } from '@echoes/shared';
import type { Hint } from '../../stores/game';
import type { EntityViews } from '../enemies/EntityViews';
import type { Delve } from '../world/Delve';
import { enemySize } from '../enemies/EntityViews';
import type { Props } from '../world/Props';

export type Pick = { kind: 'enemy'; id: number } | Hint;
const ray = new THREE.Ray(), p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3();
const caster = new THREE.Raycaster();

/** Everything a click can land on, tested as upright capsules so thin targets stay easy to hit. */
function* candidates(views: EntityViews, props: Props, self: SelfState | null, delve: Delve): Generator<{ pick: Pick; x: number; y: number; z: number; h: number; r: number }> {
  for (const v of views.enemies.values()) {
    const d = ENEMIES[v.snap.type]; if (!v.rig.root.visible) continue;
    if (v.snap.state !== 'dead') yield { pick: { kind: 'enemy', id: v.snap.id }, x: v.x, y: v.y, z: v.z, h: d.height * enemySize(v.snap), r: d.radius * enemySize(v.snap) + 0.3 };
    else if (self?.lootable.includes(v.snap.id)) yield { pick: { kind: 'corpse', id: String(v.snap.id), label: `Loot ${enemyName(v.snap)}` }, x: v.x, y: v.y, z: v.z, h: 0.7, r: d.radius + 0.75 };
  }
  if (delve.room) {
    const run = self?.run, { heart } = delve.room; if (!run || run.fighting) return;
    if (run.altar) yield { pick: { kind: 'altar', id: '', label: run.altar === 'fire' ? 'Sit by the fire' : run.offer?.of === 'bargain' ? 'Hear the bargain' : 'Choose a blessing' }, x: heart.x, y: DELVE_FLOOR, z: heart.z, h: 2, r: 1 };
    const at = doorPlaces(delve.room, run.doors.length); for (const [i, d] of run.doors.entries()) yield { pick: { kind: 'door', id: String(i), label: doorLabel(d) }, x: at[i].x, y: DELVE_FLOOR, z: at[i].z, h: 3.2, r: 1.2 };
    return;
  }
  const here = homeOf(props.focus.x);
  yield { pick: { kind: 'stair', id: '', label: 'Look down the stair' }, x: STAIR.x, y: heightAt(STAIR.x, STAIR.z), z: STAIR.z, h: 3.6, r: 1.5 };
  for (const n of props.npcs) yield { pick: { kind: 'npc', id: n.def.id, label: `Talk to ${n.def.name}` }, x: n.def.x, y: n.y, z: n.def.z, h: 1.9, r: 0.65 };
  for (const c of CHESTS) { const left = self?.save.chests[c.id]; if (!left || left.length) yield { pick: { kind: 'chest', id: c.id, label: `Open ${c.name}` }, x: c.x, y: 0, z: c.z, h: 0.9, r: 0.8 }; }
  for (let i = 0; i < CRATES.length; i++) if (props.crateVisible(i, self)) yield { pick: { kind: 'crate', id: String(i), label: 'Take supply crate' }, x: CRATES[i].x, y: 0, z: CRATES[i].z, h: 0.9, r: 0.75 };
  const q5 = self?.save.quests.q5; if (q5?.status === 'active' && q5.progress[2] < 1) yield { pick: { kind: 'artifact', id: '0', label: 'Take the Heart of the Eternal' }, x: ALTAR.x, y: CRYPT_FLOOR + 1, z: ALTAR.z, h: 1.6, r: 1 };
  if (self?.save.quests.q7?.status === 'active') for (let i = 0; i < WARDS.length; i++) if (!self.save.wards.includes(i)) yield { pick: { kind: 'ward', id: String(i), label: `Rekindle the ${WARDS[i].name}` }, x: WARDS[i].x, y: 0, z: WARDS[i].z, h: 3, r: 1.1 };
  const q8 = self?.save.quests.q8, again = q8?.status === 'done'; if ((again || (q8?.status === 'active' && q8.progress[1] < 1)) && ![...views.enemies.values()].some((v) => v.snap.type === 'king')) yield { pick: { kind: 'seal', id: '0', label: again ? 'Call the Hollow King back' : 'Break the seal' }, x: SEAL.x, y: 0, z: SEAL.z, h: 1.6, r: 1.4 };
  if (self) for (const id of SPOT_IDS) if (homeOf(SPOTS[id].x) === here && props.spotVisible(id, self) && (!self.save.found.includes(id) || (foeWaits(self.save, id) && ![...views.enemies.values()].some((v) => v.snap.champion === DUELS[id]!.who && v.snap.state !== 'dead')))) yield { pick: { kind: 'spot', id, label: SPOTS[id].act }, x: SPOTS[id].x, y: heightAt(SPOTS[id].x, SPOTS[id].z), z: SPOTS[id].z, h: 1.3, r: 0.9 };
  if (self) for (const id of HIDDEN_IDS) if (!self.save.finds.opened.includes(id)) yield { pick: { kind: 'hidden', id, label: HIDDEN[id].act }, x: HIDDEN[id].x, y: heightAt(HIDDEN[id].x, HIDDEN[id].z), z: HIDDEN[id].z, h: 1, r: 0.8 };
  for (const o of OATH_STONES) yield { pick: { kind: 'oath', id: o.god, label: `Stone of ${GODS[o.god].name}` }, x: o.x, y: 0, z: o.z, h: 3, r: 0.8 };
  const home = here; if (home) { const s = homeStone(home); yield { pick: { kind: 'stone', id: isFar(home) ? home : 'home', label: 'Travel by waystone' }, x: s.x, y: heightAt(s.x, s.z), z: s.z, h: 3, r: 0.9 }; }
  for (const w of WAYSTONES) yield { pick: { kind: 'stone', id: w.id, label: self?.save.stones.includes(w.id) ? 'Travel by waystone' : `Wake the waystone of ${PLACE_BY_ID[w.id].name}` }, x: w.x, y: 0, z: w.z, h: 3, r: 0.9 };
  for (const m of MEMORIES) if (homeOf(m.x) === home) yield { pick: { kind: 'memory', id: m.id, label: self?.save.memories.includes(m.id) ? `Remember: ${m.title}` : 'Listen to the memory' }, x: m.x, y: heightAt(m.x, m.z) + (m.up ?? 0), z: m.z, h: 1.8, r: 0.9 };
  if (!self?.save.path.curse) for (const c of Object.values(CURSES)) yield { pick: { kind: 'curse', id: c.id, label: c.label }, x: c.x, y: heightAt(c.x, c.z), z: c.z, h: 1.8, r: 0.9 };
}

export function pickAt(cam: THREE.Camera, nx: number, ny: number, views: EntityViews, props: Props, self: SelfState | null, delve: Delve, ground: (x: number, z: number) => number): Pick | null {
  caster.setFromCamera(new THREE.Vector2(nx, ny), cam); ray.copy(caster.ray); let best: Pick | null = null, near = 70;
  for (const c of candidates(views, props, self, delve)) {
    const y = c.y || ground(c.x, c.z); a.set(c.x, y + 0.15, c.z); b.set(c.x, y + c.h, c.z); const d = Math.sqrt(Math.max(0, ray.distanceSqToSegment(a, b, p, q))), t = p.distanceTo(ray.origin);
    if (d < c.r && t < near) { near = t; best = c.pick; }
  }
  return best;
}
/** The closest thing E would act on. */
export function nearest(pos: THREE.Vector3, views: EntityViews, props: Props, self: SelfState | null, delve: Delve): Hint | null {
  let best: Hint | null = null, near = INTERACT_RANGE;
  for (const c of candidates(views, props, self, delve)) { if (c.pick.kind === 'enemy') continue; const d = dist2(pos.x, pos.z, c.x, c.z) - (c.pick.kind === 'corpse' ? 0.5 : c.pick.kind === 'door' ? 1 : 0); if (c.pick.kind === 'memory' && Math.abs(c.y - pos.y) > 3) continue; if (d < near) { near = d; best = c.pick; } }
  return best;
}
export function cycleTarget(pos: THREE.Vector3, yaw: number, views: EntityViews, current: number | null): number | null {
  const list = [...views.enemies.values()].filter((v) => v.snap.state !== 'dead' && v.rig.root.visible && dist2(pos.x, pos.z, v.x, v.z) < 36 && Math.abs(v.y - pos.y) < 7)
    .map((v) => { const d = dist2(pos.x, pos.z, v.x, v.z), ang = Math.abs(((Math.atan2(v.x - pos.x, v.z - pos.z) - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI); return { id: v.snap.id, s: d + ang * 9 + (v.snap.type === 'dummy' ? 6 : 0) - (v.snap.state === 'chase' || v.snap.state === 'windup' ? 14 : 0) }; }).sort((m, n) => m.s - n.s);
  if (!list.length) return null; const i = list.findIndex((l) => l.id === current); return list[(i + 1) % Math.min(list.length, 6)]?.id ?? list[0].id;
}
