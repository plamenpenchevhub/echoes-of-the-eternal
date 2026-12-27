import { create } from 'zustand';
import { readJson, writeJson } from '../game/persistence/localSaves';
import type { Quality } from '../game/render/quality';

export interface Settings { /** Let the game follow the frame rate. `quality` is the manual choice when this is off. */ auto: boolean; quality: Quality; master: number; sfx: number; music: number; sensitivity: number; invertY: boolean; shake: boolean; dayCycle: boolean; showFps: boolean; uiScale: number }
const DEFAULTS: Settings = { auto: true, quality: 'medium', master: 0.7, sfx: 0.8, music: 0.5, sensitivity: 1, invertY: false, shake: true, dayCycle: true, showFps: false, uiScale: 1 };
const KEY = 'echoes.settings';
export const useSettings = create<Settings & { set: (p: Partial<Settings>) => void }>((set, get) => ({
  ...readJson(KEY, DEFAULTS),
  set: (p) => { set(p); const { set: _drop, ...rest } = get(); writeJson(KEY, rest); },
}));
