import * as THREE from 'three';
import { type LocalId, LOCALS, ABILITIES, angleDiff, type AbilityId, type AllySnap, TAU, CHAMPIONS, ENEMIES, GUARD_ANGLE, lerp, RACES, type EnemySnap, type EnemyType, type PlayerSnap, type SimEvent, type Snapshot } from '@echoes/shared';
import { animateDummy, animateHumanoid, animateWolf, newAnim, play, type ActionKind, type AnimState } from '../characters/animate';
import { buildHumanoid, dressed, ENEMY_LOOKS, localLook, humanoidGeometry, playerLook } from '../characters/humanoid';
import { Body, type Rig } from '../characters/Rig';
import { GeoBuilder } from '../render/GeoBuilder';
import { worldMaterial } from '../render/materials';
import { buildDummy, buildStag, buildWolf, shapeGeometry, stagGeometry, wolfGeometry } from '../characters/wolf';
import { shieldMesh } from '../combat/Effects';

const SCALE: Record<EnemyType, number> = { wolf: 1.08, skeleton: 1.02, archer: 1, bandit: 1.04, guardian: 2.15, king: 2.3, dummy: 1, warden: 1.12, singer: 1.02, listener: 1.1, bellkeeper: 2.1, teeth: 2.15, mason: 2.15, captain: 1.75, stag: 1.22, librarian: 1.85, carrow: 1.72, shape: 5.6 };
const TINT: Partial<Record<EnemyType, string>> = { teeth: '#f0c8c4', listener: '#d8ccff' };
export const isBeast = (t: EnemyType) => t === 'wolf' || t === 'teeth' || t === 'stag' || t === 'shape';
/** How much larger than usual one of its kind is. */
export const enemySize = (s: EnemySnap) => (s.local ? LOCALS[s.local].size : s.champion ? CHAMPIONS[s.champion].size : 1) * (s.prime ? 1.32 : 1);
/** What the player has to notice at once: the raised shield, and the light above the marked one. */
const signs = {
  shield: new THREE.CylinderGeometry(1, 1.06, 1.5, 14, 1, true, -GUARD_ANGLE, GUARD_ANGLE * 2).translate(0, 0.95, 0), light: new THREE.OctahedronGeometry(0.17).scale(1, 1.7, 1),
  shieldLook: new THREE.MeshBasicMaterial({ color: '#8fb8e8', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), lightLook: new THREE.MeshBasicMaterial({ color: '#ffe9a0' }),
};
/** Fireballs and arrows that wait in an enemy. */
const stuckIn = { ember: new THREE.IcosahedronGeometry(0.11, 0), arrow: new THREE.CylinderGeometry(0.018, 0.018, 0.55, 5).translate(0, 0.27, 0), hot: new THREE.MeshBasicMaterial({ color: '#ff9a3c' }), shaft: new THREE.MeshBasicMaterial({ color: '#cfeaff' }) };
function dressStuck(v: EnemyView, embers: number, arrows: number) {
  const key = embers * 100 + arrows; if (key === v.stuckKey) return; v.stuckKey = key; if (v.stuck) v.rig.root.remove(v.stuck); v.stuck = null; if (!key) return; const g = (v.stuck = new THREE.Group()), beast = isBeast(v.snap.type), low = beast ? 0.75 : 1;
  for (let i = 0; i < embers + arrows; i++) { const hot = i < embers, a = i * 2.4, m = new THREE.Mesh(hot ? stuckIn.ember : stuckIn.arrow, hot ? stuckIn.hot : stuckIn.shaft), r = beast ? 0.3 : 0.27; m.position.set(Math.sin(a) * r, low + ((i * 0.37) % 0.55), Math.cos(a) * r); if (!hot) m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), 0.35, Math.cos(a)).normalize()); g.add(m); } v.rig.root.add(g);
}
export interface EnemyView { snap: EnemySnap; rig: Rig; anim: AnimState; x: number; y: number; z: number; yaw: number; scale: number; shield: THREE.Mesh | null; light: THREE.Mesh | null; stuck?: THREE.Group | null; stuckKey?: number }
export interface PlayerView { snap: PlayerSnap; rig: Rig; anim: AnimState; x: number; y: number; z: number; yaw: number; shield: ReturnType<typeof shieldMesh>; look: string; /** Built the first time the player takes beast form. */ wolf: Rig | null; claws?: THREE.Mesh[]; torches: THREE.Group | null; /** Left behind by a dodge. */ copy: Rig | null; copyAnim: AnimState }
/** Someone a player has called to their side. */
interface AllyView { snap: AllySnap; rig: Rig; anim: AnimState; x: number; y: number; z: number; yaw: number; /** 0 while standing up, 1 when there, and back to 0 when leaving. */ here: number; gone: boolean }
/** The forgotten wear what they had on. There is not much left of it. */
const WRAITH = { ...ENEMY_LOOKS.singer, torso: '#3f8f88', trim: '#c8fff4', hood: '#2f6f6a', skin: '#c8fff0', eyes: '#eafff8', cape: '#2f6f6a', weapon: 'none' as const };
const lookKey = (p: PlayerSnap) => JSON.stringify([p.race, p.cls, p.appearance, p.equipment]);

/** The gestures that belong to the younger callings, the arts and the ultimates: which one, how long it winds up, and how long it lasts. */
const MOVES: Partial<Record<AbilityId, [ActionKind, number, number]>> = {
  shadow_strike: ['twin', 0.05, 0.36], crippling_cut: ['low', 0.05, 0.32], umbral_daggers: ['fling', 0.06, 0.3], deaths_embrace: ['twin', 0.08, 0.4],
  siphon_life: ['draw', 0.12, 0.7], crimson_chains: ['draw', 0.1, 0.5], blood_pact: ['heart', 0.2, 0.5], crimson_dominion: ['burst', 0.22, 0.55],
  wild_cleave: ['sweep', 0.07, 0.34], thornbind: ['plant', 0.14, 0.45], spirit_companion: ['plant', 0.14, 0.4], wrath_of_the_ancients: ['plant', 0.24, 0.7],
  wraithcall: ['lift', 0.2, 0.5], spirit_ward: ['heart', 0.16, 0.5], soul_chains: ['draw', 0.1, 0.5], army_of_the_forgotten: ['lift', 0.34, 0.8],
  quiet_work: ['low', 0.04, 0.3], two_places: ['twin', 0.05, 0.4], boiling_point: ['draw', 0.08, 0.5], red_cup: ['lift', 0.1, 0.7], even_trade: ['heart', 0.12, 0.6],
  closing_hedge: ['sweep', 0.08, 0.42], standing_stone: ['plant', 0.08, 0.7], hold_ground: ['slam', 0.12, 0.5], true_name: ['lift', 0.12, 0.6], stand_in: ['heart', 0.08, 0.6], quiet_field: ['burst', 0.12, 0.5],
  divine_reckoning: ['slam', 0.18, 0.5], cataclysm: ['lift', 0.1, 0.6], arcane_nova: ['burst', 0.08, 0.4], final_account: ['sweep', 0.08, 0.42],
};
/** The entries of one snapshot by id. Several frames look through the same snapshot, so each list is only sorted out once. */
const sorted = new WeakMap<object, Map<unknown, unknown>>();
function byId<K, T extends { id: K }>(list: T[]): Map<K, T> { let m = sorted.get(list) as Map<K, T> | undefined; if (!m) sorted.set(list, (m = new Map(list.map((o) => [o.id, o])))); return m; }
/** Keeps a 3D view for every enemy and player, and interpolates between snapshots. */
export class EntityViews {
  readonly group = new THREE.Group(); readonly enemies = new Map<number, EnemyView>(); readonly players = new Map<string, PlayerView>();
  private allies = new Map<number, AllyView>(); private wraith: Body | null = null; private moonWolf: Body | null = null;
  private buffer: { at: number; snap: Snapshot }[] = []; private offset: number | null = null; private clock = 0;
  constructor(scene: THREE.Scene, private delay: number, private selfId: string) { scene.add(this.group); }

  push(snap: Snapshot) {
    // Estimate sim time from arrival time, easing so jitter does not show.
    const o = snap.t - this.clock; this.offset = this.offset === null || Math.abs(o - this.offset) > 0.5 ? o : lerp(this.offset, o, 0.08);
    this.buffer.push({ at: snap.t, snap }); if (this.buffer.length > 12) this.buffer.shift();
  }
  get now() { return this.clock + (this.offset ?? 0); }

  /** Enemies of one kind share their shape, so a pack costs no more memory than a single wolf. */
  private bodies = new Map<EnemyType | LocalId, Body>(); private glass: THREE.BufferGeometry | null = null;
  private body(t: Exclude<EnemyType, 'dummy'>, local?: LocalId) { const look = local && localLook(local), k = look ? local : t; let b = this.bodies.get(k); if (!b) this.bodies.set(k, (b = new Body(t === 'stag' ? stagGeometry() : t === 'shape' ? shapeGeometry() : isBeast(t) ? wolfGeometry() : humanoidGeometry(look || ENEMY_LOOKS[t as keyof typeof ENEMY_LOOKS])))); return b; }
  /** What gives a Glassback its name. */
  private shards() { if (this.glass) return this.glass; const b = new GeoBuilder(); for (let i = 0; i < 7; i++) { const z = 0.42 - i * 0.16, h = 0.2 + Math.sin((i + 1) * 0.42) * 0.3, side = (i % 2 ? 1 : -1) * 0.07; b.cone(0.085, h, i % 3 ? '#ffb070' : '#7fd8d0', [side, 0.94 + h * 0.35, z], [-0.45, 0, -side * 3], { glow: 0.6, smooth: false }, 5); } return (this.glass = b.build()); }
  private makeEnemy(s: EnemySnap): EnemyView {
    const rig = s.type === 'dummy' ? buildDummy() : s.type === 'stag' ? buildStag(this.body(s.type)) : isBeast(s.type) ? buildWolf(this.body(s.type)) : buildHumanoid((s.local && localLook(s.local)) || ENEMY_LOOKS[s.type as keyof typeof ENEMY_LOOKS], this.body(s.type, s.local)), scale = SCALE[s.type] * (ENEMIES[s.type].boss ? 1 : 1 + s.level * 0.015) * enemySize(s);
    rig.root.scale.setScalar(scale); this.group.add(rig.root); const v = { snap: s, rig, anim: newAnim(), x: s.x, y: s.y, z: s.z, yaw: s.yaw, scale, shield: null as THREE.Mesh | null, light: null as THREE.Mesh | null };
    if (s.type === 'warden' || s.type === 'captain') { v.shield = new THREE.Mesh(signs.shield, signs.shieldLook); v.shield.renderOrder = 3; rig.root.add(v.shield); }
    if (s.local === 'ashborn_a') rig.root.add(new THREE.Mesh(this.shards(), worldMaterial));
    if (s.marked) { v.light = new THREE.Mesh(signs.light, signs.lightLook); rig.root.add(v.light); } this.enemies.set(s.id, v); return v;
  }
  private makePlayer(s: PlayerSnap): PlayerView {
    const rig = buildHumanoid(playerLook(s.cls, s.appearance, s.equipment, s.race)), shield = shieldMesh(); shield.mesh.position.y = 1; rig.root.scale.setScalar(RACES[s.race].size); rig.root.add(shield.mesh); this.group.add(rig.root);
    const v = { snap: s, rig, anim: newAnim(), x: s.x, y: s.y, z: s.z, yaw: s.yaw, shield, look: lookKey(s), wolf: null, torches: null, copy: null, copyAnim: newAnim() }; this.players.set(s.id, v); return v;
  }

  update(dt: number, paused: boolean, cam: THREE.Vector3, far: number, self: { pos: THREE.Vector3; yaw: number; speed: number; grounded: boolean; vy: number; heading: number }) {
    if (!paused) this.clock += dt; if (!this.buffer.length) return;
    const t = this.now - this.delay; let i = this.buffer.length - 1; while (i > 0 && this.buffer[i].at > t) i--;
    const a = this.buffer[i], b = this.buffer[Math.min(i + 1, this.buffer.length - 1)], k = b.at > a.at ? Math.min(1, Math.max(0, (t - a.at) / (b.at - a.at))) : 1, newest = this.buffer[this.buffer.length - 1].snap;

    const prevE = byId(a.snap.enemies), seenE = new Set<number>();
    for (const n of b.snap.enemies) {
      seenE.add(n.id); const p = prevE.get(n.id) ?? n, v = this.enemies.get(n.id) ?? this.makeEnemy(n); const jump = Math.hypot(n.x - p.x, n.z - p.z) > 6;
      const x = jump ? n.x : lerp(p.x, n.x, k), y = jump ? n.y : lerp(p.y, n.y, k), z = jump ? n.z : lerp(p.z, n.z, k), sp = dt > 0 && !jump ? Math.hypot(x - v.x, z - v.z) / dt : 0;
      const revived = v.snap.state === 'dead' && n.state !== 'dead'; v.snap = n; v.x = x; v.y = y; v.z = z; v.yaw += angleDiff(v.yaw, p.yaw + angleDiff(p.yaw, n.yaw) * k) * Math.min(1, dt * 16);
      const down = n.state === 'dead' || n.mood === 'bones'; if (down) { if (v.anim.dead < 0) v.anim.dead = 0; } else v.anim.dead = -1; if (revived) v.rig.material.uDissolve.value = 1;
      v.anim.speed = lerp(v.anim.speed, Math.min(sp, 9), Math.min(1, dt * 10)); v.anim.stunned = n.state === 'stunned' || n.mood === 'open'; v.anim.howl = n.mood === 'howl'; if (isBeast(n.type)) v.anim.airborne = sp > 13; v.anim.combat = n.state === 'chase' || n.state === 'windup';
      const d = Math.hypot(x - cam.x, z - cam.z), vis = d < far * 0.62, u = v.rig.material.uDissolve;
      u.value = n.state === 'dead' ? (v.anim.dead > 24 || n.type === 'shape' ? Math.min(1, u.value + dt * 0.4) : 0) : Math.max(0, u.value - dt * 0.9);
      v.rig.root.visible = vis && u.value < 1; if (!vis) continue; v.rig.shadow = d < 48; v.rig.distance = d / v.scale;
      v.rig.root.position.set(x, y, z); v.rig.root.rotation.y = v.yaw; v.rig.material.color.set(n.rooted ? '#a6e08a' : n.hexed ? '#d9b0ff' : n.slowed ? '#8fc4ff' : n.enraged || n.mood === 'frenzy' ? '#ffb0a0' : n.local ? (isBeast(n.type) ? LOCALS[n.local].tint : '#ffffff') : n.champion ? CHAMPIONS[n.champion].tint : n.prime ? '#ffd9a0' : TINT[n.type] ?? '#ffffff');
      if (n.mood === 'guard' && !v.shield) { v.shield = new THREE.Mesh(signs.shield, signs.shieldLook); v.shield.renderOrder = 3; v.rig.root.add(v.shield); }
      if (v.shield) v.shield.visible = !!n.guard || n.mood === 'guard'; if (v.light) { v.light.visible = n.state !== 'dead'; v.light.position.y = 2.45 + Math.sin(this.clock * 3) * 0.08; v.light.rotation.y += dt * 2; }
      dressStuck(v, n.embers ?? 0, n.arrows ?? 0); if (v.stuck) v.stuck.visible = n.state !== 'dead';
      v.anim.heading = v.anim.speed > 0.5 ? angleDiff(v.yaw, Math.atan2(n.x - p.x, n.z - p.z)) : 0; if (isBeast(n.type)) animateWolf(v.rig, v.anim, dt, v.scale); else if (n.type === 'dummy') animateDummy(v.rig, v.anim, dt); else animateHumanoid(v.rig, v.anim, dt, v.scale); v.rig.tick(dt);
    }
    for (const [id, v] of this.enemies) if (!seenE.has(id)) { v.rig.dispose(); this.enemies.delete(id); }

    this.friends(a.snap, b.snap, k, dt, cam);
    const prevP = byId(a.snap.players), latest = byId(newest.players), seenP = new Set<string>();
    for (const n0 of b.snap.players) {
      const n = latest.get(n0.id) ?? n0; seenP.add(n.id); const p = prevP.get(n.id) ?? n0, v = this.players.get(n.id) ?? this.makePlayer(n), key = n === v.snap ? v.look : lookKey(n);
      if (key !== v.look) { const look = playerLook(n.cls, n.appearance, n.equipment, n.race); v.look = key; v.rig.setGeometry(humanoidGeometry(look)); dressed(v.rig, look); }
      v.snap = n; const an = v.anim; if (n.dead) { if (an.dead < 0) an.dead = 0; } else an.dead = -1; an.casting = !!n.cast; an.spin = n.spinning && !n.dead ? an.spin + dt : 0;
      if (n.id === this.selfId) { v.x = self.pos.x; v.y = self.pos.y; v.z = self.pos.z; v.yaw = self.yaw; an.speed = self.speed; an.airborne = !self.grounded; an.vy = self.vy; an.heading = self.heading; }
      else { const x = lerp(p.x, n0.x, k), y = lerp(p.y, n0.y, k), z = lerp(p.z, n0.z, k), sp = dt > 0 ? Math.hypot(x - v.x, z - v.z) / dt : 0; an.speed = lerp(an.speed, Math.min(sp, 14), Math.min(1, dt * 10)); an.heading = an.speed > 0.5 ? angleDiff(v.yaw, Math.atan2(n0.x - p.x, n0.z - p.z)) : 0; an.airborne = !n0.g; an.vy = dt > 0 ? (y - v.y) / dt : 0; v.x = x; v.y = y; v.z = z; v.yaw += angleDiff(v.yaw, p.yaw + angleDiff(p.yaw, n0.yaw) * k) * Math.min(1, dt * 16); }
      v.rig.root.position.set(v.x, v.y, v.z); v.rig.root.rotation.y = v.yaw; this.guise(v, n, dt); this.copyOf(v, n, dt); v.rig.distance = n.id === this.selfId ? 0 : Math.hypot(v.x - cam.x, v.z - cam.z); v.rig.tick(dt); v.shield.update(dt, n.dead ? 'none' : n.shield);
    }
    for (const [id, v] of this.players) if (!seenP.has(id)) { this.drop(v); this.players.delete(id); }
  }

  /** Wolves of moonlight and the forgotten dead. All of one kind share one body. */
  private friends(a: Snapshot, b: Snapshot, k: number, dt: number, cam: THREE.Vector3) {
    const before = byId(a.allies), seen = new Set<number>();
    for (const n of b.allies) {
      seen.add(n.id); const wolf = n.kind === 'wolf'; let v = this.allies.get(n.id);
      if (!v) { const rig = wolf ? buildWolf((this.moonWolf ??= new Body(wolfGeometry()))) : buildHumanoid(WRAITH, (this.wraith ??= new Body(humanoidGeometry(WRAITH)))); rig.root.scale.setScalar((wolf ? 1 : 0.98) * n.size); rig.material.color.set(wolf ? '#a8ccff' : '#8ff0dc'); rig.material.uDissolve.value = 1; rig.shadow = false; this.group.add(rig.root); v = { snap: n, rig, anim: newAnim(), x: n.x, y: n.y, z: n.z, yaw: n.yaw, here: 0, gone: false }; this.allies.set(n.id, v); }
      const p = before.get(n.id) ?? n, jump = Math.hypot(n.x - p.x, n.z - p.z) > 6, x = jump ? n.x : lerp(p.x, n.x, k), y = jump ? n.y : lerp(p.y, n.y, k), z = jump ? n.z : lerp(p.z, n.z, k), sp = dt > 0 && !jump ? Math.hypot(x - v.x, z - v.z) / dt : 0;
      if (n.strikes !== v.snap.strikes) play(v.anim, wolf ? 'melee' : 'cast', 0.06, 0.32); v.snap = n; v.anim.speed = lerp(v.anim.speed, Math.min(sp, 10), Math.min(1, dt * 10)); v.x = x; v.y = y; v.z = z; v.yaw += angleDiff(v.yaw, p.yaw + angleDiff(p.yaw, n.yaw) * k) * Math.min(1, dt * 14);
    }
    for (const [id, v] of this.allies) {
      if (!seen.has(id)) v.gone = true; v.here = Math.min(1, Math.max(0, v.here + dt * (v.gone ? -2.2 : 2))); if (v.gone && v.here <= 0) { v.rig.dispose(); this.allies.delete(id); continue; }
      const wolf = v.snap.kind === 'wolf', float = wolf ? 0 : 0.16 + Math.sin(this.clock * 2.2 + id) * 0.07; v.rig.root.position.set(v.x, v.y + float - (1 - v.here) * 0.8, v.z); v.rig.root.rotation.y = v.yaw; v.rig.distance = Math.hypot(v.x - cam.x, v.z - cam.z);
      // They are never quite all there
      v.rig.material.uDissolve.value = 1 - v.here * (wolf ? 0.9 : 0.8); if (wolf) animateWolf(v.rig, v.anim, dt); else { const run = v.anim.speed; v.anim.speed = Math.min(0.15, run); animateHumanoid(v.rig, v.anim, dt); v.anim.speed = run; } v.rig.tick(dt);
    }
  }
  /** A pale double that stands where the player was. */
  private copyOf(v: PlayerView, n: PlayerSnap, dt: number) {
    if (!n.copy) { if (v.copy?.root.visible) v.copy.root.visible = false; return; }
    if (!v.copy) { v.copy = buildHumanoid(playerLook(n.cls, n.appearance, n.equipment, n.race)); v.copy.root.scale.setScalar(RACES[n.race].size); v.copy.material.color.set('#8fb8ff'); this.group.add(v.copy.root); }
    else if (!v.copy.root.visible) { const look = playerLook(n.cls, n.appearance, n.equipment, n.race); v.copy.setGeometry(humanoidGeometry(look)); dressed(v.copy, look); }
    v.copy.root.visible = true; v.copy.root.position.set(n.copy.x, n.copy.y, n.copy.z); v.copy.root.rotation.y = n.copy.yaw; v.copy.material.uDissolve.value = 0.38; v.copyAnim.combat = true; animateHumanoid(v.copy, v.copyAnim, dt); v.copy.tick(dt);
  }
  /** Beast form, mist and circling torches. */
  private guise(v: PlayerView, n: PlayerSnap, dt: number) {
    const beast = n.form === 'beast' && !n.dead, gone = n.form === 'mist' ? 0.72 : n.form === 'veil' ? 0.6 : 0, u = v.rig.material.uDissolve; u.value += (gone - u.value) * Math.min(1, dt * 7); if (!gone && u.value < 0.01) u.value = 0;
    v.rig.material.color.set(n.form === 'mist' ? '#ff6a7a' : n.form === 'veil' ? (n.cls === 'nightblade' ? '#8f7ad8' : '#a9c0a0') : n.form === 'feral' ? '#ffd8b8' : '#ffffff');
    if (beast && !v.wolf) { v.wolf = buildWolf(); v.wolf.root.scale.setScalar(1.35); v.wolf.material.color.set('#c9d6ff'); v.rig.root.add(v.wolf.root); }
    this.claws(v, n.form === 'feral' && !n.dead); v.rig.body = !beast; if (v.wolf) { v.wolf.root.visible = beast; if (beast) { animateWolf(v.wolf, v.anim, dt); v.wolf.tick(dt); } } if (!beast) animateHumanoid(v.rig, v.anim, dt);
    if (n.torches && !v.torches) { const b = new GeoBuilder(); for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3, x = Math.sin(a) * 1.25, z = Math.cos(a) * 1.25; b.cyl(0.05, 0.035, 0.6, '#5b3d28', [x, 0, z]); b.ball(0.13, '#ffb04a', [x, 0.42, z], [0.8, 1.7, 0.8], { glow: 1.8 }, 0); } v.torches = new THREE.Group(); v.torches.add(new THREE.Mesh(b.build(), worldMaterial)); v.torches.position.y = 1.35; v.rig.root.add(v.torches); }
    if (v.torches) { v.torches.visible = n.torches && !n.dead; v.torches.rotation.y += dt * 2.6; }
  }
  /** Halfway to the wolf: claws and a back full of bristles, over whatever the player is wearing. */
  private claws(v: PlayerView, on: boolean) {
    if (on && !v.claws) {
      v.claws = []; const part = (bone: string, f: (b: GeoBuilder) => void) => { const b = new GeoBuilder(); f(b); const m = new THREE.Mesh(b.build(), worldMaterial); v.rig.bones[bone].add(m); v.claws!.push(m); };
      for (const hand of ['shield', 'weapon']) part(hand, (b) => { for (let i = 0; i < 4; i++) b.cone(0.016, 0.2, '#efe6d2', [(i - 1.5) * 0.028, -0.1, 0.05], [2.5, 0, 0], undefined, 5); });
      part('spine', (b) => { for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) b.cone(0.045, 0.3, r % 2 ? '#4a4048' : '#6a5f66', [(i - 3) * 0.055, 0.28 - r * 0.09, -0.15 + Math.abs(i - 3) * 0.018], [-2.1 - r * 0.12, 0, (3 - i) * 0.14], undefined, 5); });
    }
    for (const m of v.claws ?? []) m.visible = on;
  }
  view(id: string | number): EnemyView | PlayerView | undefined { return typeof id === 'number' ? this.enemies.get(id) : this.players.get(id); }
  /** A point on an entity; `h` is a fraction of its height. */
  locate(id: string | number, h = 0.6): THREE.Vector3 | null { const v = this.view(id); if (!v) return null; const e = typeof id === 'number' ? (v as EnemyView).snap : null, height = e ? ENEMIES[e.type].height * enemySize(e) : 1.8; return new THREE.Vector3(v.x, v.y + height * h, v.z); }

  /** Plays the animation that belongs to an event. */
  animate(ev: SimEvent) {
    if (ev.e === 'swing') { const v = this.view(ev.source); if (!v) return; const enemy = typeof ev.source === 'number' ? (v as EnemyView).snap : null, w = enemy ? ENEMIES[enemy.type].windup : 0; if (!enemy) { if (ev.kind === 'melee') play(v.anim, 'melee', 0.1, 0.32); else if (ev.kind === 'bow') play(v.anim, 'bow', 0.08, 0.3); return; } play(v.anim, ev.kind === 'cast' ? 'raise' : ev.kind, ev.kind === 'heavy' && !ENEMIES[enemy.type].boss ? 1.05 : ev.kind === 'slam' ? 1.5 : ev.kind === 'cast' ? 1.3 : w, ev.kind === 'slam' ? 0.5 : 0.35); }
    else if (ev.e === 'ability') { const v = this.view(ev.source); if (!v) return; const a = ABILITIES[ev.id]; if (MOVES[ev.id]) play(v.anim, ...MOVES[ev.id]!); else if (ev.id === 'holy_strike' || ev.id === 'cleave' || ev.id === 'rend') play(v.anim, 'melee', 0.06, 0.32); else if (ev.id === 'crimson_feast' || ev.id === 'red_reckoning' || ev.id === 'verdict') play(v.anim, 'heavy', 0.08, 0.36); else if (ev.id === 'swift_shot' || ev.id === 'forty_first_arrow' || ev.id === 'venom_arrow') play(v.anim, 'bow', 0.05, 0.3); else if (ev.id === 'shield_bash' || ev.id === 'answering_shield') play(v.anim, 'bash', 0.05, 0.3); else if (a.target === 'enemy') play(v.anim, 'cast', 0.05, 0.35); else play(v.anim, 'raise', 0.18, 0.4); }
    else if (ev.e === 'power') { const v = this.view(ev.source); if (v) play(v.anim, ev.id === 'wolfs_leap' || ev.id === 'ground_breaker' ? 'heavy' : ev.id === 'grave_volley' ? 'bow' : ev.id === 'feral_transformation' || ev.id === 'infernal_surge' || ev.id === 'radiant_pulse' ? 'burst' : ev.target === null ? 'raise' : 'cast', 0.1, 0.4); }
    else if (ev.e === 'damage') { const v = this.view(ev.target); if (!v) return; v.rig.hit(ev.school === 'frost' ? '#6fc8ff' : ev.school === 'nature' ? '#8ee06a' : ev.school === 'blood' ? '#ff3a4a' : ev.school === 'physical' ? '#ffffff' : '#ff9a60'); if (!v.anim.action) play(v.anim, 'hurt', 0, 0.22); }
  }
  /** Everything that belongs to one player alone. */
  private drop(v: PlayerView) {
    for (const r of [v.rig, v.wolf, v.copy]) r?.dispose(); v.shield.mesh.geometry.dispose(); v.shield.mesh.material.dispose();
    for (const m of v.claws ?? []) m.geometry.dispose(); v.torches?.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  }
  dispose() {
    for (const v of this.enemies.values()) v.rig.dispose(); for (const v of this.players.values()) this.drop(v); this.enemies.clear(); this.players.clear(); for (const b of this.bodies.values()) b.dispose(); this.bodies.clear(); for (const v of this.allies.values()) v.rig.dispose(); this.allies.clear(); this.wraith?.dispose(); this.moonWolf?.dispose();
  }
}
