import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABILITIES, ANSWER_WINDOW, CALLINGS, CLASS_ABILITIES, createCharacter, DEEP_SPELLS, dist2, GameSim, heightAt, isAvailable, knows, NPC_BY_ID, OMENS_OF, QUEST_LIST, QUESTS, sanitizeSave, SPELLBOOK,
  type AbilityId, type ClassId, type Command, type DeepId, type Enemy, type EnemyType, type QuestId, type SimEvent,
} from '../shared/src/index';

/** The classes that have deep spells so far. */
const DEEP_CLASSES = ['templar', 'arcanist', 'ranger', 'reaver'] as const;
/** An empty field and one level 8 character who knows everything. */
class Field {
  sim = new GameSim(11); events: SimEvent[] = [];
  constructor(public cls: ClassId) {
    const save = createCharacter('me', 'Tester', cls, { skin: 0, hair: 0, hairStyle: 0 }); save.level = 8; save.spells = [...CLASS_ABILITIES[cls], ...DEEP_SPELLS[cls]].map((a) => a.id);
    this.sim.addPlayer(save); this.sim.enemies.clear(); this.at(0, 0); this.full(); this.p.nextSwing = Infinity;
  }
  get p() { return this.sim.players.get('me')!; }
  full() { this.p.save.hp = this.p.stats.maxHp; this.p.save.mp = this.p.stats.maxMp; }
  at(x: number, z: number) { Object.assign(this.p, { x, z, y: heightAt(x, z) }); }
  do(cmd: Command) { this.sim.handle('me', cmd); this.drain(); }
  drain() { for (const o of this.sim.drain()) this.events.push(o.ev); }
  run(seconds: number, each?: () => void) { for (let i = 0; i < seconds * 30; i++) { each?.(); this.sim.step(1 / 30); this.drain(); } }
  foe(x: number, z: number, hp = 1e6, type: EnemyType = 'skeleton'): Enemy { const e = this.sim.summon(type, x, z, 6, null, 'field'); e.hp = e.maxHp = hp; e.damage = 0.01; return e; }
  use(id: AbilityId, target: Enemy | null = null) { this.p.gcdUntil = 0; this.p.save.mp = this.p.stats.maxMp; this.do({ c: 'ability', id, target: target?.id ?? null }); if (this.p.casting) this.run(ABILITIES[id].castTime + 0.05); }
  hold(...l: Enemy[]) { for (const e of l) { this.sim.ai.root(e, 60); e.nextAttack = Infinity; } }
  /** Health an enemy loses while `f` happens. */
  loss(e: Enemy, f: () => void) { const before = e.hp; f(); return before - e.hp; }
  get last() { return this.events.filter((e): e is Extract<SimEvent, { e: 'deep' }> => e.e === 'deep').at(-1); }
  /** Lets an enemy strike with a marked attack, and calls `before` a moment before it lands. */
  heavy(e: Enemy, before: () => void, lead = 0.4) {
    e.damage = 20; e.attackCount = 2; e.nextAttack = 0; this.sim.ai.provoke(e, 'me'); let done = false;
    for (let i = 0; i < 200 && !(done && !this.sim.hazards.length); i++) { const h = this.sim.hazards.find((v) => v.visible); if (h && !done && h.at - this.sim.time <= lead) { done = true; before(); } this.sim.step(1 / 30); this.drain(); }
    assert.ok(done, 'the enemy should have used its heavy attack'); e.nextAttack = Infinity; e.damage = 0.01;
  }
}
const time = (f: Field, id: DeepId) => { const c = f.p.cooldowns[id]!; return c.t1 - c.t0; };

test('spells that read omens reward setting them up', () => {
  const ratio: Record<string, number> = {}, setups: Record<(typeof DEEP_CLASSES)[number], (f: Field, e: Enemy) => void> = {
    templar: (f, e) => { f.use('divine_shield'); f.use('consecration'); f.use('shield_bash', e); },
    arcanist: (f, e) => { f.use('fireball', e); f.run(0.5); f.use('frost_nova'); f.use('lightning_strike', e); },
    ranger: (f, e) => { f.use('venom_arrow', e); f.run(0.5); f.use('bramble_snare', e); },
    reaver: (f, e) => { e.hp = e.maxHp * 0.39; f.use('blood_howl'); f.use('rend', e); },
  };
  for (const cls of DEEP_CLASSES) {
    const id = OMENS_OF[cls]!, z = cls === 'ranger' ? 16 : 2.5, cold = new Field(cls), a = cold.foe(0, cls === 'ranger' ? 8 : z); cold.hold(a); a.rootUntil = 0;
    const mashed = cold.loss(a, () => cold.use(id, a)); assert.equal(cold.last!.well, false); assert.equal(Math.round(time(cold, id)), ABILITIES[id].cooldown);
    const f = new Field(cls), e = f.foe(0, z); f.hold(e); setups[cls](f, e); f.do({ c: 'target', id: e.id }); assert.deepEqual(f.sim.snapshot().players[0].omens, [true, true, true], cls);
    const planned = f.loss(e, () => f.use(id, e)); assert.equal(f.last!.well, true); assert.ok(time(f, id) < ABILITIES[id].cooldown * 0.7, 'ready again sooner'); ratio[cls] = planned / mashed;
  }
  if (process.env.TABLE) console.log('planned / mashed', ratio); for (const [cls, r] of Object.entries(ratio)) assert.ok(r > 5, `${cls}: planned casting is only ${r.toFixed(1)} times as strong`);
});

test('the pair of signs decides what Final Sentence does', () => {
  const read = (...words: AbilityId[]) => { const f = new Field('arcanist'), e = f.foe(0, 4), o = f.foe(4, 5); f.hold(e, o); for (const w of words) { f.use(w, w === 'frost_nova' ? null : e); f.run(0.4); } e.rootUntil = o.rootUntil = 0; e.state = 'chase'; const spill = f.loss(o, () => f.use('final_sentence', e)); assert.deepEqual(e.signs, []); return { e, spill, held: e.rootUntil > f.sim.time, text: f.last!.result }; };
  const shatter = read('fireball', 'frost_nova'), wild = read('fireball', 'lightning_strike'), still = read('frost_nova', 'lightning_strike'), all = read('fireball', 'frost_nova', 'lightning_strike');
  assert.equal(shatter.e.state, 'stunned'); assert.equal(shatter.spill, 0); assert.notEqual(wild.e.state, 'stunned'); assert.ok(wild.spill > still.spill && still.spill > 0); assert.ok(still.held && !wild.held); assert.ok(all.held && all.e.state === 'stunned' && all.spill > wild.spill);
  assert.equal(new Set([shatter, wild, still, all].map((v) => v.text)).size, 4);
  const f = new Field('arcanist'), e = f.foe(0, 4); f.hold(e); f.use('fireball', e); f.run(15); f.do({ c: 'target', id: e.id }); assert.deepEqual(f.sim.snapshot().players[0].omens, [false, false, false], 'signs fade');
});

test('answers need a heavy attack and the right moment', () => {
  for (const [cls, id] of [['templar', 'answering_shield'], ['arcanist', 'mirror_page'], ['ranger', 'fox_step'], ['reaver', 'open_guard']] as [ClassId, DeepId][]) {
    const f = new Field(cls), e = f.foe(0, 2.4); let hp = 0; const back = f.loss(e, () => f.heavy(e, () => { hp = f.p.save.hp; f.use(id); }));
    assert.ok(back > 60, `${id} returned ${back}`); assert.equal(f.last!.well, true, id); if (id === 'open_guard') assert.ok(f.p.save.hp < hp && e.dots.some((d) => d.key === 'rend')); else assert.ok(f.p.save.hp >= hp, `${id} stops the blow`);
    if (id === 'answering_shield') assert.equal(e.state, 'stunned'); if (id === 'mirror_page') assert.equal(e.signs.length, 1); if (id === 'fox_step') { assert.ok(dist2(f.p.x, f.p.z, e.x, e.z) > 9); assert.ok(e.rootUntil > f.sim.time); }
    // Far too early: the blow lands, and the whole cooldown is lost.
    const g = new Field(cls), s = g.foe(0, 2.4); const none = g.loss(s, () => g.heavy(s, () => { hp = g.p.save.hp; g.use(id); }, ANSWER_WINDOW + 0.12)); assert.equal(none, 0, `${id} too early`); assert.ok(g.p.save.hp < hp); assert.equal(g.last!.well, false); assert.equal(Math.round(time(g, id)), ABILITIES[id].cooldown);
    // A light blow never sets it off.
    const w = new Field(cls), wolf = w.foe(0, 2, 1e6, 'wolf'); wolf.damage = 15; w.sim.ai.provoke(wolf, 'me'); const light = w.loss(wolf, () => w.run(6, () => { w.p.save.mp = 99; w.sim.handle('me', { c: 'ability', id, target: null }); })); assert.equal(light, 0, `${id} against a wolf`);
  }
});

test('places: the road, the star, the line and the debt', () => {
  let f = new Field('templar'); const row = [3, 6, 9].map((z) => f.foe(0, z)); f.hold(...row); f.use('road_of_light'); assert.equal(f.p.cooldowns.road_of_light, undefined); const mp = (f.p.save.mp = 5); f.p.gcdUntil = 0;
  const near = f.loss(row[0], () => f.do({ c: 'ability', id: 'road_of_light', target: null })); assert.equal(near, 0, 'no road without a walk'); assert.ok(f.p.save.mp >= mp, 'the second press is free');
  f = new Field('templar'); const line = [3, 6, 9].map((z) => f.foe(0, z)); f.hold(...line); f.use('road_of_light'); f.at(0, 13); f.use('road_of_light'); assert.ok(line.every((e) => e.hp < e.maxHp)); assert.equal(f.last!.well, true);
  f = new Field('templar'); f.use('road_of_light'); f.run(12.5); assert.equal(f.p.deep.post, null); assert.ok(f.p.cooldowns.road_of_light, 'a forgotten lantern costs time');

  f = new Field('arcanist'); let a = f.foe(0, 1), b = f.foe(1.5, 0); f.hold(a, b); f.use('falling_star'); f.run(2.6); assert.ok(f.p.save.hp < f.p.stats.maxHp * 0.8, 'it burns whoever stays'); assert.equal(f.last!.well, false); assert.ok(a.hp < a.maxHp);
  f = new Field('arcanist'); a = f.foe(0, 1); b = f.foe(1.5, 0); f.hold(a, b); f.use('falling_star'); f.at(0, 12); f.run(2.6); assert.equal(Math.round(f.p.save.hp), f.p.stats.maxHp); assert.equal(f.last!.well, true);
  f = new Field('arcanist'); f.p.save.hp = 5; f.use('falling_star'); f.run(2.6); assert.equal(f.p.dead, false, 'it never kills its caller');

  f = new Field('ranger'); f.use('briar_line'); f.at(0, 1); f.use('briar_line'); assert.ok(f.p.deep.post, 'too short to tie'); f.at(10, 0); f.use('briar_line'); assert.equal(f.p.deep.lines.length, 1); f.at(5, -5);
  a = f.foe(5, 6); f.sim.ai.provoke(a, 'me'); f.run(3); assert.equal(f.last!.result, 'Caught'); assert.ok(a.rootUntil > 0 && a.hp < a.maxHp); const once = a.hp; f.run(4); assert.equal(a.hp, once, 'each enemy once'); f.run(12); assert.equal(f.p.deep.lines.length, 0);

  f = new Field('reaver'); a = f.foe(0, 2.5); f.hold(a); f.use('shared_debt', a); assert.equal(f.p.cooldowns.shared_debt, undefined, 'one alone cannot share'); b = f.foe(3, 3); const c = f.foe(-3, 3, 4000), far = f.foe(0, 25); f.hold(b, c, far); f.use('shared_debt', a);
  const share = f.loss(b, () => f.use('crimson_feast', a)), hit = a.maxHp - a.hp; assert.ok(Math.abs(share / hit - 0.45) < 0.02); assert.equal(far.hp, far.maxHp); c.hp = 1; const burst = f.loss(b, () => { f.use('rend', a); f.run(0.1); }); assert.equal(c.state, 'dead'); assert.ok(burst > share * 0.4); assert.equal(b.state, 'stunned');
});

test('the drawn arrow is lost by moving, and a reckoning that kills pays back', () => {
  const f = new Field('ranger'), e = f.foe(0, 18); f.hold(e); f.do({ c: 'ability', id: 'forty_first_arrow', target: e.id }); f.run(0.8); f.do({ c: 'move', x: 0.3, y: heightAt(0.3, 0), z: 0, yaw: 0, g: true }); f.run(1.5); assert.equal(e.hp, e.maxHp); assert.equal(f.p.cooldowns.forty_first_arrow, undefined);
  const r = new Field('reaver'), v = r.foe(0, 2.5, 20); r.hold(v); r.p.save.hp *= 0.5; const hp = r.p.save.hp; r.use('red_reckoning', v); assert.equal(v.state, 'dead'); assert.ok(r.p.save.hp > hp); assert.equal(r.p.cooldowns.red_reckoning, undefined);
  const w = r.foe(0, 2.5); r.hold(w); const before = r.p.save.hp; r.use('red_reckoning', w); assert.ok(r.p.save.hp < before * 0.85, 'a bad sum costs blood');
});

test('dying or leaving clears what deep spells left behind', () => {
  const f = new Field('ranger'); f.use('briar_line'); f.at(8, 0); f.use('briar_line'); f.sim.killPlayer(f.p); f.drain(); assert.equal(f.p.deep.lines.length, 0); assert.ok(f.events.filter((e) => e.e === 'zoneEnd').length >= 2); f.run(1);
});

test('each lesson lends its spell and wants it used well', () => {
  for (const cls of DEEP_CLASSES) {
    const list = QUEST_LIST.filter((q) => q.chapter === 'deep' && q.cls === cls); assert.deepEqual(list.map((q) => q.lends), DEEP_SPELLS[cls].map((a) => a.id)); for (const a of DEEP_SPELLS[cls]) assert.equal(new Set(SPELLBOOK[a.id].pages).size, 3);
    const f = new Field(cls), s = f.p.save, id = list[0].id, n = NPC_BY_ID[CALLINGS[cls].teacher]; s.spells = CLASS_ABILITIES[cls].slice(0, 4).map((a) => a.id); s.quests.q4 = { status: 'done', progress: [5] }; assert.ok(!isAvailable(s, id), 'the ordinary spells come first'); s.spells = CLASS_ABILITIES[cls].map((a) => a.id); assert.ok(isAvailable(s, id));
    f.at(n.x, n.z + 1.5); f.do({ c: 'accept', quest: id }); assert.ok(knows(s, list[0].lends!)); assert.ok(f.events.some((e) => e.e === 'story'));
    f.at(0, 0); const e = f.foe(0, cls === 'ranger' ? 8 : 2.5); f.hold(e); e.rootUntil = 0; f.use(list[0].lends!, e); assert.equal(s.quests[id]!.progress[0], 0, 'using it blindly does not count');
    if (cls === 'reaver') { f.p.cooldowns = {}; f.use('blood_howl'); f.use('rend', e); f.use('red_reckoning', e); assert.equal(s.quests[id]!.progress[0], 1); }
    // Saved in the middle of a lesson, or before deep spells existed.
    const back = sanitizeSave(JSON.parse(JSON.stringify(s)))!; assert.ok(knows(back, list[0].lends!)); assert.equal(back.quests[id]?.status, 'active');
    const old = JSON.parse(JSON.stringify(s)); delete old.quests[id]; old.spells = old.spells.slice(0, 5); assert.equal(sanitizeSave(old)!.spells.length, 5); old.spells = [...old.spells, DEEP_SPELLS[cls === 'templar' ? 'ranger' : 'templar'][0].id]; assert.equal(sanitizeSave(old)!.spells.length, 5, 'not the spells of another class');
  }
  assert.ok(QUESTS['t6' as QuestId]);
});
