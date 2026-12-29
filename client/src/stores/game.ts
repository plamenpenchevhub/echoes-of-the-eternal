import { create } from 'zustand';
import { WORLD_HALF } from '@echoes/shared';
import type { CharacterSave, Command, CurseId, EnemySnap, FateId, GodId, LootBag, PlayerSnap, LandId, StoneId, RunEnd, SelfState } from '@echoes/shared';

export type Screen = 'title' | 'characters' | 'create' | 'loading' | 'playing';
export type WindowId = 'inventory' | 'character' | 'journal' | 'settings' | 'map' | 'path';
export type PathTab = 'runes' | 'echoes' | 'oaths' | 'growth' | 'curse' | 'choices' | 'finds';
/** A moment that covers the screen and asks for a decision. */
export type SceneId = { kind: 'fate'; id: FateId } | { kind: 'curse'; id: CurseId } | { kind: 'memory'; id: string } | { kind: 'stair' } | { kind: 'offer' } | { kind: 'runEnd'; end: RunEnd };
export interface ChatLine { id: number; from?: string; text: string; tone: 'say' | 'system' | 'loot' | 'combat' | 'quest' | 'error' }
export interface Toast { id: number; title: string; sub?: string; tone: 'level' | 'quest' | 'zone' | 'boss' | 'done' | 'path' | 'find' }
export interface Hint { kind: 'npc' | 'chest' | 'corpse' | 'crate' | 'artifact' | 'ward' | 'seal' | 'oath' | 'curse' | 'stone' | 'memory' | 'spot' | 'hidden' | 'stair' | 'door' | 'altar'; id: string; label: string }
export type Session = { mode: 'local'; save: CharacterSave } | { mode: 'online'; id: string };

interface GameState {
  screen: Screen; mode: 'local' | 'online'; account: string | null; session: Session | null; error: string | null; loading: { label: string; value: number };
  me: PlayerSnap | null; self: SelfState | null; target: EnemySnap | null; boss: EnemySnap | null; clockOffset: number; zone: string; clock: string; online: number; fps: number; graphics: string; softwareGraphics: boolean; /** Even the lowest preset is far too slow. */ slowGraphics: boolean; graphicsTest: { done: number; total: number; name: string; report: string } | null;
  pathTab: PathTab; pathGod: GodId | null; scene: SceneId | null; /** The waystone the player stands at. */ atStone: StoneId | null; /** The homeland or far land the player is in. */ home: LandId | null;
  windows: Partial<Record<WindowId, boolean>>; dialogue: string | null; /** Something found or learned, open to be read. */ reading: { title: string; text: string } | null; loot: LootBag | null; chat: ChatLine[]; toasts: Toast[]; hint: Hint | null; warning: { id: number; text: string; good?: boolean } | null; diedAt: number | null;
  set: (p: Partial<GameState>) => void;
  toggle: (w: WindowId, open?: boolean) => void;
  log: (text: string, tone: ChatLine['tone'], from?: string) => void;
  toast: (t: Omit<Toast, 'id'>) => void;
  warn: (text: string, good?: boolean) => void;
}
let uid = 1;
const cleared = { me: null, self: null, target: null, boss: null, pathTab: 'runes' as PathTab, pathGod: null, scene: null, atStone: null, home: null, windows: {}, dialogue: null, reading: null, loot: null, chat: [], toasts: [], hint: null, warning: null, diedAt: null, zone: '' };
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
export const bridge: { testGraphics: () => void; send: (c: Command) => void; now: () => number; useAbility: (slot: number) => void; dodge: () => void; usePower: (slot: number) => void; usePotion: (kind: 'heal' | 'mana') => void; interact: () => void; leave: () => Promise<void>; /** The picture of the map, and which part of the world it shows. */ minimap: HTMLCanvasElement | null; area: { x: number; half: number }; view: { x: number; z: number; yaw: number; cam: number; enemies: EnemySnap[]; players: PlayerSnap[] } } = {
  testGraphics: () => {}, send: () => {}, now: () => 0, useAbility: () => {}, dodge: () => {}, usePower: () => {}, usePotion: () => {}, interact: () => {}, leave: async () => {}, minimap: null, area: { x: 0, half: WORLD_HALF }, view: { x: 0, z: 0, yaw: 0, cam: 0, enemies: [], players: [] },
};
