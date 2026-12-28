import { ABILITIES } from '../data/abilities';
import { SPELLBOOK } from '../data/spellbook';
import { SPOT_QUEST, QUESTS, QUEST_LIST, questXp, textOf, type Objective, type QuestId } from '../data/quests';
import { addItem, freeSlots, removeItem } from './inventory';
import { earnFavour, findRune, giveRune } from './path';
import type { CharacterSave, Player } from './types';
import type { GameSim } from './GameSim';

export function isAvailable(save: CharacterSave, id: QuestId) {
  const q = QUESTS[id];
  return !save.quests[id] && (!q.cls || q.cls === save.cls) && (q.requires ?? []).every((r) => save.quests[r]?.status === 'done');
}
/** The next quest nobody has picked up yet, used for tracker hints. */
export const nextQuest = (save: CharacterSave) => QUEST_LIST.find((q) => typeof q.chapter === 'number' && isAvailable(save, q.id)) ?? null;
/** The next step of the class story, when it waits to be picked up. */
export const nextLesson = (save: CharacterSave) => QUEST_LIST.find((q) => q.chapter === 'calling' && isAvailable(save, q.id)) ?? null;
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

export function accept(sim: GameSim, p: Player, id: QuestId) {
  const q = QUESTS[id];
  if (!q || !Object.hasOwn(QUESTS, id) || !isAvailable(p.save, id) || !sim.nearNpc(p, q.giver)) return;
  p.save.quests[id] = { status: 'active', progress: q.objectives.map(() => 0) };
  if (id === 'q3') p.save.crates = [];
  if (id === 'q7') p.save.wards = [];
  p.save.found = p.save.found.filter((s) => SPOT_QUEST[s] !== id);
  p.dirty = true;
  sim.emit({ e: 'quest', kind: 'accepted', id, text: q.name }, p.save.id);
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
  if (q.teaches && !p.save.spells.includes(q.teaches)) {
    p.save.spells.push(q.teaches);
    sim.emit({ e: 'gain', kind: 'spell', id: q.teaches, rank: 1 }, p.save.id);
  }
  if (q.teaches) sim.emit({ e: 'story', title: ABILITIES[q.teaches].name, text: SPELLBOOK[q.teaches].pages[0] }, p.save.id);
  if (q.choice) {
    const o = q.choice.options[choice!];
    if (o.rune && !giveRune(sim, p, o.rune)) findRune(sim, p);
    sim.emit({ e: 'story', title: o.label, text: o.after }, p.save.id);
  }
  p.dirty = true;
}
