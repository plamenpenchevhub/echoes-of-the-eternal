import test from 'node:test';
import assert from 'node:assert/strict';
import { ARTS, ULTIMATES, CALLING_LETTER, CALLINGS, taughtBy, CLASS_ABILITIES, CLASS_IDS, createCharacter, GameSim, heightAt, isAvailable, knows, NPC_BY_ID, pagesOpen, questLine, questMarkers, QUEST_LIST, QUESTS, reaction, RUNES, sanitizeSave, SPELLBOOK, SPOT_IDS, SPOT_QUEST, SPOTS, textOf, type CharacterSave, type ClassId, type Command, type QuestId, type SimEvent, type SpotId } from '../shared/src/index';

const LETTER = CALLING_LETTER, last = (cls: ClassId) => `${LETTER[cls]}${`${LETTER[cls]}5` in QUESTS ? 5 : 3}` as QuestId;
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
    const steps = Number(last(cls)[1]); assert.equal(n, 17 + steps, 'twelve more main quests, four about the Sundering, one of the people, and those of the class'); assert.ok(CLASS_ABILITIES[cls].every((a) => a.unlock <= 1 || QUEST_LIST.some((q) => q.teaches === a.id && s.quests[q.id])));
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
