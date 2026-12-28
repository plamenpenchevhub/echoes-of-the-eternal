import { sanitizeSave, summarize, type CharacterSave, type CharacterSummary } from '@echoes/shared';

const PREFIX = 'echoes.character.';
/** Used when the browser blocks localStorage, so the game still runs for one session. */
const memory = new Map<string, string>();
let blocked = false;
const store = {
  // `memory` only holds what could not be stored, for example because the storage is full. It is newer than any stored copy.
  get(k: string) { const kept = memory.get(k); if (kept !== undefined) return kept; try { return localStorage.getItem(k); } catch { blocked = true; return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); memory.delete(k); } catch { blocked = true; memory.set(k, v); } },
  del(k: string) { memory.delete(k); try { localStorage.removeItem(k); } catch { blocked = true; } },
  keys() { try { return [...new Set([...Object.keys(localStorage), ...memory.keys()])]; } catch { blocked = true; return [...memory.keys()]; } },
};
/** Also true for a page opened straight from disk: browsers can drop what such pages store. */
export const savesBlocked = () => blocked || location.protocol === 'file:';
export function writeSave(s: CharacterSave) { store.set(PREFIX + s.id, JSON.stringify(s)); }
export function readSave(id: string): CharacterSave | null { const raw = store.get(PREFIX + id); if (!raw) return null; try { return sanitizeSave(JSON.parse(raw)); } catch { return null; } }
export function deleteSave(id: string) { store.del(PREFIX + id); }
export function listSaves(): CharacterSummary[] { return store.keys().filter((k) => k.startsWith(PREFIX)).map((k) => readSave(k.slice(PREFIX.length))).filter((s): s is CharacterSave => !!s).map(summarize).sort((a, b) => b.updatedAt - a.updatedAt); }
export const readJson = <T,>(k: string, fallback: T): T => { try { const v = store.get(k); return v ? { ...fallback, ...JSON.parse(v) } : fallback; } catch { return fallback; } };
export const writeJson = (k: string, v: unknown) => store.set(k, JSON.stringify(v));
