import * as THREE from 'three';
import { HOMELANDS, HOMES, homeOf, inHome, stoneAt, WORLD_HALF, homeX, halfOf, isFar, skinOf, FAR, FAR_PLACE_LIST, findPower, FINDS, ABILITIES, angleDiff, CHESTS, keyOf, SPELL_KEYS, spellAt, dist2, ENEMIES, CURSES, DISCIPLINES, ECHOES, GODS, heightAt, insideCrypt, inDelve, isNight, knows, LOOT_RANGE, teacherOf, dayAt, DELVE_NAME, ITEMS, MASTERY_RANK, OATH_LEVELS, openTalentTiers, pendingFates, PLACE_BY_ID, POWERS, powerSlots, reshaped, RUNES, SPELLBOOK, THEMES, tune, zoneAt, type AbilityDef, type EnemySnap, type Frame, type SimEvent } from '@echoes/shared';
import { bridge, useGame, type ChatLine } from '../../stores/game';
import { useSettings, type Settings } from '../../stores/settings';
import { audio } from '../audio/Audio';
import { Score } from '../audio/score';
import { CameraRig } from '../characters/CameraRig';
import { PlayerController } from '../characters/PlayerController';
import { Effects, selectionRing } from '../combat/Effects';
import { SCHOOL_COLOR } from '../combat/schools';
import { Zones } from '../combat/Zones';
import { castLook, giftLook } from '../combat/callings';
import { cycleTarget, nearest, pickAt } from '../combat/Targeting';
import { enemySize, EntityViews, isBeast, type EnemyView } from '../enemies/EntityViews';
import type { Transport } from '../network/Transport';
import { Physics } from '../physics/Physics';
import { AutoQuality, LOWEST, STEPS } from '../render/AutoQuality';
import { GraphicsTest, type Variant } from '../render/GraphicsTest';
import { Overlay } from '../render/Overlay';
import { speedCheck } from '../render/SpeedCheck';
import { shared } from '../render/materials';
import { still } from '../render/scenery';
import { Renderer } from '../render/Renderer';
import type { Quality } from '../render/quality';
import { loadSurfaces } from '../render/surfaces';
import { Sky } from '../render/Sky';
import { Ambience } from '../world/Ambience';
import { Structures } from '../world/Buildings';
import { buildCrypt } from '../world/Crypt';
import { Delve } from '../world/Delve';
import { Homeland } from '../world/Homeland';
import { Props } from '../world/Props';
import { Sacred } from '../world/Sacred';
import { buildTerrain, buildWater, paintGround } from '../world/Terrain';
import { LiteWorld } from '../world/LiteWorld';
import { Vegetation } from '../world/Vegetation';
import { paintMinimap } from '../world/Minimap';
import { Input } from './Input';
import { Wilds } from '../world/Wilds';

const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

/** The line under the name of a place in somebody's homeland. */
const homeSub = (x: number, zone: string) => { const race = homeOf(x); return !race ? 'Eldoria' : isFar(race) ? (zone === FAR[race].land ? FAR[race].line : FAR_PLACE_LIST.find((p) => p.name === zone)?.line ?? FAR[race].land) : zone === HOMES[race].village ? HOMES[race].line : HOMES[race].land === zone ? 'Where you come from' : HOMES[race].land; };
/** What is over as soon as it has been seen or heard. */
const PASSING = new Set<SimEvent['e']>(['damage', 'heal', 'mana', 'evade', 'swing', 'ability', 'power', 'deep', 'arc', 'projectile', 'impact', 'block', 'heard', 'song', 'mended', 'aggro', 'trick']);
/** Said once for each, the first time an enemy does it nearby. */
const TRICK_TIPS: Partial<Record<Extract<SimEvent, { e: 'trick' }>['what'], string>> = {
  open: 'A marked blow that hits nobody leaves its owner off balance. Every hit counts for 40% more until it recovers.',
  guard: 'A raised guard stops almost everything from the front, and answers any spell with a blow of its own. Wait it out, get behind it, or stun.',
  howl: 'A wounded wolf is calling its pack. Hit it hard or stun it before the howl ends.',
  fall: 'Skeletons get up again after four seconds. Break the bones first, or finish them with one heavy blow.',
};
/** Ties input, movement, the simulation link and rendering together. One instance per play session. */
export class Engine {
  private input!: Input; private physics!: Physics; private renderer!: Renderer; private sky!: Sky; private player!: PlayerController; private cam!: CameraRig; private views!: EntityViews; private fx!: Effects; private zones!: Zones; private sacred!: Sacred; private props!: Props; private veg!: Vegetation; private water!: ReturnType<typeof buildWater>; private wilds!: Wilds; private ambience!: Ambience; private overlay!: Overlay; private crypt!: ReturnType<typeof buildCrypt>; private delve = new Delve(); private homeland = new Homeland(); /** The map of Eldoria itself. */ private chart: HTMLCanvasElement | null = null; private lite: LiteWorld | null = null; private plain = false; private reach = 1; private terrain!: THREE.Object3D; private buildings!: Structures;
  private test: GraphicsTest | null = null; private hidden: () => THREE.Object3D[] = () => []; private drawing = true;
  private score = new Score(); private auto: AutoQuality | null = null; private ring = selectionRing(); private raf = 0; private last = 0; private sendT = 0; private uiT = 0; private targetId: number | null = null; private spawned = false; private disposed = false; private hurt = 0; private stepDist = 0; private frames = 0; private fpsT = 0; private unsub: (() => void)[] = []; private zone = ''; private wasDead = false; private queued: { power: boolean; slot: number; until: number } | null = null; /** When the last ability was asked for, until the simulation reports its pause. */ private askedAt = -1; private moveDirty = true; /** A named enemy just fell. The question comes when the fight is over. */ private asked: 'greymaw' | 'varrik' | 'choirmaster' | 'guardian' | 'king' | null = null; private readAt = { x: 0, z: 0 }; private lastSent = { x: 0, y: 0, z: 0, yaw: 0, g: true };

  constructor(private canvas: HTMLCanvasElement, private overlayRoot: HTMLElement, private net: Transport) {}
  private get ui() { return useGame.getState(); }

  async load(progress: (label: string, value: number) => void) {
    const s = useSettings.getState();
    const step = async (label: string, v: number) => { progress(label, v); await breathe(); if (this.disposed) throw new Error('cancelled'); };
    await step('Waking the old stones', 0.05); this.physics = await Physics.create();
    await step('Lighting the sky', 0.2); this.renderer = new Renderer(this.canvas, s.auto ? 'low' : s.quality);
    // Old graphics chips start on the preset made for them, so the richer one is never even prepared.
    if (s.auto && (this.renderer.info.old || this.renderer.info.software)) this.renderer.setQuality('lowest'); const { scene, camera, quality } = this.renderer; await loadSurfaces(); this.sky = new Sky(scene); this.sky.setShadows(quality.shadows);
    await step('Painting Eldoria', 0.3); const ground = paintGround(quality.ground); this.terrain = still(buildTerrain(ground)); scene.add(this.terrain); bridge.minimap = this.chart = paintMinimap(ground);
    await step('Raising Hollowmere', 0.5); this.buildings = new Structures(); scene.add(this.buildings.group); this.water = buildWater(); scene.add(this.water.mesh);
    await step('Opening the crypt', 0.6); this.crypt = buildCrypt(); scene.add(this.crypt.group);
    await step('Growing the Gloamwood', 0.72); this.veg = new Vegetation(); this.veg.ground = ground; this.veg.setDensity(quality.grass); scene.add(this.veg.group);
    await step('Gathering the villagers', 0.86); this.props = new Props(); this.sacred = new Sacred(); this.wilds = new Wilds(); scene.add(this.homeland.group, this.delve.group, this.props.group, this.sacred.group, this.wilds.group, this.ring.mesh);
    this.fx = new Effects(scene); this.zones = new Zones(this.fx); this.fx.particles.density = quality.particles; this.ambience = new Ambience(scene); this.ambience.setLights(quality.lights);
    this.views = new EntityViews(scene, this.net.delay, this.net.playerId); this.fx.locate = (id, h) => this.views.locate(id, h); this.fx.alive = (id) => { const s = this.views.enemies.get(id)?.snap; return !!s && s.state !== 'dead'; };
    this.input = new Input(this.canvas); this.player = new PlayerController(this.physics); this.cam = new CameraRig(camera, this.physics); this.overlay = new Overlay(this.overlayRoot, camera);
    this.applyLevel(); this.applySettings(s); this.unsub.push(useSettings.subscribe((n, o) => this.applySettings(n, o)));
    const onResize = () => { this.renderer.resize(); this.overlay.resize(this.canvas.clientWidth, this.canvas.clientHeight); }; window.addEventListener('resize', onResize); this.unsub.push(() => window.removeEventListener('resize', onResize)); onResize();
    this.input.onClick = (x, y) => this.click(x, y); this.input.onKey = (c) => this.key(c);
    this.net.onFrame = (f) => this.frame(f);
    Object.assign(bridge, { testGraphics: () => this.testGraphics(), send: (c: Parameters<Transport['send']>[0]) => this.net.send(c), now: () => this.views.now, useAbility: (n: number) => this.ability(n), dodge: () => this.input.tap('KeyQ'), usePower: (n: number) => this.power(n), usePotion: (k: 'heal' | 'mana') => this.potion(k), interact: () => this.interact() });
    await step('Entering the world', 0.95); this.net.update(0); this.renderer.prepare(this.plain ? this.fx.warm : scene);
    useGame.setState({ softwareGraphics: this.renderer.info.software }); this.tick(1 / 60); if (s.auto) this.startAuto(); await step('Entering the world', 1);
  }
  /** Times a few frames to pick a starting point, then keeps adjusting while you play. */
  private startAuto() {
    const { software, old } = this.renderer.info; let first0 = LOWEST;
    if (!old || software) { if (!software) this.setGraphics('medium', 1); first0 = AutoQuality.guess(software ? 0 : this.renderer.measure(), software); }
    this.auto = new AutoQuality(first0, (s) => this.setGraphics(s.q, s.scale, s.reach), () => useGame.setState({ slowGraphics: true })); const first = STEPS[this.auto.step]; this.setGraphics(first.q, first.scale, first.reach);
  }
  private setGraphics(level: Quality, scale: number, reach = 1) {
    this.reach = reach; this.renderer.setScale(scale); if (level === this.renderer.level) return;
    this.renderer.setQuality(level); this.applyLevel(); this.renderer.prepare(this.fx.warm);
  }
  private applyLevel() {
    const q = this.renderer.quality, plain = this.renderer.level === 'lowest'; this.sky.setPlain(plain); this.water.setPlain(plain); this.plain = plain; if (!plain) this.buildings.prepare(); if (plain && !this.lite) { this.lite = new LiteWorld(this.terrain, this.buildings.shapes, this.crypt.shape, this.veg); this.renderer.scene.add(this.lite.group); } if (this.lite) this.lite.group.visible = plain; this.terrain.visible = this.buildings.group.visible = !plain; this.fx.flashLight.visible = !plain; this.sky.setShadows(q.shadows); this.veg.setDensity(q.grass); this.ambience.setLights(q.lights); this.fx.particles.density = q.particles;
    if (this.homeland.race) this.homeland.enter(this.homeland.race, plain, q.grass, q.ground);
  }
  /** Builds the homeland a player arrives in, and takes down the one they leave. */
  private moveTo(x: number) {
    const race = homeOf(x), was = this.homeland.race; if (race === was) return; const q = this.renderer.quality;
    if (race) this.homeland.enter(race, this.plain, q.grass, q.ground); else this.homeland.leave(); this.physics.setHome(race); this.props.setHome(race); this.wilds.setHome(race); this.ambience.forget(); this.fx.clear(); this.setTarget(null);
    bridge.minimap = race ? this.homeland.map : this.chart; bridge.area = race ? { x: homeX(race), half: halfOf(race) } : { x: 0, half: WORLD_HALF }; useGame.setState({ home: race });
  }
  start() {
    this.last = performance.now(); const loop = (t: number) => { if (this.disposed) return; this.raf = requestAnimationFrame(loop); const real = (t - this.last) / 1000, dt = Math.min(0.1, real); this.last = t; if (!this.test) this.auto?.tick(real, !this.ui.self?.inCombat); this.frames++; this.fpsT += real;
    const a = performance.now(); this.tick(dt); const hide = this.hidden().filter((o) => o.visible); for (const o of hide) o.visible = false;
    const b = performance.now(); if (this.drawing) this.renderer.render(); const c = performance.now(); for (const o of hide) o.visible = true;
    this.test?.frame(real, b - a, c - b); }; this.raf = requestAnimationFrame(loop); }

  /** Draws the game with one thing left out at a time, to find what this computer's graphics driver is slow at. */
  private testGraphics() {
    if (this.test) return; const back = { level: this.renderer.level, scale: this.renderer.scale, reach: this.reach }, body = document.body.classList, { scene } = this.renderer;
    const at = (level: Quality, scale: number, extra: () => void = () => {}, undo: () => void = () => {}, name = ''): Variant => ({ name, on: () => { this.setGraphics(level, scale); extra(); }, off: undo });
    const without = (name: string, list: () => THREE.Object3D[], level: Quality = 'low') => at(level, 0.7, () => { this.hidden = list; }, () => { this.hidden = () => []; }, `${level}, no ${name}`);
    const cls = (name: string, ...c: string[]) => at('low', 0.7, () => body.add(...c), () => body.remove(...c), name);
    const people = () => { const l: THREE.Object3D[] = []; scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) l.push(o); }); return l; };
    let facts: string[] = []; const variants = [
      { name: 'as you were playing', on: () => this.setGraphics(back.level, back.scale, back.reach), off: () => {} }, at('low', 0.7, undefined, undefined, 'low'), { name: 'low, tiny picture', on: () => { facts = this.renderer.describe(); this.setGraphics('low', 0.2); }, off: () => {} },
      without('characters', people), without('trees or plants', () => [this.veg.group]), without('ground', () => [this.terrain]), without('buildings', () => [this.buildings.group, this.crypt.group, this.delve.group]), without('sky or water', () => [this.sky.mesh, this.water.mesh]), without('animals or falls', () => [this.wilds.group]), without('particles', () => [this.fx.particles.points]),
      at('low', 0.7, () => { this.ambience.setLights(0); this.fx.flashLight.visible = false; }, () => { this.ambience.setLights(this.renderer.quality.lights); this.fx.flashLight.visible = true; }, 'low, no lamps'),
      cls('low, no minimap', 'test-nomap'), cls('low, no panels or names', 'test-nohud'),
      at('low', 0.7, () => { this.drawing = false; }, () => { this.drawing = true; }, 'panels only, no 3D'),
      at('low', 0.7, () => { this.drawing = false; body.add('test-nohud'); }, () => { this.drawing = true; body.remove('test-nohud'); }, 'nothing drawn'),
      at('lowest', 1, () => { facts.push(''); }, undefined, 'lowest'), { name: 'lowest, small picture', on: () => { facts[facts.length - 1] = this.renderer.describe()[2].replace('On Low', 'On Lowest'); this.setGraphics('lowest', 0.4); }, off: () => {} }, without('characters', people, 'lowest'), { name: 'lowest, short view', on: () => this.setGraphics('lowest', 1, 0.48), off: () => {} }, at('medium', 1, undefined, undefined, 'medium'),
    ];
    const header = () => ['Echoes of the Eternal graphics test', ...facts, `Playing at: ${back.level} ${Math.round(back.scale * 100)}%, view ${Math.round(back.reach * 100)}%, auto ${this.auto ? 'on' : 'off'}`, `Browser: ${navigator.userAgent}`, `Processor threads: ${navigator.hardwareConcurrency}`];
    this.hidden = () => []; this.net.setPaused(true);
    this.test = new GraphicsTest(variants, header, () => this.renderer.finish(), (done, total, name) => useGame.setState({ graphicsTest: { done, total, name, report: '' } }), (rows) => { this.test = null; const report = [rows, '', 'Separate speed check (ms)', ...speedCheck()].join('\n'); this.setGraphics(back.level, back.scale, back.reach); useGame.setState({ graphicsTest: { done: 1, total: 1, name: '', report } }); });
  }
  private applySettings(s: Settings, o?: Settings) {
    if (o && (s.auto !== o.auto || s.quality !== o.quality)) { if (!s.auto) { this.auto = null; this.setGraphics(s.quality, 1); } else if (!this.auto) this.startAuto(); }
    this.cam.sensitivity = s.sensitivity; this.cam.invertY = s.invertY; this.cam.shakeEnabled = s.shake;
  }

  /* ---------- Frame loop ---------- */
  tick(dt: number) {
    const ui = this.ui, paused = !this.net.online && (!!ui.windows.settings || !!ui.scene || !!this.test), self = ui.self, dead = !!ui.me?.dead; this.net.setPaused(paused); const gdt = paused ? 0 : dt;
    shared.uTime.value += gdt;
    if (this.spawned) {
      const canDodge = (self?.cooldowns.dodge?.t1 ?? 0) <= this.views.now + 0.02;
      this.player.boost = self?.speed ?? 1; const ev = paused ? { jumped: false, dodged: false, landed: 0 } : this.player.update(gdt, this.input, this.cam.yaw, !dead, canDodge);
      const mine = this.views.players.get(this.net.playerId);
      if (ev.jumped) { this.net.send({ c: 'jump' }); audio.jump(); } if (ev.landed > 5) { audio.footstep(this.surface(), 2); this.fx.dust(this.player.pos.x, this.player.pos.y, this.player.pos.z, Math.min(26, 8 + ev.landed), 2.4); if (ev.landed > 14) this.cam.shake(0.12); }
      if (ev.dodged) { this.net.send({ c: 'dodge' }); if (mine) mine.anim.dodge = 0.42; audio.dodge(); const p = this.player.pos; this.fx.particles.burst({ x: p.x, y: p.y + 0.2, z: p.z, n: 12, color: '#8a7a66', speed: 2, size: 0.4, life: 0.5, gravity: 0 }); }
      this.sendT += gdt; const p = this.player.pos, l = this.lastSent; this.moveDirty = Math.abs(p.x - l.x) + Math.abs(p.y - l.y) + Math.abs(p.z - l.z) > 0.004 || Math.abs(angleDiff(l.yaw, this.player.yaw)) > 0.02 || l.g !== this.player.grounded;
      if (this.sendT > 1 / 20 && this.moveDirty && !dead && !paused) { this.sendT = 0; this.lastSent = { x: p.x, y: p.y, z: p.z, yaw: this.player.yaw, g: this.player.grounded }; this.net.send({ c: 'move', ...this.lastSent }); }
      if (this.player.grounded && this.player.dodgeT <= 0) { this.stepDist += this.player.speed * gdt; if (this.stepDist > (this.player.speed > 6 ? 2.5 : 2.3)) { this.stepDist = 0; audio.footstep(this.surface()); if (this.player.speed > 6) this.fx.dust(this.player.pos.x, this.player.pos.y, this.player.pos.z, 3, 0.8); } }
      if (this.queued) { if (this.views.now > this.queued.until) this.queued = null; else if (this.queued.power ? this.powerReady(this.queued.slot) : this.ready(this.queued.slot)) { const { power, slot } = this.queued; this.queued = null; if (power) this.power(slot); else this.ability(slot); } }
    }
    this.net.update(dt);
    const pos = this.player.pos, inside = insideCrypt(pos.x, pos.y, pos.z), { quality, camera } = this.renderer, far = quality.far * this.reach, v = this.player.vel;
    shared.uReach.value = this.cam.update(dt, this.input, pos, inside);
    this.views.update(gdt, paused, camera.position, far, { pos, yaw: this.player.yaw, speed: this.player.speed, grounded: this.player.grounded, vy: v.y, heading: angleDiff(this.player.yaw, Math.atan2(v.x, v.z)) });
    const now = this.views.now; if (useSettings.getState().dayCycle) this.sky.day = homeOf(pos.x) && skinOf(homeOf(pos.x)!) === 'upir' ? 0.79 : dayAt(now); this.sky.update(gdt, pos, inside, far); this.sacred.update(gdt, pos, self, isNight(now), far, this.fx.particles); for (const v of this.views.players.values()) if (v.snap.form || v.snap.torches) this.zones.aura(v, v.snap.form, v.snap.torches, gdt); const home = inHome(pos.x); if (!this.plain && !home) { this.veg.update(camera.position, far); this.buildings.update(camera.position, far); } this.showWorld(!inDelve(pos.x) && !home); if (home) this.sky.mesh.visible = this.props.group.visible = true; this.homeland.update(gdt, shared.uTime.value, camera.position, far, this.sky.fog.color, shared.uNight.value, this.fx.particles); this.veg.group.visible = !this.plain && !home && !this.delve.room && (!inside || pos.z > -112); this.crypt.group.visible = !this.plain && !home && !this.delve.room && pos.z < -40; this.delve.update(gdt, self?.run ?? null, this.plain, this.fx.particles); if (this.plain && !home && !this.delve.room) this.lite!.update(camera.position, far, inside, pos.z < -85); this.water.update(shared.uTime.value, this.sky.fog.color);
    this.props.update(gdt, pos, camera.position, self, far, this.fx.particles); this.props.updateStory(self, pos, gdt, this.fx.particles); if (!paused) this.wilds.update(gdt, pos, self, shared.uNight.value, inside, far, this.fx.particles); if (!paused) this.ambience.update(gdt, pos, inside, this.fx.particles); this.fx.update(gdt, this.canvas.height);
    const tv = this.targetId === null ? null : this.views.enemies.get(this.targetId) ?? null; if (this.targetId !== null && (!tv || tv.snap.state === 'dead')) this.setTarget(null);
    if (tv && dist2(tv.x, tv.z, pos.x, pos.z) > 60) this.setTarget(null);
    this.ring.update(tv?.x ?? 0, tv?.y ?? 0, tv?.z ?? 0, tv ? ENEMIES[tv.snap.type].radius * enemySize(tv.snap) + 0.4 : 1, tv?.snap.type === 'dummy' ? '#ffd45a' : '#ff4a3a', !!tv);
    // Fade your own body when the camera is pressed against it
    const mine = this.views.players.get(this.net.playerId); if (mine) mine.rig.root.visible = camera.position.distanceTo(new THREE.Vector3(pos.x, pos.y + 1.4, pos.z)) > 0.95;
    this.overlay.update(this.views, this.props, this.net.playerId, this.targetId, pos, this.delve.labels);
    this.hurt = Math.max(0, this.hurt - dt * 1.6); const low = ui.me && !dead ? Math.max(0, 0.32 - ui.me.hp / ui.me.maxHp) * 2.2 : 0; this.renderer.setMood(Math.min(1, this.hurt + low), dead ? 0.85 : 0);
    const eye = camera.matrixWorld.elements; audio.setListener(pos.x, pos.z, eye[0], eye[2]); if (this.spawned && !paused) audio.setScene(this.score.pick(dt, pos, inside, isNight(now), !dead && !!self?.inCombat, this.views.enemies.values()), inside ? 'crypt' : isNight(now) ? 'night' : 'day');
    this.uiT += dt; if (this.uiT > 0.1) this.syncUi(inside);
    Object.assign(bridge.view, { x: pos.x, z: pos.z, yaw: this.player.yaw, cam: this.cam.yaw }); this.input.endFrame();
  }
  /** Nothing above ground is drawn while the player is in the Deep. */
  private showWorld(on: boolean) { this.terrain.visible = this.buildings.group.visible = on && !this.plain; if (this.lite) this.lite.group.visible = on && this.plain; for (const o of [this.water.mesh, this.props.group, this.sacred.group, this.wilds.group, this.sky.mesh]) o.visible = on; }
  private surface(): 'soft' | 'stone' { const p = this.player.pos; return insideCrypt(p.x, p.y, p.z) || dist2(p.x, p.z, 0, 50) < 14 ? 'stone' : homeOf(p.x) && skinOf(homeOf(p.x)!) !== 'vargr' && dist2(p.x, p.z, homeX(homeOf(p.x)!), HOMELANDS[homeOf(p.x)!].square.z) < 14 ? 'stone' : 'soft'; }

  /** Pushes slow-changing facts to the React HUD ten times a second. */
  private syncUi(inside: boolean) {
    this.uiT = 0; const p = this.player.pos, z = zoneAt(p.x, p.y, p.z), ui = this.ui, patch: Partial<ReturnType<typeof useGame.getState>> = {};
    if (z !== this.zone && this.spawned) { this.zone = z; patch.zone = z; ui.toast({ title: z, sub: inside ? 'Dungeon' : homeSub(p.x, z), tone: 'zone' }); }
    const hint = ui.me?.dead ? null : nearest(p, this.views, this.props, ui.self, this.delve); if (hint?.id !== ui.hint?.id || hint?.kind !== ui.hint?.kind || hint?.label !== ui.hint?.label) patch.hint = hint;
    const stone = stoneAt(p.x, p.z); if (stone !== ui.atStone) patch.atStone = stone;
    const minutes = Math.floor(dayAt(this.views.now) * 1440), clock = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`; if (clock !== ui.clock) patch.clock = clock; if (this.fpsT >= 1) { patch.fps = Math.round(this.frames / this.fpsT); patch.graphics = `${this.renderer.level} ${Math.round(this.renderer.sharpness * 100)}%`; this.frames = 0; this.fpsT = 0; }
    if (this.input.mouse.over && !this.input.dragging) { const pick = this.pick(this.input.mouse.x, this.input.mouse.y); this.canvas.dataset.cursor = pick ? (pick.kind === 'enemy' ? 'attack' : 'use') : ''; }
    if (ui.dialogue) { const n = this.props.npcs.find((v) => v.def.id === ui.dialogue); if (!n || dist2(n.def.x, n.def.z, p.x, p.z) > 7) patch.dialogue = null; }
    if (ui.reading && dist2(this.readAt.x, this.readAt.z, p.x, p.z) > 6) patch.reading = null;
    if (ui.loot) { const [kind, id] = ui.loot.source.split(':'), at = kind === 'corpse' ? this.views.enemies.get(Number(id)) : CHESTS.find((c) => c.id === id); if (!at || (kind === 'corpse' && !ui.self?.lootable.includes(Number(id))) || dist2(at.x, at.z, p.x, p.z) > LOOT_RANGE) patch.loot = null; }
    if (this.asked && ui.self && !ui.self.inCombat && !ui.me?.dead && !ui.scene && !ui.dialogue && !ui.loot && !ui.reading) { if (ui.self.save.path.fates[this.asked] === 'pending') patch.scene = { kind: 'fate', id: this.asked }; this.asked = null; }
    if (Object.keys(patch).length) useGame.setState(patch);
  }

  /* ---------- Simulation output ---------- */
  private frame(f: Frame) {
    this.views.push(f.snap); const me = f.snap.players.find((p) => p.id === this.net.playerId); if (!me) return;
    if (!this.spawned) { this.spawned = true; this.moveTo(me.x); this.player.teleport(me.x, me.y, me.z); this.player.yaw = me.yaw; this.cam.snap(me.yaw); const s = f.self?.save; if (s && (pendingFates(s).length || (s.path.runes.length && !Object.keys(s.path.sockets).length))) this.ui.log('Your deeds have opened new choices. Press P to see your path.', 'quest'); }
    if (me.dead && !this.wasDead) { this.setTarget(null); } this.wasDead = me.dead;
    const target = this.targetId === null ? null : f.snap.enemies.find((e) => e.id === this.targetId) ?? null, boss = f.snap.enemies.find((e) => ENEMIES[e.type].boss && (e.state === 'chase' || e.state === 'windup' || e.state === 'stunned')) ?? null, ui = this.ui, patch: Partial<typeof ui> = {};
    const same = (a: EnemySnap | null, b: EnemySnap | null) => a?.id === b?.id && a?.hp === b?.hp && a?.state === b?.state && a?.slowed === b?.slowed && a?.rooted === b?.rooted && a?.hexed === b?.hexed && a?.ailment === b?.ailment && a?.guard === b?.guard && a?.heard === b?.heard && a?.song === b?.song && a?.mood === b?.mood;
    if (!same(target, ui.target)) patch.target = target; const near = boss && dist2(boss.x, boss.z, me.x, me.z) < 45 ? boss : null; if (!same(near, ui.boss)) patch.boss = near; if (f.self) patch.self = f.self; if (f.snap.players.length !== ui.online) patch.online = f.snap.players.length;
    // The simulation decides whether a potion was really drunk, so the sound follows it.
    if (f.self && ui.self && (f.self.cooldowns.potion?.t0 ?? 0) > (ui.self.cooldowns.potion?.t0 ?? 0)) audio.ui('potion');
    const o = ui.me; if (!o || o.hp !== me.hp || o.mp !== me.mp || o.maxHp !== me.maxHp || o.maxMp !== me.maxMp || o.level !== me.level || o.dead !== me.dead || o.shield !== me.shield || o.cast?.t0 !== me.cast?.t0 || String(o.omens) !== String(me.omens)) patch.me = me;
    if (Object.keys(patch).length) useGame.setState(patch); bridge.view.enemies = f.snap.enemies; bridge.view.players = f.snap.players;
    // Nothing is drawn while the page is hidden, so what only flashes past would pile up and go off all at once.
    for (const ev of f.events) if (!document.hidden || !PASSING.has(ev.e)) this.event(ev);
  }

  private event(ev: SimEvent) {
    const meId = this.net.playerId, ui = this.ui, at = (id: string | number, h?: number) => this.views.locate(id, h); this.views.animate(ev);
    const say = (t: string, tone: ChatLine['tone']) => ui.log(t, tone);
    switch (ev.e) {
      case 'damage': {
        const p = at(ev.target, 0.62); if (!p) return; const mine = ev.target === meId, own = ev.source === meId;
        if (mine) { this.hurt = Math.min(1, this.hurt + 0.35 + ev.amount / 120); audio.hurt(); this.cam.shake(Math.min(0.32, 0.05 + ev.amount / 260)); if (ev.absorbed) this.overlay.float(p, `${ev.absorbed} absorbed`, 'absorb'); if (ev.amount) this.overlay.float(p, `-${ev.amount}`, 'hurt'); }
        else { if (own) this.overlay.float(at(ev.target, 1), ev.crit ? `${ev.amount}!` : String(ev.amount), `dmg ${ev.school} ${ev.crit ? 'crit' : ''}`); const en = typeof ev.target === 'number' ? this.views.enemies.get(ev.target) : null; this.fx.hit(p, ev.school === 'physical' ? '#fff0c8' : SCHOOL_COLOR[ev.school], ev.crit); audio.hit(p, ev.crit, en?.snap.type === 'skeleton' || en?.snap.type === 'archer'); this.fx.particles.burst({ x: p.x, y: p.y, z: p.z, n: ev.crit ? 18 : 8, color: SCHOOL_COLOR[ev.school], speed: 4, size: 0.17, life: 0.35, gravity: 8 }); if (own && ev.crit) this.cam.shake(0.05); }
        return;
      }
      case 'evade': this.overlay.float(at(ev.target, 1), typeof ev.target === 'number' ? 'Immune' : 'Dodged', 'evade'); return;
      case 'heal': if (ev.amount) this.overlay.float(at(ev.target, 1), `+${ev.amount}`, 'heal'); this.fx.column(ev.target, '#ffe38a', '#9dff9a', 0.8); return;
      case 'mana': this.overlay.float(at(ev.target, 1), `+${ev.amount}`, 'mana'); return;
      case 'swing': { const p = at(ev.source); if (!p) return; if (ev.kind === 'bow') { if (typeof ev.source === 'string') audio.bow(p); else setTimeout(() => audio.bow(p), 900); } else if (ev.kind === 'melee') { const mine = typeof ev.source === 'string', v = this.views.view(ev.source)!; if (mine) { audio.swing(p); this.fx.slash(p, v.yaw, '#fff1d0', 0.75, 0.4); const foe = this.targetId === null ? null : this.views.enemies.get(this.targetId); if (ev.source === meId && foe) this.player.faceTowards(foe.x, foe.z); } else { const wind = ENEMIES[(v as EnemyView).snap.type].windup; this.fx.add(wind, () => {}, () => { const n = this.views.enemies.get(ev.source as number), q = n && n.snap.hp > 0 && n.snap.state !== 'stunned' ? at(ev.source) : null; if (!n || !q) return; audio.swing(q); this.fx.slash(q, n.yaw, '#ff9c86', 0.8 * ENEMIES[n.snap.type].height / 1.8, 0.3); }); } } return; }
      case 'ability': {
        const p = at(ev.source, 0.6); if (!p) return; const a: AbilityDef = ABILITIES[ev.id], form = ev.rune ? RUNES[ev.rune].form?.f : undefined, shaped = reshaped(ev.id, ev.rune), v = this.views.view(ev.source)!, t = ev.target === null ? null : at(ev.target, 0.5); audio.ability(ev.id, p); if (ev.source === meId && t) this.player.faceTowards(t.x, t.z);
        if (a.deep) { this.zones.deepCast(ev, a); return; }
        if (form !== 'throw' && castLook(this.fx, ev, { feet: at(ev.source, 0)!, chest: p, yaw: v.yaw, hit: t, shake: (k) => this.cam.shake(k) })) return;
        const tint = ev.rune && RUNES[ev.rune].set?.school ? SCHOOL_COLOR[RUNES[ev.rune].set!.school!] : null;
        if (form === 'throw') return; if (form === 'trap') { this.fx.particles.burst({ x: ev.x, y: v.y + 0.2, z: ev.z, n: 14, color: '#8a7a66', speed: 2, size: 0.3, life: 0.4 }); return; }
        if (ev.id === 'rain_of_arrows' && shaped) { const c = t ?? p, own = ev.source === meId && ui.self?.save.talents[9] === 'tempest' ? 2 : 0; if (form === 'sunken') this.zones.greatArrow(c.x, c.z, 1.2); else this.fx.arrowRain(c.x, heightAt(c.x, c.z), c.z, a.radius, a.duration + own, tint ?? undefined, form === 'follow' ? ev.source : null); return; }
        if (ev.id === 'frost_nova' && form === 'distant' && t) { this.fx.frostNova(t.x, this.views.view(ev.target!)!.y, t.z, 6); return; }
        if (ev.id === 'whirlwind' && form === 'distant' && t) { this.fx.whirl(t, 5 + (ev.source === meId && ui.self?.save.talents[9] === 'cyclone' ? 2 : 0)); return; }
        if (shaped && (ev.id === 'consecration' || ev.id === 'bramble_snare')) return;
        if (ev.id === 'holy_strike') { this.fx.slash(p, v.yaw, tint ?? '#ffd45e', 1.1, -0.3); if (t) { this.fx.flash(t.x, t.y, t.z, '#ffd76a', 30); this.fx.particles.burst({ x: t.x, y: t.y, z: t.z, n: 20, color: '#ffd76a', color2: '#ffffff', speed: 5, size: 0.26, life: 0.45 }); } }
        else if (ev.id === 'shield_bash' && t) { this.fx.shockwave(t.x, t.y - 0.4, t.z, 1.9, '#ffe9c0', 0.3); this.fx.particles.burst({ x: t.x, y: t.y + 0.4, z: t.z, n: 22, color: '#ffe9c0', speed: 5, size: 0.22, life: 0.4 }); this.cam.shake(0.08); }
        else if (ev.id === 'consecration') this.fx.consecration(ev.x, v.y, ev.z, a.radius, a.duration);
        else if (ev.id === 'frost_nova') this.fx.frostNova(ev.x, v.y, ev.z, a.radius);
        else if (ev.id === 'lightning_strike' && t) { this.fx.lightning(t); this.cam.shake(0.2); }
        else if (ev.id === 'bramble_snare' && t) this.fx.brambles(t.x, this.views.view(ev.target!)!.y, t.z, a.radius, a.duration);
        else if (ev.id === 'rain_of_arrows' && t) this.fx.arrowRain(t.x, this.views.view(ev.target!)!.y, t.z, a.radius, a.duration + (ev.source === meId && ui.self?.save.talents[9] === 'tempest' ? 2 : 0));
        else if (ev.id === 'winds_grace') this.fx.column(ev.source, '#8ee06a', '#e8ffd0');
        else if (ev.id === 'blood_howl') { this.fx.column(ev.source, '#ff3a3a', '#ffb08a'); this.fx.shockwave(p.x, v.y, p.z, 6, '#ff5a4a', 0.5); this.cam.shake(0.1); }
        else if (ev.id === 'whirlwind') this.fx.whirl(ev.source, a.duration + (ev.source === meId && ui.self?.save.talents[9] === 'cyclone' ? 2 : 0));
        else if (ev.id === 'cleave') this.fx.slash(p, v.yaw, '#ffd9c0', 1.35, 0.1);
        else if ((ev.id === 'rend' || ev.id === 'crimson_feast') && t) { this.fx.slash(p, v.yaw, '#ff4a4a', ev.id === 'rend' ? 1 : 1.3, ev.id === 'rend' ? 0.9 : -0.5); this.fx.particles.burst({ x: t.x, y: t.y, z: t.z, n: ev.id === 'rend' ? 18 : 34, color: '#ff3a4a', color2: '#7a1020', speed: 5, size: 0.24, life: 0.5, gravity: 10 }); }
        else if (ev.id === 'divine_shield') this.fx.column(ev.source, '#ffcf55', '#ffffff'); else if (ev.id === 'arcane_shield') this.fx.column(ev.source, '#a06bff', '#6fd0ff');
        return;
      }
      case 'power': {
        const p = at(ev.source, 0.6), d = POWERS[ev.id], t = ev.target === null ? null : at(ev.target, 0.5), color = SCHOOL_COLOR[d.school]; if (!p) return; audio.power(d.school, p); if (ev.source === meId && t) this.player.faceTowards(t.x, t.z);
        if (giftLook(this.fx, ev.id, ev.source, ev.target, at(ev.source, 0)!)) return;
        if (ev.id === 'wolfs_leap' && t) { this.fx.slash(p, this.views.view(ev.source)!.yaw, '#dfe6f5', 1.3, 0.8); this.fx.particles.burst({ x: t.x, y: t.y, z: t.z, n: 26, color: '#ff5a5a', speed: 5, size: 0.24, life: 0.45, gravity: 9 }); }
        else if (ev.id === 'greymaws_howl' || ev.id === 'avalanche' || ev.id === 'war_cry') { this.fx.column(ev.source, color, '#ffffff'); this.fx.shockwave(p.x, p.y - 1, p.z, 10, color, 0.6); if (ev.id === 'avalanche') this.fx.frostNova(ev.x, p.y - 1.08, ev.z, 10); this.cam.shake(0.18); }
        else if (ev.id === 'murder_of_crows' && ev.target !== null) this.zones.crows(ev.target, 8);
        else if (ev.id !== 'rift') this.fx.column(ev.source, color, '#ffffff', 0.7);
        return;
      }
      case 'deep': {
        const color = SCHOOL_COLOR[ABILITIES[ev.id].school], own = ev.source === meId, p = ev.target === null ? null : at(ev.target, 0.6), spot = p ?? at(ev.source, 0.6); if (!spot) return;
        if (own) { this.overlay.float(p ? at(ev.target!, 1.75) : at(meId, 1.5), ev.result, ev.well ? 'deep well' : 'deep'); audio.outcome(ev.well); }
        if (ev.well) { this.fx.shockwave(spot.x, spot.y - 0.8, spot.z, 3.2, color, 0.5); this.fx.particles.burst({ x: spot.x, y: spot.y, z: spot.z, n: 50, color, color2: '#ffffff', speed: 7, size: 0.3, life: 0.65, gravity: 3 }); this.fx.flash(spot.x, spot.y + 1, spot.z, color, 90, 0.35); if (own) this.cam.shake(0.16); }
        return;
      }
      case 'star': this.zones.star(ev); return;
      case 'road': this.zones.road(ev); return;
      case 'bond': this.zones.bond(ev); return;
      case 'zone': this.zones.start(ev); return;
      case 'zoneEnd': this.zones.stop(ev.id); return;
      case 'arc': this.zones.arc(ev); return;
      case 'dash': this.zones.dash(ev); if (ev.source === meId) { this.player.teleport(ev.x, ev.y, ev.z); this.lastSent = { ...this.lastSent, x: ev.x, y: ev.y, z: ev.z }; } return;
      case 'gain': this.gain(ev); return;
      case 'fate': this.asked = ev.id; say(`${ev.id === 'king' ? 'The Hollow King' : ev.id === 'guardian' ? 'The Crypt Guardian' : ev.id === 'choirmaster' ? 'The Choirmaster' : ev.id === 'varrik' ? 'Captain Varrik' : 'Old Greymaw'} lies before you. What happens next is up to you.`, 'quest'); return;
      case 'place': { const d = PLACE_BY_ID[ev.id]; audio.place(); this.zone = d.name; useGame.setState({ zone: d.name }); ui.toast({ title: d.name, sub: d.line, tone: 'zone' }); say(`You found ${d.name}. ${d.line}`, 'quest'); return; }
      case 'stone': { if (ev.id !== 'home' && !isFar(ev.id) && ev.first) { audio.stone(); this.fx.column(meId, '#7fe4ff', '#ffffff', 1); ui.warn(`The waystone of ${PLACE_BY_ID[ev.id].name} knows you now.`, true); say('Waystones carry you to each other. Touch one to choose where to go.', 'quest'); } else { audio.ui('open'); useGame.setState({ windows: { map: true } }); } return; }
      case 'memory': audio.memory(); useGame.setState({ scene: { kind: 'memory', id: ev.id } }); return;
      case 'oath': audio.ui('open'); useGame.setState({ pathTab: 'oaths', pathGod: ev.god, windows: { ...ui.windows, path: true } }); return;
      case 'temptation': audio.ui('open'); useGame.setState({ scene: { kind: 'curse', id: ev.curse } }); return;
      case 'projectile': this.fx.projectile(ev); return;
      case 'telegraph': if (!ui.self || !findPower(ui.self.save, 'blind_crown')) this.fx.telegraph(ev); return; // The Blind Crown hides them.
      case 'telegraphEnd': this.fx.telegraphEnd(ev.id); return;
      case 'impact': { const y = dist2(ev.x, ev.z, this.player.pos.x, this.player.pos.z) < 30 && insideCrypt(ev.x, -2, ev.z) ? heightAt(ev.x, ev.z) : undefined; this.fx.impact(ev.x, ev.z, ev.r, ev.school, y); audio.boom(ev); if (dist2(ev.x, ev.z, this.player.pos.x, this.player.pos.z) < 14) this.cam.shake(0.18); return; }
      case 'aggro': { const v = this.views.enemies.get(ev.enemy); if (!v) return; if (isBeast(v.snap.type)) audio.growl(v); else if (v.snap.type === 'skeleton' || v.snap.type === 'archer') audio.rattle(v); this.overlay.float(at(ev.enemy, 1.25), '!', 'aggro'); return; }
      case 'boss': audio.boss(); ui.toast({ title: ev.text, sub: ev.name, tone: 'boss' }); ui.log(ev.text, 'combat', ev.name); this.cam.shake(0.3); return;
      case 'death': if (ev.target === meId) { audio.ui('death'); useGame.setState({ diedAt: Date.now(), loot: null, dialogue: null, reading: null }); say(ui.self?.run ? 'You have fallen in the Deep.' : 'You have fallen.', 'combat'); } else if (typeof ev.target === 'number') { const v = this.views.enemies.get(ev.target); if (v) { const { type } = v.snap; audio.fall(v, isBeast(type) ? 'beast' : type === 'skeleton' || type === 'archer' ? 'bones' : 'body', ENEMIES[type].boss); const p = at(ev.target, 0.5)!; this.fx.particles.burst({ x: p.x, y: p.y, z: p.z, n: ENEMIES[v.snap.type].boss ? 140 : 24, color: '#3dffc4', color2: '#ffffff', speed: ENEMIES[v.snap.type].boss ? 9 : 3, up: 1.5, size: 0.3, life: 1.1, gravity: -1 }); if (ENEMIES[v.snap.type].boss) { this.fx.shockwave(v.x, v.y, v.z, 14, '#3dffc4', 1); this.fx.flash(v.x, v.y + 2, v.z, '#6fffe0', 200, 1); } } } else say(`${ev.name} has fallen.`, 'system'); return;
      case 'respawn': if (ev.target === meId) useGame.setState({ diedAt: null }); this.fx.column(ev.target, '#8fd8ff', '#ffffff', 1.2); return;
      case 'levelup': this.fx.column(ev.target, '#ffd45e', '#fff3c0', 1.9); if (ev.target === meId) { audio.ui('level'); const talent = openTalentTiers(ev.level, ui.self?.save.talents ?? {}).length > 0; ui.toast({ title: `Level ${ev.level}`, sub: talent ? 'You can choose a talent. Press C.' : 'You grow stronger. You gained a skill point.', tone: 'level' }); if ((OATH_LEVELS as readonly number[]).includes(ev.level)) say('The old gods will hear an oath from you. Follow the road south of Hollowmere to the Ring of Oaths.', 'quest'); if (ev.level === 4) say('Something under the crypt and something in the Gloamwood have noticed you.', 'quest'); say(`You reached level ${ev.level}.`, 'quest'); } return;
      case 'xp': this.overlay.float(at(meId, 1.15), `+${ev.amount} XP`, 'exp'); say(`You gain ${ev.amount} experience.`, 'system'); return;
      case 'gold': audio.ui('coin'); say(`You receive ${ev.amount} gold.`, 'loot'); return;
      case 'item': audio.ui('item'); say(`You receive ${ITEMS[ev.id].name}${ev.qty > 1 ? ` x${ev.qty}` : ''}.`, 'loot'); return;
      case 'quest': if (ev.kind === 'accepted') { audio.ui('accept'); ui.toast({ title: ev.text, sub: 'Quest accepted', tone: 'quest' }); } else if (ev.kind === 'done') { audio.ui('complete'); ui.toast({ title: ev.text, sub: 'Quest completed', tone: 'done' }); } else { audio.ui('progress'); if (ev.kind === 'ready') ui.toast({ title: ev.text.split(':')[0], sub: 'Ready to turn in', tone: 'quest' }); } say(ev.kind === 'accepted' ? `Quest accepted: ${ev.text}` : ev.kind === 'done' ? `Quest completed: ${ev.text}` : ev.text, 'quest'); return;
      case 'dialogue': audio.ui('open'); useGame.setState({ dialogue: ev.npc, loot: null, reading: null }); return;
      case 'story': this.readAt = { x: this.player.pos.x, z: this.player.pos.z }; useGame.setState({ reading: { title: ev.title, text: ev.text }, loot: null }); say(ev.title, 'quest'); return;
      case 'lootOpen': audio.ui('open'); useGame.setState({ loot: structuredClone(ev.loot) }); return;
      case 'lootUpdate': useGame.setState({ loot: ev.loot.items.length ? structuredClone(ev.loot) : null }); return;
      case 'notice': audio.ui(ev.good ? 'accept' : 'error'); ui.warn(ev.text, ev.good); return;
      case 'block': { const p = at(ev.target, 0.7); if (!p) return; this.overlay.float(at(ev.target, 1.12), ev.heard ? 'Expected!' : 'Blocked', 'evade'); audio.clang(p, ev.heard); this.fx.particles.burst({ x: p.x, y: p.y, z: p.z, n: 9, color: ev.heard ? '#c79aff' : '#d8e6ff', speed: 5, size: 0.16, life: 0.3 }); return; }
      case 'heard': { const p = at(ev.enemy, 1.1); if (!p) return; this.overlay.float(p, ABILITIES[ev.id].name, 'heard'); audio.whisper(p); this.fx.column(ev.enemy, '#a77bff', '#e2d0ff', 0.4); return; }
      case 'trick': this.trick(ev); return;
      case 'song': { const p = at(ev.source); this.fx.song(ev.source, ev.target, ev.time, () => this.views.enemies.get(ev.source)?.snap.song === ev.target); if (p) audio.song(p); return; }
      case 'mended': { this.overlay.float(at(ev.target, 1.05), `+${ev.amount}`, 'mended'); this.fx.column(ev.target, '#8fd8ff', '#ffffff', 0.7); return; }
      case 'stair': audio.ui('open'); useGame.setState({ scene: { kind: 'stair' } }); return;
      case 'delve': this.inDeep(ev); return;
      case 'teleport': { const far = dist2(ev.x, ev.z, this.player.pos.x, this.player.pos.z) > 12; this.moveTo(ev.x); this.player.teleport(ev.x, ev.y, ev.z); this.lastSent = { ...this.lastSent, x: ev.x, y: ev.y, z: ev.z }; if (far) this.cam.snap(this.cam.yaw); return; }
      case 'chat': ui.log(ev.text, ev.system ? 'system' : 'say', ev.system ? undefined : ev.from); return;
    }
  }

  /** Ordinary enemies: what they are about to do, and how it was answered. The first time, the log says what helps. */
  private told = new Set<string>();
  private trick(ev: Extract<SimEvent, { e: 'trick' }>) {
    const v = this.views.enemies.get(ev.enemy), p = this.views.locate(ev.enemy, 0.6); if (!v || !p) return;
    if (TRICK_TIPS[ev.what] && !this.told.has(ev.what) && dist2(p.x, p.z, this.player.pos.x, this.player.pos.z) < 25) { this.told.add(ev.what); this.ui.log(TRICK_TIPS[ev.what]!, 'quest'); }
    const ring = (r: number, color: string) => this.fx.shockwave(v.x, v.y, v.z, r, color, 0.5), dust = (color: string, n: number) => this.fx.particles.burst({ x: p.x, y: p.y, z: p.z, n, color, speed: 4, size: 0.24, life: 0.5, gravity: 7 }), above = (t: string, look: string) => this.overlay.float(this.views.locate(ev.enemy, 1.15), t, look);
    if (ev.what === 'open') { above('Off balance!', 'mended'); ring(1.6, '#b9f0a0'); }
    else if (ev.what === 'guard') audio.clang(p);
    else if (ev.what === 'riposte') { above('Riposte!', 'aggro'); audio.clang(p); ring(1.8, '#ffd0a0'); }
    else if (ev.what === 'howl') { audio.growl(p); ring(3, '#ffb040'); }
    else if (ev.what === 'howled') { audio.growl(p); audio.growl(p); ring(14, '#ff6a4a'); this.cam.shake(0.12); }
    else if (ev.what === 'stopped') { above('Silenced!', 'mended'); dust('#fff0c8', 20); }
    else if (ev.what === 'fall') { audio.fall(p, 'bones', undefined); dust('#e8e0c8', 26); }
    else { audio.rattle(p); this.fx.column(ev.enemy, '#7dffd8', '#e8e0c8', 0.6); dust('#7dffd8', 18); }
  }

  /** What happens on a run through the Restless Deep. */
  private inDeep(ev: Extract<SimEvent, { e: 'delve' }>) {
    const { ui } = this;
    if (ev.what === 'room') {
      const room = this.delve.enter(ev), theme = THEMES[ev.theme]; this.physics.setRoom(room); this.fx.clear(); this.setTarget(null); this.queued = null; this.player.yaw = room.start.yaw; this.cam.snap(room.start.yaw); this.zone = DELVE_NAME; audio.door();
      useGame.setState({ zone: `${theme.name}, floor ${ev.floor}`, scene: null, windows: {}, loot: null, dialogue: null, reading: null, hint: null }); if (ev.kind === 'threshold') { ui.toast({ title: theme.name, sub: theme.line, tone: 'zone' }); if (ev.floor === 1) ui.log('Every room down here is different each time. The colour over a door is what waits behind it. If you fall, you keep half of what you carry.', 'quest'); }
    }
    else if (ev.what === 'clear') { audio.ui('complete'); if (ev.kind !== 'boss') ui.toast({ title: 'The doors open', sub: ev.text, tone: 'done' }); else setTimeout(() => ui.toast({ title: 'It is quiet now', sub: ev.text, tone: 'done' }), 1800); if (ev.text) ui.log(ev.text, 'loot'); }
    else if (ev.what === 'wave') { audio.rattle(this.player.pos); ui.warn(ev.text); }
    else if (ev.what === 'offer') { audio.ui('open'); useGame.setState({ scene: { kind: 'offer' } }); }
    else { this.delve.leave(); this.physics.setRoom(null); this.fx.clear(); this.setTarget(null); audio.ui(ev.end.how === 'out' ? 'complete' : 'close'); useGame.setState({ scene: { kind: 'runEnd', end: ev.end }, diedAt: null }); }
  }

  private gain(ev: Extract<SimEvent, { e: 'gain' }>) {
    const { ui } = this, tell = (title: string, sub: string) => { audio.ui('complete'); ui.toast({ title, sub, tone: 'path' }); ui.log(`${title}. ${sub}`, 'quest'); }, id = ev.id;
    if (ev.kind === 'spell') { const a = ABILITIES[id as keyof typeof ABILITIES]; tell(`You have learned ${a.name}`, `It is on key ${keyOf(a)}. Press C to read its story.`); }
    else if (ev.kind === 'page') { const a = ABILITIES[id as keyof typeof ABILITIES]; tell(ev.rank === 3 ? `${a.name}: ${SPELLBOOK[a.id].trueName}` : a.name, ev.rank === 3 ? 'You know its true name.' : 'Another page of its story is open.'); }
    else if (ev.kind === 'rune') { const r = RUNES[id]; tell(`Rune: ${r.name}`, `A new way to use ${ABILITIES[r.ability].name}. Press P.`); }
    else if (ev.kind === 'echo') { const e = ECHOES[id as keyof typeof ECHOES]; tell(`Echo: ${POWERS[e.power].name}`, ev.rank === 1 ? `Learned from: ${e.name}. Press P to use it.` : `Rank ${ev.rank}. It grows stronger.`); }
    else if (ev.kind === 'favour') { const g = GODS[id as keyof typeof GODS]; tell(ev.rank === 2 ? POWERS[g.miracle].name : g.third.name, `${g.name} is pleased with you.`); }
    else if (ev.kind === 'find') { const it = ITEMS[id]; if (ev.rank > 1) { audio.ui('item'); ui.toast({ title: it.name, sub: 'A spare copy. Hakon can melt it down.', tone: 'find' }); ui.log(`You find another ${it.name}. Hakon can melt spare copies down.`, 'loot'); return; } audio.ui('level'); this.fx.column(this.net.playerId, '#ff9d5c', '#fff0d8', 1.8); ui.toast({ title: it.name, sub: 'A rare find. Press P to read it and put it on.', tone: 'find' }); ui.log(`Rare find: ${it.name}. ${it.description}`, 'loot'); }
    else if (ev.kind === 'clue') { audio.ui('progress'); ui.log(`A clue about a rare find. ${FINDS[id as keyof typeof FINDS].clue!.leads}`, 'quest'); ui.warn('A new clue is in your book of rare finds.', true); }
    else if (ev.kind === 'curse') { const c = CURSES[id as keyof typeof CURSES]; tell(c.name, ev.rank === 1 ? `${POWERS[c.power].name} is on key G. Press P for the price.` : 'It has settled deeper.'); }
    else { const d = DISCIPLINES[id as keyof typeof DISCIPLINES]; if (ev.rank === MASTERY_RANK) tell(`${d.name}: ${d.mastery.name}`, d.mastery.text); else { audio.ui('progress'); ui.log(`${d.name} rises to rank ${ev.rank}. ${d.each}.`, 'quest'); } }
  }

  /* ---------- Player actions ---------- */
  private pick(x: number, y: number) { const r = this.canvas.getBoundingClientRect(); return pickAt(this.renderer.camera, ((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1, this.views, this.props, this.ui.self, this.delve, heightAt); }
  private setTarget(id: number | null) { if (id === this.targetId) return; this.targetId = id; this.net.send({ c: 'target', id }); const s = id === null ? null : this.views.enemies.get(id)?.snap ?? null; useGame.setState({ target: s }); if (s) audio.ui('click'); }
  private click(x: number, y: number) {
    audio.unlock(); if (this.ui.me?.dead) return; const p = this.pick(x, y); if (!p) return;
    if (p.kind === 'enemy') { if (this.targetId === p.id) this.net.send({ c: 'attack', on: true }); else this.setTarget(p.id); } else this.net.send({ c: 'interact', kind: p.kind, id: p.id });
  }
  private interact() { const h = this.ui.hint; if (h) this.net.send({ c: 'interact', kind: h.kind, id: h.id }); }
  /** Every ability and power is followed by a short pause. A key pressed during it waits its turn. */
  private get pausing() { const now = this.views.now; return !!this.ui.me?.cast || (this.ui.self?.gcd ?? 0) > now || now - this.askedAt < 0.12; }
  private ready(slot: number) { const u = this.ui, a = u.self && spellAt(u.self.save.cls, slot); return !!a && !this.pausing && (u.self!.cooldowns[a.id]?.t1 ?? 0) <= this.views.now; }
  private powerReady(slot: number) { const s = this.ui.self, d = s && powerSlots(s.save)[slot]; return !!d && !this.pausing && ((s.cooldowns[d.id]?.t1 ?? 0) <= this.views.now || (slot === 3 && s.boons.some((b) => b.id === 'beast'))); }
  private ability(slot: number) {
    const ui = this.ui, self = ui.self; if (!self || ui.me?.dead) return; const base = spellAt(self.save.cls, slot); if (!base) return; const a = tune(self.save, base.id);
    if (!knows(self.save, a.id)) { audio.ui('error'); ui.warn(`${teacherOf(a.id)} can teach you ${a.name}.`); return; }
    // Pressing slightly early queues the ability instead of dropping it.
    if (!this.ready(slot)) { const t1 = self.cooldowns[a.id]?.t1 ?? 0; if (t1 - this.views.now < 0.5) this.queued = { power: false, slot, until: this.views.now + 0.9 }; else ui.warn(`${a.name} is not ready yet.`); return; }
    if (a.target === 'enemy' && this.targetId === null) { const id = cycleTarget(this.player.pos, this.cam.yaw, this.views, null); if (id === null) { audio.ui('error'); ui.warn('You have no target.'); return; } this.setTarget(id); }
    this.askedAt = this.views.now; this.net.send({ c: 'ability', id: a.id, target: a.target === 'enemy' ? this.targetId : null });
  }
  private power(slot: number) {
    const ui = this.ui, self = ui.self, d = self && powerSlots(self.save)[slot]; if (!self || ui.me?.dead) return;
    if (!d) { audio.ui('error'); ui.warn(slot === 2 ? 'No god has given you a miracle yet. Press P.' : slot === 3 ? 'You carry no curse.' : 'You have no echo here yet. Press P.'); return; }
    if (!this.powerReady(slot)) { if ((self.cooldowns[d.id]?.t1 ?? 0) - this.views.now < 0.5) this.queued = { power: true, slot, until: this.views.now + 0.9 }; else ui.warn(`${d.name} is not ready yet.`); return; }
    if (d.target === 'enemy' && this.targetId === null) { const id = cycleTarget(this.player.pos, this.cam.yaw, this.views, null); if (id === null) { audio.ui('error'); ui.warn('You have no target.'); return; } this.setTarget(id); }
    this.askedAt = this.views.now; this.net.send({ c: 'power', slot, target: d.target === 'enemy' ? this.targetId : null });
  }
  private potion(kind: 'heal' | 'mana') { const b = this.ui.self?.save.bag, i = b?.findIndex((s) => s && ITEMS[s.id][kind]) ?? -1; if (i < 0) { audio.ui('error'); this.ui.warn(kind === 'heal' ? 'You have no health potions.' : 'You have no mana potions.'); } else this.net.send({ c: 'use', index: i }); }
  private key(code: string) {
    audio.unlock(); const ui = this.ui, open = (w: Parameters<typeof ui.toggle>[0]) => { audio.ui(ui.windows[w] ? 'close' : 'open'); ui.toggle(w); };
    if (ui.scene) { if (code === 'Escape') useGame.setState({ scene: null }); return; }
    if (code === 'Escape') {
      if (ui.reading) { useGame.setState({ reading: null }); return; }
      if (ui.dialogue || ui.loot) { useGame.setState({ dialogue: null, loot: null }); return; } const w = (['map', 'inventory', 'character', 'journal', 'path'] as const).filter((k) => ui.windows[k]);
      if (ui.windows.settings) ui.toggle('settings', false); else if (w.length) useGame.setState({ windows: {} }); else if (this.targetId !== null) this.setTarget(null); else open('settings'); return;
    }
    if (ui.windows.settings) return; const n = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    if (n) { const k = Number(n[1]); if (k <= 5) this.ability(k); else if (k > 7) this.power(k - 4); else this.potion(k === 6 ? 'heal' : 'mana'); return; }
    const deep = SPELL_KEYS.indexOf(code.slice(3) as (typeof SPELL_KEYS)[number]); if (deep >= 0) { this.ability(6 + deep); return; }
    const extra = ['KeyZ', 'KeyX', 'KeyV', 'KeyG'].indexOf(code); if (extra >= 0) { this.power(extra); return; }
    switch (code) {
      case 'KeyP': open('path'); return;
      case 'KeyE': if (ui.reading) { audio.ui('close'); useGame.setState({ reading: null }); } else if (ui.loot) this.net.send({ c: 'loot', source: ui.loot.source, index: 'all' }); else this.interact(); return;
      case 'KeyI': case 'KeyB': open('inventory'); return; case 'KeyC': case 'KeyK': open('character'); return; case 'KeyJ': case 'KeyL': open('journal'); return; case 'KeyM': open('map'); return;
      case 'Tab': { const id = cycleTarget(this.player.pos, this.cam.yaw, this.views, this.targetId); if (id !== null) this.setTarget(id); return; }
      case 'KeyF': if (this.targetId === null) { const id = cycleTarget(this.player.pos, this.cam.yaw, this.views, null); if (id !== null) this.setTarget(id); } if (this.targetId !== null) this.net.send({ c: 'attack', on: true }); return;
      case 'Enter': document.getElementById('chat-input')?.focus(); return;
    }
  }

  async dispose() {
    if (this.disposed) return; this.disposed = true; cancelAnimationFrame(this.raf); this.test?.cancel(); this.test = null; this.unsub.forEach((f) => f()); await this.net.dispose();
    this.input?.dispose(); this.overlay?.dispose(); this.views?.dispose(); this.props?.dispose(); this.wilds?.dispose(); this.delve.dispose(); this.homeland.leave(); this.fx?.clear(); this.renderer?.dispose(); this.physics?.dispose(); audio.setScene('title', null); audio.setWater(0);
    Object.assign(bridge, { testGraphics: () => {}, send: () => {}, useAbility: () => {}, dodge: () => {}, usePower: () => {}, usePotion: () => {}, interact: () => {} });
  }
}
