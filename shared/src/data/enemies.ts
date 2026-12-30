import { everyClass, perClass, type ClassId } from './progression';
import type { SlotId } from './items';
import { PLACES, FAR_CHESTS } from './places';
import { WOLF_DENS } from '../world/layout';
import { LOCALS, type LocalId } from './homes';
import { FAR_CHEST_LIST } from './lands';

export type EnemyType = 'wolf' | 'skeleton' | 'archer' | 'bandit' | 'guardian' | 'king' | 'dummy' | /* Only in the Restless Deep */ 'warden' | 'singer' | 'listener' | 'bellkeeper' | 'teeth' | 'mason' | 'captain' | /* Only in the far lands */ 'stag' | 'librarian' | 'carrow' | 'shape';
export interface LootEntry { id: string; chance: number; min?: number; max?: number }
export interface EnemyDef {
  type: EnemyType; name: string; hp: number; damage: number; armor: number; xp: number;
  speed: number; walk: number; aggro: number; leash: number; range: number; radius: number; height: number;
  /** Seconds between attacks, and how long the wind-up can be read before the hit lands. */
  interval: number; windup: number; respawn: number;
  gold: [number, number]; loot: LootEntry[];
  /** Bosses get a large health bar, resist stuns and roots, and keep the numbers written here. */
  boss?: true;
}
const potions: LootEntry[] = [{ id: 'health_potion', chance: 0.22 }, { id: 'mana_potion', chance: 0.16 }];
export const ENEMIES: Record<EnemyType, EnemyDef> = {
  wolf: { type: 'wolf', name: 'Forest Wolf', hp: 52, damage: 8, armor: 4, xp: 17, speed: 6.4, walk: 1.6, aggro: 11, leash: 34, range: 2.2, radius: 0.6, height: 1.2, interval: 1.9, windup: 0.45, respawn: 45, gold: [0, 2], loot: [{ id: 'wolf_pelt', chance: 0.7 }, { id: 'traveler_boots', chance: 0.12 }, { id: 'leather_gloves', chance: 0.12 }, ...potions] },
  bandit: { type: 'bandit', name: 'Corrupted Bandit', hp: 74, damage: 10, armor: 12, xp: 24, speed: 5.4, walk: 1.5, aggro: 12, leash: 32, range: 2.5, radius: 0.5, height: 1.9, interval: 2.1, windup: 0.55, respawn: 55, gold: [3, 8], loot: [{ id: 'ashfang_badge', chance: 0.6 }, { id: 'leather_armor', chance: 0.14 }, { id: 'marchers_greaves', chance: 0.1 }, { id: 'moonstone_amulet', chance: 0.05 }, ...potions] },
  skeleton: { type: 'skeleton', name: 'Skeleton Warrior', hp: 80, damage: 11, armor: 14, xp: 28, speed: 4.6, walk: 1.2, aggro: 11, leash: 30, range: 2.5, radius: 0.5, height: 1.9, interval: 2.2, windup: 0.6, respawn: 55, gold: [2, 6], loot: [{ id: 'bone_dust', chance: 0.65 }, { id: 'crypt_ring', chance: 0.07 }, { id: 'marchers_greaves', chance: 0.08 }, ...potions] },
  archer: { type: 'archer', name: 'Undead Archer', hp: 56, damage: 12, armor: 6, xp: 28, speed: 4.4, walk: 1.2, aggro: 19, leash: 34, range: 17, radius: 0.5, height: 1.9, interval: 2.7, windup: 1, respawn: 60, gold: [2, 6], loot: [{ id: 'bone_dust', chance: 0.65 }, { id: 'leather_gloves', chance: 0.1 }, ...potions] },
  guardian: { type: 'guardian', name: 'Crypt Guardian', hp: 1150, damage: 22, armor: 30, xp: 320, speed: 4.6, walk: 1.4, aggro: 15, leash: 27, range: 4.2, radius: 1.5, height: 4.2, interval: 2.4, windup: 0.95, respawn: 120, boss: true, gold: [60, 90], loot: [{ id: 'health_potion', chance: 1, min: 2, max: 3 }, { id: 'mana_potion', chance: 1, min: 2, max: 3 }] },
  king: { type: 'king', name: 'The Hollow King', hp: 5600, damage: 40, armor: 40, xp: 620, speed: 5, walk: 1.4, aggro: 24, leash: 34, range: 4.4, radius: 1.5, height: 4.6, interval: 2.2, windup: 0.95, respawn: 90, boss: true, gold: [140, 180], loot: [{ id: 'health_potion', chance: 1, min: 3, max: 4 }, { id: 'mana_potion', chance: 1, min: 3, max: 4 }] },
  // The Restless Deep. The first three each punish one habit: hitting from the front, hitting whoever is nearest, and repeating yourself.
  warden: { type: 'warden', name: 'Barrow Warden', hp: 96, damage: 13, armor: 16, xp: 40, speed: 4.4, walk: 1.2, aggro: 40, leash: 99, range: 2.9, radius: 0.55, height: 2, interval: 2.9, windup: 1, respawn: 40, gold: [3, 8], loot: [] },
  singer: { type: 'singer', name: 'Grave Singer', hp: 58, damage: 10, armor: 4, xp: 36, speed: 4.8, walk: 1.4, aggro: 40, leash: 99, range: 15, radius: 0.5, height: 1.9, interval: 2.4, windup: 1.1, respawn: 40, gold: [3, 8], loot: [] },
  listener: { type: 'listener', name: 'The Listener', hp: 104, damage: 14, armor: 8, xp: 44, speed: 6, walk: 1.6, aggro: 40, leash: 99, range: 2.6, radius: 0.5, height: 2, interval: 2, windup: 0.6, respawn: 40, gold: [4, 9], loot: [] },
  // Written for level 1: see `delveScale`.
  bellkeeper: { type: 'bellkeeper', name: 'The Bell-Keeper', hp: 430, damage: 11.5, armor: 26, xp: 240, speed: 4.4, walk: 1.2, aggro: 60, leash: 99, range: 4.4, radius: 1.3, height: 4, interval: 2.2, windup: 1, respawn: 40, boss: true, gold: [0, 0], loot: [] },
  teeth: { type: 'teeth', name: 'The Mother of Teeth', hp: 390, damage: 11.5, armor: 14, xp: 240, speed: 7, walk: 1.6, aggro: 60, leash: 99, range: 4, radius: 1.3, height: 2.6, interval: 1.9, windup: 0.8, respawn: 40, boss: true, gold: [0, 0], loot: [] },
  mason: { type: 'mason', name: 'The Blind Mason', hp: 410, damage: 11.5, armor: 30, xp: 240, speed: 4, walk: 1.2, aggro: 60, leash: 99, range: 5, radius: 1.3, height: 4, interval: 2.3, windup: 1.1, respawn: 40, boss: true, gold: [0, 0], loot: [] },
  captain: { type: 'captain', name: 'The Captain Who Shut the Door', hp: 350, damage: 12, armor: 26, xp: 240, speed: 5, walk: 1.4, aggro: 60, leash: 99, range: 4, radius: 1, height: 3.2, interval: 2.1, windup: 0.95, respawn: 40, boss: true, gold: [0, 0], loot: [] },
  // Beyond Eldoria: see `lands.ts` and `sim/lords.ts`.
  stag: { type: 'stag', name: 'Stag', hp: 66, damage: 9.5, armor: 8, xp: 26, speed: 6.8, walk: 1.5, aggro: 13, leash: 36, range: 2.6, radius: 0.75, height: 1.9, interval: 2.3, windup: 0.6, respawn: 55, gold: [0, 3], loot: [...potions] },
  librarian: { type: 'librarian', name: 'The Librarian Who Stayed', hp: 7600, damage: 40, armor: 30, xp: 760, speed: 3.6, walk: 1.1, aggro: 17, leash: 38, range: 12, radius: 0.9, height: 3.6, interval: 2.1, windup: 1.2, respawn: 240, boss: true, gold: [150, 190], loot: [{ id: 'health_potion', chance: 1, min: 3, max: 4 }, { id: 'mana_potion', chance: 1, min: 3, max: 4 }] },
  carrow: { type: 'carrow', name: 'Old Carrow', hp: 10400, damage: 46, armor: 38, xp: 900, speed: 6.2, walk: 1.3, aggro: 17, leash: 38, range: 4.4, radius: 1, height: 3.4, interval: 1.9, windup: 0.9, respawn: 270, boss: true, gold: [190, 240], loot: [{ id: 'health_potion', chance: 1, min: 3, max: 5 }, { id: 'mana_potion', chance: 1, min: 3, max: 5 }] },
  shape: { type: 'shape', name: 'The Shape on the Horizon', hp: 13000, damage: 52, armor: 44, xp: 1100, speed: 5.4, walk: 1.6, aggro: 22, leash: 42, range: 8, radius: 2.4, height: 8, interval: 2.1, windup: 1.2, respawn: 300, boss: true, gold: [240, 300], loot: [{ id: 'health_potion', chance: 1, min: 4, max: 6 }, { id: 'mana_potion', chance: 1, min: 4, max: 6 }] },
  dummy: { type: 'dummy', name: 'Training Dummy', hp: 400, damage: 0, armor: 0, xp: 0, speed: 0, walk: 0, aggro: 0, leash: 0, range: 0, radius: 0.5, height: 1.9, interval: 99, windup: 0, respawn: 6, gold: [0, 0], loot: [] },
};
/** Each boss always gives one relic matched to the killer's class, plus rarer class loot. */
export const BOSS_CLASS_LOOT: Partial<Record<EnemyType, Record<ClassId, { id: string; chance: number }[]>>> = {
  guardian: perClass({
    templar: [{ id: 'oathkeeper', chance: 1 }, { id: 'raven_helm', chance: 0.35 }],
    arcanist: [{ id: 'veilpiercer', chance: 1 }, { id: 'seers_hood', chance: 0.35 }],
    ranger: [{ id: 'last_watch', chance: 1 }, { id: 'stalkers_cowl', chance: 0.35 }],
    reaver: [{ id: 'oathbreaker', chance: 1 }, { id: 'bonebrow_helm', chance: 0.35 }],
  }, {
    nightblade: [{ id: 'last_whisper', chance: 1 }, { id: 'stalkers_cowl', chance: 0.35 }], bloodweaver: [{ id: 'red_testament', chance: 1 }, { id: 'seers_hood', chance: 0.35 }],
    warden: [{ id: 'standing_promise', chance: 1 }, { id: 'bonebrow_helm', chance: 0.35 }], soulbinder: [{ id: 'ninth_bell', chance: 1 }, { id: 'seers_hood', chance: 0.35 }],
  }),
  librarian: everyClass([{ id: 'reading_coat', chance: 1 }]), carrow: everyClass([{ id: 'dinner_gloves', chance: 1 }]),
  shape: perClass({ templar: [{ id: 'long_watch', chance: 1 }], arcanist: [{ id: 'polestar', chance: 1 }], ranger: [{ id: 'far_side', chance: 1 }], reaver: [{ id: 'icebreaker', chance: 1 }] }, { nightblade: [{ id: 'no_footprints', chance: 1 }], bloodweaver: [{ id: 'warm_heart', chance: 1 }], warden: [{ id: 'spare_rib', chance: 1 }], soulbinder: [{ id: 'counted_nine', chance: 1 }] }),
  king: perClass({ templar: [{ id: 'dawnbringer', chance: 1 }], arcanist: [{ id: 'starfall', chance: 1 }], ranger: [{ id: 'winters_verdict', chance: 1 }], reaver: [{ id: 'kingsbane', chance: 1 }] }, { nightblade: [{ id: 'nights_end', chance: 1 }], bloodweaver: [{ id: 'sovereigns_vein', chance: 1 }], warden: [{ id: 'first_fang', chance: 1 }], soulbinder: [{ id: 'roll_of_vael', chance: 1 }] }),
};
/** In the Deep bosses come at any level, so their health and damage follow it. */
export const delveScale = (type: EnemyType, level: number) => { const k = 1 + 0.2 * (level - 1); return ENEMIES[type].boss ? { hp: k * k, damage: k } : { hp: k * 1.5, damage: k * 1.25 }; };
/** Health and damage multipliers by level. Boss numbers are already final. */
export const enemyScale = (type: EnemyType, level: number) => (ENEMIES[type].boss || type === 'dummy' ? 1 : 1 + 0.2 * (level - 1));

/** How much more ordinary enemies can take than the numbers above. Players grow faster than one level's worth of health, so it rises with level. */
const TOUGH: Partial<Record<EnemyType, number>> = { wolf: 3.4, bandit: 2.9, skeleton: 2.8, archer: 3.1, stag: 3 };
/** Those of the Deep, the named, and whoever they call have a balance of their own, and never get this. */
export const toughness = (type: EnemyType, level: number) => ({ hp: (TOUGH[type] ?? 1) * (TOUGH[type] ? 1 + 0.23 * (level - 1) : 1), damage: TOUGH[type] ? 1.2 * (1 + 0.13 * (level - 1)) : 1 });

/** Named enemies: a stronger, larger version of a normal kind that also slams the ground. They always drop their relic. */
export type ChampionId = 'greymaw' | 'varrik' | 'choirmaster' | /* Rare visitors */ 'snowmother' | 'nobody' | /* Those who wait at the end of a class story */ 'follower' | 'steward' | 'watcher' | 'unwritten';
export interface ChampionDef { id: ChampionId; name: string; hp: number; damage: number; xp: number; size: number; tint: string; loot: LootEntry[]; gold: [number, number]; respawn: number }
export const CHAMPIONS: Record<ChampionId, ChampionDef> = {
  greymaw: { id: 'greymaw', name: 'Old Greymaw', hp: 17, damage: 2.2, xp: 5, size: 1.55, tint: '#d9dcf2', gold: [25, 40], respawn: 180, loot: [{ id: 'greymaws_mantle', chance: 1 }, { id: 'wolf_pelt', chance: 1, min: 3, max: 5 }] },
  varrik: { id: 'varrik', name: 'Captain Varrik', hp: 14, damage: 2.1, xp: 5, size: 1.22, tint: '#ffb9a0', gold: [35, 55], respawn: 180, loot: [{ id: 'varriks_grips', chance: 1 }, { id: 'ashfang_badge', chance: 1, min: 3, max: 5 }] },
  choirmaster: { id: 'choirmaster', name: 'The Choirmaster', hp: 13, damage: 2.05, xp: 5, size: 1.28, tint: '#b8a8ff', gold: [35, 55], respawn: 180, loot: [{ id: 'choirmasters_treads', chance: 1 }, { id: 'bone_dust', chance: 1, min: 3, max: 5 }] },
  // Here only now and then: see `VISITORS`.
  snowmother: { id: 'snowmother', name: 'The Snowmother', hp: 12, damage: 2, xp: 4, size: 1.4, tint: '#f4f8ff', gold: [20, 35], respawn: 60, loot: [{ id: 'wolf_pelt', chance: 1, min: 3, max: 5 }] },
  nobody: { id: 'nobody', name: 'Nobody in Particular', hp: 11, damage: 1.9, xp: 4, size: 1.05, tint: '#8a90b8', gold: [40, 70], respawn: 60, loot: [{ id: 'ashfang_badge', chance: 1, min: 1, max: 2 }] },
  // Called in the last part of a newer class story: see `duels.ts`.
  follower: { id: 'follower', name: 'The One Who Followed', hp: 13, damage: 1.35, xp: 5, size: 1.12, tint: '#7a6aa8', gold: [50, 70], respawn: 60, loot: [{ id: 'health_potion', chance: 1, min: 2, max: 3 }] },
  steward: { id: 'steward', name: 'The Steward of House Carrow', hp: 14, damage: 1.75, xp: 5, size: 1.18, tint: '#c85a68', gold: [60, 90], respawn: 60, loot: [{ id: 'health_potion', chance: 1, min: 2, max: 3 }] },
  watcher: { id: 'watcher', name: 'The One Nobody Relieved', hp: 23, damage: 2.2, xp: 5, size: 1.6, tint: '#6f8a72', gold: [40, 60], respawn: 60, loot: [{ id: 'health_potion', chance: 1, min: 2, max: 3 }] },
  unwritten: { id: 'unwritten', name: 'The Line Scratched Out', hp: 20, damage: 1.75, xp: 5, size: 1.25, tint: '#7fd8c8', gold: [50, 70], respawn: 60, loot: [{ id: 'health_potion', chance: 1, min: 2, max: 3 }] },
};
/** What the strongest enemy of a hard room is called. */
const PRIME_NAMES: Partial<Record<EnemyType, string>> = { wolf: 'Wolf That Came Back', bandit: 'Bandit Nobody Buried', skeleton: 'First of the Sleepers', archer: 'Archer of the Last Volley', warden: 'Warden of the Inner Door', singer: 'First Voice', listener: 'The One Who Heard' };
export const enemyName = (e: { type: EnemyType; champion?: ChampionId; depth?: number; prime?: boolean; local?: LocalId }) => (e.local ? LOCALS[e.local].name : e.prime && PRIME_NAMES[e.type] ? PRIME_NAMES[e.type]! : e.champion ? CHAMPIONS[e.champion].name : `${ENEMIES[e.type].name}${e.depth ? `, ${e.depth === 1 ? 'called back' : `called back ${e.depth} times`}` : ''}`);

export interface EnemySpawn { type: EnemyType; x: number; z: number; level: number; patrol: number; champion?: ChampionId }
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
  // Chapter two: three named enemies and their followers, far from the early roads
  { type: 'wolf', x: 133, z: -1, level: 6, patrol: 4, champion: 'greymaw' }, { type: 'wolf', x: 126, z: 8, level: 6, patrol: 6 }, { type: 'wolf', x: 141, z: 9, level: 6, patrol: 6 }, { type: 'wolf', x: 124, z: -11, level: 6, patrol: 6 },
  { type: 'bandit', x: -135, z: -47, level: 6, patrol: 3, champion: 'varrik' }, { type: 'bandit', x: -124, z: -42, level: 6, patrol: 5 }, { type: 'bandit', x: -126, z: -56, level: 6, patrol: 5 }, { type: 'bandit', x: -143, z: -37, level: 7, patrol: 5 },
  { type: 'skeleton', x: 61, z: -130, level: 7, patrol: 3, champion: 'choirmaster' }, { type: 'skeleton', x: 53, z: -121, level: 7, patrol: 5 }, { type: 'skeleton', x: 70, z: -121, level: 7, patrol: 5 }, { type: 'archer', x: 52, z: -136, level: 7, patrol: 3 },
  // Far places: a few of the usual enemies, so that a find is not always free
  { type: 'skeleton', x: -96, z: -114, level: 5, patrol: 6 }, { type: 'skeleton', x: -107, z: -104, level: 5, patrol: 6 }, { type: 'skeleton', x: -90, z: -108, level: 5, patrol: 5 }, { type: 'archer', x: -104, z: -127, level: 5, patrol: 4 },
  { type: 'wolf', x: -58, z: -92, level: 3, patrol: 7 }, { type: 'wolf', x: -66, z: -95, level: 3, patrol: 7 },
  { type: 'skeleton', x: 71, z: 132, level: 5, patrol: 5 }, { type: 'archer', x: 63, z: 149, level: 5, patrol: 3 },
];

export interface ChestDef { id: string; name: string; x: number; z: number; rot: number; gold: number; items: Record<ClassId, [string, number][]> }
const same = (l: [string, number][]) => everyClass(l), own = (...l: Parameters<typeof perClass<[string, number][]>>) => perClass<[string, number][]>(...l);
export const CHESTS: ChestDef[] = [
  { id: 'chapel', name: 'Weathered Alms Box', x: -30, z: 80, rot: 2.3, gold: 8, items: same([['traveler_boots', 1], ['health_potion', 2]]) },
  { id: 'island', name: 'Drowned Coffer', x: 102, z: 94, rot: -2.2, gold: 18, items: same([['moonstone_amulet', 1], ['mana_potion', 2]]) },
  { id: 'hollow', name: "Hunter's Cache", x: -128, z: 96, rot: 1.9, gold: 14, items: same([['wolfhide_mantle', 1], ['wolf_pelt', 3]]) },
  { id: 'vael', name: 'Reliquary of Vael', x: 105, z: -66, rot: 0, gold: 25, items: own({ templar: [['sunward_bulwark', 1]], arcanist: [['charred_grimoire', 1]], ranger: [['ravenfletch_quiver', 1]], reaver: [['howling_horn', 1]] }, { nightblade: [['second_shadow', 1]], bloodweaver: [['cooks_ledger', 1]], warden: [['heartwood_charm', 1]], soulbinder: [['corpse_lantern', 1]] }) },
  { id: 'ashfang', name: "Captain's Strongbox", x: -108.5, z: 1.5, rot: 1.6, gold: 20, items: same([['leather_armor', 1], ['health_potion', 2]]) },
  { id: 'crypt', name: 'Embalmed Chest', x: -10, z: -143, rot: 0.8, gold: 30, items: own({ templar: [['gravewarden_sword', 1], ['health_potion', 2]], arcanist: [['gloamwood_staff', 1], ['health_potion', 2]], ranger: [['hollowthorn', 1], ['health_potion', 2]], reaver: [['gravebite', 1], ['health_potion', 2]] }, { nightblade: [['gravethorn', 1], ['health_potion', 2]], bloodweaver: [['cellar_branch', 1], ['health_potion', 2]], warden: [['antler_pike', 1], ['health_potion', 2]], soulbinder: [['quiet_crescent', 1], ['health_potion', 2]] }) },
  ...([
    ['mire', 'Waterlogged Chest', 2.4, 28, [['mana_potion', 3], ['bone_dust', 4]]], ['keep', "Paymaster's Chest", 0.6, 45, [['watchmans_greaves', 1]]], ['choir', 'Vestry Chest', -0.4, 40, [['mana_potion', 3], ['health_potion', 3]]],
    ['boneyard', 'Gnawed Pack', 1, 32, [['health_potion', 3], ['wolf_pelt', 4]]], ['falls', "Pilgrim's Offering", 2.6, 20, [['pilgrims_flask', 1]]], ['starfall', 'Scorched Strongbox', 3.6, 30, [['starlit_band', 1]]],
    ['gate', "Gatekeeper's Lockbox", 3.4, 36, [['health_potion', 3], ['mana_potion', 3]]], ['colossus', "Sculptor's Toolbox", -1, 24, [['health_potion', 2]]], ['farm', 'Flour Chest', -0.7, 14, [['millers_boots', 1]]],
  ] as [string, string, number, number, [string, number][]][]).map(([id, name, rot, gold, items], i): ChestDef => ({ id, name, ...FAR_CHESTS[i], rot, gold, items: same(items) })),
  ...FAR_CHEST_LIST,
];
export const CRATES = [{ x: -96, z: -5 }, { x: -104, z: -9 }, { x: -91, z: 6 }, { x: -103, z: 13 }, { x: -112, z: 2 }];
/** Old shrines that chapter two asks the player to rekindle, and who comes to stop it. The shrines themselves are in `layout.ts`. */
export const WARDS: { name: string; x: number; z: number; foes: EnemyType[] }[] = [
  { name: 'Western Wardstone', x: -60, z: -10, foes: ['skeleton', 'skeleton', 'archer'] },
  { name: 'Eastern Wardstone', x: 38, z: -30, foes: ['skeleton', 'archer', 'skeleton'] },
  { name: 'Southern Wardstone', x: -70, z: 84, foes: ['skeleton', 'skeleton', 'skeleton'] },
];
export const WARD_FOE_LEVEL = 7;
/** Where the Hollow King is called out, at the Ruins of Vael. */
export const SEAL = { x: 105, z: -60 };
export const RESPAWNS = [{ x: 4, z: 66, name: 'Hollowmere' }, { x: 5, z: -53, name: 'the Quiet Stones shrine' }];
export type { SlotId };
