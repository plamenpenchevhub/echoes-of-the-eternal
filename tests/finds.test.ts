import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABILITIES, CLASS_ABILITIES, CLASS_IDS, clueKnown, createCharacter, DAY_LENGTH, DEEP_SPELLS, dist2, findChance, FIND_IDS, FIND_RANKS, FINDS, findsFor, findText, GameSim, heightAt, HIDDEN, HIDDEN_IDS, isNight, itemAt, ITEMS, lineBlocked, MEMORIES, NPC_BY_ID, resolveCircle, rumour, sanitizeSave, SLOTS, STAIR, TEMPER, VISITORS, WORLD_BOUND,
  type AbilityId, type ClassId, type Command, type Enemy, type EnemyType, type FindId, type SimEvent,
} from '../shared/src/index';

/** Open ground with nobody on it but the player and whoever a test puts there. */
class Field {
  sim: GameSim; events: SimEvent[] = [];
  constructor(public cls: ClassId, wear: FindId[] = [], rank = 1, seed = 7) {
    this.sim = new GameSim(seed); const save = createCharacter('me', 'Tester', cls, { skin: 0, hair: 0, hairStyle: 0 }); save.level = 8; save.spells = [...CLASS_ABILITIES[cls], ...DEEP_SPELLS[cls]].map((a) => a.id); save.quests = {};
    this.sim.addPlayer(save); this.sim.enemies.clear(); this.to(0, 30); for (const id of wear) { save.finds.got[id] = { rank, spare: 0 }; this.do({ c: 'find', do: 'wear', id }); assert.equal(save.equipment[ITEMS[id].slot!], id); } this.full();
  }
  get p() { return this.sim.players.get('me')!; }
  get boons() { return this.sim.self('me')!.boons.map((b) => b.id); }
  to(x: number, z: number) { Object.assign(this.p, { x, z, y: heightAt(x, z) }); return this; }
  full() { this.p.save.hp = this.p.stats.maxHp; this.p.save.mp = this.p.stats.maxMp; return this; }
  do(cmd: Command) { this.sim.handle('me', cmd); this.drain(); return this; }
  drain() { for (const o of this.sim.drain()) this.events.push(o.ev); }
  step(s: number, each?: () => void) { for (let i = 0; i < s * 30; i++) { each?.(); this.sim.step(1 / 30); this.drain(); } return this; }
  foe(dx = 0, dz = -3, type: EnemyType = 'skeleton') { const e = this.sim.summon(type, this.p.x + dx, this.p.z + dz, 8, 'me', 'test'); e.hp = e.maxHp = 1e6; e.nextAttack = Infinity; e.haste = 0; this.drain(); return e; }
  /** Casts at once, whatever its cooldown, and lets it land. Returns what it did to its target. */
  use(id: AbilityId, e: Enemy | null = null, wait = 0.8) { this.p.gcdUntil = 0; this.p.nextSwing = Infinity; delete this.p.cooldowns[id]; const before = e?.hp ?? 0; this.do({ c: 'ability', id, target: e?.id ?? null }).step(ABILITIES[id].castTime + wait, () => { this.p.autoAttack = false; }); return before - (e?.hp ?? 0); }
  /** A blow from an enemy, landing now. */
  blow(e: Enemy, damage = 40, heavy = false) { const hp = this.p.save.hp; this.sim.hazards.push({ id: 1e6 + this.events.length, source: e.id, shape: 'circle', x: this.p.x, z: this.p.z, r: 3, yaw: 0, arc: 0, at: this.sim.time, damage, school: 'physical', visible: heavy }); this.step(0.04); return hp - this.p.save.hp; }
  kill(e: Enemy) { e.tagged.add('me'); this.sim.killEnemy(e); this.drain(); }
}
const close = (a: number, b: number, off = 0.2) => assert.ok(Math.abs(a - b) <= Math.abs(b) * off + 1, `${a} should be about ${b}`);

/** What each find does, and what it asks for. */
const CHECKS: Record<FindId, () => void> = {
  quiet_door() {
    const f = new Field('templar', ['quiet_door']), e = f.foe(), plain = new Field('templar'), pe = plain.foe(), usual = plain.use('holy_strike', pe); f.p.save.mp = 200;
    f.do({ c: 'ability', id: 'answering_shield', target: null }); f.blow(e, 40, true); assert.ok(f.boons.includes('quiet')); f.p.save.mp = 0; f.p.stats.crit = 0; const hit = f.use('shield_bash', e); assert.ok(hit > 0, 'the next spell should have been free'); assert.ok(!f.boons.includes('quiet')); assert.ok(usual > 0);
    f.p.save.mp = 200; f.do({ c: 'ability', id: 'divine_shield', target: null }).step(2); f.blow(e); assert.ok(!f.boons.includes('quiet'), 'too late'); f.p.gcdUntil = 0; delete f.p.cooldowns.divine_shield; f.do({ c: 'ability', id: 'divine_shield', target: null }); f.blow(e); assert.ok(f.boons.includes('quiet'));
    f.p.save.hp = 20; f.sim.heal(f.p, 50); f.sim.mend(f.p, 50); assert.equal(f.p.save.hp, 20); f.p.combatUntil = 0; f.sim.heal(f.p, 50); assert.ok(f.p.save.hp > 60);
  },
  unfinished_prayer() {
    const f = new Field('templar', ['unfinished_prayer']), e = f.foe(2, 0); f.use('consecration', null, 1.5); const mark = e.hp; f.step(2); const early = mark - e.hp; f.step(20); assert.ok(f.p.grounds.length === 1, 'it should still burn'); const late0 = e.hp; f.step(2); assert.ok(late0 - e.hp > early * 1.4, 'it should burn hotter');
    f.full().do({ c: 'dodge' }); assert.ok(f.blow(e) > 0, 'no dodging on holy ground'); f.use('consecration'); assert.equal(f.p.grounds.length, 1); f.step(8); f.to(20, 30).step(0.2); assert.equal(f.p.grounds.length, 0); f.full().step(1.5).do({ c: 'dodge' }); assert.equal(f.blow(e), 0);
  },
  martyrs_nail() {
    const f = new Field('templar', ['martyrs_nail']), e = f.foe(), other = f.foe(3, 0); f.use('shield_bash', e); assert.notEqual(e.state, 'stunned'); const hp = e.hp, lost = f.blow(other); assert.ok(lost > 0); close(hp - e.hp, lost * 0.7, 0.4); f.step(8.5); const after = e.hp; f.blow(other); assert.equal(e.hp, after);
  },
  patient_embers() {
    const f = new Field('arcanist', ['patient_embers']), a = f.foe(0, -8), b = f.foe(9, -8); f.full(); for (const e of [a, a, b]) { f.p.save.mp = 200; assert.equal(f.use('fireball', e), 0); } assert.deepEqual([f.sim.snapshot().enemies.find((e) => e.id === a.id)!.embers, f.p.finds.embers.length], [2, 3]);
    f.p.save.mp = 200; const hp = b.hp; f.use('lightning_strike', a); assert.ok(hp - b.hp > 20, 'the other one should burn as well'); assert.equal(f.p.finds.embers.length, 0); for (let i = 0; i < 8; i++) { f.p.save.mp = 200; f.use('fireball', a); } assert.equal(f.p.finds.embers.length, 6); f.step(21); assert.equal(f.p.finds.embers.length, 0);
  },
  red_index() {
    const f = new Field('arcanist', ['red_index']), e = f.foe(0, -8); f.p.save.mp = 0; f.do({ c: 'ability', id: 'fireball', target: e.id }); assert.equal(f.p.casting, null); close(f.p.stats.maxHp - f.p.save.hp, ABILITIES.fireball.mana * 0.9); f.step(1); assert.ok(e.hp < e.maxHp); f.p.save.hp = 3; f.use('frost_nova'); assert.ok(f.p.save.hp >= 1 && !f.p.dead);
  },
  storms_errand() {
    const f = new Field('arcanist', ['storms_errand']), a = f.foe(0, -8), b = f.foe(14, 8), c = f.foe(-14, 8); f.p.stats.crit = 0; const weak = f.use('lightning_strike', a, 0.1); f.sim.ai.root(a, 9); f.sim.ai.slow(b, 0.5, 9); f.full(); const full = f.use('lightning_strike', a, 0.1); close(weak, full * 0.4); close(b.maxHp - b.hp, full); assert.equal(c.hp, c.maxHp);
  },
  homesick() {
    const f = new Field('ranger', ['homesick']), e = f.foe(0, -10), way = f.foe(0, -5), aside = f.foe(6, -5); f.p.stats.crit = 0; const first = f.use('swift_shot', e) + f.use('swift_shot', e); assert.equal(f.sim.snapshot().enemies.find((v) => v.id === e.id)!.arrows, 2); const hp = e.hp; f.do({ c: 'dodge' }); assert.ok(hp - e.hp > first * 0.4 && hp - e.hp < first); assert.ok(way.hp < way.maxHp); assert.equal(aside.hp, aside.maxHp); assert.equal(f.p.finds.arrows.length, 0);
  },
  long_illness() {
    const f = new Field('ranger', ['long_illness']), a = f.foe(0, -8), b = f.foe(6, -8); f.use('venom_arrow', a); let hp = a.hp; f.step(3); const early = hp - a.hp; f.step(25); hp = a.hp; f.step(3); assert.ok(hp - a.hp > early * 1.6, 'it should have grown worse'); f.use('venom_arrow', b); assert.ok(b.dots.length === 1 && a.dots.length === 0); f.step(15); assert.equal(b.dots.length, 1);
    f.p.save.mp = 200; assert.ok(f.use('forty_first_arrow', b) < 3000, 'what is left of an endless poison is not endless');
  },
  far_eye() {
    const f = new Field('ranger', ['far_eye']), far = f.foe(0, -17), near = f.foe(0, 8); f.p.stats.crit = 1; for (let i = 0; i < 6; i++) { f.use('swift_shot', far); f.use('swift_shot', near); }
    const hits = f.events.filter((e): e is Extract<SimEvent, { e: 'damage' }> => e.e === 'damage'); assert.ok(hits.filter((h) => h.target === far.id).every((h) => h.crit)); assert.ok(hits.some((h) => h.target === near.id)); assert.ok(hits.filter((h) => h.target === near.id).every((h) => !h.crit));
  },
  last_course() {
    const f = new Field('reaver', ['last_course']), e = f.foe(); f.use('crimson_feast', e); assert.ok(f.p.save.hp < f.p.stats.maxHp || f.events.some((v) => v.e === 'damage' && v.source === 'me' && v.target === 'me'), 'it should bite'); e.hp = e.maxHp * 0.2; f.full(); f.use('crimson_feast', e); assert.equal(e.state, 'dead');
    const boss = f.foe(0, -4, 'guardian'); f.p.stats.crit = 0; f.full(); const usual = f.use('crimson_feast', boss); boss.hp = boss.maxHp * 0.2; f.full(); close(f.use('crimson_feast', boss), usual * 3, 0.3); assert.notEqual(boss.state, 'dead');
  },
  tomorrows_wound() {
    const f = new Field('reaver', ['tomorrows_wound']), e = f.foe(), other = f.foe(3, 0), plain = new Field('reaver'); const usual = plain.blow(plain.foe(), 80); const now = f.blow(e, 80); assert.ok(now < usual * 0.1); assert.ok(f.boons.includes('owed')); f.step(6); close(f.p.stats.maxHp - f.p.save.hp, usual * 1.15, 0.35); f.full(); f.blow(e, 80); f.kill(other); const hp = f.p.save.hp; f.step(3); assert.ok(f.p.save.hp >= hp, 'the kill should have wiped it out');
    f.p.save.hp = 5; f.blow(e, 80); f.step(3); assert.ok(f.p.dead, 'a debt can kill');
  },
  endless_howl() {
    const f = new Field('reaver', ['endless_howl']), e = f.foe(); f.use('blood_howl'); for (let i = 0; i < 12; i++) { f.p.save.mp = 200; f.use('cleave', e, 1); } assert.ok(f.sim.time < f.p.howlUntil, 'still howling after twelve seconds'); assert.ok(f.p.save.hp < f.p.stats.maxHp * 0.85); f.step(3); assert.ok(f.sim.time > f.p.howlUntil);
  },
  second_thoughts() {
    const f = new Field('reaver', ['second_thoughts']), e = f.foe(0, -6); e.haste = 1; f.do({ c: 'dodge' }).to(12, 30); assert.ok(f.sim.snapshot().players[0].copy); f.step(1.5); assert.ok(dist2(e.x, e.z, 0, 30) < 3.2 && dist2(e.x, e.z, 12, 30) > 7, 'it should have gone for the copy'); f.step(1.2); assert.equal(f.sim.snapshot().players[0].copy, null); f.step(2); assert.ok(dist2(e.x, e.z, 12, 30) < 6); f.do({ c: 'dodge' }); assert.equal(f.p.finds.copy, null, 'not again so soon');
  },
  hounds_mantle() {
    const f = new Field('arcanist', ['hounds_mantle']), a = f.foe(0, -8), b = f.foe(8, 0); f.p.stats.crit = 0; const first = f.use('arcane_bolt', a), second = f.use('arcane_bolt', b); close(first / second, 1.4 / 0.6); f.kill(a); f.p.combatUntil = f.sim.time + 5; close(f.use('arcane_bolt', b), first);
  },
  borrowed_heartbeat() {
    const f = new Field('templar', ['borrowed_heartbeat']), e = f.foe(), prey = f.foe(3, 0); f.p.save.hp = 5; f.blow(e, 500); assert.ok(!f.p.dead && f.boons.includes('brink')); f.blow(e, 500); assert.ok(!f.p.dead); f.sim.heal(f.p, 100); assert.equal(f.p.save.hp, 1); f.kill(prey); assert.ok(f.p.save.hp > f.p.stats.maxHp * 0.25 && !f.boons.includes('brink')); f.blow(e, 5000); assert.ok(f.p.dead, 'only once a minute');
    const g = new Field('templar', ['borrowed_heartbeat']), o = g.foe(); g.blow(o, 5000); g.step(5); assert.ok(!g.p.dead); g.step(1.5); assert.ok(g.p.dead);
  },
  blind_crown() { const f = new Field('ranger', ['blind_crown']), e = f.foe(), far = f.foe(0, -14); f.do({ c: 'dodge' }); f.blow(e); assert.notEqual(e.state, 'stunned'); f.step(1.5).do({ c: 'dodge' }); f.blow(e, 40, true); assert.equal(e.state, 'stunned'); assert.notEqual(far.state, 'stunned'); },
  thief_of_hours() { const f = new Field('templar', ['thief_of_hours']), e = f.foe(); f.use('shield_bash', e); const cd = f.p.cooldowns.shield_bash!; close(cd.t1 - cd.t0, ABILITIES.shield_bash.cooldown * 1.6, 0.02); f.kill(e); assert.equal(f.p.cooldowns.shield_bash, undefined); },
  long_memory() { const f = new Field('templar', ['long_memory']), e = f.foe(), o = f.foe(3, 0), plain = new Field('templar'); const pe = plain.foe(); let usual = 0, later = 0; assert.equal(f.blow(e, 60), 0); assert.equal(f.blow(o, 60), 0); for (let i = 0; i < 12; i++) { usual += plain.full().blow(pe, 60); later += f.full().blow(e, 60); } assert.ok(later > usual * 1.05, `${later} against ${usual}`); },
  tollmans_coat() { const f = new Field('templar', ['tollmans_coat']), e = f.foe(); f.p.save.gold = 100; const lost = f.blow(e, 60), paid = 100 - f.p.save.gold; assert.ok(lost > 5); close(paid, lost, 0.1); f.p.save.gold = 0; f.full(); close(f.blow(e, 60), lost * 2, 0.35); assert.equal(f.p.save.gold, 0); },
  statues_patience() {
    const f = new Field('arcanist', ['statues_patience']), e = f.foe(0, -8); f.p.save.mp = 0; f.do({ c: 'ability', id: 'frost_nova', target: null }); assert.equal(e.hp, e.maxHp); f.step(1.5); f.p.save.mp = 0; assert.ok(f.boons.includes('statue')); assert.ok(f.use('frost_nova', e) > 0); f.to(1, 30).step(0.1); assert.ok(!f.boons.includes('statue'));
  },
};
for (const id of FIND_IDS) test(`rare find: ${ITEMS[id].name}`, () => CHECKS[id]());

test('three finds for each elder class and eight for anyone, each with a home, a hint and a place in the book', () => {
  assert.equal(FIND_IDS.length, 20); assert.equal(new Set(FIND_IDS.map((id) => ITEMS[id].name)).size, 20); const elder = ['templar', 'arcanist', 'ranger', 'reaver']; for (const c of CLASS_IDS) assert.equal(FIND_IDS.filter((id) => FINDS[id].cls === c).length, elder.includes(c) ? 3 : 0); assert.equal(FIND_IDS.filter((id) => !FINDS[id].cls).length, 8);
  for (const id of FIND_IDS) {
    const d = FINDS[id], t = findText(id, 1); assert.equal(d.at.length, FIND_RANKS); assert.ok(d.hint && ITEMS[id].slot && ITEMS[id].rarity === 'find'); assert.ok(!/\{n\}/.test(t.power + (t.price ?? ''))); assert.match(d.power + (d.price ?? ''), /\{n\}/); assert.notEqual(findText(id, 4).power + findText(id, 4).price, t.power + t.price);
    if (d.clue) { const { from } = d.clue; if ('npc' in from) assert.ok(NPC_BY_ID[from.npc] && d.clue.says); else assert.ok(MEMORIES.some((m) => m.id === from.memory)); } if (d.home.of === 'hidden') assert.ok(d.clue);
  }
  for (const c of CLASS_IDS) assert.ok(findsFor(c).filter((id) => FINDS[id].home.of === 'prime' || (FINDS[id].home.of === 'foe' && ['captain', 'mason', 'teeth', 'bellkeeper'].includes((FINDS[id].home as { who: string }).who))).length >= (elder.includes(c) ? 5 : 3), 'the Deep should be the main place to hunt');
});

test('bad luck runs out, and a find is never lost, sold or in the way', () => {
  const f = new Field('templar'), roll = f.sim.rng, at = () => { const e = f.foe(0, -3, 'guardian'); f.kill(e); f.sim.enemies.delete(e.id); };
  assert.equal(findChance('unfinished_prayer', 0), 0.15); let tries = 0; Object.assign(f.sim, { rng: () => 0.95 }); while (!f.p.save.finds.got.unfinished_prayer) { at(); assert.ok(++tries < 13); } assert.ok(tries > 8); assert.equal(f.p.save.finds.dry.unfinished_prayer, undefined); Object.assign(f.sim, { rng: roll });
  assert.ok(f.events.some((e) => e.e === 'gain' && e.kind === 'find')); assert.ok(!f.p.save.bag.some((s) => s && s.id === 'unfinished_prayer'));
  const sword = f.p.save.equipment.mainhand; f.p.combatUntil = 0; f.do({ c: 'find', do: 'wear', id: 'unfinished_prayer' }); assert.ok(f.p.save.bag.some((s) => s?.id === sword)); f.do({ c: 'equip', index: f.p.save.bag.findIndex((s) => s?.id === sword) }); assert.equal(f.p.save.equipment.mainhand, sword); assert.ok(!f.p.save.bag.some((s) => s?.id === 'unfinished_prayer' || s?.id === sword)); assert.ok(f.p.save.finds.got.unfinished_prayer);
});

test('two can be worn, none can be changed in a fight, and nobody wears what they have not found', () => {
  const f = new Field('templar', ['long_memory', 'blind_crown']), got = f.p.save.finds.got; f.do({ c: 'find', do: 'wear', id: 'second_thoughts' }); assert.notEqual(f.p.save.equipment.feet, 'second_thoughts'); got.second_thoughts = { rank: 1, spare: 0 }; f.do({ c: 'find', do: 'wear', id: 'second_thoughts' }); assert.notEqual(f.p.save.equipment.feet, 'second_thoughts');
  // Another ring takes the place of the first.
  got.martyrs_nail = { rank: 1, spare: 0 }; f.p.combatUntil = f.sim.time + 5; f.do({ c: 'find', do: 'wear', id: 'martyrs_nail' }).do({ c: 'unequip', slot: 'head' }); assert.deepEqual([f.p.save.equipment.ring, f.p.save.equipment.head], ['long_memory', 'blind_crown']); f.p.combatUntil = 0; f.do({ c: 'find', do: 'wear', id: 'martyrs_nail' }).do({ c: 'unequip', slot: 'head' }); assert.deepEqual([f.p.save.equipment.ring, f.p.save.equipment.head], ['martyrs_nail', undefined]);
  for (const bad of [{ do: 'wear', id: 'red_index' }, { do: 'wear', id: '__proto__' }, { do: 'melt', id: 'constructor' }, { do: 'ask', npc: 'toString' }, { do: 'ask' }, {}]) f.do({ c: 'find', ...bad } as never); assert.equal(f.p.save.equipment.offhand, 'oak_shield');
});

test('spare copies of any kind are melted down to make one stronger', () => {
  const f = new Field('templar', ['long_memory']), s = f.p.save, npc = NPC_BY_ID.hakon; s.finds.got.quiet_door = { rank: 1, spare: 6 }; s.gold = 1000; const melt = () => f.do({ c: 'find', do: 'melt', id: 'long_memory' }); melt(); assert.equal(s.finds.got.long_memory!.rank, 1, 'only at the smithy'); f.to(npc.x - 2, npc.z);
  for (let i = 0; i < 5; i++) melt(); assert.equal(s.finds.got.long_memory!.rank, FIND_RANKS); assert.equal(s.finds.got.quiet_door.spare, 6 - TEMPER.reduce((n, t) => n + t.spares, 0)); assert.equal(s.gold, 1000 - TEMPER.reduce((n, t) => n + t.gold, 0));
  assert.ok(itemAt('long_memory', 10).str! > itemAt('long_memory', 3).str!); assert.equal(itemAt('milk_tooth', 3), ITEMS.milk_tooth);
});

test('villagers and memories give clues, and hidden places can be walked to', () => {
  const f = new Field('templar'), s = f.p.save, npc = NPC_BY_ID.hakon; f.to(npc.x - 2, npc.z); const first = rumour(f.p, 'hakon')!; assert.ok(first && !clueKnown(s, first)); f.do({ c: 'find', do: 'ask', npc: 'hakon' }); assert.ok(clueKnown(s, first)); const next = rumour(f.p, 'hakon'); assert.notEqual(next, first); f.do({ c: 'find', do: 'ask', npc: 'maren' }); assert.equal(s.finds.heard.length, 1);
  assert.ok(!clueKnown(s, 'long_memory')); s.memories.push('lovers'); assert.ok(clueKnown(s, 'long_memory'));
  for (const id of HIDDEN_IDS) { const h = HIDDEN[id]; assert.ok([[2, 0], [-2, 0], [0, 2], [0, -2]].some(([x, z]) => !resolveCircle(h.x + x, heightAt(h.x + x, h.z + z), h.z + z, 0.45).hit && !lineBlocked(h.x + x, heightAt(h.x + x, h.z + z), h.z + z, h.x, heightAt(h.x, h.z), h.z)), id); f.to(h.x + 30, h.z).do({ c: 'interact', kind: 'hidden', id }); const n = Object.keys(s.finds.got).length; f.to(h.x, h.z).do({ c: 'interact', kind: 'hidden', id }).do({ c: 'interact', kind: 'hidden', id }); assert.equal(Object.keys(s.finds.got).length, n + 1); }
});

test('rare visitors come at their hour, and leave with it', () => {
  for (const v of VISITORS) for (const [x, z] of v.at) { assert.ok(Math.abs(x) < WORLD_BOUND && Math.abs(z) < WORLD_BOUND); assert.ok(!resolveCircle(x, heightAt(x, z), z, 0.6).hit, `${v.who} at ${x}, ${z}`); }
  const sim = new GameSim(3), here = (who: string) => [...sim.enemies.values()].some((e) => e.champion === who && e.state !== 'dead'); let day = 0, night = 0; for (let t = 0; t < DAY_LENGTH; t += 0.5) { sim.step(0.5); const dark = isNight(sim.time - 1) && isNight(sim.time); if (here('nobody')) { assert.ok(!dark); day++; } if (here('snowmother')) { assert.ok(dark || isNight(sim.time)); night++; } } assert.ok(day && night);
  const f = new Field('templar'); f.to(-118, 100); const w = f.sim.visit('wolf', -118, 104, 6, 'snowmother'); f.kill(w); assert.ok(f.p.save.finds.got.hounds_mantle || f.p.save.finds.dry.hounds_mantle === 1); assert.ok(f.p.save.path.foes.wolf);
});

test('older characters load without finds, and broken collections are mended', () => {
  const old = createCharacter('a', 'Older', 'arcanist', { skin: 0, hair: 0, hairStyle: 0 }) as unknown as Record<string, unknown>; delete old.finds; const s = sanitizeSave(JSON.parse(JSON.stringify(old)))!; assert.deepEqual(s.finds, { got: {}, dry: {}, heard: [], opened: [] });
  const bad = JSON.parse(JSON.stringify(s)); bad.finds = { got: { red_index: { rank: 99, spare: -4 }, quiet_door: { rank: 1, spare: 0 }, long_memory: { rank: 'x' }, blind_crown: {}, nonsense: 3 }, dry: { far_eye: 2, red_index: 1e99 }, heard: 'all', opened: ['letters', 'nowhere'] }; bad.equipment = { offhand: 'red_index', ring: 'long_memory', head: 'blind_crown', feet: 'second_thoughts' }; bad.bag[0] = { id: 'long_memory', qty: 1 };
  const m = sanitizeSave(bad)!; assert.deepEqual(m.finds.got.red_index, { rank: FIND_RANKS, spare: 0 }); assert.ok(!m.finds.got.quiet_door && !m.finds.dry.far_eye && m.finds.heard.length === 0); assert.deepEqual(m.finds.opened, ['letters']); assert.equal(m.bag[0], null); assert.equal(SLOTS.filter((k) => m.equipment[k] && ITEMS[m.equipment[k]!].rarity === 'find').length, 2); assert.equal(m.equipment.feet, undefined);
  assert.deepEqual(sanitizeSave(JSON.parse(JSON.stringify(m)))!.finds, m.finds); assert.ok(STAIR);
});
