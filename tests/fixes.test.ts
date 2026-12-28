import test from 'node:test';
import assert from 'node:assert/strict';
import { CHESTS, CLASS_ABILITIES, createCharacter, GameSim, heightAt, LEVEL_CAP, sanitizeSave, type ClassId, type FindId, type SimEvent } from '../shared/src/index';
import { putOff } from '../shared/src/sim/finds';
import { Realm } from '../server/src/game/Realm';
import type { Database } from '../server/src/database/Database';

/** One player on empty ground. */
function field(cls: ClassId = 'ranger', seed = 7) {
  const sim = new GameSim(seed), save = createCharacter('me', 'Tester', cls, { skin: 0, hair: 0, hairStyle: 0 }); save.level = 8; save.spells = CLASS_ABILITIES[cls].map((a) => a.id);
  sim.addPlayer(save); sim.enemies.clear(); const p = sim.players.get('me')!; Object.assign(p, { x: 0, z: 30, y: heightAt(0, 30) }); p.save.hp = p.stats.maxHp; p.save.mp = p.stats.maxMp;
  return { sim, p, foe: () => { const e = sim.summon('skeleton', 0, 26, 8, 'me', 'test'); e.hp = e.maxHp = 1e6; e.nextAttack = Infinity; return e; }, events: (): SimEvent[] => sim.drain().map((o) => o.ev) };
}

test('an enemy dies once, however many things kill it', () => {
  const { sim, p, foe, events } = field(), e = foe(); e.tagged.add('me'); events();
  sim.killEnemy(e); const xp = p.save.xp; sim.killEnemy(e);
  assert.equal(p.save.xp, xp); assert.equal(events().filter((v) => v.e === 'death').length, 1);
});

test('a short stun does not cut a long one short, and nothing holds an enemy that is walking home', () => {
  const { sim, foe } = field(), e = foe(); sim.ai.stun(e, 4); const until = e.stunUntil; sim.ai.stun(e, 1); assert.equal(e.stunUntil, until); sim.ai.stun(e, 6); assert.ok(e.stunUntil > until);
  const o = foe(), x = o.x; o.state = 'return'; sim.ai.stun(o, 3); sim.ai.slow(o, 0.5, 3); sim.ai.root(o, 3); sim.ai.drag(o, 0, 30, 1);
  assert.equal(o.state, 'return'); assert.ok(o.slowUntil <= sim.time && o.rootUntil <= sim.time); assert.equal(o.x, x);
});

test('fields end for everyone when their owner dies or leaves', () => {
  for (const how of ['dies', 'leaves']) {
    const { sim, p, foe, events } = field('ranger'), e = foe(); sim.handle('me', { c: 'ability', id: 'rain_of_arrows', target: e.id }); for (let i = 0; i < 60 && !p.grounds.length; i++) sim.step(1 / 30);
    const ids = p.grounds.map((g) => g.zone); assert.ok(ids.length, 'the rain should be falling'); events();
    if (how === 'dies') sim.killPlayer(p); else sim.removePlayer('me');
    const ended = events().flatMap((v) => (v.e === 'zoneEnd' ? [v.id] : [])); for (const id of ids) assert.ok(ended.includes(id), how);
  }
});

test("Hecate's third gift makes a spell ready again, and it still counts as a new cast", () => {
  const { sim, p, foe } = field('ranger'), e = foe(); p.save.path.oaths = ['hecate']; p.save.path.favour.hecate = 1e6;
  Object.assign(sim, { rng: () => 0 }); sim.step(1 / 30); sim.handle('me', { c: 'ability', id: 'rain_of_arrows', target: e.id }); for (let i = 0; i < 90 && !p.cooldowns.rain_of_arrows; i++) sim.step(1 / 30);
  const cd = p.cooldowns.rain_of_arrows; assert.ok(cd); assert.ok(cd.t0 > 0); assert.equal(cd.t1, cd.t0);
});

test('rare finds stay on while they are still owed', () => {
  const { sim, p } = field('reaver'), id: FindId = 'tomorrows_wound'; p.save.finds.got[id] = { rank: 1, spare: 0 }; sim.handle('me', { c: 'find', do: 'wear', id });
  const worn = () => Object.values(p.save.equipment).includes(id); assert.ok(worn()); assert.ok(putOff(p, 50));
  sim.handle('me', { c: 'find', do: 'wear', id }); assert.ok(worn()); assert.ok(p.finds.owed.length);
  p.finds.owed = []; sim.handle('me', { c: 'find', do: 'wear', id }); assert.ok(!worn());
});

test('gold left in an open chest is not lost when the game is closed', () => {
  const { sim, p } = field(), c = CHESTS.find((o) => o.gold > 0)!, had = p.save.gold; p.loot.set(`chest:${c.id}`, { source: `chest:${c.id}`, title: c.name, gold: c.gold, items: [] });
  assert.equal(sim.exportSave('me')!.gold, had + c.gold); assert.equal(p.save.gold, had);
});

test('unspent skill points survive loading, those from quests too', () => {
  const save = createCharacter('me', 'Tester', 'arcanist', { skin: 0, hair: 0, hairStyle: 0 }); save.level = LEVEL_CAP; save.skillPoints = LEVEL_CAP + 1;
  assert.equal(sanitizeSave(structuredClone(save))!.skillPoints, LEVEL_CAP + 1);
});

test('one character that cannot be saved does not stop the others', (t) => {
  t.mock.method(console, 'error', () => {}); const saved: string[] = [], db = { saveCharacter: (s: { id: string }) => { if (s.id === 'a') throw new Error('disk'); saved.push(s.id); } } as unknown as Database, realm = new Realm(db);
  for (const id of ['a', 'b']) realm.join(createCharacter(id, 'Tester', 'arcanist', { skin: 0, hair: 0, hairStyle: 0 }), () => {});
  realm.saveAll(); assert.deepEqual(saved, ['b']); realm.leave('a'); assert.equal(realm.size, 1);
});
