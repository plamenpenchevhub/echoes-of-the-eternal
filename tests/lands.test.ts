import test from 'node:test';
import assert from 'node:assert/strict';
import { CHESTS, CLASS_ABILITIES, CLASSES, createCharacter, dist2, FAR, FAR_CHEST_LIST, FAR_IDS, FAR_LOCALS, FAR_MEMORIES, FAR_NPCS, FAR_PLACE_LIST, FAR_QUESTS, FAR_SPOTS, farSpawns, farStone, floorAt, GameSim, heightAt, homeOf, homeLayout, HOMELANDS, homeX, insideShape, isFar, ITEMS, knows, lineBlocked, LOCALS, NPC_BY_ID, offMap, QUESTS, resolveCircle, sanitizeSave, SLOTS, SPOTS, WAYSTONE_BY_ID, zoneAt, type ClassId, type Enemy, type FarId, type QuestId, type SimEvent, type SpotId } from '@echoes/shared';

const look = { skin: 0, hair: 0, hairStyle: 0 }, CLASS_IDS = Object.keys(CLASSES) as ClassId[], SPAN = 340;
/** Whether somebody can stand here. */
const open = (x: number, z: number) => { const y = heightAt(x, z), land = homeOf(x)!; return !offMap(x, z) && y > floorAt(HOMELANDS[land], x - homeX(land), z) + 0.2 && !resolveCircle(x, y, z, 0.4).hit; };
/** For every square metre of a land, the way back to one place. */
const ground = new Map<string, Uint8Array>(), maps = new Map<string, Int32Array>();
const cell = (id: FarId, x: number, z: number) => (Math.round(z) + SPAN / 2) * SPAN + Math.round(x - homeX(id)) + SPAN / 2, back = (id: FarId, c: number): [number, number] => [(c % SPAN) - SPAN / 2 + homeX(id), Math.floor(c / SPAN) - SPAN / 2];
function wayTo(id: FarId, x: number, z: number) {
  let free = ground.get(id); if (!free) { free = new Uint8Array(SPAN * SPAN); for (let i = 0; i < free.length; i++) { const [a, b] = back(id, i); if (Math.abs(a - homeX(id)) < 148 && Math.abs(b) < 148 && open(a, b)) free[i] = 1; } ground.set(id, free); }
  const start = cell(id, x, z), key = `${id}${start}`, old = maps.get(key); if (old) return old;
  const from = new Int32Array(SPAN * SPAN).fill(-1), queue = [start]; from[start] = start;
  for (let i = 0; i < queue.length; i++) { const c = queue[i], [a, b] = back(id, c), y = heightAt(a, b); for (const d of [1, -1, SPAN, -SPAN]) { const n = c + d; if (from[n] >= 0 || !free[n]) continue; const [u, v] = back(id, n); if (Math.abs(heightAt(u, v) - y) > 1.1) continue; from[n] = c; queue.push(n); } }
  maps.set(key, from); return from;
}

/** Somebody who has come this far: the level, the spells, and the best that can be bought, found or won in Eldoria. */
function veteran(cls: ClassId, level: number) {
  const s = createCharacter(`far_${cls}`, 'Veteran', cls, look, 'human'); s.level = level; s.spells = CLASS_ABILITIES[cls].filter((a) => a.unlock <= level).map((a) => a.id); for (const id of s.spells) s.ranks[id] = 2;
  const mine = new Set([...Object.values(FAR).flatMap((l) => [...l.gifts, ...l.chests.flatMap((c) => c[5].map((i) => i[0]))]), 'reading_coat', 'dinner_gloves']);
  for (const slot of SLOTS) { const best = Object.values(ITEMS).filter((i) => i.slot === slot && i.rarity !== 'find' && !mine.has(i.id) && (i.level ?? 1) <= Math.min(level, 8) && (!i.cls || i.cls === cls)).sort((a, b) => (b.weapon ?? 0) * 3 + (b.armor ?? 0) + (b.sta ?? 0) + (b.str ?? 0) - (a.weapon ?? 0) * 3 - (a.armor ?? 0) - (a.sta ?? 0) - (a.str ?? 0))[0]; if (best) s.equipment[slot] = best.id; }
  s.bag[0] = { id: 'health_potion', qty: 20 }; s.bag[1] = { id: 'health_potion', qty: 20 }; s.quests.q1 = { status: 'done', progress: [20, 1, 1, 2] } as never; return s;
}
/** Plays with the commands that a browser sends. It steps out of what it can see coming, though not always in time. */
class Bot {
  sim = new GameSim(5); events: SimEvent[] = []; deaths = 0; seconds = 0; log: string[] = [];
  constructor(public id: FarId, public cls: ClassId, level: number) { this.sim.addPlayer(sanitizeSave(veteran(cls, level))!); }
  get p() { return [...this.sim.players.values()][0]; }
  send(c: Parameters<GameSim['handle']>[1]) { this.sim.handle(this.p.save.id, c); }
  tick() { this.sim.step(0.05); this.seconds += 0.05; for (const o of this.sim.drain()) this.events.push(o.ev); if (this.p.dead) { this.deaths++; this.send({ c: 'respawn' }); } }
  step(x: number, z: number) { const p = this.p, d = dist2(p.x, p.z, x, z), s = Math.min(d, 0.3); if (d < 0.05) return; const r = resolveCircle(p.x + ((x - p.x) / d) * s, p.y, p.z + ((z - p.z) / d) * s, 0.35); this.send({ c: 'move', x: r.x, y: heightAt(r.x, r.z), z: r.z, yaw: 0, g: true }); }
  goto(x: number, z: number, r = 2, fight = true) {
    const way = wayTo(this.id, x, z);
    for (let i = 0; i < 9000 && dist2(this.p.x, this.p.z, x, z) > r; i++) {
      const p = this.p, foe = fight && this.sim.time < p.combatUntil ? [...this.sim.enemies.values()].find((e) => e.target === p.save.id && e.state !== 'dead' && dist2(e.x, e.z, p.x, p.z) < 24) : undefined; if (foe) { this.hit(foe); continue; }
      const near = [0, 1, -1, 2, -2].flatMap((dx) => [0, 1, -1, 2, -2].map((dz) => cell(this.id, p.x + dx, p.z + dz))).filter((c) => way[c] >= 0).sort((a, b) => { const [ax, az] = back(this.id, a), [bx, bz] = back(this.id, b); return dist2(p.x, p.z, ax, az) - dist2(p.x, p.z, bx, bz); })[0];
      const to = near === undefined ? [x, z] : back(this.id, way[way[near]]); this.step(to[0], to[1]); this.tick();
    }
    assert.ok(dist2(this.p.x, this.p.z, x, z) <= r + 0.1, `${this.id}: could not reach ${x - homeX(this.id)},${z}; stopped at ${(this.p.x - homeX(this.id)).toFixed(1)},${this.p.z.toFixed(1)}`);
  }
  /** Looks for the nearest ground that nothing is about to hit. */
  dodge(): boolean {
    const { sim, p } = this, soon = sim.hazards.filter((h) => h.visible && h.at - sim.time < 1.15 && h.at - sim.time > -0.1); const bad = (x: number, z: number) => soon.some((h) => insideShape({ ...h, r: h.r + 0.4, arc: h.shape === 'line' ? h.arc + 0.4 : h.arc, inner: h.inner ? h.inner - 0.4 : undefined }, x, z));
    if (!bad(p.x, p.z)) return false;
    for (let r = 1; r <= 9; r++) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + r, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (!bad(x, z) && open(x, z)) { this.step(x, z); return true; } }
    return false;
  }
  hit(e: Enemy) {
    const p = this.p, d = dist2(p.x, p.z, e.x, e.z) - this.sim.def(e).radius + 0.5, away = this.dodge();
    if (!away && (d > (CLASSES[this.cls].attack === 'melee' ? 2.4 : 14) || lineBlocked(p.x, p.y, p.z, e.x, e.y, e.z))) this.step(e.x, e.z);
    this.send({ c: 'target', id: e.id }); if (p.save.hp < p.stats.maxHp * 0.45) { const i = p.save.bag.findIndex((s) => s?.id === 'health_potion'); if (i >= 0) this.send({ c: 'use', index: i }); }
    if (!e.foe.guard) for (const a of CLASS_ABILITIES[this.cls]) if (knows(p.save, a.id) && p.save.mp >= a.mana) this.send({ c: 'ability', id: a.id, target: e.id });
    this.tick();
  }
  rest() { for (let i = 0; i < 2400 && (this.p.save.hp < this.p.stats.maxHp * 0.95 || this.sim.time < this.p.combatUntil); i++) this.tick(); }
  slay(who: (e: Enemy) => boolean, need: number, limit: number) {
    const taken: number[] = [];
    for (let n = 0; n < need;) {
      this.rest(); const e = [...this.sim.enemies.values()].filter((v) => who(v) && v.state !== 'dead').sort((a, b) => dist2(this.p.x, this.p.z, a.x, a.z) - dist2(this.p.x, this.p.z, b.x, b.z))[0]; if (!e) { this.tick(); continue; }
      this.goto(e.homeX, e.homeZ, 14); const t = this.seconds, d = this.deaths; while (e.state !== 'dead' && this.seconds - t < limit && this.deaths === d) this.hit(e); if (e.state === 'dead') { n++; taken.push(this.seconds - t); } else assert.ok(this.deaths < 9 && this.seconds - t < limit, `${this.id} ${this.cls}: cannot beat ${e.local ? LOCALS[e.local].name : e.type}`);
    }
    return taken;
  }
  see(npc: string) { const n = NPC_BY_ID[npc]; this.goto(n.x, n.z + 1, 2.4); this.send({ c: 'interact', kind: 'npc', id: n.id }); this.tick(); }
}
const own = (id: FarId, n: number) => `far_${id}_${n}` as QuestId;

test('everybody and everything in the far lands can be walked to from their waystone', () => {
  const lost: string[] = [];
  for (const id of FAR_IDS) {
    const s = farStone(id), way = wayTo(id, s.x, s.z + 2), ox = homeX(id), check = (name: string, x: number, z: number, r: number) => { for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.hypot(i, j) <= r && way[cell(id, x + i, z + j)] >= 0) return; lost.push(`${id} ${name} at ${(x - ox).toFixed(1)},${z.toFixed(1)}`); };
    for (const n of FAR_NPCS.filter((v) => homeOf(v.x) === id)) { check(n.name, n.x, n.z, 1.5); if (resolveCircle(n.x, heightAt(n.x, n.z), n.z, 0.3).hit) lost.push(`${id} ${n.name} stands inside something`); }
    for (const list of [FAR_CHEST_LIST, FAR_MEMORIES, FAR_PLACE_LIST.filter((p) => p.id !== 'reach_g')]) for (const o of list) if (homeOf(o.x) === id) check('name' in o ? o.name : o.title, o.x, o.z, 'r' in o ? 3 : 1.8);
    for (const [k, o] of Object.entries(FAR_SPOTS)) if (homeOf(o.x) === id) check(k, o.x, o.z, 1.5);
    for (const e of farSpawns(id)) check(e.local ?? e.type, e.x, e.z, 1.5);
    for (const path of HOMELANDS[id].paths) for (let i = 0; i < path.length - 1; i++) { const [a, b] = [path[i], path[i + 1]], n = Math.ceil(dist2(a[0], a[1], b[0], b[1]) / 2); for (let k = 0; k <= n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n; if (dist2(x, z, 0, 104) > 5 && !(id === 'reach' && dist2(x, z, 0, 5) < 8)) check('road', ox + x, z, 2); } }
    assert.ok(homeLayout(id).trees.length > 60, `${id} is bare`);
  }
  assert.deepEqual(lost, []);
});

test('nothing in the far lands takes a name or a place that was taken before', () => {
  assert.equal(new Set(CHESTS.map((c) => c.id)).size, CHESTS.length);
  for (const id of FAR_IDS) { assert.ok(NPC_BY_ID[FAR[id].sender] && !isFar(homeOf(NPC_BY_ID[FAR[id].sender].x)), `${id} is told of in Hollowmere`); for (const p of FAR[id].people) assert.equal(NPC_BY_ID[p.id].name, p.name); }
  for (const q of Object.values(FAR_QUESTS)) for (const list of Object.values(q.rewards.items)) for (const [item] of list) assert.ok(ITEMS[item], item);
  for (const c of FAR_CHEST_LIST) for (const list of Object.values(c.items)) for (const [item] of list) assert.ok(ITEMS[item], item);
});

test('the waystones open a far land only to whoever is strong enough, and a save made there stays there', () => {
  for (const id of FAR_IDS) {
    const need = FAR[id].level, b = new Bot(id, 'templar', need - 1), v = WAYSTONE_BY_ID.village!; b.sim.teleport(b.p, v.x, v.z + 1.5); b.send({ c: 'travel', to: id }); b.tick(); assert.equal(homeOf(b.p.x), null, `${id} at ${need - 1}`);
    b.p.save.level = need; b.send({ c: 'travel', to: id }); b.tick(); assert.equal(homeOf(b.p.x), id); assert.equal(zoneAt(b.p.x, b.p.y, b.p.z), FAR[id].places.hub[0]); assert.ok(b.p.save.places.includes(`${id}_hub`)); assert.ok(b.p.save.quests.q1);
    const kept = sanitizeSave(JSON.parse(JSON.stringify(b.sim.exportSave(b.p.save.id))))!; assert.equal(homeOf(kept.pos.x), id); assert.ok(kept.places.includes(`${id}_hub`));
    b.send({ c: 'travel', to: 'village' }); b.tick(); assert.equal(homeOf(b.p.x), null);
  }
});

const PLAYERS: [FarId, ClassId][] = process.env.WHO ? [process.env.WHO.split(',') as [FarId, ClassId]] : [['reach', CLASS_IDS[0]], ['marches', CLASS_IDS[1]], ['run', CLASS_IDS[3]]];
for (const [id, cls] of PLAYERS) test(`${FAR[id].land}: the whole story, from the first word in Hollowmere to the last`, () => {
  const l = FAR[id], b = new Bot(id, cls, Math.min(10, l.foesFrom)), s = NPC_BY_ID[l.sender], v = WAYSTONE_BY_ID.village!, times: Record<string, number[]> = {}; let points = 0;
  b.sim.teleport(b.p, s.x, s.z + 1.5); b.send({ c: 'accept', quest: own(id, 1) }); b.tick(); assert.equal(b.p.save.quests[own(id, 1)]?.status, 'active');
  b.sim.teleport(b.p, v.x, v.z + 1.5); b.send({ c: 'travel', to: id }); b.tick();
  for (let n = 1; n <= 5; n++) {
    const q = QUESTS[own(id, n)]; if (n > 1) { b.see(l.host); b.send({ c: 'accept', quest: q.id }); b.tick(); assert.equal(b.p.save.quests[q.id]?.status, 'active', q.name); }
    for (const o of q.objectives) {
      if (o.type === 'kill') times[o.local ?? o.enemy] = b.slay((e) => (o.local ? e.local === o.local : e.type === o.enemy), o.count, o.local && !o.local.endsWith('chief') ? 60 : 300);
      if (o.type === 'find') for (const spot of o.spots as SpotId[]) { b.goto(SPOTS[spot].x, SPOTS[spot].z, 2.2); b.send({ c: 'interact', kind: 'spot', id: spot }); b.tick(); }
    }
    points = b.p.save.skillPoints; b.rest(); b.see(l.host); b.send({ c: 'turnin', quest: q.id, choice: 0 } as never); b.tick(); assert.equal(b.p.save.quests[q.id]?.status, 'done', `${q.name} ${JSON.stringify(b.p.save.quests[q.id])}`);
  }
  assert.ok(b.p.save.skillPoints > points); assert.ok(b.events.some((e) => e.e === 'boss' && e.text === l.foes.chief.says)); assert.ok(b.deaths <= 6, `${b.deaths} deaths`);
  if (process.env.LOUD) console.log(id, cls, 'deaths', b.deaths, 'level', b.p.save.level, 'minutes', (b.seconds / 60).toFixed(1), Object.entries(times).map(([k, t]) => `${k} ${t.map((x) => x.toFixed(0)).join('/')}`).join('  '));
});

test('a named enemy that loses its prey, or falls, is there again later', () => {
  const b = new Bot('reach', 'templar', 10), s = farStone('reach'); b.sim.teleport(b.p, s.x, s.z + 2); b.tick();
  const chief = [...b.sim.enemies.values()].find((e) => e.local === 'reach_chief')!, lord = [...b.sim.enemies.values()].find((e) => e.type === 'librarian')!; assert.ok(lord);
  b.sim.ai.provoke(chief, b.p.save.id); for (let i = 0; i < 200; i++) b.tick(); assert.ok(b.sim.enemies.has(chief.id)); b.sim.killEnemy(chief); b.sim.killEnemy(lord); for (let i = 0; i < 20 * 245; i++) b.tick(); assert.equal(b.sim.enemies.get(chief.id)?.state === 'dead', false); assert.equal(b.sim.enemies.get(lord.id)?.state === 'dead', false);
  assert.equal(Object.keys(FAR_LOCALS).length, 15);
});
