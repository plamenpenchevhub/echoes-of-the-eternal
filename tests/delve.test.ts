import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABILITIES, BARGAIN_IDS, BLESSING_IDS, CLASS_ABILITIES, CLASS_IDS, createCharacter, DEEP_SPELLS, DELVE_BOSSES, delveRoom, dist2, doorPlaces, GameSim, heightAt, inDelve, ITEMS, lineBlocked, MARK_IDS, onFloor, RELICS, sanitizeSave, squares, STAIR, standable, TROPHIES, worldLayout,
  type AbilityId, type BargainId, type BlessingId, type ClassId, type Command, type Enemy, type EnemyType, type RoomKind, type SimEvent,
} from '../shared/src/index';
import { Delver } from './delveBot';

type Ev<K extends SimEvent['e']> = Extract<SimEvent, { e: K }>;
class Deep {
  sim: GameSim; events: SimEvent[] = [];
  constructor(public cls: ClassId = 'templar', seed = 5, level = 8) {
    this.sim = new GameSim(seed); const save = createCharacter('me', 'Tester', cls, { skin: 0, hair: 0, hairStyle: 0 }); save.level = level; save.spells = [...CLASS_ABILITIES[cls], ...DEEP_SPELLS[cls]].filter((a) => a.unlock <= level).map((a) => a.id);
    this.sim.addPlayer(save); this.at(STAIR.out.x, STAIR.out.z); this.full();
  }
  get p() { return this.sim.players.get('me')!; }
  get run() { return this.p.run!; }
  get view() { return this.sim.self('me')!.run!; }
  get foes() { return [...this.sim.enemies.values()].filter((e) => e.group === 'delve:me' && e.state !== 'dead'); }
  full() { this.p.save.hp = this.p.stats.maxHp; this.p.save.mp = this.p.stats.maxMp; }
  at(x: number, z: number) { Object.assign(this.p, { x, z, y: heightAt(x, z) }); return this; }
  do(cmd: Command) { this.sim.handle('me', cmd); this.drain(); return this; }
  drain() { for (const o of this.sim.drain()) this.events.push(o.ev); }
  step(seconds: number, each?: () => void) { for (let i = 0; i < seconds * 30; i++) { each?.(); this.sim.step(1 / 30); this.drain(); } return this; }
  of<K extends SimEvent['e']>(k: K) { return this.events.filter((e): e is Ev<K> => e.e === k); }
  enter() { this.at(STAIR.out.x, STAIR.out.z).do({ c: 'delve', do: 'enter' }); assert.ok(this.run, 'the run should have begun'); return this; }
  /** Walks through a door, after taking whatever has to be taken first. */
  door(i: number) { while (this.run.offers.length) this.toHeart().do({ c: 'delve', do: 'choose', pick: this.run.offers[0].of === 'blessing' ? 0 : null }); const d = doorPlaces(this.run.room, this.run.doors.length)[i]; return this.at(d.x + Math.sin(d.yaw), d.z + Math.cos(d.yaw)).do({ c: 'interact', kind: 'door', id: String(i) }); }
  toHeart() { return this.at(this.run.room.heart.x, this.run.room.heart.z); }
  /** Defeats everything until the doors open. */
  slay() { for (let i = 0; i < 4000 && this.run?.fighting; i++) { this.full(); for (const e of this.foes) { e.tagged.add('me'); this.sim.killEnemy(e); } this.sim.step(1 / 30); this.drain(); } assert.ok(!this.run.fighting, 'the room should be clear'); return this; }
  /** Goes on until a room of this kind. */
  reach(kind: RoomKind, tries = 60) { for (let i = 0; i < tries; i++) { if (this.run.kind === kind && this.run.n) return this; if (this.run.fighting) this.slay(); const at = this.run.doors.findIndex((d) => d.kind === kind); this.door(at >= 0 ? at : this.run.doors.length - 1); } return assert.fail(`never reached a ${kind} room`); }
  /** An empty room with nothing going on but the fight itself. */
  arena() { this.enter().reach('fight'); for (const e of this.foes) this.sim.enemies.delete(e.id); Object.assign(this.run, { mode: 'hold', until: Infinity, nextSpawn: Infinity, waves: [], marked: null }); this.toHeart(); return this; }
  /** Ends the arena as if it had been won. */
  slayRoom() { this.run.until = 0; this.step(0.1); assert.ok(!this.run.fighting); this.run.offers = []; this.full(); return this; }
  foe(type: EnemyType, dx = 0, dz = -3) { const { x, z } = this.run.room.heart, e = this.sim.summon(type, x + dx, z + dz, 8, 'me', 'delve:me'); e.hp = e.maxHp = 1e6; e.nextAttack = Infinity; e.yaw = Math.atan2(this.p.x - e.x, this.p.z - e.z); return e; }
  use(id: AbilityId, e: Enemy | null) { this.p.gcdUntil = 0; delete this.p.cooldowns[id]; this.p.save.mp = this.p.stats.maxMp; const before = e?.hp ?? 0; this.do({ c: 'ability', id, target: e?.id ?? null }).step(ABILITIES[id].castTime + 0.8, () => { this.p.autoAttack = false; }); return before - (e?.hp ?? 0); }
  close() { if (this.p.run) this.sim.removePlayer('me'); }
}

test('every room can be walked from end to end', () => {
  const shapes = new Set<string>(), kinds: RoomKind[] = ['fight', 'elite', 'boss', 'rest', 'shrine', 'threshold'];
  for (let seed = 0; seed < 250; seed++) for (const kind of kinds) {
    const r = delveRoom(seed * 7919, seed % 23, kind, seed % 3), again = delveRoom(seed * 7919, seed % 23, kind, seed % 3); assert.equal(r, again);
    assert.equal(r.doors.length, 3); assert.ok(standable(r, r.start.x, r.start.z) && standable(r, r.heart.x, r.heart.z));
    for (const d of r.doors) assert.ok(standable(r, d.x + Math.sin(d.yaw) * 1.6, d.z + Math.cos(d.yaw) * 1.6), `a door in room ${seed} ${kind} is blocked`);
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(dist2(r.doors[i].x, r.doors[i].z, r.doors[j].x, r.doors[j].z) >= 6);
    assert.ok([...squares(r)].length > (kind === 'fight' ? 120 : 60)); for (const s of squares(r)) assert.ok(inDelve(s.x) && onFloor(r, s.x, s.z));
    if (kind === 'fight') shapes.add(r.floors.map((f) => `${f.x},${f.z}`).join());
  }
  assert.ok(shapes.size > 200, `only ${shapes.size} different floor plans`);
});

test('two runs are not alike, and going down changes nothing above', () => {
  const plans = new Set<string>(), first = new Set<string>();
  for (let seed = 1; seed <= 12; seed++) {
    const d = new Deep('reaver', seed), above = d.sim.enemies.size; d.enter(); first.add(d.run.bosses[0]); const seen: string[] = [];
    for (let i = 0; i < 5; i++) { d.door(0); seen.push(`${d.run.kind}:${d.run.mode}:${d.foes.map((e) => e.type)}`); if (d.run.fighting) d.slay(); }
    plans.add(seen.join('|')); d.do({ c: 'delve', do: 'leave' }); assert.equal(d.p.run, null); assert.equal(d.sim.enemies.size, above); assert.ok(!inDelve(d.p.x));
  }
  assert.equal(plans.size, 12); assert.ok(first.size >= 3, 'the first boss should change from run to run');
});

test('a floor leads through its doors to a boss, and then up or down', () => {
  const d = new Deep('arcanist', 3).enter(); let rooms = 0;
  while (d.run.kind !== 'boss') { d.door(0); rooms++; assert.ok(rooms < 8); const kind: string = d.run.kind; if (kind !== 'boss' && d.run.fighting) d.slay(); }
  assert.equal(rooms, 5); const boss = d.foes[0]; assert.ok(DELVE_BOSSES.includes(boss.type as never)); assert.equal(d.foes.length, 1); d.slay();
  assert.deepEqual(d.run.doors.map((v) => v.kind), ['out', 'threshold']); assert.ok(d.run.haul.items.some((i) => i.id === TROPHIES[boss.type as 'mason'])); assert.ok(d.run.haul.runes > 0 && d.run.haul.gold > 0);
  d.door(1); assert.equal(d.run.floor, 2); assert.equal(d.run.offers[0].of, 'bargain'); d.toHeart().do({ c: 'delve', do: 'choose', pick: 1 }); assert.equal(d.run.bargains.length, 1);
  d.reach('boss').slay(); const { haul } = d.view, gold = d.p.save.gold, runes = d.p.save.path.runes.length; d.door(0);
  const end = d.of('delve').at(-1)! as Extract<Ev<'delve'>, { what: 'end' }>; assert.equal(end.end.how, 'out'); assert.ok(end.end.record);
  assert.equal(d.p.save.gold, gold + haul.gold + end.end.extra); assert.equal(d.p.save.path.runes.length, runes + haul.runes); for (const i of haul.items) assert.ok(d.p.save.bag.some((s) => s?.id === i.id));
  assert.equal(d.p.save.delve.best, end.end.cleared); assert.equal(d.p.save.delve.cinders, haul.cinders); assert.equal(d.p.save.delve.bosses.length, 2);
});

test('falling keeps half, and so does leaving the game', () => {
  const d = new Deep('ranger', 9).enter().reach('fight').slay(); Object.assign(d.run.haul, { gold: 101, runes: 3, cinders: 9, items: [{ id: 'quiet_band', qty: 1 }, { id: 'cellar_boots', qty: 1 }] });
  const saved = sanitizeSave(JSON.parse(JSON.stringify(d.sim.exportSave('me'))))!; assert.equal(saved.gold, d.p.save.gold + 50); assert.equal(saved.delve.cinders, 9); assert.ok(!inDelve(saved.pos.x)); assert.ok(d.run, 'saving does not end the run'); assert.equal(d.p.save.delve.cinders, 0);
  assert.deepEqual(d.sim.exportSave('me')!.path.runes, saved.path.runes, 'saving again gives the same');
  const gold = d.p.save.gold, runes = d.p.save.path.runes.length; d.p.save.hp = 0; d.sim.killPlayer(d.p); d.do({ c: 'respawn' });
  assert.equal(d.p.run, null); assert.equal(d.p.dead, false); assert.ok(d.p.save.hp > 0); assert.equal(d.p.save.gold, gold + 50); assert.equal(d.p.save.path.runes.length, runes + 2); assert.ok(d.p.save.bag.some((s) => s?.id === 'quiet_band')); assert.ok(!d.p.save.bag.some((s) => s?.id === 'cellar_boots'));
  // Whoever closes the game on the way down is found at the stair, alive.
  d.enter().reach('fight'); d.p.save.hp = 0; d.sim.killPlayer(d.p); const left = d.sim.removePlayer('me')!; assert.ok(left.hp > 0); assert.equal(d.foes.length, 0); d.sim.addPlayer(left); assert.ok(dist2(d.p.x, d.p.z, STAIR.out.x, STAIR.out.z) < 1);
});

test('a full bag and a full set of runes are paid for', () => {
  const d = new Deep().enter(); d.p.save.bag = d.p.save.bag.map(() => ({ id: 'leather_armor', qty: 1 })); d.run.haul.items.push({ id: 'quiet_band', qty: 1 }); d.run.haul.runes = 60; d.reach('boss').slay(); const n = d.p.save.gold; d.door(0);
  assert.ok(d.p.save.gold > n + 60 * 40 * 0.3); assert.equal(new Set(d.p.save.path.runes).size, d.p.save.path.runes.length);
});

test('the shield of a warden has a back and a pause', () => {
  const d = new Deep('templar').arena(), e = d.foe('warden'); const hit = () => { const n = d.use('holy_strike', e); return n; };
  e.yaw = 0; const front = hit(); assert.ok(d.of('block').length); e.yaw = Math.PI; const back = hit(); assert.ok(back > front * 4, `front ${front}, back ${back}`);
  e.yaw = 0; e.openUntil = d.sim.time + 5; assert.ok(hit() > front * 4); e.openUntil = 0; d.sim.ai.stun(e, 3); assert.ok(hit() > front * 4);
  // It bashes, and leaves itself open.
  e.stunUntil = 0; e.nextAttack = 0; e.damage = 1; d.step(4, () => { if (e.openUntil > d.sim.time) e.nextAttack = Infinity; }); assert.ok(e.openUntil > 0); assert.ok(d.of('telegraph').some((t) => t.source === e.id && t.shape === 'cone')); d.close();
});

test('a listener stops what it has just heard', () => {
  const d = new Deep('arcanist').arena(), e = d.foe('listener', 0, -8); d.sim.ai.root(e, 999); const a = d.use('arcane_bolt', e), b = d.use('arcane_bolt', e); assert.ok(b < a * 0.5, `first ${a}, second ${b}`); assert.ok(d.of('telegraph').some((t) => t.source === e.id && t.shape === 'circle'), 'it answers');
  d.use('lightning_strike', e); assert.ok(d.use('arcane_bolt', e) > a * 0.6, 'after something else it no longer expects it'); assert.equal(d.sim.snapshot().enemies.find((v) => v.id === e.id)!.heard, 'arcane_bolt'); d.close();
});

test('a singer heals its friends until somebody stops it', () => {
  const d = new Deep('templar').arena(), e = d.foe('singer', 0, -6), friend = d.foe('skeleton', 3, -6); friend.hp = 3e5; e.nextAttack = 0; d.step(0.3); assert.equal(e.song?.target, friend.id); d.step(2.4); assert.ok(friend.hp > 5e5); assert.ok(d.of('mended').length);
  friend.hp = 3e5; e.nextAttack = 0; d.step(0.5); d.sim.ai.stun(e, 3); d.step(2.5); assert.ok(friend.hp < 3.1e5, 'a stun ends the song'); e.stunUntil = 0; e.nextAttack = 0; d.step(0.5); assert.ok(e.song); e.hp -= e.maxHp * 0.35; d.step(2); assert.ok(friend.hp < 3.1e5, 'enough damage ends the song'); d.close();
});

test('each boss fights in its own way, and all of it can be avoided', () => {
  for (const type of DELVE_BOSSES) {
    const d = new Deep('ranger', 4).arena(), e = d.foe(type, 0, -8); e.nextAttack = 0; const shapes = new Set<string>(); let hurt = 0, total = 0;
    const phase = (f: number) => { e.hp = e.maxHp * f; d.step(14, () => { d.full(); for (const h of d.sim.hazards) { shapes.add(`${h.shape}${h.inner ? 'ring' : ''}`); } }); }; phase(1); phase(0.5); phase(0.2);
    assert.ok(shapes.size >= 2, `${type} uses ${[...shapes]}`); assert.equal(e.summoned, 2); assert.equal(e.phase, 3); assert.ok(d.of('boss').length >= 3); assert.ok(standable(d.run.room, e.x, e.z) || onFloor(d.run.room, e.x, e.z), `${type} left the room`);
    // Every attack leaves somewhere within a few steps where it does not reach.
    d.sim.hazards = []; for (const o of d.foes) if (o !== e) d.sim.enemies.delete(o.id);
    d.step(20, () => { d.full(); const now = d.sim.hazards.filter((h) => h.visible && h.at - d.sim.time < 0.06); if (!now.length) return; total++; const free = [...squares(d.run.room)].some((s) => dist2(s.x, s.z, d.p.x, d.p.z) < 9 && now.every((h) => { const dx = s.x - h.x, dz = s.z - h.z, r = Math.hypot(dx, dz); if (h.shape === 'circle') return r > h.r || r < (h.inner ?? 0); if (h.shape === 'line') { const along = dx * Math.sin(h.yaw) + dz * Math.cos(h.yaw); return along < 0 || along > h.r || Math.abs(dx * Math.cos(h.yaw) - dz * Math.sin(h.yaw)) > h.arc; } return r > h.r; })); if (!free) hurt++; });
    assert.ok(total > 3); assert.equal(hurt, 0, `${type} leaves no way out`); d.close();
  }
});

test('every bargain does what it says', () => {
  const seen = new Set<BargainId>(), check = (id: BargainId, f: (d: Deep) => void) => { const d = new Deep('templar', 21).arena(); d.run.bargains.push(id); f(d); d.close(); seen.add(id); };
  const taken = (d: Deep) => { const e = d.foe('skeleton'); let n = 0; for (let i = 0; i < 40; i++) { d.full(); d.p.save.hp = 1e6; d.p.stats.maxHp = 1e6; const h = d.p.save.hp; d.sim.hazards.push({ id: 9e6 + i, source: e.id, shape: 'circle', x: d.p.x, z: d.p.z, r: 2, yaw: 0, arc: 0, at: d.sim.time, damage: 100, school: 'physical', visible: false }); d.sim.ai.step(0); n += h - d.p.save.hp; } return n; };
  check('glass', (d) => { const w = taken(d); d.run.bargains.length = 0; assert.ok(w > taken(d) * 1.2); });
  check('volatile', (d) => { const e = d.foe('skeleton'); e.tagged.add('me'); d.sim.killEnemy(e); assert.ok(d.sim.hazards.some((h) => h.grim)); d.full(); const hp = d.p.save.hp; d.at(e.x, e.z).step(1.2); assert.ok(d.p.save.hp < hp); });
  check('swift', (d) => { d.run.mode = 'hold'; d.run.nextSpawn = 0; d.step(0.1); assert.equal(d.foes.at(-1)!.haste, 1.25); });
  check('thick', (d) => { d.run.nextSpawn = 0; d.step(0.1); const e = d.foes.at(-1)!, other = d.sim.summon(e.type, e.x, e.z, e.level, null, 'delve:me'); assert.ok(e.maxHp > other.maxHp * 1.35); });
  for (const [id, type] of [['hunted', 'listener'], ['choir', 'singer'], ['phalanx', 'warden']] as const) check(id, (d) => { d.slayRoom(); for (let i = 0; i < 3; i++) { d.door(Math.max(0, d.run.doors.findIndex((v) => v.kind !== 'shrine' && v.kind !== 'rest'))); if (d.run.kind === 'boss') return; const types = [...d.foes.map((e) => e.type), ...d.run.waves.flat()]; assert.ok(types.includes(type), `${id}: ${types}`); d.slay(); } });
  check('restless', (d) => { d.foe('singer', 0, -7).nextAttack = Infinity; d.at(d.p.x, d.p.z).step(2.4); assert.ok(d.of('telegraph').length > 0); });
  check('dry', (d) => { d.run.reward = 'gold'; d.p.save.hp = 10; d.run.until = 0; d.step(0.1); assert.ok(!d.run.fighting); assert.ok(d.p.save.hp <= 10 + 1); });
  check('rise', (d) => { let up = 0; for (let i = 0; i < 40; i++) { const e = d.foe('skeleton'); d.sim.killEnemy(e); } up = d.run.rises.length; assert.ok(up > 4 && up < 26, `${up}`); d.step(2); assert.equal(d.foes.length, up); for (const e of d.foes) { assert.ok(e.risen); d.sim.killEnemy(e); } assert.equal(d.run.rises.length, 0); });
  check('crowded', (d) => { const xp = () => { d.events = []; const e = d.foe('skeleton'); e.tagged.add('me'); d.sim.killEnemy(e); d.drain(); return d.of('xp')[0].amount; }, more = xp(); d.run.bargains.length = 0; assert.ok(more > xp() * 1.6); });
  check('toll', (d) => { d.slayRoom(); d.full(); const hp = d.p.save.hp; d.door(0); assert.ok(d.p.save.hp < hp * 0.95); });
  assert.deepEqual([...seen].sort(), [...BARGAIN_IDS].sort());
});

test('every blessing does what it says', () => {
  const seen = new Set<BlessingId>(), check = (id: BlessingId, f: (d: Deep, on: () => void) => void, cls: ClassId = 'templar') => { const d = new Deep(cls, 22).arena(); f(d, () => d.run.blessings.set(id, 1)); d.close(); seen.add(id); };
  const mean = (d: Deep, e: Enemy, before: () => void = () => {}) => { let n = 0; for (let i = 0; i < 30; i++) { before(); n += d.use('holy_strike', e); } return n; };
  const stronger = (id: BlessingId, k: number, before: (d: Deep, e: Enemy) => void = () => {}) => check(id, (d, on) => { const e = d.foe('skeleton'); const plain = mean(d, e, () => before(d, e)); on(); const now = mean(d, e, () => before(d, e)); assert.ok(now > plain * k, `${id}: ${plain} then ${now}`); });
  stronger('edge', 1.06); stronger('corner', 1.2, (d) => { d.p.save.hp = d.p.stats.maxHp * 0.3; }); stronger('opener', 1.35, (_, e) => { e.hp = e.maxHp; }); stronger('company', 1.02); stronger('behind', 1.2, (_, e) => { e.yaw = Math.PI; }); stronger('cruel', 1.12, (d, e) => d.sim.ai.slow(e, 0.3, 4));
  check('skin', (d, on) => { const hit = () => { const e = d.foe('skeleton'); let n = 0; for (let i = 0; i < 60; i++) { d.p.stats.maxHp = 1e6; d.p.save.hp = 1e6; d.sim.hazards.push({ id: 8e6 + i, source: e.id, shape: 'circle', x: d.p.x, z: d.p.z, r: 2, yaw: 0, arc: 0, at: d.sim.time, damage: 100, school: 'physical', visible: false }); d.sim.ai.step(0); n += 1e6 - d.p.save.hp; } return n; }; const a = hit(); on(); assert.ok(hit() < a * 0.95); });
  check('habit', (d, on) => { on(); const e = d.foe('skeleton', 0, -5); const turns = (l: AbilityId[]) => { let n = 0; for (let i = 0; i < 30; i++) for (const id of l) { const w = d.use(id, e); if (id === 'arcane_bolt') n += w; } return n; }; const same = turns(['arcane_bolt']), mixed = turns(['arcane_bolt', 'lightning_strike']); assert.ok(mixed > same * 1.12, `${same} ${mixed}`); }, 'arcanist');
  const felled = (d: Deep) => { const e = d.foe('skeleton'); e.tagged.add('me'); d.sim.killEnemy(e); d.drain(); };
  check('thirst', (d, on) => { on(); d.p.save.hp = 20; felled(d); assert.ok(d.p.save.hp > 20 + d.p.stats.maxHp * 0.03); }); check('well', (d, on) => { on(); d.p.save.mp = 0; felled(d); assert.ok(d.p.save.mp > 0); });
  check('echo', (d, on) => { on(); const o = d.foe('skeleton', 1.5, -3), hp = o.hp; felled(d); assert.ok(o.hp < hp); }); check('rimestep', (d, on) => { on(); const e = d.foe('skeleton'), hp = e.hp; d.do({ c: 'dodge' }); assert.ok(e.hp < hp && e.slowUntil > d.sim.time); });
  check('forked', (d, on) => { on(); d.p.stats.crit = 1; const a = d.foe('skeleton'), b = d.foe('skeleton', 3, -4), hp = b.hp; d.use('holy_strike', a); assert.ok(b.hp < hp); });
  check('candle', (d) => { d.slayRoom(); d.run.offers = [{ of: 'blessing', ids: ['candle'] }]; d.toHeart().do({ c: 'delve', do: 'choose', pick: 0 }); assert.equal(d.run.candles, 1); d.run.fighting = true; d.run.until = Infinity; const e = d.foe('skeleton'); e.damage = 1e6; e.nextAttack = 0; for (let i = 0; i < 400 && d.run.candles; i++) d.step(1 / 30); assert.equal(d.run.candles, 0); assert.equal(d.p.dead, false); });
  check('lanternward', (d, on) => { d.slayRoom(); on(); d.door(0); assert.ok(d.p.absorb > 0); }); check('magpie', (d, on) => { on(); d.run.until = 0; d.step(0.1); assert.ok(d.run.haul.cinders >= 3); }); check('swiftness', (d, on) => { const v = d.sim.self('me')!.speed; on(); assert.ok(d.sim.self('me')!.speed > v * 1.1); });
  check('marrow', (d, on) => { on(); d.p.save.hp = 10; d.run.until = 0; d.step(0.1); assert.ok(d.p.save.hp > d.p.stats.maxHp * 0.18); });
  assert.deepEqual([...seen].sort(), [...BLESSING_IDS].sort());
});

test('potions run out, wounds stay open, and marks help', () => {
  const d = new Deep().at(STAIR.out.x, STAIR.out.z); d.p.save.delve.cinders = 1000; for (const id of MARK_IDS) d.do({ c: 'delve', do: 'mark', id }); for (const id of MARK_IDS) assert.equal(d.p.save.delve.marks[id], 1); assert.ok(d.p.save.delve.cinders < 1000);
  d.enter(); assert.equal(d.run.sips, 4); assert.equal(d.run.offers[0].of, 'blessing'); assert.equal(d.run.offers[0].ids.length, 4); assert.ok(d.run.keep > 0.59); d.toHeart().do({ c: 'delve', do: 'choose', pick: 2 }); assert.equal(d.run.doors.length, 3);
  d.p.save.bag[0] = { id: 'health_potion', qty: 20 }; for (let i = 0; i < 6; i++) { d.p.save.hp = 5; delete d.p.cooldowns.potion; d.do({ c: 'use', index: 0 }); } assert.equal(d.run.sips, 0); assert.equal(d.p.save.bag[0]!.qty, 16); assert.ok(d.p.save.hp <= 5); d.step(12); assert.ok(d.p.save.hp <= 6); d.close();
});

test('nobody cheats the stair', () => {
  const young = new Deep('templar', 1, 2).do({ c: 'delve', do: 'enter' }); assert.equal(young.p.run, null); const far = new Deep().at(0, 0).do({ c: 'delve', do: 'enter' }); assert.equal(far.p.run, null);
  const d = new Deep(); d.p.save.delve.cinders = 14; d.do({ c: 'delve', do: 'mark', id: 'wick' }).do({ c: 'delve', do: 'mark', id: 'toString' as never }); assert.deepEqual(d.p.save.delve.marks, {}); assert.equal(d.p.save.delve.cinders, 14);
  d.do({ c: 'move', x: 1000, y: -3, z: 0, yaw: 0, g: true }); assert.ok(!inDelve(d.p.x)); d.enter(); const { room } = d.run, out = room.walls[0];
  d.do({ c: 'move', x: out.x - out.nx * 2, y: -3, z: out.z - out.nz * 2, yaw: 0, g: true }); assert.ok(onFloor(room, d.p.x, d.p.z)); d.do({ c: 'delve', do: 'choose', pick: 0 }); assert.equal(d.run.blessings.size, 0);
  d.reach('fight'); const n = d.run.n; d.door(0); assert.equal(d.run.n, n, 'the doors are shut during a fight'); d.at(room.start.x, room.start.z); d.do({ c: 'interact', kind: 'door', id: '-1' }).do({ c: 'interact', kind: 'door', id: 'x' }).do({ c: 'delve', do: 'choose', pick: 99 }); assert.equal(d.run.n, n); d.close();
});

test('old characters load, and odd values are repaired', () => {
  const save = createCharacter('old', 'Veteran', 'reaver', { skin: 0, hair: 0, hairStyle: 0 }) as Partial<ReturnType<typeof createCharacter>>; delete save.delve; const back = sanitizeSave(JSON.parse(JSON.stringify(save)))!; assert.deepEqual(back.delve, { best: 0, runs: 0, bosses: [], cinders: 0, marks: {} });
  const odd = sanitizeSave({ ...back, delve: { best: -4, runs: 'x', cinders: 1e99, bosses: ['mason', 'nobody'], marks: { rope: 99, nothing: 1 } } })!; assert.deepEqual(odd.delve, { best: 0, runs: 0, cinders: 1e6, bosses: ['mason'], marks: { rope: 3 } });
  for (const id of [...RELICS, ...Object.values(TROPHIES)]) assert.ok(ITEMS[id]?.slot && !ITEMS[id].cls, id);
});

test('the stair stands free, and nothing waits beside it', () => {
  const { colliders, structures, trees } = worldLayout(); assert.ok(!structures.some((s) => dist2(s.x, s.z, STAIR.x, STAIR.z) < Math.max(s.w, s.d) / 2 + 2.5)); assert.ok(!trees.some((t) => dist2(t.x, t.z, STAIR.x, STAIR.z) < 3)); assert.ok(!colliders.some((c) => c.k === 'cyl' && dist2(c.x, c.z, STAIR.out.x, STAIR.out.z) < c.r + 0.8));
  assert.ok(!lineBlocked(-6, heightAt(-6, -52), -52, STAIR.out.x, heightAt(STAIR.out.x, STAIR.out.z), STAIR.out.z)); assert.ok(Math.abs(heightAt(STAIR.x, STAIR.z) - heightAt(STAIR.out.x, STAIR.out.z)) < 1.2);
  const sim = new GameSim(1); for (const e of sim.enemies.values()) assert.ok(dist2(e.x, e.z, STAIR.out.x, STAIR.out.z) > sim.def(e).aggro + 3, `${e.type} is too close`);
});

test('two runs at once do not touch each other', () => {
  const a = new Deep('ranger', 2).enter(), b = new Deep('templar', 3).enter(); assert.notEqual(a.run.slot, b.run.slot); assert.ok(Math.abs(a.p.x - b.p.x) > 100); const slot = a.run.slot; a.close(); const c = new Deep('reaver', 4).enter(); assert.equal(c.run.slot, slot); b.close(); c.close();
});
void CLASS_IDS;

test('players of every class get through rooms of every kind, and nobody is ever stuck', () => {
  for (const [i, cls] of (['templar', 'arcanist', 'ranger', 'reaver'] as const).entries()) for (const bargains of [false, true]) { const r = new Delver(cls, 21 + i, 7).descend(1, bargains); assert.ok(r.cleared >= 3, `${cls} only cleared ${r.cleared}: ${r.log.join(', ')}`); }
});
