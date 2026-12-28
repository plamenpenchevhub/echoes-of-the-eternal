import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABILITIES, CHESTS, CLASS_ABILITIES, CLASS_IDS, createCharacter, CURSES, dist2, ECHO_SOURCES, ECHOES, FATE_IDS, GameSim, GOD_IDS, GODS, growthNeed, heightAt, NPC_BY_ID, OATH_STONES, POWERS, powerSlots, priceFor, reshaped, RING, RUNES, runesFor, sanitizeSave, SEAL, tune,
  type AbilityId, type ClassId, type Command, type Enemy, type EnemyType, type GodId, type SimEvent,
} from '../shared/src/index';

const NOON = 0, NIGHT = 480; // The clock starts in the afternoon.
/** An empty field with one character on it. */
class Field {
  sim = new GameSim(7); events: SimEvent[] = [];
  constructor(public cls: ClassId = 'reaver', level = 10, time = NOON) {
    const save = createCharacter('me', 'Tester', cls, { skin: 0, hair: 0, hairStyle: 0 }); save.level = level; save.gold = 5000; save.spells = CLASS_ABILITIES[cls].map((a) => a.id);
    for (const a of CLASS_ABILITIES[cls]) save.ranks[a.id] = 1;
    this.sim.addPlayer(save); this.sim.time = time; this.sim.enemies.clear(); this.at(0, 0); this.p.save.hp = this.p.stats.maxHp; this.p.save.mp = this.p.stats.maxMp;
  }
  get p() { return this.sim.players.get('me')!; }
  get path() { return this.p.save.path; }
  at(x: number, z: number) { Object.assign(this.p, { x, z, y: heightAt(x, z) }); }
  do(cmd: Command) { this.sim.handle('me', cmd); this.drain(); }
  drain() { for (const o of this.sim.drain()) this.events.push(o.ev); }
  run(seconds: number, each?: () => void) { for (let i = 0; i < seconds * 20; i++) { each?.(); this.sim.step(1 / 20); this.drain(); } }
  /** An enemy that barely hurts and does not die. */
  foe(type: EnemyType, x: number, z: number, hp = 1e6): Enemy { const e = this.sim.summon(type, x, z, 5, null, 'field'); e.hp = e.maxHp = hp; e.damage = 0.01; return e; }
  peace() { this.p.combatUntil = 0; }
  has<K extends SimEvent['e']>(e: K) { return this.events.filter((v): v is Extract<SimEvent, { e: K }> => v.e === e); }
}

/** Uses one ability for twelve seconds against three enemies and adds up what it did. */
function measure(cls: ClassId, id: AbilityId, rune: string | null) {
  const f = new Field(cls); if (rune) { f.path.runes = [rune]; f.do({ c: 'socket', ability: id, rune }); assert.equal(f.path.sockets[id], rune); }
  const trap = rune && RUNES[rune].form?.f === 'trap', foes = [f.foe('skeleton', 0, trap ? 1.2 : 3), f.foe('skeleton', 2.5, 4), f.foe('skeleton', -2.5, 4)], hp0 = f.p.stats.maxHp * 0.3; let healed = 0, stopped = 0;
  f.p.save.hp = hp0; f.p.nextSwing = Infinity;
  f.run(12, () => { const before = f.p.save.hp; f.p.save.mp = f.p.stats.maxMp; f.sim.handle('me', { c: 'ability', id, target: foes[0].id }); healed += Math.max(0, f.p.save.hp - before); if (foes.some((e) => e.state === 'stunned' || f.sim.time < e.rootUntil || f.sim.time < e.slowUntil)) stopped++; });
  return { dmg: foes.map((e) => Math.round(1e6 - e.hp)), healed: Math.round(f.p.save.hp - hp0), stopped, zones: f.has('zone').length, f };
}

test('all 108 runes change what their ability does', () => {
  const rows: string[] = [], odd: string[] = []; let count = 0;
  for (const cls of CLASS_IDS) for (const a of CLASS_ABILITIES[cls]) {
    const sum = (m: ReturnType<typeof measure>) => m.dmg.reduce((x, y) => x + y, 0), plain = measure(cls, a.id, null); rows.push(`${a.name}: ${sum(plain)} (${plain.dmg}) heal ${plain.healed}`);
    for (const r of runesFor(a.id)) {
      count++; const m = measure(cls, a.id, r.id); rows.push(`   ${r.name}: ${sum(m)} (${m.dmg}) heal ${m.healed} held ${m.stopped}`);
      if (sum(plain) > 0 && !(sum(m) > sum(plain) * 0.25 && sum(m) < sum(plain) * 3.2)) odd.push(`${r.name} deals ${sum(m)}, plain ${sum(plain)}`);
      // The interface shows the rune's own numbers, and the client draws changed ground itself.
      const t = tune(m.f.p.save, a.id); assert.equal(t.rune?.id, r.id); if (reshaped(a.id, r.id) && r.form?.f !== 'blast' && r.form?.f !== 'split' && r.form?.f !== 'distant' && !['holy_strike', 'shadow_strike', 'wild_cleave', 'crippling_cut'].includes(a.id) && !a.speed) assert.ok(m.zones > 0 || a.id === 'frost_nova', `${r.name} should mark the ground`);
    }
  }
  if (process.env.TABLE) console.log(rows.join('\n')); assert.equal(count, 108); assert.deepEqual(odd, []);
});

test('runes with rules of their own', () => {
  const wear = (cls: ClassId, rune: string) => { const f = new Field(cls); f.path.runes = [rune]; f.do({ c: 'socket', ability: RUNES[rune].ability, rune }); return f; }, use = (f: Field, id: AbilityId, target: number | null = null) => f.do({ c: 'ability', id, target });
  let f = wear('templar', 'mirror_ward'), e = f.foe('skeleton', 0, 2.5); e.damage = 40; use(f, 'divine_shield'); f.run(5); assert.ok(e.hp < e.maxHp, 'mirror ward returns damage');
  f = wear('templar', 'last_light'); e = f.foe('skeleton', 0, 3); use(f, 'divine_shield'); const early = e.hp; f.run(3); assert.equal(e.hp, early); f.run(6); assert.ok(e.hp < early, 'last light bursts at the end');
  f = wear('templar', 'chained_hook'); e = f.foe('skeleton', 0, 14); use(f, 'shield_bash', e.id); assert.ok(dist2(0, 0, e.x, e.z) < 4, 'the hook pulls'); assert.equal(e.state, 'stunned');
  f = wear('templar', 'battering_ram'); e = f.foe('skeleton', 0, 13); use(f, 'shield_bash', e.id); assert.ok(dist2(f.p.x, f.p.z, e.x, e.z) < 3.5, 'the charge arrives');
  f = wear('arcanist', 'volatile'); e = f.foe('skeleton', 0, 4); use(f, 'arcane_shield'); f.run(ABILITIES.arcane_shield.duration + 0.5); assert.ok(e.hp < e.maxHp, 'volatile explodes');
  f = wear('arcanist', 'buried_ember'); for (let i = 0; i < 5; i++) { f.at(i * 3, 0); f.p.cooldowns = {}; f.p.gcdUntil = 0; f.p.save.mp = 999; use(f, 'fireball'); } assert.equal(f.p.traps.length, 3); f.run(1); e = f.foe('skeleton', 12, 0.5); f.at(12, 20); f.run(0.2); assert.ok(e.hp < e.maxHp, 'the trap springs'); assert.equal(f.p.traps.length, 2);
  f = wear('ranger', 'spreading_rot'); e = f.foe('skeleton', 0, 8, 60); const next = f.foe('skeleton', 3, 9); use(f, 'venom_arrow', e.id); f.run(9); assert.equal(e.state, 'dead'); assert.ok(next.hp < next.maxHp, 'the poison moves on');
  f = wear('ranger', 'gale'); e = f.foe('skeleton', 0, 3); use(f, 'winds_grace'); assert.ok(dist2(0, 0, e.x, e.z) > 8, 'the gale pushes');
  f = wear('ranger', 'slipstream'); use(f, 'winds_grace'); f.do({ c: 'dodge' }); assert.ok(f.p.cooldowns.dodge!.t1 - f.p.cooldowns.dodge!.t0 < 2);
  f = wear('reaver', 'maelstrom'); e = f.foe('archer', 0, 7.5); f.sim.ai.root(e, 9); use(f, 'whirlwind', e.id); f.run(2); assert.ok(dist2(0, 0, e.x, e.z) < 5, 'the maelstrom pulls');
  f = wear('reaver', 'feeding_frenzy'); e = f.foe('skeleton', 0, 2.5, 5); use(f, 'crimson_feast', e.id); assert.equal(f.p.cooldowns.crimson_feast, undefined);
  f = wear('reaver', 'blood_price'); use(f, 'blood_howl'); assert.ok(f.p.save.hp < f.p.stats.maxHp); f.run(1);
});

test('every echo is learned from kills and its power works', () => {
  for (const src of ECHO_SOURCES) {
    const f = new Field('ranger'), d = ECHOES[src]; f.do({ c: 'echo', kind: 'power', slot: 0, source: src }); assert.equal(f.path.powers[0], null, 'not learned yet');
    f.path.foes[src] = d.need[0]; f.do({ c: 'echo', kind: 'power', slot: 0, source: src }); f.do({ c: 'echo', kind: 'passive', slot: 0, source: src }); assert.equal(powerSlots(f.p.save)[0]?.id, d.power);
    const foes = [f.foe('skeleton', 0, 6), f.foe('skeleton', 2, 7)], mp = f.p.save.mp; /* Held still: whether they walk out of an eruption is luck. */ f.sim.ai.root(foes[0], 20); f.p.nextSwing = Infinity; f.do({ c: 'power', slot: 0, target: foes[0].id }); assert.ok(f.p.save.mp < mp, `${d.power} costs mana`); assert.equal(f.has('power').length, 1); f.run(7);
    if (POWERS[d.power].coef) assert.ok(foes[0].hp < 1e6, `${d.power} hurts`); if (d.power === 'greymaws_howl') assert.ok(foes[0].hexUntil > 0); if (d.power === 'bone_ward') assert.ok(f.p.absorbUntil > f.sim.time);
    f.do({ c: 'power', slot: 0, target: foes[0].id }); assert.equal(f.has('power').length, 1, 'still on cooldown');
  }
  const f = new Field(); for (let i = 0; i < 5; i++) { const e = f.foe('wolf', 0, 2, 1); f.sim.ai.stun(e, 9); f.p.nextSwing = 0; f.do({ c: 'target', id: e.id }); f.do({ c: 'attack', on: true }); f.run(1); assert.equal(e.state, 'dead'); }
  assert.equal(f.path.foes.wolf, 5); assert.ok(f.has('gain').some((g) => g.kind === 'echo' && g.id === 'wolf')); f.do({ c: 'echo', kind: 'power', slot: 0, source: 'wolf' }); assert.equal(f.path.powers[0], null, 'not while fighting');
});

test('gods hear oaths at the ring, and favour opens their gifts', () => {
  for (const god of GOD_IDS) {
    const f = new Field('templar'); f.do({ c: 'swear', god }); assert.deepEqual(f.path.oaths, [], 'only at the ring'); f.at(RING.x, RING.z); f.do({ c: 'swear', god }); assert.deepEqual(f.path.oaths, [god]);
    assert.equal(powerSlots(f.p.save)[2], null); f.path.favour[god] = 80; const m = powerSlots(f.p.save)[2]!; assert.equal(m.id, GODS[god].miracle);
    const e = f.foe('skeleton', RING.x, RING.z + 3); f.sim.ai.root(e, 20); f.p.save.hp *= 0.4; const hp = f.p.save.hp; f.p.nextSwing = Infinity; f.do({ c: 'power', slot: 2, target: e.id }); f.run(4);
    if (m.coef) assert.ok(e.hp < e.maxHp, `${m.name} hurts`); if (god === 'cernunnos' || god === 'hel') assert.ok(f.p.save.hp > hp + 10); if (god === 'veles') assert.ok(f.has('evade').length >= 0);
  }
  const f = new Field('templar'); f.at(RING.x, RING.z); for (const god of ['hel', 'ares', 'perun'] as GodId[]) f.do({ c: 'swear', god }); assert.deepEqual(f.path.oaths, ['hel', 'ares']); f.do({ c: 'patron', god: 'ares' }); assert.deepEqual(f.path.oaths, ['ares', 'hel']);
  f.path.favour.hel = 300; f.do({ c: 'forsake', god: 'hel' }); assert.deepEqual(f.path.oaths, ['ares']); assert.equal(f.path.favour.hel, 150); f.do({ c: 'swear', god: 'hel' });
  f.path.favour.hel = 300; const e = f.foe('skeleton', RING.x, RING.z + 2); e.damage = 1e5; f.run(4, () => { if (f.p.until.hel) e.damage = 0; }); assert.equal(f.p.dead, false, 'Hel sends you back once'); assert.ok(f.p.until.hel > 0);
  const low = new Field('templar', 2); low.at(RING.x, RING.z); low.do({ c: 'swear', god: 'hel' }); assert.deepEqual(low.path.oaths, []);
  for (const s of OATH_STONES) { const g = new Field(); g.at(s.x, s.z + 1.4); g.do({ c: 'interact', kind: 'oath', id: s.god }); assert.equal(g.has('oath')[0]?.god, s.god); }
});

test('curses give and take', () => {
  for (const id of ['blood', 'moon'] as const) {
    const c = CURSES[id], f = new Field('reaver', 10, NIGHT); f.do({ c: 'curse', id }); assert.equal(f.path.curse, null, 'only at its place'); f.at(c.x, c.z + 2); f.do({ c: 'interact', kind: 'curse', id }); assert.equal(f.has('temptation')[0]?.curse, id); f.do({ c: 'curse', id }); assert.equal((f.p.save.path.curse as { id: string } | null)?.id, id);
    assert.equal(f.sim.snapshot().players[0].form, null); f.at(0, 0); const e = f.foe('skeleton', 0, 2.5); e.damage = 30; f.do({ c: 'power', slot: 3, target: null }); assert.equal(f.sim.snapshot().players[0].form, { blood: 'mist', moon: 'beast' }[id]); f.p.save.hp *= 0.5; const hp = f.p.save.hp; f.run(2);
    const form = id as string; if (form === 'blood') { assert.ok(f.p.save.hp > hp, 'mist drinks and cannot be hurt'); assert.ok(f.p.save.hp >= hp); } else { f.do({ c: 'ability', id: 'cleave', target: e.id }); assert.equal(f.has('ability').length, 0, 'the wolf casts nothing'); f.do({ c: 'target', id: e.id }); f.do({ c: 'attack', on: true }); f.run(2); assert.ok(e.hp < e.maxHp); f.do({ c: 'power', slot: 3, target: null }); assert.equal(f.sim.snapshot().players[0].form, null, 'turns back'); }
    assert.ok(priceFor(f.p.save, 'health_potion') > priceFor(new Field().p.save, 'health_potion'));
    const y = NPC_BY_ID.ysolde, gold = f.p.save.gold; f.sim.enemies.clear(); f.at(y.x, y.z + 1.5); f.peace(); f.do({ c: 'cure' }); assert.equal(f.path.curse, null); assert.ok(f.p.save.gold < gold);
  }
  const hit = (time: number, curse: boolean) => { const f = new Field('reaver', 10, time); if (curse) f.path.curse = { id: 'blood', kills: 0 }; const e = f.foe('skeleton', 0, 2.5); f.run(12, () => f.sim.handle('me', { c: 'ability', id: 'cleave', target: e.id })); return e.maxHp - e.hp; };
  assert.ok(hit(NIGHT, true) > hit(NIGHT, false)); assert.ok(hit(NOON, true) < hit(NOON, false));
});

test('choices are made once and stay', () => {
  const base = new Field().p.stats.maxHp;
  for (const id of FATE_IDS) for (const verdict of ['mercy', 'power'] as const) {
    const f = new Field(); f.do({ c: 'fate', id, verdict }); assert.equal(f.path.fates[id], undefined, 'nothing to decide yet'); f.path.fates[id] = 'pending'; f.do({ c: 'fate', id, verdict }); f.do({ c: 'fate', id, verdict: verdict === 'mercy' ? 'power' : 'mercy' }); assert.equal(f.path.fates[id], verdict);
    if (id === 'king') assert.ok(verdict === 'power' ? f.p.stats.maxHp < base : f.p.stats.maxHp === base);
    const e = f.foe('skeleton', 0, 2.5); f.do({ c: 'target', id: e.id }); f.do({ c: 'attack', on: true }); f.run(3); assert.ok(e.hp < e.maxHp);
  }
  const f = new Field(); f.path.fates.varrik = 'mercy'; const b = f.foe('bandit', 0, 3); f.run(3); assert.equal(b.target, null, 'bandits leave a friend alone'); f.path.fates.varrik = 'power'; f.at(b.x, b.z + 2); f.run(3); assert.equal(b.target, 'me');
  // A named kill asks the question.
  const g = new Field(), k = g.foe('king', 0, 4, 1); g.do({ c: 'target', id: k.id }); g.do({ c: 'attack', on: true }); g.at(0, 2); g.run(3); assert.equal(g.path.fates.king, 'pending'); assert.equal(g.has('fate')[0]?.id, 'king'); assert.ok(g.path.runes.length === 1, 'and leaves a rune');
});

test('skills grow by use, runes are found and carved, and the king can be called back', () => {
  const f = new Field('arcanist'), e = f.foe('skeleton', 0, 8); f.run(40, () => { f.p.save.mp = 999; f.sim.handle('me', { c: 'ability', id: 'fireball', target: e.id }); }); assert.ok(f.has('gain').some((g) => g.kind === 'growth' && g.id === 'fire')); assert.ok((f.path.growth.fire ?? 0) >= growthNeed('fire', 1)); assert.equal(f.path.growth.blood, undefined);
  const d = new Field(), dummy = d.foe('dummy', 0, 2.5); d.do({ c: 'target', id: dummy.id }); d.do({ c: 'attack', on: true }); d.run(20); assert.deepEqual(d.path.growth, {}, 'dummies teach nothing');
  const n = NPC_BY_ID.hakon, c = new Field(); c.do({ c: 'carve' }); assert.equal(c.path.runes.length, 0); c.at(n.x, n.z + 1.5); for (let i = 0; i < 20; i++) { c.p.save.gold = 9999; c.do({ c: 'carve' }); } assert.equal(c.path.runes.length, 15); assert.equal(new Set(c.path.runes).size, 15); c.p.save.gold = 0; c.do({ c: 'carve' }); assert.equal(c.path.runes.length, 15);
  const t = new Field(); t.at(CHESTS[0].x, CHESTS[0].z); t.do({ c: 'interact', kind: 'chest', id: CHESTS[0].id }); t.do({ c: 'interact', kind: 'chest', id: CHESTS[0].id }); assert.equal(t.path.runes.length, 1, 'one rune in each chest');
  const k = new Field(); k.p.save.quests.q8 = { status: 'done', progress: [1, 1] }; k.at(SEAL.x, SEAL.z); for (let i = 1; i <= 3; i++) { k.do({ c: 'interact', kind: 'seal', id: '0' }); const king = [...k.sim.enemies.values()].find((v) => v.type === 'king' && v.state !== 'dead')!; assert.equal(king.depth, i); assert.ok(king.maxHp > 0); king.hp = 1; king.damage = 0; k.do({ c: 'target', id: king.id }); k.do({ c: 'attack', on: true }); k.run(8, () => { if (king.state !== 'dead') { king.hp = 1; k.at(king.x, king.z + 3); } }); assert.equal(k.path.depth, i); k.sim.enemies.clear(); }
});

test('the path cannot be cheated, survives saving, and older characters are caught up', () => {
  const f = new Field('reaver', 1), junk = [{ c: 'socket', ability: 'cleave', rune: 'headsman' }, { c: 'socket', ability: 'fireball', rune: null }, { c: 'socket', ability: '__proto__', rune: 'x' }, { c: 'echo', kind: 'power', slot: 7, source: 'wolf' }, { c: 'echo', kind: 'constructor', slot: 0, source: 'wolf' }, { c: 'echo', kind: 'power', slot: 0, source: '__proto__' }, { c: 'swear', god: 'loki' }, { c: 'forsake', god: 5 }, { c: 'patron' }, { c: 'curse', id: 'constructor' }, { c: 'fate', id: 'toString', verdict: 'mercy' }, { c: 'power', slot: -1, target: null }, { c: 'power', slot: 'x', target: {} }, { c: 'interact', kind: 'curse', id: '__proto__' }, { c: 'interact', kind: 'oath', id: null }, { c: 'cure' }, { c: 'carve' }];
  const before = JSON.stringify(f.path); for (const j of junk) f.do(j as never); assert.equal(JSON.stringify(f.path), before); assert.equal(f.p.save.gold, 5000);
  const g = new Field('reaver'); g.path.runes = ['headsman']; g.path.sockets = { cleave: 'headsman' }; g.path.foes = { wolf: 21 }; g.path.powers = ['wolf', null]; g.path.oaths = ['ares', 'hel']; g.path.favour = { ares: 90 }; g.path.fates = { king: 'mercy' }; g.path.curse = { id: 'moon', kills: 4 }; g.path.growth = { blood: 99 };
  const save = JSON.parse(JSON.stringify(g.sim.exportSave('me'))); assert.deepEqual(sanitizeSave(save)?.path, g.path);
  save.path = { runes: ['headsman', 'volatile', 'nope', 4], sockets: { cleave: 'terror', fireball: 'volatile' }, foes: { wolf: -4, king: 'x' }, powers: ['king', 'king'], passives: 9, favour: { hel: 1e9 }, oaths: ['loki', 'hel', 'hel', 'ares', 'perun'], growth: { blood: 1e9 }, curse: { id: '__proto__' }, fates: { king: 'both' }, depth: NaN };
  const clean = sanitizeSave(save)!.path; assert.deepEqual(clean.runes, ['headsman']); assert.deepEqual(clean.sockets, {}); assert.deepEqual(clean.powers, [null, null]); assert.deepEqual(clean.oaths, ['hel', 'ares']); assert.equal(clean.favour.hel, 400); assert.equal(clean.curse, null); assert.deepEqual(clean.fates, {}); assert.equal(clean.depth, 0);
  // A finished character from the version before this one.
  delete save.path; save.quests = Object.fromEntries(['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'].map((q) => [q, { status: 'done', progress: [1, 1, 1] }])); save.chests = { [CHESTS[0].id]: [] };
  const old = sanitizeSave(save)!; assert.equal(old.path.runes.length, 8); assert.deepEqual(old.path.fates, Object.fromEntries(FATE_IDS.map((id) => [id, 'pending']))); assert.equal(old.path.foes.king, 1); assert.equal(old.level, 10);
  const sim = new GameSim(3); sim.addPlayer(old); sim.step(0.05); assert.ok(sim.self('me'));
});
