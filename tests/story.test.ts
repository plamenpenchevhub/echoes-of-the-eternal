import test from 'node:test';
import assert from 'node:assert/strict';
import { ARTS, ULTIMATES, CALLING_LETTER, CALLINGS, taughtBy, CLASS_ABILITIES, CLASS_IDS, createCharacter, DUELS, dist2, foeWaits, GameSim, heightAt, isAvailable, knows, NPC_BY_ID, pagesOpen, questLine, questMarkers, QUEST_LIST, QUESTS, reaction, RUNES, sanitizeSave, SPELLBOOK, SPOT_IDS, SPOT_QUEST, SPOTS, textOf, type CharacterSave, type ClassId, type Command, type QuestId, type SimEvent, type SpotId } from '../shared/src/index';

const LETTER = CALLING_LETTER, last = (cls: ClassId) => `${LETTER[cls]}5` as QuestId;
const fresh = (cls: ClassId) => createCharacter('me', 'Tester', cls, { skin: 0, hair: 0, hairStyle: 0 });
const finish = (s: CharacterSave, ...ids: QuestId[]) => { for (const id of ids) s.quests[id] = { status: 'done', progress: QUESTS[id].objectives.map((o) => o.count) }; };
class Stage {
  sim = new GameSim(5); events: SimEvent[] = [];
  constructor(public save: CharacterSave) { this.sim.addPlayer(save); this.sim.enemies.clear(); }
  get p() { return this.sim.players.get('me')!; }
  at(x: number, z: number) { Object.assign(this.p, { x, z, y: heightAt(x, z) }); }
  do(c: Command) { this.sim.handle('me', c); for (const o of this.sim.drain()) this.events.push(o.ev); }
  npc(id: string) { const n = NPC_BY_ID[id]; this.at(n.x, n.z + 1.5); this.do({ c: 'interact', kind: 'npc', id }); }
}

test('every quest can be reached, and every text and spot has a home', () => {
  for (const cls of CLASS_IDS) {
    const s = fresh(cls); finish(s, 'q1'); let n = 0;
    for (;;) { const q = QUEST_LIST.find((v) => v.chapter !== 'bounty' && isAvailable(s, v.id)); if (!q) break; n++; for (const t of [q.offer, q.progress, q.complete]) assert.ok(textOf(t, s).length > 20); finish(s, q.id); }
    const steps = Number(last(cls)[1]); assert.equal(n, 20 + steps, 'three of home, twelve more main quests, four about the Sundering, one of the people, and those of the class'); assert.ok(CLASS_ABILITIES[cls].every((a) => a.unlock <= 1 || QUEST_LIST.some((q) => q.teaches === a.id && s.quests[q.id])));
    for (const a of [ULTIMATES[cls], ...ARTS[cls]]) { assert.ok(QUEST_LIST.some((q) => taughtBy(q, cls) === a.id && s.quests[q.id]), `${a.id} is taught`); assert.equal(new Set(SPELLBOOK[a.id].pages).size, 3); }
    for (const a of CLASS_ABILITIES[cls]) assert.equal(new Set(SPELLBOOK[a.id].pages).size, 3);
    for (const o of QUESTS[last(cls)].choice!.options) assert.ok(CLASS_ABILITIES[cls].some((a) => a.id === RUNES[o.rune!].ability));
  }
  for (const id of SPOT_IDS) assert.ok(SPOT_QUEST[id], `${id} belongs to a quest`); assert.equal(pagesOpen(1), 1); assert.equal(pagesOpen(3), 2); assert.equal(pagesOpen(5), 3);
});

test('spells come from the story, not from levels', () => {
  const s = fresh('arcanist'); s.level = 10; const g = new Stage(s); g.do({ c: 'ability', id: 'frost_nova', target: null }); assert.equal(g.p.cooldowns.frost_nova, undefined); assert.ok(g.events.some((e) => e.e === 'notice' && e.text.includes('Elder Maren')));
  s.skillPoints = 9; g.do({ c: 'rank', ability: 'frost_nova' }); assert.equal(s.ranks.frost_nova, undefined);
  finish(s, 'q1'); g.npc('maren'); g.do({ c: 'accept', quest: 't1' }); assert.equal(s.quests.t1, undefined, 'not the story of another class'); g.do({ c: 'accept', quest: 'a1' });
  const spots = QUESTS.a1.objectives[0].type === 'find' ? QUESTS.a1.objectives[0].spots : []; g.do({ c: 'interact', kind: 'spot', id: spots[0] }); assert.deepEqual(s.found, [], 'too far away');
  g.do({ c: 'interact', kind: 'spot', id: 'm1_order' }); g.do({ c: 'interact', kind: 'spot', id: '__proto__' });
  assert.equal(questMarkers(QUESTS.a1, s.quests.a1!, s).length, 3);
  for (const id of spots) { g.at(SPOTS[id].x, SPOTS[id].z); g.do({ c: 'interact', kind: 'spot', id }); g.do({ c: 'interact', kind: 'spot', id }); }
  assert.deepEqual(s.quests.a1, { status: 'ready', progress: [3] }); assert.equal(g.events.filter((e) => e.e === 'story').length, 3);
  g.npc('maren'); g.do({ c: 'turnin', quest: 'a1' }); assert.ok(knows(s, 'frost_nova')); assert.equal(s.path.runes.length, 0); g.do({ c: 'ability', id: 'frost_nova', target: null }); assert.ok(g.p.cooldowns.frost_nova);
  for (let i = 0; i < 4; i++) g.do({ c: 'rank', ability: 'frost_nova' }); assert.deepEqual(g.events.flatMap((e) => (e.e === 'gain' && e.kind === 'page' ? [e.rank] : [])), [2, 3]);
});

test('questions are asked when a quest ends, and the answer stays', () => {
  for (const cls of CLASS_IDS) for (const choice of [0, 1] as const) {
    const id = last(cls), s = fresh(cls); finish(s, 'q1'); s.quests[id] = { status: 'ready', progress: QUESTS[id].objectives.map((o) => o.count) }; const g = new Stage(s), rune = QUESTS[id].choice!.options[choice].rune!;
    g.npc(CALLINGS[cls].teacher); g.do({ c: 'turnin', quest: id }); g.do({ c: 'turnin', quest: id, choice: 7 as 0 }); assert.equal(s.quests[id]!.status, 'ready', 'it needs an answer');
    g.do({ c: 'turnin', quest: id, choice }); g.do({ c: 'turnin', quest: id, choice: choice ? 0 : 1 }); assert.equal(s.quests[id]!.choice, choice); assert.deepEqual(s.path.runes, [rune]); assert.ok(reaction(CALLINGS[cls].teacher, s));
    assert.equal(sanitizeSave(JSON.parse(JSON.stringify(s)))!.quests[id]!.choice, choice);
  }
  const s = fresh('ranger'); finish(s, 'q1'); s.quests.m3 = { status: 'active', progress: [0, 0, 0] }; const g = new Stage(s); assert.ok(questLine(s, 'milo')); for (const n of ['dobrava', 'ysolde', 'milo']) g.npc(n); assert.equal(s.quests.m3.status, 'ready'); g.npc('maren'); g.do({ c: 'turnin', quest: 'm3', choice: 0 });
  finish(s, 'q7'); assert.match(textOf(QUESTS.m4.offer, s), /asked me for a name/); s.quests.m3.choice = 1; assert.match(textOf(QUESTS.m4.offer, s), /let me keep/);
});

test('characters from version 11 keep their spells and their place in the story', () => {
  const old = (level: number, quests: Partial<Record<string, string>>) => { const s = JSON.parse(JSON.stringify(fresh('templar'))); delete s.spells; delete s.found; s.level = level; s.quests = Object.fromEntries(Object.entries(quests).map(([k, status]) => [k, { status, progress: QUESTS[k as QuestId].objectives.map((o) => (status === 'active' ? 0 : o.count)) }])); return sanitizeSave(s)!; };
  assert.deepEqual(old(1, { q1: 'active' }).spells, ['holy_strike', 'shield_bash']); assert.equal(old(3, { q1: 'done' }).spells.length, 4); assert.equal(old(4, { q1: 'done' }).spells.length, 5);
  const half = old(5, { q1: 'done', q2: 'done', q3: 'done', q4: 'active' }); assert.equal(half.quests.m1?.status, 'done'); assert.equal(half.quests.q4?.status, 'active'); assert.ok(isAvailable(half, 'm2')); assert.ok(isAvailable(half, 't1'));
  const all = old(10, { q1: 'done', q2: 'done', q3: 'done', q4: 'done', q5: 'done', q6: 'done', q7: 'done', q8: 'done' }); for (const id of ['m1', 'm2', 'm3', 'm4'] as const) assert.equal(all.quests[id]?.status, 'done'); assert.ok(isAvailable(all, 'm5')); assert.ok(isAvailable(all, 't1')); assert.ok(isAvailable(all, 'b4'));
  // Learning a spell that is already known costs nothing and breaks nothing.
  all.quests.t1 = { status: 'ready', progress: [3] }; const g = new Stage(all); g.npc('ysolde'); g.do({ c: 'turnin', quest: 't1' }); assert.equal(all.spells.length, 5); assert.ok(g.events.some((e) => e.e === 'story'));
  // Rubbish in a save is dropped.
  // What a finished quest taught comes back; the rest does not.
  const bad = JSON.parse(JSON.stringify(all)); bad.spells = ['whirlwind', 5, '__proto__']; bad.found = ['nope', 'm1_order']; bad.quests.t1.choice = 9; const clean = sanitizeSave(bad)!; assert.deepEqual(clean.spells, ['holy_strike', 'shield_bash', 'healing_light']); assert.deepEqual(clean.found, ['m1_order'] as SpotId[]); assert.equal(clean.quests.t1!.choice, undefined);
});

test('every class story has five parts, and a younger hero who had finished three goes on from there', () => {
  for (const cls of CLASS_IDS) { const l = LETTER[cls]; assert.equal(QUEST_LIST.filter((q) => q.chapter === 'calling' && q.cls === cls).length, 5); assert.equal(QUEST_LIST.filter((q) => q.chapter === 'calling' && q.cls === cls).reduce((n, q) => n + q.rewards.points!, 0), 1); assert.ok(QUESTS[`${l}5` as QuestId].choice); }
  for (const cls of ['nightblade', 'bloodweaver', 'warden', 'soulbinder'] as const) {
    const l = LETTER[cls], s = fresh(cls); finish(s, 'q1', 'q2', 'q5', ...[1, 2, 3].map((n) => `${l}${n}` as QuestId)); s.quests[`${l}3` as QuestId]!.choice = 1; const back = sanitizeSave(JSON.parse(JSON.stringify(s)))!; assert.equal(back.quests[`${l}3` as QuestId]!.choice, 1); assert.ok(!isAvailable(back, `${l}4` as QuestId), 'the heralds come first'); finish(back, 'q6'); assert.ok(isAvailable(back, `${l}4` as QuestId)); assert.ok(!isAvailable(back, `${l}5` as QuestId));
    const runes = [3, 5].flatMap((n) => QUESTS[`${l}${n}` as QuestId].choice!.options.map((o) => o.rune)); assert.equal(new Set(runes).size, 4, 'every answer gives a rune of its own');
  }
});

test('somebody waits at the end of the younger stories, and can be called again after a defeat', () => {
  for (const [cls, spot] of [['nightblade', 'n5_gap'], ['bloodweaver', 'c5_table'], ['warden', 'w5_place'], ['soulbinder', 's5_wall']] as [ClassId, SpotId][]) {
    const s = fresh(cls), id = last(cls), d = DUELS[spot]!; s.level = 8; s.hp = 9999; s.quests[id] = { status: 'active', progress: [0, 0] }; const g = new Stage(s), p = SPOTS[spot], touch = () => { g.at(p.x, p.z + 1.5); g.do({ c: 'interact', kind: 'spot', id: spot }); }, here = () => [...g.sim.enemies.values()].filter((e) => e.champion === d.who && e.state !== 'dead'), run = (n: number, each?: () => void) => { for (let i = 0; i < n * 20; i++) { each?.(); g.sim.step(1 / 20); for (const o of g.sim.drain()) g.events.push(o.ev); } };
    touch(); assert.equal(here().length, 1); assert.deepEqual(s.quests[id]!.progress, [1, 0]); touch(); assert.equal(here().length, 1, 'only one of them'); assert.equal(g.events.filter((e) => e.e === 'story').length, 1); assert.ok(g.events.some((e) => e.e === 'boss' && e.text === d.calls));
    // It fights with marked blows of more than one shape, and all of them can be walked out of.
    const kinds = new Set<string>(); run(26, () => { g.p.save.hp = g.p.stats.maxHp; g.p.dead = false; if (here()[0]) here()[0].hp = Math.max(here()[0].hp, here()[0].maxHp * 0.3); for (const h of g.sim.hazards) if (h.visible) { kinds.add(h.shape + (h.inner ? ' ring' : '')); assert.ok(h.at - g.sim.time < 4); } if (g.sim.time > 12 && here()[0]?.phase === 0) here()[0].hp = here()[0].maxHp * 0.45; }); assert.ok(kinds.size >= 2, `${d.who}: ${[...kinds]}`); assert.ok(g.events.filter((e) => e.e === 'boss').length >= 2, 'it has something to say half way');
    // Falling sends it away, and the place calls it back.
    g.sim.killPlayer(g.p); run(8); assert.equal(here().length, 0); g.do({ c: 'respawn' }); assert.ok(foeWaits(s, spot)); touch(); assert.equal(here().length, 1); const e = here()[0]; assert.ok(dist2(e.x, e.z, p.x, p.z) < 7); e.tagged.add('me'); g.sim.killEnemy(e); assert.equal(s.quests[id]!.status, 'ready'); touch(); assert.equal(here().length, 0, 'once is enough');
  }
  const s = fresh('nightblade'); s.quests.n5 = { status: 'active', progress: [0, 0] }; const g = new Stage(s), e = (g.at(SPOTS.n5_gap.x, SPOTS.n5_gap.z), g.do({ c: 'interact', kind: 'spot', id: 'n5_gap' }), g.sim.enemies.values().next().value!); g.at(60, 60); for (let i = 0; i < 400; i++) g.sim.step(1 / 20); assert.ok(!g.sim.enemies.has(e.id), 'it does not chase anybody home');
});

test('the Steward drinks what he takes', () => {
  const s = fresh('bloodweaver'); s.level = 8; s.quests.c5 = { status: 'active', progress: [0, 0] }; const g = new Stage(s); g.at(SPOTS.c5_table.x, SPOTS.c5_table.z); g.do({ c: 'interact', kind: 'spot', id: 'c5_table' }); const e = g.sim.enemies.values().next().value!; e.hp = e.maxHp / 3; const hp = e.hp;
  for (let i = 0; i < 160 && e.hp === hp; i++) { g.p.save.hp = g.p.stats.maxHp; g.p.nextSwing = Infinity; g.sim.step(1 / 20); } assert.ok(e.hp > hp);
});
