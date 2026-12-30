import { ABILITIES, CLASS_ABILITIES, type AbilityId } from '../data/abilities';
import { SPELLBOOK } from '../data/spellbook';
import { SPOT_QUEST, taughtBy, QUESTS, QUEST_LIST, questXp, textOf, type Objective, type QuestId } from '../data/quests';
import { addItem, freeSlots, removeItem } from './inventory';
import { earnFavour, findRune, giveRune } from './path';
import type { CharacterSave, Player } from './types';
import type { GameSim } from './GameSim';

export function isAvailable(save: CharacterSave, id: QuestId) {
  const q = QUESTS[id];
  return !save.quests[id] && (q.chapter !== 'far' || save.level >= q.level) && (!q.cls || q.cls === save.cls) && (!q.race || q.race === save.race) && (q.requires ?? []).every((r) => save.quests[r]?.status === 'done') && (!q.lends || CLASS_ABILITIES[save.cls].every((a) => save.spells.includes(a.id)));
}
/** The next quest nobody has picked up yet, used for tracker hints. */
export const nextQuest = (save: CharacterSave) => QUEST_LIST.find((q) => typeof q.chapter === 'number' && isAvailable(save, q.id)) ?? null;
/** The next step of the story at home. Only worth a word while the character is there. */
export const nextHome = (save: CharacterSave) => QUEST_LIST.find((q) => q.chapter === 'home' && isAvailable(save, q.id)) ?? null;
/** The next step beyond Eldoria, for whoever is strong enough. */
export const nextFar = (save: CharacterSave) => QUEST_LIST.find((q) => q.chapter === 'far' && isAvailable(save, q.id)) ?? null;
/** The next step of the class story, when it waits to be picked up. */
export const nextLesson = (save: CharacterSave) => QUEST_LIST.find((q) => q.chapter === 'calling' && isAvailable(save, q.id)) ?? null;
/** The short story of the character's own people. */
export const nextKin = (save: CharacterSave) => QUEST_LIST.find((q) => q.chapter === 'kin' && isAvailable(save, q.id)) ?? null;
/** The next lesson in deep spells. */
export const nextDeep = (save: CharacterSave) => QUEST_LIST.find((q) => q.chapter === 'deep' && isAvailable(save, q.id)) ?? null;
/** What someone has to say about a quest in progress. */
export function questLine(save: CharacterSave, npc: string): string | null {
  for (const q of QUEST_LIST) if (['active', 'ready'].includes(save.quests[q.id]?.status ?? '')) for (const o of q.objectives) if (o.type === 'talk' && o.npc === npc && o.line) return textOf(o.line, save);
  return null;
}

export function advance(sim: GameSim, p: Player, match: (o: Objective) => boolean, amount = 1) {
  for (const q of QUEST_LIST) {
    const st = p.save.quests[q.id];
    if (st?.status !== 'active') continue;
    q.objectives.forEach((o, i) => {
      if (!match(o) || st.progress[i] >= o.count) return;
      const before = Math.floor(st.progress[i]);
      st.progress[i] = Math.min(o.count, st.progress[i] + amount);
      const now = Math.floor(st.progress[i]);
      if (now === before) return;
      p.dirty = true;
      if (o.type !== 'move' || now >= o.count) sim.emit({ e: 'quest', kind: 'progress', id: q.id, text: `${o.label}: ${now}/${o.count}` }, p.save.id);
    });
    if (q.objectives.every((o, i) => st.progress[i] >= o.count)) {
      st.status = 'ready'; p.dirty = true;
      sim.emit({ e: 'quest', kind: 'ready', id: q.id, text: `${q.name}: ready to turn in` }, p.save.id);
    }
  }
}

/** Learns a spell and reads its first page. A deep spell also says what it asks for. */
function learn(sim: GameSim, p: Player, id: AbilityId) {
  if (!p.save.spells.includes(id)) { p.save.spells.push(id); sim.emit({ e: 'gain', kind: 'spell', id, rank: 1 }, p.save.id); }
  const a = ABILITIES[id]; sim.emit({ e: 'story', title: a.name, text: [SPELLBOOK[id].pages[0], ...(a.deep ? [a.description, `Before you press the key: ${a.deep.ask}`] : [])].join('\n\n') }, p.save.id);
}

export function accept(sim: GameSim, p: Player, id: QuestId) {
  const q = QUESTS[id];
  if (!q || !Object.hasOwn(QUESTS, id) || !isAvailable(p.save, id) || !sim.nearNpc(p, q.giver)) return;
  p.save.quests[id] = { status: 'active', progress: q.objectives.map(() => 0) };
  if (id === 'q3') p.save.crates = [];
  if (id === 'q7') p.save.wards = [];
  p.save.found = p.save.found.filter((s) => SPOT_QUEST[s] !== id);
  p.dirty = true;
  sim.emit({ e: 'quest', kind: 'accepted', id, text: q.name }, p.save.id);
  if (q.lends) learn(sim, p, q.lends);
  // Places found earlier count.
  for (const o of q.objectives) if (o.type === 'visit' && p.save.places.includes(o.place)) advance(sim, p, (v) => v === o);
}

export function turnIn(sim: GameSim, p: Player, id: QuestId, answer?: unknown) {
  const q = QUESTS[id], st = q && p.save.quests[id];
  if (!q || st?.status !== 'ready' || !sim.nearNpc(p, q.turnIn)) return;
  const choice = answer === 0 || answer === 1 ? answer : undefined;
  if (q.choice && choice === undefined) return;
  const items = q.rewards.items[p.save.cls];
  if (freeSlots(p) < items.length) return sim.notice(p, `Make room in your bag first. You need ${items.length} free slots.`);
  // Bounties are forgotten once paid, so they can be taken again.
  if (q.chapter === 'bounty') delete p.save.quests[id]; else { st.status = 'done'; if (q.choice) st.choice = choice; }
  const xp = questXp(q, p.save.level);
  if (id === 'q5') removeItem(p, 'eternal_heart');
  for (const [item, qty] of items) { addItem(p, item, qty); sim.emit({ e: 'item', id: item, qty }, p.save.id); }
  p.save.gold += q.rewards.gold;
  sim.emit({ e: 'gold', amount: q.rewards.gold }, p.save.id);
  sim.emit({ e: 'quest', kind: 'done', id, text: q.name }, p.save.id);
  sim.grantXp(p, xp);
  for (const g of [...p.save.path.oaths]) earnFavour(sim, p, g, 10);
  p.save.skillPoints += q.rewards.points ?? 0;
  if (/^q[2-8]$/.test(id)) findRune(sim, p);
  const spell = taughtBy(q, p.save.cls); if (spell) learn(sim, p, spell);
  if (q.choice) {
    const o = q.choice.options[choice!];
    if (o.rune && !giveRune(sim, p, o.rune)) findRune(sim, p);
    sim.emit({ e: 'story', title: o.label, text: o.after }, p.save.id);
  }
  p.dirty = true;
}
