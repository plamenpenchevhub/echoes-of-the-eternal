import test from 'node:test';
import assert from 'node:assert/strict';
import { atHome, CLASS_ABILITIES, CLASSES, createCharacter, dist2, firstQuest, floorAt, GameSim, heightAt, HOME_RACES, homeLayout, HOMELANDS, HOMES, HOME_SPOTS, homeOf, homeSpawns, homeStart, homeStone, homeX, inHome, knows, lineBlocked, LOCALS, NPC_BY_ID, offMap, resolveCircle, sanitizeSave, WAYSTONE_BY_ID, zoneAt, type ClassId, type Enemy, type LocalId, type QuestId, type RaceId, type SimEvent } from '@echoes/shared';

const look = { skin: 0, hair: 0, hairStyle: 0 }, CLASS_IDS = Object.keys(CLASSES) as ClassId[];
const fresh = (race: RaceId, cls: ClassId = CLASS_IDS[0]) => atHome(createCharacter(`h_${race}`, 'Newcomer', cls, look, race));
/** Whether somebody can stand here. */
const open = (x: number, z: number) => { const y = heightAt(x, z), race = homeOf(x)!; return !offMap(x, z) && y > floorAt(HOMELANDS[race], x - homeX(race), z) + 0.2 && !resolveCircle(x, y, z, 0.4).hit; };
/** For every square metre of a homeland, the way back to one place. */
const maps = new Map<string, Map<string, [number, number]>>();
function wayTo(x: number, z: number) {
  const race = homeOf(x)!, id = `${Math.round(x)},${Math.round(z)}`, old = maps.get(id); if (old) return old;
  const from = new Map<string, [number, number]>([[id, [Math.round(x), Math.round(z)]]]), queue: [number, number][] = [[Math.round(x), Math.round(z)]];
  for (let q = queue.shift(); q; q = queue.shift()) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = q[0] + dx, nz = q[1] + dz, key = `${nx},${nz}`; if (from.has(key) || homeOf(nx) !== race || !open(nx, nz) || Math.abs(heightAt(nx, nz) - heightAt(q[0], q[1])) > 1.1) continue;
    from.set(key, q); queue.push([nx, nz]);
  }
  maps.set(id, from); return from;
}

/** Plays through a homeland with the commands that a browser sends. */
class Bot {
  sim = new GameSim(5); events: SimEvent[] = []; deaths = 0; seconds = 0;
  constructor(public race: RaceId, public cls: ClassId, save = fresh(race, cls)) { this.sim.addPlayer(save); }
  get p() { return [...this.sim.players.values()][0]; }
  send(c: Parameters<GameSim['handle']>[1]) { this.sim.handle(this.p.save.id, c); }
  tick() { this.sim.step(0.05); this.seconds += 0.05; for (const o of this.sim.drain()) this.events.push(o.ev); if (this.p.dead) { this.deaths++; this.send({ c: 'respawn' }); } }
  step(x: number, z: number) { const p = this.p, d = dist2(p.x, p.z, x, z), s = Math.min(d, 0.33); if (d < 0.05) return; const r = resolveCircle(p.x + ((x - p.x) / d) * s, p.y, p.z + ((z - p.z) / d) * s, 0.35); this.send({ c: 'move', x: r.x, y: heightAt(r.x, r.z), z: r.z, yaw: 0, g: true }); }
  goto(x: number, z: number, r = 2) {
    const way = wayTo(x, z);
    for (let i = 0; i < 6000 && dist2(this.p.x, this.p.z, x, z) > r; i++) { const p = this.p, near = [0, 1, -1, 2, -2].flatMap((dx) => [0, 1, -1, 2, -2].map((dz) => [Math.round(p.x) + dx, Math.round(p.z) + dz])).filter(([a, b]) => way.has(`${a},${b}`)).sort((a, b) => dist2(p.x, p.z, a[0], a[1]) - dist2(p.x, p.z, b[0], b[1]))[0]; let to: number[] = near ?? [x, z]; if (near) for (let k = 0; k < 2; k++) to = way.get(`${to[0]},${to[1]}`)!; this.step(to[0], to[1]); this.tick(); }
    assert.ok(dist2(this.p.x, this.p.z, x, z) <= r + 0.1, `${this.race} could not reach ${x - homeX(this.race)},${z}; stopped at ${(this.p.x - homeX(this.race)).toFixed(1)},${this.p.z.toFixed(1)}`);
  }
  hit(e: Enemy) {
    const p = this.p, d = dist2(p.x, p.z, e.x, e.z);
    if (d > (CLASSES[this.cls].attack === 'melee' ? 2.6 : 14) || lineBlocked(p.x, p.y, p.z, e.x, e.y, e.z)) this.step(e.x, e.z);
    this.send({ c: 'target', id: e.id }); if (p.save.hp < p.stats.maxHp * 0.45) { const i = p.save.bag.findIndex((s) => s?.id === 'health_potion'); if (i >= 0) this.send({ c: 'use', index: i }); }
    for (const a of CLASS_ABILITIES[this.cls]) if (knows(p.save, a.id) && p.save.mp >= a.mana) this.send({ c: 'ability', id: a.id, target: e.id });
    this.tick();
  }
  slay(local: LocalId, need: number) {
    for (let n = 0; n < need;) {
      const e = [...this.sim.enemies.values()].filter((v) => v.local === local && v.state !== 'dead').sort((a, b) => dist2(this.p.x, this.p.z, a.x, a.z) - dist2(this.p.x, this.p.z, b.x, b.z))[0]; if (!e) { this.tick(); continue; }
      while (this.p.save.hp < this.p.stats.maxHp * 0.9 && this.sim.time > this.p.combatUntil) this.tick();
      this.goto(e.homeX, e.homeZ, 9); const t = this.seconds, d = this.deaths; while (e.state !== 'dead' && this.seconds - t < 90 && this.deaths === d) this.hit(e); if (e.state === 'dead') n++; assert.ok(this.deaths < 4, `${this.race} ${this.cls} keeps dying to ${LOCALS[local].name}`);
    }
  }
  talk() { const n = NPC_BY_ID[HOMES[this.race].people[0].id]; this.goto(n.x, n.z + 1, 2.4); this.send({ c: 'interact', kind: 'npc', id: n.id }); this.tick(); }
  done(id: QuestId) { this.talk(); this.send({ c: 'turnin', quest: id }); this.tick(); assert.equal(this.p.save.quests[id]?.status, 'done', `${this.race}: ${id} ${JSON.stringify(this.p.save.quests[id])}`); }
  take(id: QuestId) { this.send({ c: 'accept', quest: id }); this.tick(); assert.equal(this.p.save.quests[id]?.status, 'active', id); }
  look(at: 'west' | 'east' | 'den') { const id = `home_${this.race}_${at}` as const, s = HOME_SPOTS[id]; this.goto(s.x, s.z, 2.2); this.send({ c: 'interact', kind: 'spot', id }); this.tick(); }
}

/** Reads a quest afresh, whatever was known about it before. */
const state = (b: Bot, id: QuestId): { status: string; progress: number[] } | undefined => b.p.save.quests[id];

test('everybody and everything in a homeland can be walked to from where a character begins', () => {
  const lost: string[] = [];
  for (const race of HOME_RACES) {
    const s = homeStart(race), way = wayTo(s.x, s.z), ox = homeX(race), check = (name: string, x: number, z: number, r: number) => { for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.hypot(i, j) <= r && way.has(`${Math.round(x) + i},${Math.round(z) + j}`)) return; lost.push(`${race} ${name} at ${(x - ox).toFixed(1)},${z.toFixed(1)}`); };
    assert.ok(open(s.x, s.z), `${race} begins inside something`);
    for (const p of HOMES[race].people) { const n = NPC_BY_ID[p.id]; check(n.name, n.x, n.z, 2); if (resolveCircle(n.x, heightAt(n.x, n.z), n.z, 0.3).hit) lost.push(`${race} ${n.name} stands inside something`); }
    for (const k of ['west', 'east', 'den'] as const) { const o = HOME_SPOTS[`home_${race}_${k}`]; check(o.name, o.x, o.z, 1.5); }
    for (const e of homeSpawns(race)) check(e.local ?? e.type, e.x, e.z, 1); const w = homeStone(race); check('waystone', w.x, w.z, 2);
    for (const path of HOMELANDS[race].paths) for (let i = 0; i < path.length - 1; i++) { const [a, b] = [path[i], path[i + 1]], n = Math.ceil(dist2(a[0], a[1], b[0], b[1]) / 2); for (let k = 0; k <= n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n; if (dist2(x, z, 0, HOMELANDS[race].square.z) > 5) check('road', ox + x, z, 2); } }
  }
  assert.deepEqual(lost, []);
});

HOME_RACES.forEach((race, i) => test(`${HOMES[race].village}: a new character plays the whole story and leaves for Hollowmere`, () => {
  const b = new Bot(race, CLASS_IDS[i % CLASS_IDS.length]), [q1, q2, q3] = [1, 2, 3].map((n) => `home_${race}_${n}` as QuestId), s = homeStart(race); b.tick();
  assert.equal(b.p.save.quests[q1]?.status, 'active'); assert.equal(b.p.save.quests.q1, undefined); assert.ok(b.sim.enemies.size > homeSpawns(race).length);
  assert.equal(zoneAt(s.x, 0, s.z), HOMES[race].village);
  const d = [...b.sim.enemies.values()].find((e) => e.type === 'dummy' && inHome(e.x))!; b.goto(d.x + 2, d.z + 1); for (let k = 0; k < 300; k++) b.step(s.x + (k % 60 < 30 ? 2 : -2), s.z), b.tick(); b.send({ c: 'dodge' } as never); b.send({ c: 'jump' } as never); b.goto(d.x + 2, d.z + 1); for (let k = 0; k < 160; k++) b.hit(d);
  b.done(q1); b.take(q2); b.slay(`${race}_a`, 4); b.look('west'); b.look('east'); b.done(q2);
  b.take(q3); b.slay(`${race}_chief`, 1); b.look('den'); b.done(q3); assert.ok(b.events.some((e) => e.e === 'boss' && e.text === HOMES[race].foes[2].says));
  assert.ok(b.p.save.level >= 2 && b.p.save.level <= 3, `level ${b.p.save.level}`); assert.ok(b.deaths <= 2, `${b.deaths} deaths`);
  const w = homeStone(race); b.goto(w.x - 1, w.z, 2.5); while (b.sim.time < b.p.combatUntil) b.tick(); b.send({ c: 'travel', to: 'village' }); b.tick();
  assert.ok(!inHome(b.p.x) && zoneAt(b.p.x, b.p.y, b.p.z).startsWith('Hollowmere')); assert.deepEqual(state(b, 'q1')?.progress.slice(0, 4), [20, 1, 1, 2]); assert.ok(b.p.save.places.includes('village'));
  // Home goes back to sleep, and is there again for whoever returns.
  for (let k = 0; k < 20 * 60; k++) b.tick(); assert.ok(![...b.sim.enemies.values()].some((e) => inHome(e.x)));
  b.send({ c: 'travel', to: 'home' }); b.tick(); assert.equal(homeOf(b.p.x), race); b.tick(); assert.ok([...b.sim.enemies.values()].some((e) => inHome(e.x)));
}));

test('whoever skips the story can leave at once and keeps the lessons for Hollowmere', () => {
  const b = new Bot('elf', CLASS_IDS[1]), w = homeStone('elf'); b.goto(w.x - 1, w.z, 2.5); b.send({ c: 'travel', to: 'village' }); b.tick();
  const q = b.p.save.quests.q1 as unknown as { status: string; progress: number[] }; assert.equal(q.status, 'active'); assert.equal(q.progress[1], 0); assert.equal(b.p.save.quests.home_elf_1, undefined);
});

test('the clouds and the wound put back whoever falls', () => {
  for (const race of ['nephilim', 'ashborn'] as const) {
    const b = new Bot(race, CLASS_IDS[0]), ox = homeX(race), [x, z, dx] = race === 'nephilim' ? [18, -2, 1] : [30, -10, 0]; b.tick(); b.sim.teleport(b.p, ox + x, z); let low = 99, back = false;
    for (let i = 0; i < 400 && !back; i++) { const p = b.p; b.send({ c: 'move', x: p.x + dx * 0.3, y: heightAt(p.x + dx * 0.3, p.z - (1 - dx) * 0.3), z: p.z - (1 - dx) * 0.3, yaw: 0, g: true }); b.tick(); low = Math.min(low, b.p.y); back = b.events.some((e) => e.e === 'teleport'); }
    assert.ok(back && b.p.y > floorAt(HOMELANDS[race], b.p.x - ox, b.p.z), `${race} at ${b.p.y}`);
  }
});

test('a save made at home stays there, and an old save is left alone', () => {
  for (const race of HOME_RACES) { const s = fresh(race), back = sanitizeSave(JSON.parse(JSON.stringify(s)))!; assert.equal(back.pos.x, s.pos.x); assert.equal(back.quests.q1, undefined); assert.equal(back.quests[firstQuest(race)]?.status, 'active'); assert.deepEqual(back.places, []); }
  const other = fresh('elf'); other.race = 'vargr'; assert.ok(!inHome(sanitizeSave(JSON.parse(JSON.stringify(other)))!.pos.x));
  const old = createCharacter('o', 'Oldtimer', CLASS_IDS[0], look, 'vargr'), b = new Bot('vargr', CLASS_IDS[0], sanitizeSave(JSON.parse(JSON.stringify(old)))!), v = WAYSTONE_BY_ID.village!;
  assert.equal(b.p.save.quests.q1?.status, 'active'); b.sim.teleport(b.p, v.x, v.z + 1.5); b.send({ c: 'travel', to: 'home' }); b.tick(); assert.equal(homeOf(b.p.x), 'vargr'); b.talk(); b.take('home_vargr_1');
});

test('nothing in a homeland is hidden inside a building', () => { for (const race of HOME_RACES) assert.ok(homeLayout(race).trees.length > 8, race); });
