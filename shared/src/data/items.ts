import type { ClassId } from './progression';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'quest';
export const SLOTS = ['head', 'shoulders', 'chest', 'hands', 'legs', 'feet', 'mainhand', 'offhand', 'amulet', 'ring'] as const;
export type SlotId = (typeof SLOTS)[number];
export const SLOT_NAMES: Record<SlotId, string> = { head: 'Head', shoulders: 'Shoulders', chest: 'Chest', hands: 'Hands', legs: 'Legs', feet: 'Feet', mainhand: 'Main hand', offhand: 'Off hand', amulet: 'Amulet', ring: 'Ring' };
export const RARITY_COLOR: Record<Rarity, string> = { common: '#d9d2c3', uncommon: '#6fd46a', rare: '#5aa9ff', epic: '#c77dff', quest: '#ffcf5a' };

export type IconKind = 'sword' | 'staff' | 'shield' | 'tome' | 'helm' | 'hood' | 'pauldron' | 'chest' | 'robe' | 'gloves' | 'legs' | 'boots' | 'ring' | 'amulet' | 'potion' | 'pelt' | 'bone' | 'badge' | 'heart' | 'dust';
export interface ItemDef {
  id: string; name: string; description: string; rarity: Rarity; kind: 'gear' | 'potion' | 'junk' | 'quest';
  slot?: SlotId; cls?: ClassId; level?: number;
  str?: number; int?: number; sta?: number; armor?: number; weapon?: number;
  heal?: number; mana?: number; stack: number; value: number;
  icon: IconKind; color: string; accent: string;
}
type G = Omit<ItemDef, 'id' | 'kind' | 'stack'> & Partial<Pick<ItemDef, 'kind' | 'stack'>>;
const defs: Record<string, G> = {
  // Weapons
  rusty_sword: { name: 'Rusty Sword', description: 'More rust than sword, but it still has a point.', rarity: 'common', slot: 'mainhand', cls: 'templar', weapon: 5, str: 1, value: 4, icon: 'sword', color: '#a5795a', accent: '#6b4630' },
  militia_blade: { name: 'Militia Longblade', description: 'Hakon hammers one of these for every villager who asks.', rarity: 'uncommon', slot: 'mainhand', cls: 'templar', level: 2, weapon: 9, str: 3, sta: 1, value: 40, icon: 'sword', color: '#c9d2dd', accent: '#7a5a34' },
  gravewarden_sword: { name: "Gravewarden's Edge", description: 'Cold to the touch. It hums near the dead.', rarity: 'rare', slot: 'mainhand', cls: 'templar', level: 4, weapon: 14, str: 5, sta: 3, value: 120, icon: 'sword', color: '#9fd8e6', accent: '#3a5b78' },
  oathkeeper: { name: 'Oathkeeper', description: 'The Guardian swore on this blade a thousand years ago. It has not forgotten.', rarity: 'epic', slot: 'mainhand', cls: 'templar', level: 5, weapon: 22, str: 9, sta: 6, value: 400, icon: 'sword', color: '#ffe08a', accent: '#8d2f3a' },
  apprentice_staff: { name: 'Apprentice Staff', description: 'Ash wood with a chipped focus stone.', rarity: 'common', slot: 'mainhand', cls: 'arcanist', weapon: 5, int: 1, value: 4, icon: 'staff', color: '#8a6238', accent: '#a98bff' },
  runed_staff: { name: 'Runed Staff', description: 'Somebody carved a warning along the grain. It is in no living tongue.', rarity: 'uncommon', slot: 'mainhand', cls: 'arcanist', level: 2, weapon: 9, int: 3, sta: 1, value: 40, icon: 'staff', color: '#5d4a74', accent: '#5fe0ff' },
  gloamwood_staff: { name: 'Gloamwood Branch', description: 'It was never cut. The tree let go.', rarity: 'rare', slot: 'mainhand', cls: 'arcanist', level: 4, weapon: 14, int: 5, sta: 3, value: 120, icon: 'staff', color: '#3f5a45', accent: '#8dff9c' },
  veilpiercer: { name: 'Veilpiercer', description: 'Through its crystal you can see who is standing behind you, and who used to.', rarity: 'epic', slot: 'mainhand', cls: 'arcanist', level: 5, weapon: 22, int: 9, sta: 6, value: 400, icon: 'staff', color: '#3a2f55', accent: '#ff6fd0' },
  // Off hands
  oak_shield: { name: 'Oak Shield', description: 'Round, heavy and honest.', rarity: 'common', slot: 'offhand', cls: 'templar', armor: 6, value: 4, icon: 'shield', color: '#8b5f38', accent: '#9aa3ad' },
  sunward_bulwark: { name: 'Sunward Bulwark', description: 'The painted sun never fades, even underground.', rarity: 'rare', slot: 'offhand', cls: 'templar', level: 3, armor: 16, sta: 4, value: 95, icon: 'shield', color: '#36518c', accent: '#ffd467' },
  charred_grimoire: { name: 'Charred Grimoire', description: 'The surviving pages are the ones that did the burning.', rarity: 'rare', slot: 'offhand', cls: 'arcanist', level: 3, int: 5, sta: 2, value: 95, icon: 'tome', color: '#5b2436', accent: '#ff9d4d' },
  // Armour
  leather_armor: { name: 'Leather Armor', description: 'Boiled hide, stitched twice.', rarity: 'common', slot: 'chest', armor: 9, sta: 2, value: 14, icon: 'chest', color: '#8a5a34', accent: '#4c2f1c' },
  iron_chestplate: { name: 'Iron Chestplate', description: 'Dented on the outside, whole on the inside. Aim to stay that way.', rarity: 'uncommon', slot: 'chest', cls: 'templar', level: 3, armor: 22, str: 3, sta: 4, value: 70, icon: 'chest', color: '#a7b1bd', accent: '#c79a45' },
  starwoven_robe: { name: 'Starwoven Robe', description: 'The constellations on the hem are not the ones overhead.', rarity: 'uncommon', slot: 'chest', cls: 'arcanist', level: 3, armor: 11, int: 4, sta: 4, value: 70, icon: 'robe', color: '#3c3d8f', accent: '#cfe0ff' },
  roughspun_trousers: { name: 'Roughspun Trousers', description: 'Itchy.', rarity: 'common', slot: 'legs', armor: 2, value: 2, icon: 'legs', color: '#6d5b45', accent: '#483b2c' },
  marchers_greaves: { name: "Marcher's Greaves", description: 'Made for walking home from wars.', rarity: 'uncommon', slot: 'legs', level: 3, armor: 10, sta: 4, value: 45, icon: 'legs', color: '#5c6470', accent: '#a8804a' },
  wolfhide_mantle: { name: 'Wolfhide Mantle', description: 'Still smells of the Gloamwood after rain.', rarity: 'uncommon', slot: 'shoulders', level: 2, armor: 8, sta: 3, value: 35, icon: 'pauldron', color: '#77797f', accent: '#3b3d45' },
  leather_gloves: { name: 'Leather Gloves', description: 'Worn smooth at the grip.', rarity: 'common', slot: 'hands', armor: 4, sta: 1, value: 8, icon: 'gloves', color: '#80552f', accent: '#49301b' },
  traveler_boots: { name: "Traveler's Boots", description: 'They have been further than you have.', rarity: 'common', slot: 'feet', armor: 4, sta: 1, value: 8, icon: 'boots', color: '#6e4a2c', accent: '#3a2616' },
  raven_helm: { name: 'Raven Helm', description: 'Its wings lift slightly when someone nearby is about to die.', rarity: 'rare', slot: 'head', cls: 'templar', level: 4, armor: 17, str: 4, sta: 4, value: 110, icon: 'helm', color: '#4a4f60', accent: '#c9a24d' },
  seers_hood: { name: "Seer's Hood", description: 'Worn low, because the eyes give too much away.', rarity: 'rare', slot: 'head', cls: 'arcanist', level: 4, armor: 8, int: 5, sta: 3, value: 110, icon: 'hood', color: '#4b2a63', accent: '#d8b45c' },
  crypt_ring: { name: 'Crypt Ring', description: 'The inscription reads: RETURN ME. It does not say where.', rarity: 'rare', slot: 'ring', level: 3, str: 3, int: 3, sta: 3, value: 90, icon: 'ring', color: '#8fe3c1', accent: '#8d97a3' },
  moonstone_amulet: { name: 'Moonstone Amulet', description: 'Warm by night and cold by day.', rarity: 'uncommon', slot: 'amulet', level: 2, int: 2, str: 2, sta: 2, value: 55, icon: 'amulet', color: '#bfd9ff', accent: '#c9a24d' },
  // Consumables
  health_potion: { name: 'Health Potion', description: 'Tastes of iron and cherries.', rarity: 'common', kind: 'potion', heal: 70, stack: 20, value: 6, icon: 'potion', color: '#e0394a', accent: '#ffb0a8' },
  mana_potion: { name: 'Mana Potion', description: 'Tastes of thunder.', rarity: 'common', kind: 'potion', mana: 60, stack: 20, value: 6, icon: 'potion', color: '#3a7bff', accent: '#b5dcff' },
  // Trade goods
  wolf_pelt: { name: 'Gloam Wolf Pelt', description: 'The innkeeper pays for these before winter.', rarity: 'common', kind: 'junk', stack: 20, value: 5, icon: 'pelt', color: '#73757d', accent: '#3d3f47' },
  bone_dust: { name: 'Bone Dust', description: 'Good for gardens, bad for sleep.', rarity: 'common', kind: 'junk', stack: 20, value: 7, icon: 'dust', color: '#d8d2bd', accent: '#8b8670' },
  ashfang_badge: { name: 'Ashfang Badge', description: 'A burnt fang on a cord. The villagers will buy it to be rid of it.', rarity: 'common', kind: 'junk', stack: 20, value: 8, icon: 'badge', color: '#b3452f', accent: '#3a2a26' },
  // Quest
  eternal_heart: { name: 'Heart of the Eternal', description: 'It beats once an hour. Bring it to Elder Maren.', rarity: 'quest', kind: 'quest', stack: 1, value: 0, icon: 'heart', color: '#58ffd0', accent: '#ffcf5a' },
};
export const ITEMS: Record<string, ItemDef> = Object.fromEntries(
  Object.entries(defs).map(([id, d]) => [id, { kind: 'gear', stack: 1, ...d, id } as ItemDef]),
);
export interface ItemStack { id: string; qty: number }
export const BAG_SIZE = 24;
export const sellValue = (id: string) => Math.max(1, Math.floor(ITEMS[id].value * (ITEMS[id].kind === 'junk' ? 1 : 0.4)));
export const buyValue = (id: string) => ITEMS[id].value * (ITEMS[id].kind === 'potion' ? 1 : 2);
