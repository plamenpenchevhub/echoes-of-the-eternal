import { FIND_IDS, FIND_RANKS, FINDS, FINDS_WORN, HIDDEN_IDS, isFind, type FindId, type HiddenId } from '../data/finds';
import { ITEMS, SLOTS } from '../data/items';
import type { CharacterSave } from './types';

/** The collection of a character. Finds live here and not in the bag, so they can be neither lost nor sold. */
export interface FindSave {
  got: Partial<Record<FindId, { rank: number; spare: number }>>;
  /** Tries without luck since the last one. */
  dry: Partial<Record<FindId, number>>;
  /** Rumours that villagers have passed on, and hidden places already emptied. */
  heard: FindId[]; opened: HiddenId[];
}
export const newFinds = (): FindSave => ({ got: {}, dry: {}, heard: [], opened: [] });
/** Why this character cannot wear a find, if there is a reason. */
export const fault = (s: CharacterSave, id: FindId) => !s.finds.got[id] || (!!FINDS[id].cls && FINDS[id].cls !== s.cls);
export const wearing = (s: Pick<CharacterSave, 'equipment'>): FindId[] => SLOTS.map((k) => s.equipment[k]).filter(isFind);
/** The number a find has at its strength, or 0 when it is not being worn. */
export function findPower(s: CharacterSave, id: FindId): number { const f = FINDS[id]; return s.equipment[f.item.slot!] === id ? f.at[(s.finds.got[id]?.rank ?? 1) - 1] : 0; }
/** The clue is known: a villager told it, or the memory that holds it has been seen. */
export function clueKnown(s: CharacterSave, id: FindId) { const c = FINDS[id].clue; return !!c && ('npc' in c.from ? s.finds.heard.includes(id) : s.memories.includes(c.from.memory)); }

const whole = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : lo);
/** Repairs the collection of a loaded save. Older saves have none yet. Also takes off what must not be worn. */
export function sanitizeFinds(raw: unknown, s: CharacterSave): FindSave {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<FindSave>, out = newFinds(), fits = (id: FindId) => !FINDS[id].cls || FINDS[id].cls === s.cls;
  for (const id of FIND_IDS.filter(fits)) {
    const g = r.got?.[id]; if (g && typeof g === 'object') out.got[id] = { rank: whole(g.rank, 1, FIND_RANKS), spare: whole(g.spare, 0, 999) };
    const n = whole(r.dry?.[id], 0, 9999); if (n) out.dry[id] = n;
  }
  if (Array.isArray(r.heard)) out.heard = FIND_IDS.filter((id) => fits(id) && r.heard!.includes(id)); if (Array.isArray(r.opened)) out.opened = HIDDEN_IDS.filter((id) => r.opened!.includes(id));
  let n = 0; for (const k of SLOTS) { const id = s.equipment[k]; if (isFind(id) && (!out.got[id] || ++n > FINDS_WORN)) delete s.equipment[k]; }
  s.bag.forEach((b, i) => { if (b && isFind(ITEMS[b.id]?.id)) s.bag[i] = null; });
  return out;
}
