import type { SlotId } from './items';
import { PLACES } from '../world/terrain';
import { WOLF_DENS } from '../world/layout';

export type EnemyType = 'wolf' | 'skeleton' | 'archer' | 'bandit' | 'guardian' | 'dummy';
export interface LootEntry { id: string; chance: number; min?: number; max?: number }
export interface EnemyDef {
  type: EnemyType; name: string; hp: number; damage: number; armor: number; xp: number;
  speed: number; walk: number; aggro: number; leash: number; range: number; radius: number; height: number;
  /** Seconds between attacks, and how long the wind-up can be read before the hit lands. */
  interval: number; windup: number; respawn: number;
  gold: [number, number]; loot: LootEntry[];
}
const potions: LootEntry[] = [{ id: 'health_potion', chance: 0.22 }, { id: 'mana_potion', chance: 0.16 }];
export const ENEMIES: Record<EnemyType, EnemyDef> = {
  wolf: { type: 'wolf', name: 'Forest Wolf', hp: 52, damage: 8, armor: 4, xp: 17, speed: 6.4, walk: 1.6, aggro: 11, leash: 34, range: 2.2, radius: 0.6, height: 1.2, interval: 1.9, windup: 0.45, respawn: 45, gold: [0, 2], loot: [{ id: 'wolf_pelt', chance: 0.7 }, { id: 'traveler_boots', chance: 0.12 }, { id: 'leather_gloves', chance: 0.12 }, ...potions] },
  bandit: { type: 'bandit', name: 'Corrupted Bandit', hp: 74, damage: 10, armor: 12, xp: 24, speed: 5.4, walk: 1.5, aggro: 12, leash: 32, range: 2.5, radius: 0.5, height: 1.9, interval: 2.1, windup: 0.55, respawn: 55, gold: [3, 8], loot: [{ id: 'ashfang_badge', chance: 0.6 }, { id: 'leather_armor', chance: 0.14 }, { id: 'marchers_greaves', chance: 0.1 }, { id: 'moonstone_amulet', chance: 0.05 }, ...potions] },
  skeleton: { type: 'skeleton', name: 'Skeleton Warrior', hp: 80, damage: 11, armor: 14, xp: 28, speed: 4.6, walk: 1.2, aggro: 11, leash: 30, range: 2.5, radius: 0.5, height: 1.9, interval: 2.2, windup: 0.6, respawn: 55, gold: [2, 6], loot: [{ id: 'bone_dust', chance: 0.65 }, { id: 'crypt_ring', chance: 0.07 }, { id: 'marchers_greaves', chance: 0.08 }, ...potions] },
  archer: { type: 'archer', name: 'Undead Archer', hp: 56, damage: 12, armor: 6, xp: 28, speed: 4.4, walk: 1.2, aggro: 19, leash: 34, range: 17, radius: 0.5, height: 1.9, interval: 2.7, windup: 1, respawn: 60, gold: [2, 6], loot: [{ id: 'bone_dust', chance: 0.65 }, { id: 'leather_gloves', chance: 0.1 }, ...potions] },
  guardian: { type: 'guardian', name: 'Crypt Guardian', hp: 1150, damage: 22, armor: 30, xp: 320, speed: 4.6, walk: 1.4, aggro: 15, leash: 27, range: 4.2, radius: 1.5, height: 4.2, interval: 2.4, windup: 0.95, respawn: 120, gold: [60, 90], loot: [{ id: 'health_potion', chance: 1, min: 2, max: 3 }, { id: 'mana_potion', chance: 1, min: 2, max: 3 }] },
  dummy: { type: 'dummy', name: 'Training Dummy', hp: 400, damage: 0, armor: 0, xp: 0, speed: 0, walk: 0, aggro: 0, leash: 0, range: 0, radius: 0.5, height: 1.9, interval: 99, windup: 0, respawn: 6, gold: [0, 0], loot: [] },
};
/** The Guardian always gives one of its two relics, matched to the killer's class, plus rarer class loot. */
export const BOSS_CLASS_LOOT: Record<string, { id: string; chance: number }[]> = {
  templar: [{ id: 'oathkeeper', chance: 1 }, { id: 'raven_helm', chance: 0.35 }],
  arcanist: [{ id: 'veilpiercer', chance: 1 }, { id: 'seers_hood', chance: 0.35 }],
};
/** Health and damage multipliers by level. The Guardian's numbers are already final. */
export const enemyScale = (type: EnemyType, level: number) => (type === 'guardian' || type === 'dummy' ? 1 : 1 + 0.2 * (level - 1));

export interface EnemySpawn { type: EnemyType; x: number; z: number; level: number; patrol: number }
export const SPAWNS: EnemySpawn[] = [
  { type: 'dummy', x: 9, z: 27, level: 1, patrol: 0 }, { type: 'dummy', x: 12.5, z: 26, level: 1, patrol: 0 },
  ...WOLF_DENS.flatMap((d, i) => [0, 1].map((k): EnemySpawn => ({ type: 'wolf', x: d.x + (k ? 4 : -3), z: d.z + (k ? -2 : 3), level: i < 2 || i === 3 ? 1 : 2, patrol: 9 }))),
  ...([[-94, 5, 2], [-105, 5, 3], [-98, -8, 2], [-88, 0, 2], [-108, -1, 3], [-101, 11, 2], [-78, 3, 2]] as const).map(([x, z, level]): EnemySpawn => ({ type: 'bandit', x, z, level, patrol: 5 })),
  ...([[-9, -66, 3], [10, -70, 3], [-13, -80, 3], [13, -82, 4], [-4, -90, 4], [6, -96, 4], [-15, -99, 4]] as const).map(([x, z, level]): EnemySpawn => ({ type: 'skeleton', x, z, level, patrol: 6 })),
  { type: 'archer', x: -23, z: -84, level: 3, patrol: 3 }, { type: 'archer', x: 23, z: -98, level: 4, patrol: 3 },
  { type: 'archer', x: PLACES.ruins.x - 4, z: PLACES.ruins.z - 3, level: 4, patrol: 4 }, { type: 'skeleton', x: PLACES.ruins.x + 4, z: PLACES.ruins.z + 3, level: 4, patrol: 5 },
  { type: 'skeleton', x: -5, z: -131, level: 4, patrol: 2.5 }, { type: 'skeleton', x: 5, z: -134, level: 4, patrol: 2.5 }, { type: 'skeleton', x: 0, z: -141, level: 5, patrol: 2.5 },
  { type: 'archer', x: 9, z: -139.5, level: 4, patrol: 0 },
  { type: 'guardian', x: 0, z: -171, level: 6, patrol: 0 },
];

export interface ChestDef { id: string; name: string; x: number; z: number; rot: number; gold: number; items: Record<'templar' | 'arcanist', [string, number][]> }
const same = (l: [string, number][]) => ({ templar: l, arcanist: l });
export const CHESTS: ChestDef[] = [
  { id: 'chapel', name: 'Weathered Alms Box', x: -30, z: 80, rot: 2.3, gold: 8, items: same([['traveler_boots', 1], ['health_potion', 2]]) },
  { id: 'island', name: 'Drowned Coffer', x: 102, z: 94, rot: -2.2, gold: 18, items: same([['moonstone_amulet', 1], ['mana_potion', 2]]) },
  { id: 'hollow', name: "Hunter's Cache", x: -128, z: 96, rot: 1.9, gold: 14, items: same([['wolfhide_mantle', 1], ['wolf_pelt', 3]]) },
  { id: 'vael', name: 'Reliquary of Vael', x: 105, z: -66, rot: 0, gold: 25, items: { templar: [['sunward_bulwark', 1]], arcanist: [['charred_grimoire', 1]] } },
  { id: 'ashfang', name: "Captain's Strongbox", x: -108.5, z: 1.5, rot: 1.6, gold: 20, items: same([['leather_armor', 1], ['health_potion', 2]]) },
  { id: 'crypt', name: 'Embalmed Chest', x: -10, z: -143, rot: 0.8, gold: 30, items: { templar: [['gravewarden_sword', 1], ['health_potion', 2]], arcanist: [['gloamwood_staff', 1], ['health_potion', 2]] } },
];
export const CRATES = [{ x: -96, z: -5 }, { x: -104, z: -9 }, { x: -91, z: 6 }, { x: -103, z: 13 }, { x: -112, z: 2 }];
export const RESPAWNS = [{ x: 4, z: 66, name: 'Hollowmere' }, { x: 5, z: -53, name: 'the Quiet Stones shrine' }];
export type { SlotId };
