import test from 'node:test';
import assert from 'node:assert/strict';
import { CHESTS, createCharacter, CURSES, dist2, GameSim, inHome, heightAt, KEEP_STAIR, lineBlocked, MEMORIES, MEMORY_GIFTS, PATHS, PLACE_LIST, resolveCircle, sanitizeSave, SIGNS, slopeAt, TRAILS, WAYSTONES, worldLayout, WORLD_BOUND, zoneAt, type Command, type SimEvent } from '../shared/src/index';

class Walker {
  sim = new GameSim(3); events: SimEvent[] = [];
  constructor() { this.sim.addPlayer(createCharacter('w', 'Walker', 'ranger', { skin: 0, hair: 0, hairStyle: 0 })); this.sim.enemies.clear(); }
  get p() { return this.sim.players.get('w')!; }
  at(x: number, z: number, y = heightAt(x, z)) { Object.assign(this.p, { x, z, y, allowance: 9 }); }
  do(c: Command) { this.sim.handle('w', c); for (const o of this.sim.drain()) this.events.push(o.ev); }
  step(x: number, z: number, y = heightAt(x, z)) { this.p.allowance = 9; this.do({ c: 'move', x, y, z, yaw: 0, g: true }); }
  has<K extends SimEvent['e']>(e: K) { return this.events.filter((v): v is Extract<SimEvent, { e: K }> => v.e === e); }
}

/** Every spot that can be walked to from the village, on a grid of one metre. */
function reachable() {
  const N = WORLD_BOUND * 2 + 1, seen = new Uint8Array(N * N), queue = [[3, 26]], id = (x: number, z: number) => (z + WORLD_BOUND) * N + x + WORLD_BOUND; seen[id(3, 26)] = 1;
  for (let q = 0; q < queue.length; q++) {
    const [x, z] = queue[q], y = heightAt(x, z);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = z + dz; if (Math.abs(a) > WORLD_BOUND || Math.abs(b) > WORLD_BOUND || seen[id(a, b)]) continue; const h = heightAt(a, b); if (Math.abs(h - y) > 1.1 || resolveCircle(a, h, b, 0.42).hit || lineBlocked(x, y, z, a, h, b)) continue; seen[id(a, b)] = 1; queue.push([a, b]); }
  }
  return (x: number, z: number, r = 2.5) => { for (let i = Math.ceil(x - r); i <= x + r; i++) for (let j = Math.ceil(z - r); j <= z + r; j++) if (dist2(i, j, x, z) <= r && Math.abs(i) <= WORLD_BOUND && Math.abs(j) <= WORLD_BOUND && seen[id(i, j)]) return true; return false; };
}

test('every place, chest, memory and waystone can be walked to from the village', () => {
  const near = reachable(), lost: string[] = [];
  for (const p of PLACE_LIST) if (!near(p.x, p.z, p.r * 0.6)) lost.push(p.id);
  // What lies in the far lands is walked to in lands.test.ts. The one on the tower is reached by its stairs, tested below.
  for (const m of MEMORIES) if (!inHome(m.x) && !near(m.x, m.z, m.up && m.up > 2 ? 15 : 3)) lost.push(`memory ${m.id}`);
  for (const w of WAYSTONES) if (!near(w.x, w.z)) lost.push(`stone ${w.id}`);
  for (const c of CHESTS) if (!inHome(c.x) && !near(c.x, c.z, c.id === 'crypt' ? 60 : 3)) lost.push(`chest ${c.id}`);
  for (const c of Object.values(CURSES)) if (c.z > -100 && !near(c.x, c.z)) lost.push(c.id);
  assert.deepEqual(lost, []);
});

test('memories, waystones and signs stand in the open, and the trails are free', () => {
  const bad: string[] = [], hit = (x: number, z: number, r: number) => resolveCircle(x, heightAt(x, z), z, r).hit;
  for (const m of MEMORIES) if (!m.up && hit(m.x, m.z, 0.3)) bad.push(m.id);
  for (const w of WAYSTONES) { if (hit(w.x, w.z + 2.2, 0.42)) bad.push(`arrival ${w.id}`); if (slopeAt(w.x, w.z) > 0.5) bad.push(`steep ${w.id}`); }
  for (const s of SIGNS) if (slopeAt(s.x, s.z) > 0.7) bad.push(`sign ${s.x}`);
  for (const [k, list] of [['trail', TRAILS], ['road', PATHS.slice(-1)]] as const) for (const p of list) for (let i = 0; i < p.length - 1; i++) for (let t = 0; t < 1; t += 0.02) { const x = p[i].x + (p[i + 1].x - p[i].x) * t, z = p[i].z + (p[i + 1].z - p[i].z) * t; if (z < -100 && Math.abs(x) < 10) continue; if (hit(x, z, 0.45)) bad.push(`${k} ${x.toFixed(0)},${z.toFixed(0)}`); if (slopeAt(x, z) > 0.9) bad.push(`steep ${k} ${x.toFixed(0)},${z.toFixed(0)}`); }
  assert.deepEqual(bad, []);
});

test('finding a place counts once and pays experience', () => {
  const w = new Walker(); assert.deepEqual(w.p.save.places, ['village']);
  w.at(60, -45); w.step(61, -45); assert.deepEqual(w.has('place').map((e) => e.id), ['colossus']); assert.ok(w.p.save.xp > 0 || w.p.save.level > 1);
  const xp = w.p.save.xp; w.step(62, -45); assert.equal(w.has('place').length, 1); assert.equal(w.p.save.xp, xp);
  assert.equal(zoneAt(61, heightAt(61, -45), -45), 'The Fallen King');
});

test('waystones carry you only between stones you know, and not in a fight', () => {
  const w = new Walker(), [home, grave] = WAYSTONES; w.at(home.x, home.z + 1.5); w.do({ c: 'travel', to: grave.id }); assert.ok(dist2(w.p.x, w.p.z, home.x, home.z) < 3, 'not touched yet');
  w.do({ c: 'interact', kind: 'stone', id: grave.id }); assert.ok(!w.p.save.stones.includes(grave.id), 'too far to touch');
  w.at(grave.x, grave.z + 1.5); w.do({ c: 'interact', kind: 'stone', id: grave.id }); assert.ok(w.p.save.stones.includes(grave.id)); assert.equal(w.has('stone')[0].first, true);
  w.p.combatUntil = w.sim.time + 5; w.do({ c: 'travel', to: 'village' }); assert.ok(dist2(w.p.x, w.p.z, grave.x, grave.z) < 3, 'not while fighting');
  w.p.combatUntil = 0; w.do({ c: 'travel', to: 'village' }); assert.ok(dist2(w.p.x, w.p.z, home.x, home.z) < 3);
  w.at(30, 0); w.do({ c: 'travel', to: grave.id }); assert.equal(w.p.x, 30, 'only from a stone'); w.do({ c: 'travel', to: 'constructor' as never });
});

test('memories are kept, some uncover a rune, and the tower must be climbed', () => {
  const w = new Walker();
  for (const m of MEMORIES) { w.at(m.x, m.z + 1, heightAt(m.x, m.z)); w.do({ c: 'interact', kind: 'memory', id: m.id }); if (m.up && m.up > 2) { assert.ok(!w.p.save.memories.includes(m.id)); w.at(m.x, m.z + 1, heightAt(m.x, m.z) + m.up); w.do({ c: 'interact', kind: 'memory', id: m.id }); } }
  assert.equal(w.p.save.memories.length, MEMORIES.length); assert.equal(w.has('gain').filter((g) => g.kind === 'rune').length, MEMORY_GIFTS.length);
  const again = sanitizeSave(JSON.parse(JSON.stringify(w.sim.exportSave('w'))))!; assert.deepEqual([...again.memories].sort(), [...w.p.save.memories].sort()); assert.deepEqual(again.places, w.p.save.places); assert.deepEqual(again.stones, w.p.save.stones);
  const old = JSON.parse(JSON.stringify(createCharacter('o', 'Older', 'ranger', { skin: 0, hair: 0, hairStyle: 0 }))); delete old.places; delete old.stones; delete old.memories; const s = sanitizeSave(old)!; assert.deepEqual([s.places, s.stones, s.memories], [['village'], ['village'], []]);
});

test('the simulation lets a player walk up the tower at Harrow Keep', () => {
  const w = new Walker(), t = worldLayout().structures.find((s) => s.kind === 'keeptower')!, { steps, rise, run } = KEEP_STAIR, at = (lz: number) => ({ x: t.x + Math.sin(t.rot) * lz, z: t.z + Math.cos(t.rot) * lz }), foot = t.d / 2 + steps * run;
  const a = at(foot + 0.5); w.at(a.x, a.z); let y = t.y;
  for (let lz = foot; lz > 0; lz -= 0.3) { const i = Math.min(steps, Math.max(0, Math.ceil((foot - lz) / run))), q = at(lz); y = t.y + i * rise; w.step(q.x, q.z, y); assert.ok(dist2(w.p.x, w.p.z, q.x, q.z) < 0.01, `stopped at step ${i}`); }
  assert.ok(y > t.y + 7);
});
