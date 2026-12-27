import { create } from 'zustand';
import type { CharacterSave, Command, EnemySnap, LootBag, PlayerSnap, SelfState } from '@echoes/shared';

export type Screen = 'title' | 'characters' | 'create' | 'loading' | 'playing';
export type WindowId = 'inventory' | 'character' | 'journal' | 'settings' | 'map';
export interface ChatLine { id: number; from?: string; text: string; tone: 'say' | 'system' | 'loot' | 'combat' | 'quest' | 'error' }
export interface Toast { id: number; title: string; sub?: string; tone: 'level' | 'quest' | 'zone' | 'boss' | 'done' }
export interface Hint { kind: 'npc' | 'chest' | 'corpse' | 'crate' | 'artifact' | 'ward' | 'seal'; id: string; label: string }
export type Session = { mode: 'local'; save: CharacterSave } | { mode: 'online'; id: string };

interface GameState {
  screen: Screen; mode: 'local' | 'online'; account: string | null; session: Session | null; error: string | null; loading: { label: string; value: number };
  me: PlayerSnap | null; self: SelfState | null; target: EnemySnap | null; boss: EnemySnap | null; clockOffset: number; zone: string; clock: string; online: number; fps: number; graphics: string; softwareGraphics: boolean; /** Even the lowest preset is far too slow. */ slowGraphics: boolean; graphicsTest: { done: number; total: number; name: string; report: string } | null;
  windows: Partial<Record<WindowId, boolean>>; dialogue: string | null; loot: LootBag | null; chat: ChatLine[]; toasts: Toast[]; hint: Hint | null; warning: { id: number; text: string; good?: boolean } | null; diedAt: number | null;
  set: (p: Partial<GameState>) => void;
  toggle: (w: WindowId, open?: boolean) => void;
  log: (text: string, tone: ChatLine['tone'], from?: string) => void;
  toast: (t: Omit<Toast, 'id'>) => void;
  warn: (text: string, good?: boolean) => void;
}
let uid = 1;
const cleared = { me: null, self: null, target: null, boss: null, windows: {}, dialogue: null, loot: null, chat: [], toasts: [], hint: null, warning: null, diedAt: null, zone: '' };
export const useGame = create<GameState>((set, get) => ({
  screen: 'title', mode: 'local', account: null, session: null, error: null, loading: { label: '', value: 0 }, clockOffset: 0, clock: '', online: 1, fps: 0, graphics: '', softwareGraphics: false, slowGraphics: false, graphicsTest: null, ...cleared,
  set: (p) => set(p),
  toggle: (w, open) => set((s) => ({ windows: { ...s.windows, [w]: open ?? !s.windows[w] } })),
  log: (text, tone, from) => set((s) => ({ chat: [...s.chat.slice(-79), { id: uid++, text, tone, from }] })),
  toast: (t) => { const id = uid++; set((s) => ({ toasts: [...s.toasts.filter((x) => x.tone !== t.tone).slice(-2), { ...t, id }] })); setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), t.tone === 'boss' ? 4200 : 3600); },
  warn: (text, good) => { const id = uid++; set({ warning: { id, text, good } }); setTimeout(() => { if (get().warning?.id === id) set({ warning: null }); }, 2200); },
}));
export const resetPlay = () => useGame.setState(cleared);

/** Set by the running engine so UI components can act on the game. */
export const bridge: { testGraphics: () => void; send: (c: Command) => void; now: () => number; useAbility: (slot: number) => void; usePotion: (kind: 'heal' | 'mana') => void; interact: () => void; leave: () => Promise<void>; minimap: HTMLCanvasElement | null; view: { x: number; z: number; yaw: number; cam: number; enemies: EnemySnap[]; players: PlayerSnap[] } } = {
  testGraphics: () => {}, send: () => {}, now: () => 0, useAbility: () => {}, usePotion: () => {}, interact: () => {}, leave: async () => {}, minimap: null, view: { x: 0, z: 0, yaw: 0, cam: 0, enemies: [], players: [] },
};
