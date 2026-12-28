import { QUESTS, QUEST_LIST, questXp, type Objective, type QuestId } from '../data/quests';
import { addItem, freeSlots, removeItem } from './inventory';
import { earnFavour, findRune } from './path';
import type { CharacterSave, Player } from './types';
import type { GameSim } from './GameSim';

export function isAvailable(save: CharacterSave, id: QuestId) {
  const q = QUESTS[id];
  return !save.quests[id] && (!q.requires || save.quests[q.requires]?.status === 'done');
}
/** The next quest nobody has picked up yet, used for tracker hints. */
export const nextQuest = (save: CharacterSave) => QUEST_LIST.find((q) => q.chapter !== 'bounty' && isAvailable(save, q.id)) ?? null;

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
  p.dirty = true;
  sim.emit({ e: 'quest', kind: 'accepted', id, text: q.name }, p.save.id);
  // Places found earlier count.
  for (const o of q.objectives) if (o.type === 'visit' && p.save.places.includes(o.place)) advance(sim, p, (v) => v === o);
}

export function turnIn(sim: GameSim, p: Player, id: QuestId) {
  const q = QUESTS[id], st = q && p.save.quests[id];
  if (!q || st?.status !== 'ready' || !sim.nearNpc(p, q.turnIn)) return;
  const items = q.rewards.items[p.save.cls];
  if (freeSlots(p) < items.length) return sim.notice(p, `Make room in your bag first. You need ${items.length} free slots.`);
  // Bounties are forgotten once paid, so they can be taken again.
  if (q.chapter === 'bounty') delete p.save.quests[id]; else st.status = 'done';
  const xp = questXp(q, p.save.level);
  if (id === 'q5') removeItem(p, 'eternal_heart');
  for (const [item, qty] of items) { addItem(p, item, qty); sim.emit({ e: 'item', id: item, qty }, p.save.id); }
  p.save.gold += q.rewards.gold;
  sim.emit({ e: 'gold', amount: q.rewards.gold }, p.save.id);
  sim.emit({ e: 'quest', kind: 'done', id, text: q.name }, p.save.id);
  sim.grantXp(p, xp);
  for (const g of [...p.save.path.oaths]) earnFavour(sim, p, g, 10);
  if (q.chapter !== 'bounty' && id !== 'q1') findRune(sim, p);
  p.dirty = true;
}
