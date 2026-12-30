import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABILITIES, ANSWER_WINDOW, CALLINGS, CLASS_ABILITIES, CLASS_IDS, createCharacter, DEEP_SPELLS, dist2, GameSim, heightAt, isAvailable, knows, NPC_BY_ID, OMENS_OF, QUEST_LIST, QUESTS, sanitizeSave, SPELLBOOK,
  type AbilityId, type ClassId, type Command, type DeepId, type Enemy, type EnemyType, type QuestId, type SimEvent,
} from '../shared/src/index';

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
  do(cmd: Command) { this.sim.handle('me', cmd); this.drain(); return this; }
  drain() { for (const o of this.sim.drain()) this.events.push(o.ev); }
  run(seconds: number, each?: () => void) { for (let i = 0; i < seconds * 30; i++) { each?.(); this.sim.step(1 / 30); this.drain(); } }
  foe(x: number, z: number, hp = 1e6, type: EnemyType = 'skeleton'): Enemy { const e = this.sim.summon(type, x, z, 6, null, 'field'); e.hp = e.maxHp = hp; e.damage = 0.01; return e; }
  /** With as much of the resource as `mp`, or all of it. */
  use(id: AbilityId, target: Enemy | null = null, mp = Infinity) { this.p.gcdUntil = 0; this.p.save.mp = Math.min(this.p.stats.maxMp, ABILITIES[id].mana > 4 ? Infinity : mp); this.do({ c: 'ability', id, target: target?.id ?? null }); if (this.p.casting) this.run(ABILITIES[id].castTime + 0.05); }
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
  const ratio: Record<string, number> = {}, setups: Record<ClassId, (f: Field, e: Enemy) => void> = {
    templar: (f, e) => { f.use('divine_shield'); f.use('consecration'); f.use('shield_bash', e); },
    arcanist: (f, e) => { f.use('fireball', e); f.run(0.5); f.use('frost_nova'); f.use('lightning_strike', e); },
    ranger: (f, e) => { f.use('venom_arrow', e); f.run(0.5); f.use('bramble_snare', e); },
    reaver: (f, e) => { e.hp = e.maxHp * 0.39; f.use('blood_howl'); f.use('rend', e); },
    nightblade: (f, e) => { f.use('crippling_cut', e); f.use('veil_of_shadows'); f.at(0, 5); e.yaw = Math.PI; },
    bloodweaver: (f, e) => { f.use('siphon_life', e); f.use('crimson_chains', e); f.use('blood_pact'); f.full(); },
    warden: (f, e) => { f.use('spirit_companion'); f.do({ c: 'target', id: e.id }).do({ c: 'attack', on: true }); f.run(1.5); f.use('thornbind'); f.p.deep.hurtAt = f.sim.time; },
    soulbinder: (f, e) => { f.use('wraithcall'); f.p.cooldowns = {}; f.use('wraithcall'); f.do({ c: 'target', id: e.id }).do({ c: 'attack', on: true }); f.run(2); f.use('soul_chains', e); f.p.save.mp = 6; },
  };
  for (const cls of CLASS_IDS) {
    const id = OMENS_OF[cls]!, z = cls === 'ranger' ? 16 : 2.5, cold = new Field(cls), a = cold.foe(0, cls === 'ranger' ? 8 : z); cold.hold(a); a.rootUntil = 0;
    if (cls === 'nightblade') a.yaw = Math.PI; const mashed = cold.loss(a, () => cold.use(id, a, 2)); assert.equal(cold.last!.well, false); assert.equal(Math.round(time(cold, id)), ABILITIES[id].cooldown);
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
  for (const [cls, id] of [['templar', 'answering_shield'], ['arcanist', 'mirror_page'], ['ranger', 'fox_step'], ['reaver', 'open_guard'], ['nightblade', 'other_side'], ['warden', 'standing_stone'], ['soulbinder', 'stand_in']] as [ClassId, DeepId][]) {
    const f = new Field(cls), e = f.foe(0, 2.4); let hp = 0; const back = f.loss(e, () => f.heavy(e, () => { hp = f.p.save.hp; f.use(id); }));
    assert.ok(back > 60, `${id} returned ${back}`); assert.equal(f.last!.well, true, id); if (id === 'open_guard') assert.ok(f.p.save.hp < hp && e.dots.some((d) => d.key === 'rend')); else assert.ok(f.p.save.hp >= hp, `${id} stops the blow`);
    if (id === 'answering_shield') assert.equal(e.state, 'stunned'); if (id === 'mirror_page') assert.equal(e.signs.length, 1); if (id === 'fox_step') { assert.ok(dist2(f.p.x, f.p.z, e.x, e.z) > 9); assert.ok(e.rootUntil > f.sim.time); }
    if (id === 'other_side') { assert.equal(e.state, 'stunned'); assert.ok(Math.abs(Math.atan2(Math.sin(e.yaw - Math.atan2(f.p.x - e.x, f.p.z - e.z)), Math.cos(e.yaw - Math.atan2(f.p.x - e.x, f.p.z - e.z)))) > 2, 'out on the far side'); } if (id === 'standing_stone') assert.ok(e.rootUntil > f.sim.time);
    // Far too early: the blow lands, and the whole cooldown is lost.
    const g = new Field(cls), s = g.foe(0, 2.4); const none = g.loss(s, () => g.heavy(s, () => { hp = g.p.save.hp; g.use(id); }, ANSWER_WINDOW + 0.12)); assert.ok(none < (cls === 'warden' ? 12 : 1), `${id} too early`); /* A Warden's thorns prick in any case. */ assert.ok(g.p.save.hp < hp); assert.equal(g.last!.well, false); assert.equal(Math.round(time(g, id)), ABILITIES[id].cooldown);
    // A light blow never sets it off.
    const w = new Field(cls), wolf = w.foe(0, 2, 1e6, 'wolf'); wolf.damage = 15; w.sim.ai.provoke(wolf, 'me'); const light = w.loss(wolf, () => w.run(6, () => { w.p.save.mp = 99; w.sim.handle('me', { c: 'ability', id, target: null }); })); assert.ok(light < (cls === 'warden' ? 30 : 1), `${id} against a wolf`);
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

  f = new Field('reaver'); a = f.foe(0, 2.5); f.hold(a); f.use('shared_debt', a); assert.equal(f.p.cooldowns.shared_debt, undefined, 'one alone cannot share'); b = f.foe(3, 3); const c = f.foe(-3, 3, 4000, 'bandit'), far = f.foe(0, 25); f.hold(b, c, far); f.use('shared_debt', a);
  const share = f.loss(b, () => f.use('crimson_feast', a)), hit = a.maxHp - a.hp; assert.ok(Math.abs(share / hit - 0.45) < 0.02); assert.equal(far.hp, far.maxHp); c.hp = 1; const burst = f.loss(b, () => { f.use('rend', a); f.run(0.1); }); assert.equal(c.state, 'dead'); assert.ok(burst > share * 0.4); assert.equal(b.state, 'stunned');
});

test('the drawn arrow is lost by moving, and a reckoning that kills pays back', () => {
  const f = new Field('ranger'), e = f.foe(0, 18); f.hold(e); f.do({ c: 'ability', id: 'forty_first_arrow', target: e.id }); f.run(0.8); f.do({ c: 'move', x: 0.3, y: heightAt(0.3, 0), z: 0, yaw: 0, g: true }); f.run(1.5); assert.equal(e.hp, e.maxHp); assert.equal(f.p.cooldowns.forty_first_arrow, undefined);
  const r = new Field('reaver'), v = r.foe(0, 2.5, 20); r.hold(v); r.p.save.hp *= 0.5; const hp = r.p.save.hp; r.use('red_reckoning', v); assert.equal(v.state, 'dead'); assert.ok(r.p.save.hp > hp); assert.equal(r.p.cooldowns.red_reckoning, undefined);
  const w = r.foe(0, 2.5); r.hold(w); const before = r.p.save.hp; r.use('red_reckoning', w); assert.ok(r.p.save.hp < before * 0.85, 'a bad sum costs blood');
});

test('a full cup is drunk or thrown, and waits for neither for ever', () => {
  const fill = () => { const f = new Field('bloodweaver'), e = f.foe(0, 2.4); f.heavy(e, () => f.use('red_cup')); assert.ok(f.p.deep.cup, 'it should be full'); assert.equal(f.last!.well, true); assert.equal(f.p.cooldowns.red_cup, undefined); assert.ok(f.sim.self('me')!.boons.some((b) => b.id === 'red_cup')); return { f, e }; };
  const a = fill(); a.f.p.save.hp = 10; a.f.p.save.mp = 0; a.f.p.gcdUntil = 0; a.f.do({ c: 'ability', id: 'red_cup', target: null }); assert.ok(a.f.p.save.hp > a.f.p.stats.maxHp * 0.15, 'drinking heals, and is free'); assert.equal(a.f.p.deep.cup, null); assert.ok(time(a.f, 'red_cup') < ABILITIES.red_cup.cooldown * 0.7);
  const b = fill(), plain = new Field('bloodweaver'), pe = plain.foe(0, 2.4); plain.hold(pe); b.f.hold(b.e); const usual = plain.loss(pe, () => { plain.use('sanguine_bolt', pe); plain.run(1); }), thrown = b.f.loss(b.e, () => { b.f.use('sanguine_bolt', b.e); b.f.run(1); }); assert.ok(thrown > usual * 2.5, `${thrown} against ${usual}`);
  const c = fill(); c.f.hold(c.e); c.f.run(8.5); assert.equal(c.f.p.deep.cup, null); assert.ok(c.f.p.cooldowns.red_cup);
  const early = new Field('bloodweaver'), s = early.foe(0, 2.4); early.heavy(s, () => early.use('red_cup'), ANSWER_WINDOW + 0.12); assert.equal(early.p.deep.cup, null); assert.equal(Math.round(time(early, 'red_cup')), ABILITIES.red_cup.cooldown);
});

test('places of the younger classes: the shadow, the trade, the spear and the candles', () => {
  // Two ends are better than one, and far better than none.
  let f = new Field('nightblade'); let a = f.foe(1, 0), b = f.foe(0, 13); f.hold(a, b); f.use('two_places'); f.at(0, 12); f.use('two_places'); assert.ok(a.hp < a.maxHp && b.hp < b.maxHp); assert.equal(f.last!.well, true); assert.ok(dist2(f.p.x, f.p.z, 0, 0) < 0.1); const wide = b.maxHp - b.hp;
  f = new Field('nightblade'); a = f.foe(1, 0); f.hold(a); f.use('two_places'); f.use('two_places'); assert.equal(f.last!.well, false); assert.ok(a.maxHp - a.hp < wide * 0.45); f = new Field('nightblade'); f.use('two_places'); f.at(0, 30); f.use('two_places'); assert.ok(f.p.deep.post, 'too far'); f.run(12.5); assert.equal(f.p.deep.post, null); assert.ok(f.p.cooldowns.two_places);

  const deal = (mine: number, its: number) => { const g = new Field('bloodweaver'), e = g.foe(0, 5); g.hold(e); e.hp = e.maxHp * its; g.p.save.hp = g.p.stats.maxHp * mine; const hp = g.p.save.hp, hit = g.loss(e, () => g.use('even_trade', e)); return { hit, gain: g.p.save.hp - hp, well: g.last!.well, dead: g.p.dead }; };
  const bold = deal(0.1, 1), mild = deal(0.8, 1), wrong = deal(1, 0.3); assert.ok(bold.well && !mild.well && !wrong.well); assert.ok(bold.hit > mild.hit * 2.5 && mild.hit > wrong.hit); assert.ok(bold.gain > 0 && wrong.gain < 0); const brink = deal(0.02, 0.01); assert.ok(!brink.dead && brink.gain <= 0, 'it never kills its caller');

  const stand = (seconds: number) => { const g = new Field('warden'), e = g.foe(0, 3); g.hold(e); g.use('hold_ground'); g.run(seconds, () => g.hold(e)); const hit = g.loss(e, () => g.use('hold_ground')); return { hit, well: g.last!.well }; };
  const one = stand(2.3), three = stand(6.3), five = stand(10.3); assert.ok(!one.well && three.well && five.well); assert.ok(five.hit > three.hit * 1.6 && three.hit > one.hit * 1.8);
  f = new Field('warden'); f.use('hold_ground'); f.run(6.3); assert.ok(f.sim.self('me')!.boons.some((v) => v.id === 'hold_ground')); f.at(5, 0); f.run(0.1); assert.equal(f.last!.result, 'You gave ground'); assert.equal(f.p.deep.rings, null); assert.equal(Math.round(time(f, 'hold_ground')), ABILITIES.hold_ground.cooldown);

  const field = (r: number) => { const g = new Field('soulbinder'), e = g.foe(0, r * 0.6), out = g.foe(0, -6); g.hold(e, out); e.rootUntil = 0; for (const [x, z] of [[-r, 0], [r, 0], [0, r * 1.7]]) { g.at(x, z); g.use('quiet_field'); } assert.equal(out.hp, out.maxHp, 'nobody outside'); assert.ok(e.rootUntil > g.sim.time); assert.equal(g.p.deep.candles.length, 0); return { hit: e.maxHp - e.hp, well: g.last!.well }; };
  const small = field(2.6), large = field(6); assert.ok(small.well && !large.well); assert.ok(small.hit > large.hit * 1.5); f = new Field('soulbinder'); f.use('quiet_field'); f.at(1, 0); f.use('quiet_field'); assert.equal(f.p.deep.candles.length, 1, 'too close together'); f.run(16.5); assert.equal(f.p.deep.candles.length, 0); assert.ok(f.p.cooldowns.quiet_field);
});

test('a quiet kill opens the Veil, a true name raises the dead, and a closed hedge keeps the wolf', () => {
  let f = new Field('nightblade'), e = f.foe(0, 2.5, 5); f.hold(e); f.use('veil_of_shadows'); assert.ok(f.p.cooldowns.veil_of_shadows); f.use('quiet_work', e); assert.equal(e.state, 'dead'); assert.equal(f.p.cooldowns.veil_of_shadows, undefined);
  f = new Field('soulbinder'); e = f.foe(0, 6, 5); f.hold(e); f.use('true_name', e); assert.equal(e.state, 'dead'); assert.equal(f.sim.allies.length, 1); assert.equal(f.last!.well, true); f.run(16); assert.equal(f.sim.allies.length, 0);
  f = new Field('soulbinder'); e = f.foe(0, 2.4); f.use('wraithcall'); f.heavy(e, () => f.use('stand_in')); assert.equal(f.sim.allies.length, 0, 'it went in your place'); assert.equal(f.last!.result, 'Somebody else');
  f = new Field('warden'); e = f.foe(0, 2.5); const other = f.foe(1.5, 3), far = f.foe(9, 3); f.hold(e, other, far); f.use('spirit_companion'); const until = f.sim.allies[0].until; f.p.deep.hurtAt = f.sim.time; f.use('closing_hedge', e); assert.ok(f.sim.allies[0].until > until + 7); assert.ok(other.hp < other.maxHp && far.hp === far.maxHp);
  f = new Field('bloodweaver'); e = f.foe(0, 5); f.hold(e); f.use('siphon_life', e); f.use('boiling_point', e); assert.ok(!e.dots.some((d) => d.key === 'siphon_life'), 'nothing is left to draw'); assert.ok(f.p.absorb > 0, 'what you cannot use becomes a shield');
});

test('dying or leaving clears what deep spells left behind', () => {
  const f = new Field('ranger'); f.use('briar_line'); f.at(8, 0); f.use('briar_line'); f.sim.killPlayer(f.p); f.drain(); assert.equal(f.p.deep.lines.length, 0); assert.ok(f.events.filter((e) => e.e === 'zoneEnd').length >= 2); f.run(1);
});

test('each lesson lends its spell and wants it used well', () => {
  for (const cls of CLASS_IDS) {
    const list = QUEST_LIST.filter((q) => q.chapter === 'deep' && q.cls === cls); assert.deepEqual(list.map((q) => q.lends), DEEP_SPELLS[cls].map((a) => a.id)); for (const a of DEEP_SPELLS[cls]) assert.equal(new Set(SPELLBOOK[a.id].pages).size, 3);
    const f = new Field(cls), s = f.p.save, id = list[0].id, n = NPC_BY_ID[CALLINGS[cls].teacher]; s.spells = CLASS_ABILITIES[cls].slice(0, -1).map((a) => a.id); s.quests.q4 = { status: 'done', progress: [5] }; assert.ok(!isAvailable(s, id), 'the ordinary spells come first'); s.spells = CLASS_ABILITIES[cls].map((a) => a.id); assert.ok(isAvailable(s, id));
    f.at(n.x, n.z + 1.5); f.do({ c: 'accept', quest: id }); assert.ok(knows(s, list[0].lends!)); assert.ok(f.events.some((e) => e.e === 'story'));
    f.at(0, 0); const e = f.foe(0, cls === 'ranger' ? 8 : 2.5); f.hold(e); e.rootUntil = 0; e.yaw = Math.PI; f.use(list[0].lends!, e, 2); assert.equal(s.quests[id]!.progress[0], 0, 'using it blindly does not count');
    if (cls === 'reaver') { f.p.cooldowns = {}; f.use('blood_howl'); f.use('rend', e); f.use('red_reckoning', e); assert.equal(s.quests[id]!.progress[0], 1); }
    // Saved in the middle of a lesson, or before deep spells existed.
    const back = sanitizeSave(JSON.parse(JSON.stringify(s)))!; assert.ok(knows(back, list[0].lends!)); assert.equal(back.quests[id]?.status, 'active');
    const old = JSON.parse(JSON.stringify(s)); delete old.quests[id]; old.spells = old.spells.slice(0, 5); assert.equal(sanitizeSave(old)!.spells.length, 5); old.spells = [...old.spells, DEEP_SPELLS[cls === 'templar' ? 'ranger' : 'templar'][0].id]; assert.equal(sanitizeSave(old)!.spells.length, 5, 'not the spells of another class');
  }
  assert.ok(QUESTS['t6' as QuestId]);
});
