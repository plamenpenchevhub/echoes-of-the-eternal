import { canUse, ITEMS, sellValue, type SlotId } from '../data/items';
import { resourceOf } from '../data/resources';
import { CLASSES } from '../data/progression';
import { NPC_BY_ID } from '../data/npcs';
import { computeStats } from './character';
import { on } from './path';
import { cursed, priceFor } from './pathSave';
import { isNight } from '../math';
import { isFind } from '../data/finds';
import { barred, calmFor, dropFinds, takeOff } from './finds';
import type { Player } from './types';
import type { GameSim } from './GameSim';

/** Bag, equipment and shop rules. Every function validates its input, because it may come from a remote client. */
export function countItem(p: Player, id: string) {
  return p.save.bag.reduce((n, s) => n + (s?.id === id ? s.qty : 0), 0);
}

/** Adds as many as fit. Returns how many did not. */
export function addItem(p: Pick<Player, 'save' | 'dirty'>, id: string, qty: number): number {
  const def = ITEMS[id];
  if (!def) return 0;
  const bag = p.save.bag;
  for (const s of bag) {
    if (qty <= 0) break;
    if (s && s.id === id && s.qty < def.stack) { const n = Math.min(qty, def.stack - s.qty); s.qty += n; qty -= n; }
  }
  for (let i = 0; i < bag.length && qty > 0; i++) if (!bag[i]) { const n = Math.min(qty, def.stack); bag[i] = { id, qty: n }; qty -= n; }
  p.dirty = true;
  return qty;
}

export function freeSlots(p: Player) { return p.save.bag.filter((s) => !s).length; }

export function removeAt(p: Player, index: number, qty = 1) {
  const s = p.save.bag[index];
  if (!s) return;
  s.qty -= qty;
  if (s.qty <= 0) p.save.bag[index] = null;
  p.dirty = true;
}
export function removeItem(p: Player, id: string) { const i = p.save.bag.findIndex((s) => s?.id === id); if (i >= 0) removeAt(p, i, 1); }

export function refreshStats(p: Player) {
  p.stats = computeStats(p.save);
  p.save.hp = Math.min(p.save.hp, p.stats.maxHp);
  p.save.mp = Math.min(p.save.mp, p.stats.maxMp);
  p.dirty = true;
}

export function equip(sim: GameSim, p: Player, index: number) {
  const s = p.save.bag[index], def = s && ITEMS[s.id];
  if (!s || !def?.slot) return;
  if (!canUse(s.id, p.save.cls)) return sim.notice(p, `Only ${CLASSES[def.cls!].plural} can use that.`);
  if ((def.level ?? 1) > p.save.level) return sim.notice(p, `Requires level ${def.level}.`);
  const old = p.save.equipment[def.slot];
  if (isFind(old)) { if (!calmFor(sim, p)) return; dropFinds(p); }
  p.save.equipment[def.slot] = s.id;
  // Rare finds go back into the book, not the bag.
  p.save.bag[index] = old && !isFind(old) ? { id: old, qty: 1 } : null;
  refreshStats(p);
}
export function unequip(sim: GameSim, p: Player, slot: SlotId) {
  const id = p.save.equipment[slot];
  if (!id) return; if (isFind(id)) return takeOff(sim, p, slot);
  if (!freeSlots(p)) return sim.notice(p, 'Your bag is full.');
  delete p.save.equipment[slot];
  addItem(p, id, 1);
  refreshStats(p);
}
export function moveItem(p: Player, from: number, to: number) {
  const bag = p.save.bag;
  if (from === to || !(from in bag) || !(to in bag) || !bag[from]) return;
  const a = bag[from]!, b = bag[to];
  if (b && b.id === a.id && ITEMS[a.id].stack > 1) {
    const n = Math.min(a.qty, ITEMS[a.id].stack - b.qty);
    b.qty += n; a.qty -= n;
    if (a.qty <= 0) bag[from] = null;
  } else { bag[to] = a; bag[from] = b ?? null; }
  p.dirty = true;
}
export function useItem(sim: GameSim, p: Player, index: number) {
  const s = p.save.bag[index], def = s && ITEMS[s.id];
  if (!s || !def) return;
  if (def.slot) return equip(sim, p, index);
  if (def.kind !== 'potion') return;
  if (on(sim, p, 'beast')) return sim.notice(p, 'Paws and corks do not agree.');
  if (p.run && p.run.sips < 1) return sim.notice(p, 'You have drunk all you can down here.');
  if ((p.cooldowns.potion?.t1 ?? 0) > sim.time) return sim.notice(p, 'You cannot drink another potion yet.');
  if (def.heal && p.save.hp >= p.stats.maxHp) return sim.notice(p, 'You are already at full health.');
  if (def.heal && barred(sim, p)) return sim.notice(p, 'Nothing can heal you right now.');
  if (def.mana && p.save.mp >= p.stats.maxMp) return sim.notice(p, `Your ${resourceOf(p.save.cls).name.toLowerCase()} is already full.`);
  if (p.run) p.run.sips--;
  p.cooldowns.potion = { t0: sim.time, t1: sim.time + 10 };
  if (def.heal) sim.heal(p, def.heal * (cursed(p.save, 'blood') ? 0.5 : 1));
  if (def.mana) { const n = Math.min(def.mana * resourceOf(p.save.cls).unit, p.stats.maxMp - p.save.mp); p.save.mp += n; sim.emit({ e: 'mana', target: p.save.id, amount: Math.round(n) }); }
  removeAt(p, index);
}
export function discard(sim: GameSim, p: Player, index: number) {
  const s = p.save.bag[index];
  if (!s) return;
  if (ITEMS[s.id].kind === 'quest') return sim.notice(p, 'You cannot throw that away.');
  removeAt(p, index, s.qty);
}
export function buy(sim: GameSim, p: Player, npcId: string, item: string) {
  const npc = NPC_BY_ID[npcId];
  if (!npc?.sells?.includes(item) || !sim.nearNpc(p, npcId)) return;
  if (cursed(p.save, 'moon') && isNight(sim.time)) return sim.notice(p, 'They will not open the door to you at night.');
  const cost = priceFor(p.save, item);
  if (p.save.gold < cost) return sim.notice(p, 'You do not have enough gold.');
  if (addItem(p, item, 1) > 0) return sim.notice(p, 'Your bag is full.');
  p.save.gold -= cost;
  sim.emit({ e: 'item', id: item, qty: 1 }, p.save.id);
}
export function sell(sim: GameSim, p: Player, npcId: string, index: number) {
  const s = p.save.bag[index];
  if (!s || !NPC_BY_ID[npcId]?.sells || !sim.nearNpc(p, npcId)) return;
  if (ITEMS[s.id].kind === 'quest') return sim.notice(p, 'Nobody here wants to touch that.');
  const total = sellValue(s.id) * s.qty;
  removeAt(p, index, s.qty);
  p.save.gold += total;
  sim.emit({ e: 'gold', amount: total }, p.save.id);
}
export function sellJunk(sim: GameSim, p: Player, npcId: string) {
  if (!NPC_BY_ID[npcId]?.sells || !sim.nearNpc(p, npcId)) return;
  let total = 0;
  p.save.bag.forEach((s, i) => { if (s && ITEMS[s.id].kind === 'junk') { total += sellValue(s.id) * s.qty; removeAt(p, i, s.qty); } });
  if (!total) return sim.notice(p, 'You have no trade goods to sell.');
  p.save.gold += total;
  sim.emit({ e: 'gold', amount: total }, p.save.id);
}
