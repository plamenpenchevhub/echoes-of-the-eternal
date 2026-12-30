import { FIND_COLOR, FIND_IDS, FINDS, growAt, isFind } from './finds';
import { CLASSES, KIN, type ClassId } from './progression';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'find' | 'quest';
export const SLOTS = ['head', 'shoulders', 'chest', 'hands', 'legs', 'feet', 'mainhand', 'offhand', 'amulet', 'ring'] as const;
export type SlotId = (typeof SLOTS)[number];
export const SLOT_NAMES: Record<SlotId, string> = { head: 'Head', shoulders: 'Shoulders', chest: 'Chest', hands: 'Hands', legs: 'Legs', feet: 'Feet', mainhand: 'Main hand', offhand: 'Off hand', amulet: 'Amulet', ring: 'Ring' };
export const RARITY_COLOR: Record<Rarity, string> = { common: '#d9d2c3', uncommon: '#6fd46a', rare: '#5aa9ff', epic: '#c77dff', find: FIND_COLOR, quest: '#ffcf5a' };

export type IconKind = 'sword' | 'staff' | 'shield' | 'tome' | 'helm' | 'hood' | 'pauldron' | 'chest' | 'robe' | 'gloves' | 'legs' | 'boots' | 'ring' | 'amulet' | 'potion' | 'pelt' | 'bone' | 'badge' | 'heart' | 'dust' | 'bow' | 'axe' | 'quiver' | 'horn' | 'dagger' | 'scythe' | 'spear' | 'lantern' | 'charm';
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
  dawnbringer: { name: 'Dawnbringer', description: 'Forged from the first light that reached the crypt floor.', rarity: 'epic', slot: 'mainhand', cls: 'templar', level: 8, weapon: 30, str: 13, sta: 9, value: 700, icon: 'sword', color: '#fff0c0', accent: '#d9822f' },
  starfall: { name: 'Starfall', description: 'Something up there is missing, and it is this.', rarity: 'epic', slot: 'mainhand', cls: 'arcanist', level: 8, weapon: 30, int: 13, sta: 9, value: 700, icon: 'staff', color: '#22315e', accent: '#ffe27a' },
  worn_shortbow: { name: 'Worn Shortbow', description: 'The string is new. Nothing else is.', rarity: 'common', slot: 'mainhand', cls: 'ranger', weapon: 5, str: 1, value: 4, icon: 'bow', color: '#8a6238', accent: '#d8c9a0' },
  yew_longbow: { name: 'Yew Longbow', description: 'Cut from a churchyard tree, with permission from most of those present.', rarity: 'uncommon', slot: 'mainhand', cls: 'ranger', level: 2, weapon: 9, str: 3, sta: 1, value: 40, icon: 'bow', color: '#a8643a', accent: '#e8dcc0' },
  hollowthorn: { name: 'Hollowthorn', description: 'It still grows a little each spring. Mind the thorns.', rarity: 'rare', slot: 'mainhand', cls: 'ranger', level: 4, weapon: 14, str: 5, sta: 3, value: 120, icon: 'bow', color: '#4d7a4a', accent: '#a8ff8c' },
  last_watch: { name: 'The Last Watch', description: 'Strung with a promise. The Guardian could never bring himself to draw it.', rarity: 'epic', slot: 'mainhand', cls: 'ranger', level: 5, weapon: 22, str: 9, sta: 6, value: 400, icon: 'bow', color: '#5a7f96', accent: '#7dffe0' },
  winters_verdict: { name: "Winter's Verdict", description: 'Every arrow it looses arrives a moment before you decide.', rarity: 'epic', slot: 'mainhand', cls: 'ranger', level: 8, weapon: 30, str: 13, sta: 9, value: 700, icon: 'bow', color: '#cfe8ff', accent: '#6fb8ff' },
  chipped_axe: { name: 'Chipped Axe', description: 'Good for firewood. You were not planning on firewood.', rarity: 'common', slot: 'mainhand', cls: 'reaver', weapon: 5, str: 1, value: 4, icon: 'axe', color: '#9a8f86', accent: '#6b4630' },
  raiders_cleaver: { name: "Raider's Cleaver", description: 'Hakon bought it back from the man who stole it from him.', rarity: 'uncommon', slot: 'mainhand', cls: 'reaver', level: 2, weapon: 9, str: 3, sta: 1, value: 40, icon: 'axe', color: '#b9c0cb', accent: '#7d3b2c' },
  gravebite: { name: 'Gravebite', description: 'The edge is notched. Count the notches, if you like.', rarity: 'rare', slot: 'mainhand', cls: 'reaver', level: 4, weapon: 14, str: 5, sta: 3, value: 120, icon: 'axe', color: '#8fb0a8', accent: '#3a5b58' },
  oathbreaker: { name: 'Oathbreaker', description: 'The other half of the vow the Guardian swore.', rarity: 'epic', slot: 'mainhand', cls: 'reaver', level: 5, weapon: 22, str: 9, sta: 6, value: 400, icon: 'axe', color: '#ff7a6a', accent: '#3a1c24' },
  kingsbane: { name: 'Kingsbane', description: 'It had no name until this week.', rarity: 'epic', slot: 'mainhand', cls: 'reaver', level: 8, weapon: 30, str: 13, sta: 9, value: 700, icon: 'axe', color: '#d8c0ff', accent: '#8a2f5c' },
  worn_dirk: { name: 'Worn Dirk', description: 'It has opened more letters than throats. So far.', rarity: 'common', slot: 'mainhand', cls: 'nightblade', weapon: 5, str: 1, value: 4, icon: 'dagger', color: '#9a8f86', accent: '#6b4630' },
  dusk_knife: { name: 'Dusk Knife', description: 'Hakon blackened the blade in lamp smoke, and did not ask what for.', rarity: 'uncommon', slot: 'mainhand', cls: 'nightblade', level: 2, weapon: 9, str: 3, sta: 1, value: 40, icon: 'dagger', color: '#7f889c', accent: '#4a3a66' },
  gravethorn: { name: 'Gravethorn', description: 'Pulled out of a tomb door. Somebody had used it as the bolt.', rarity: 'rare', slot: 'mainhand', cls: 'nightblade', level: 4, weapon: 14, str: 5, sta: 3, value: 120, icon: 'dagger', color: '#8fb0a8', accent: '#3a3a5b' },
  last_whisper: { name: 'Last Whisper', description: 'The Guardian kept it in his boot. He was ashamed of it, and very good with it.', rarity: 'epic', slot: 'mainhand', cls: 'nightblade', level: 5, weapon: 22, str: 9, sta: 6, value: 400, icon: 'dagger', color: '#b48cff', accent: '#2a1c3a' },
  nights_end: { name: "Night's End", description: 'It casts a shadow in a dark room.', rarity: 'epic', slot: 'mainhand', cls: 'nightblade', level: 8, weapon: 30, str: 13, sta: 9, value: 700, icon: 'dagger', color: '#e8e0ff', accent: '#5a2f8c' },
  butchers_wand: { name: "Butcher's Skewer", description: 'The craft began in kitchens. Nobody writes that in the books.', rarity: 'common', slot: 'mainhand', cls: 'bloodweaver', weapon: 5, int: 1, value: 4, icon: 'staff', color: '#8a6238', accent: '#c2404a' },
  thread_staff: { name: 'Red Thread Staff', description: 'The thread is wound on very tightly. Do not find the end of it.', rarity: 'uncommon', slot: 'mainhand', cls: 'bloodweaver', level: 2, weapon: 9, int: 3, sta: 1, value: 40, icon: 'staff', color: '#5a3038', accent: '#ff6a78' },
  cellar_branch: { name: 'Cellar Branch', description: 'Grown in the dark, on wine. It leans towards company.', rarity: 'rare', slot: 'mainhand', cls: 'bloodweaver', level: 4, weapon: 14, int: 5, sta: 3, value: 120, icon: 'staff', color: '#4a2a30', accent: '#ff4a5a' },
  red_testament: { name: 'The Red Testament', description: 'A will, wrapped round a pole. The Guardian was the witness.', rarity: 'epic', slot: 'mainhand', cls: 'bloodweaver', level: 5, weapon: 22, int: 9, sta: 6, value: 400, icon: 'staff', color: '#2a1018', accent: '#ff2f4a' },
  sovereigns_vein: { name: "Sovereign's Vein", description: 'It has a pulse. It is not yours.', rarity: 'epic', slot: 'mainhand', cls: 'bloodweaver', level: 8, weapon: 30, int: 13, sta: 9, value: 700, icon: 'staff', color: '#6a0f22', accent: '#ffb0b8' },
  hedge_spear: { name: 'Hedge Spear', description: 'A straight branch, a sharp stone, and a clear conscience.', rarity: 'common', slot: 'mainhand', cls: 'warden', weapon: 5, str: 1, value: 4, icon: 'spear', color: '#8a6238', accent: '#9a9a8a' },
  gloam_spear: { name: 'Gloamwood Spear', description: 'The bark is still on it. The wood asked for that.', rarity: 'uncommon', slot: 'mainhand', cls: 'warden', level: 2, weapon: 9, str: 3, sta: 1, value: 40, icon: 'spear', color: '#6a7a4a', accent: '#c9d2dd' },
  antler_pike: { name: 'Antler Pike', description: 'Shed, not taken. It makes a difference to how it flies.', rarity: 'rare', slot: 'mainhand', cls: 'warden', level: 4, weapon: 14, str: 5, sta: 3, value: 120, icon: 'spear', color: '#7a5a34', accent: '#e8dcc0' },
  standing_promise: { name: 'Standing Promise', description: 'Plant it, and it stays. So did the last person who held it.', rarity: 'epic', slot: 'mainhand', cls: 'warden', level: 5, weapon: 22, str: 9, sta: 6, value: 400, icon: 'spear', color: '#3f6b48', accent: '#a8ffb0' },
  first_fang: { name: 'Fang of the First Beast', description: 'One tooth. The rest are where they always were.', rarity: 'epic', slot: 'mainhand', cls: 'warden', level: 8, weapon: 30, str: 13, sta: 9, value: 700, icon: 'spear', color: '#cfe0d8', accent: '#5affa0' },
  gravekeepers_hook: { name: "Gravekeeper's Hook", description: 'For clearing brambles off the names.', rarity: 'common', slot: 'mainhand', cls: 'soulbinder', weapon: 5, int: 1, value: 4, icon: 'scythe', color: '#9aa3ad', accent: '#6b4630' },
  tally_scythe: { name: 'Tally Scythe', description: 'One notch for each name. There is room.', rarity: 'uncommon', slot: 'mainhand', cls: 'soulbinder', level: 2, weapon: 9, int: 3, sta: 1, value: 40, icon: 'scythe', color: '#b9c0cb', accent: '#4a5a66' },
  quiet_crescent: { name: 'Quiet Crescent', description: 'It makes no sound at all, even when you drop it.', rarity: 'rare', slot: 'mainhand', cls: 'soulbinder', level: 4, weapon: 14, int: 5, sta: 3, value: 120, icon: 'scythe', color: '#8fe3d8', accent: '#3a4a5b' },
  ninth_bell: { name: 'The Ninth Bell', description: 'The Guardian never rang it. He was one short.', rarity: 'epic', slot: 'mainhand', cls: 'soulbinder', level: 5, weapon: 22, int: 9, sta: 6, value: 400, icon: 'scythe', color: '#7dffe0', accent: '#2a3a48' },
  roll_of_vael: { name: 'The Roll of Vael', description: 'Forty thousand names, on one edge.', rarity: 'epic', slot: 'mainhand', cls: 'soulbinder', level: 8, weapon: 30, int: 13, sta: 9, value: 700, icon: 'scythe', color: '#eafff8', accent: '#2b9a94' },
  // Off hands
  oak_shield: { name: 'Oak Shield', description: 'Round, heavy and honest.', rarity: 'common', slot: 'offhand', cls: 'templar', armor: 6, value: 4, icon: 'shield', color: '#8b5f38', accent: '#9aa3ad' },
  sunward_bulwark: { name: 'Sunward Bulwark', description: 'The painted sun never fades, even underground.', rarity: 'rare', slot: 'offhand', cls: 'templar', level: 3, armor: 16, sta: 4, value: 95, icon: 'shield', color: '#36518c', accent: '#ffd467' },
  charred_grimoire: { name: 'Charred Grimoire', description: 'The surviving pages are the ones that did the burning.', rarity: 'rare', slot: 'offhand', cls: 'arcanist', level: 3, int: 5, sta: 2, value: 95, icon: 'tome', color: '#5b2436', accent: '#ff9d4d' },
  ravenfletch_quiver: { name: 'Ravenfletch Quiver', description: 'The feathers were a gift. The ravens still ask after them.', rarity: 'rare', slot: 'offhand', cls: 'ranger', level: 3, str: 5, sta: 2, value: 95, icon: 'quiver', color: '#3f4c66', accent: '#c9a24d' },
  howling_horn: { name: 'Howling Horn', description: 'Nobody has blown it. It howls anyway.', rarity: 'rare', slot: 'offhand', cls: 'reaver', level: 3, str: 5, sta: 3, value: 95, icon: 'horn', color: '#d8c8a0', accent: '#8d2f3a' },
  second_shadow: { name: 'Second Shadow', description: 'A knife for the other hand. It moves a little before you do.', rarity: 'rare', slot: 'offhand', cls: 'nightblade', level: 3, str: 5, sta: 2, value: 95, icon: 'dagger', color: '#6a5a8c', accent: '#2a2238' },
  cooks_ledger: { name: "The Cook's Ledger", description: 'Recipes, mostly. Some of the guests are listed as ingredients.', rarity: 'rare', slot: 'offhand', cls: 'bloodweaver', level: 3, int: 5, sta: 2, value: 95, icon: 'tome', color: '#5a0f1c', accent: '#e8c8a0' },
  heartwood_charm: { name: 'Heartwood Charm', description: 'A knot from the oldest tree in Eldoria. It is still listening to the others.', rarity: 'rare', slot: 'offhand', cls: 'warden', level: 3, armor: 8, str: 4, sta: 4, value: 95, icon: 'charm', color: '#6a4a2c', accent: '#8ee06a' },
  corpse_lantern: { name: 'Corpse Lantern', description: 'It gives no light. It takes a little, and holds it for somebody.', rarity: 'rare', slot: 'offhand', cls: 'soulbinder', level: 3, int: 5, sta: 2, value: 95, icon: 'lantern', color: '#3a4a52', accent: '#7dffe0' },
  // Brought from home: one for each people
  lantern_key: { name: 'Lantern Key', description: 'Every human village has a lamp for whoever is late. This opened the one at home.', rarity: 'common', slot: 'amulet', sta: 1, str: 1, int: 1, value: 1, icon: 'amulet', color: '#e8c87a', accent: '#7a5a34' },
  pressed_leaf: { name: 'Pressed Leaf', description: 'From a tree that was cut down eleven hundred years ago. Your aunt still will not talk about it.', rarity: 'common', slot: 'amulet', int: 2, sta: 1, value: 1, icon: 'amulet', color: '#8fd08a', accent: '#d8c9a0' },
  house_signet: { name: 'House Signet', description: 'The crest has been filed off. Good manners forbid you to say by whom.', rarity: 'common', slot: 'ring', int: 1, str: 1, sta: 1, value: 1, icon: 'ring', color: '#8a1f30', accent: '#c9c2d8' },
  first_tooth: { name: 'First Tooth', description: 'Yours. Your mother kept it, both of it.', rarity: 'common', slot: 'amulet', str: 2, sta: 1, value: 1, icon: 'amulet', color: '#f4ead0', accent: '#5a4a38' },
  star_feather: { name: 'Small Feather', description: 'It was in the cradle. It gives off just enough light to find your shoes.', rarity: 'common', slot: 'amulet', sta: 2, int: 1, value: 1, icon: 'amulet', color: '#fff6d8', accent: '#ffd45e' },
  cold_ember: { name: 'Cold Ember', description: 'A coal from the edge of the wound. Every child there is given one, and told to keep it out.', rarity: 'common', slot: 'ring', sta: 1, str: 1, int: 1, value: 1, icon: 'ring', color: '#4a3632', accent: '#ff7a3a' },
  // Armour
  leather_armor: { name: 'Leather Armor', description: 'Boiled hide, stitched twice.', rarity: 'common', slot: 'chest', armor: 9, sta: 2, value: 14, icon: 'chest', color: '#8a5a34', accent: '#4c2f1c' },
  iron_chestplate: { name: 'Iron Chestplate', description: 'Dented on the outside, whole on the inside. Aim to stay that way.', rarity: 'uncommon', slot: 'chest', cls: 'templar', level: 3, armor: 22, str: 3, sta: 4, value: 70, icon: 'chest', color: '#a7b1bd', accent: '#c79a45' },
  starwoven_robe: { name: 'Starwoven Robe', description: 'The constellations on the hem are not the ones overhead.', rarity: 'uncommon', slot: 'chest', cls: 'arcanist', level: 3, armor: 11, int: 4, sta: 4, value: 70, icon: 'robe', color: '#3c3d8f', accent: '#cfe0ff' },
  trackers_jerkin: { name: "Tracker's Jerkin", description: 'Green in summer, brown in autumn. Nobody has seen it change.', rarity: 'uncommon', slot: 'chest', cls: 'ranger', level: 3, armor: 15, str: 4, sta: 4, value: 70, icon: 'chest', color: '#4d6b42', accent: '#b08a4a' },
  spiked_hauberk: { name: 'Spiked Hauberk', description: 'It discourages embraces.', rarity: 'uncommon', slot: 'chest', cls: 'reaver', level: 3, armor: 18, str: 4, sta: 4, value: 70, icon: 'chest', color: '#6a4248', accent: '#b9b2a8' },
  sunforged_plate: { name: 'Sunforged Plate', description: 'Warm from the inside, like a kitchen window seen from the road.', rarity: 'epic', slot: 'chest', cls: 'templar', level: 7, armor: 38, str: 8, sta: 10, value: 420, icon: 'chest', color: '#d8b25a', accent: '#8a2f3c' },
  veilspun_robe: { name: 'Veilspun Robe', description: 'Woven from what the wardstones kept out.', rarity: 'epic', slot: 'chest', cls: 'arcanist', level: 7, armor: 20, int: 9, sta: 9, value: 420, icon: 'robe', color: '#3a2468', accent: '#7dffe0' },
  greenmans_coat: { name: "Green Man's Coat", description: 'Leaves fall from it when you lie.', rarity: 'epic', slot: 'chest', cls: 'ranger', level: 7, armor: 27, str: 9, sta: 8, value: 420, icon: 'chest', color: '#2f6b48', accent: '#ffd467' },
  berserkers_hide: { name: "Berserker's Hide", description: 'The bear and the last owner agreed on a draw.', rarity: 'epic', slot: 'chest', cls: 'reaver', level: 7, armor: 31, str: 9, sta: 9, value: 420, icon: 'chest', color: '#7a3a2a', accent: '#e0d0a8' },
  roughspun_trousers: { name: 'Roughspun Trousers', description: 'Itchy.', rarity: 'common', slot: 'legs', armor: 2, value: 2, icon: 'legs', color: '#6d5b45', accent: '#483b2c' },
  marchers_greaves: { name: "Marcher's Greaves", description: 'Made for walking home from wars.', rarity: 'uncommon', slot: 'legs', level: 3, armor: 10, sta: 4, value: 45, icon: 'legs', color: '#5c6470', accent: '#a8804a' },
  wolfhide_mantle: { name: 'Wolfhide Mantle', description: 'Still smells of the Gloamwood after rain.', rarity: 'uncommon', slot: 'shoulders', level: 2, armor: 8, sta: 3, value: 35, icon: 'pauldron', color: '#77797f', accent: '#3b3d45' },
  leather_gloves: { name: 'Leather Gloves', description: 'Worn smooth at the grip.', rarity: 'common', slot: 'hands', armor: 4, sta: 1, value: 8, icon: 'gloves', color: '#80552f', accent: '#49301b' },
  traveler_boots: { name: "Traveler's Boots", description: 'They have been further than you have.', rarity: 'common', slot: 'feet', armor: 4, sta: 1, value: 8, icon: 'boots', color: '#6e4a2c', accent: '#3a2616' },
  raven_helm: { name: 'Raven Helm', description: 'Its wings lift slightly when someone nearby is about to die.', rarity: 'rare', slot: 'head', cls: 'templar', level: 4, armor: 17, str: 4, sta: 4, value: 110, icon: 'helm', color: '#4a4f60', accent: '#c9a24d' },
  seers_hood: { name: "Seer's Hood", description: 'Worn low, because the eyes give too much away.', rarity: 'rare', slot: 'head', cls: 'arcanist', level: 4, armor: 8, int: 5, sta: 3, value: 110, icon: 'hood', color: '#4b2a63', accent: '#d8b45c' },
  stalkers_cowl: { name: "Stalker's Cowl", description: "From inside it, footsteps sound very loud. Other people's.", rarity: 'rare', slot: 'head', cls: 'ranger', level: 4, armor: 12, str: 5, sta: 3, value: 110, icon: 'hood', color: '#35523f', accent: '#c9a24d' },
  bonebrow_helm: { name: 'Bonebrow Helm', description: 'Whose brow, the seller would not say.', rarity: 'rare', slot: 'head', cls: 'reaver', level: 4, armor: 14, str: 4, sta: 4, value: 110, icon: 'helm', color: '#c8bd9c', accent: '#7d2f2c' },
  greymaws_mantle: { name: "Greymaw's Mantle", description: 'It took the whole pelt. It took the whole night, too.', rarity: 'rare', slot: 'shoulders', level: 6, armor: 18, str: 4, int: 4, sta: 6, value: 180, icon: 'pauldron', color: '#c3c6d2', accent: '#5a5f78' },
  varriks_grips: { name: "Varrik's Grips", description: 'He never let go of anything. You had to insist.', rarity: 'rare', slot: 'hands', level: 6, armor: 14, str: 5, int: 5, sta: 4, value: 170, icon: 'gloves', color: '#7a2f28', accent: '#2a2024' },
  choirmasters_treads: { name: "Choirmaster's Treads", description: 'They keep time on stone floors, whether or not you do.', rarity: 'rare', slot: 'feet', level: 6, armor: 14, str: 4, int: 4, sta: 6, value: 170, icon: 'boots', color: '#5b5578', accent: '#cfe0ff' },
  dawnwatch_pendant: { name: 'Dawnwatch Pendant', description: "Nine names are scratched on the back, in the elder's hand. There is room for one more.", rarity: 'epic', slot: 'amulet', level: 6, str: 5, int: 5, sta: 7, value: 260, icon: 'amulet', color: '#ffd98a', accent: '#c9a24d' },
  doorkeepers_ring: { name: "Doorkeeper's Ring", description: 'It fits whoever has to be the one to shut the door.', rarity: 'epic', slot: 'ring', level: 8, str: 7, int: 7, sta: 8, value: 380, icon: 'ring', color: '#b79bff', accent: '#e8d9a0' },
  crypt_ring: { name: 'Crypt Ring', description: 'The inscription reads: RETURN ME. It does not say where.', rarity: 'rare', slot: 'ring', level: 3, str: 3, int: 3, sta: 3, value: 90, icon: 'ring', color: '#8fe3c1', accent: '#8d97a3' },
  // Found only by exploring
  millers_boots: { name: "Miller's Boots", description: 'White with flour that no amount of road will shake out.', rarity: 'uncommon', slot: 'feet', level: 3, armor: 8, sta: 4, value: 40, icon: 'boots', color: '#a89878', accent: '#5a4a38' },
  watchmans_greaves: { name: "Watchman's Greaves", description: 'The knees are worn through from standing, which should not be possible.', rarity: 'rare', slot: 'legs', level: 5, armor: 16, str: 3, int: 3, sta: 6, value: 130, icon: 'legs', color: '#5a4348', accent: '#b9a07a' },
  pilgrims_flask: { name: "Pilgrim's Flask", description: 'It is always half full. The pilgrim would have said so, at any rate.', rarity: 'rare', slot: 'amulet', level: 5, str: 3, int: 3, sta: 5, value: 130, icon: 'amulet', color: '#7fd0e8', accent: '#c9b48c' },
  starlit_band: { name: 'Starlit Band', description: 'Hammered from something that was in no hurry until the very end.', rarity: 'rare', slot: 'ring', level: 6, str: 5, int: 5, sta: 5, value: 170, icon: 'ring', color: '#b48cff', accent: '#4a3a7a' },
  moonstone_amulet: { name: 'Moonstone Amulet', description: 'Warm by night and cold by day.', rarity: 'uncommon', slot: 'amulet', level: 2, int: 2, str: 2, sta: 2, value: 55, icon: 'amulet', color: '#bfd9ff', accent: '#c9a24d' },
  // Only from the Restless Deep
  drowned_clapper: { name: 'Drowned Clapper', description: 'Hold it by the string. It still wants to swing.', rarity: 'epic', slot: 'amulet', level: 4, str: 5, int: 5, sta: 8, value: 260, icon: 'amulet', color: '#7fb8c8', accent: '#c9a24d' },
  milk_tooth: { name: 'Milk Tooth', description: 'As long as your thumb. She had others.', rarity: 'epic', slot: 'ring', level: 4, str: 7, int: 7, sta: 5, value: 260, icon: 'ring', color: '#f4ead0', accent: '#8a2f3a' },
  blind_plumb: { name: "The Mason's Plumb", description: 'It hangs straight down, wherever down happens to be.', rarity: 'epic', slot: 'amulet', level: 4, armor: 10, str: 6, int: 6, sta: 6, value: 260, icon: 'amulet', color: '#c8b88a', accent: '#5a5448' },
  last_latch: { name: 'The Last Latch', description: 'He kept it shut from the inside.', rarity: 'epic', slot: 'ring', level: 4, armor: 12, str: 5, int: 5, sta: 8, value: 260, icon: 'ring', color: '#8a93a8', accent: '#ffd98a' },
  cellar_boots: { name: 'Cellar Boots', description: 'Left at the top of the stairs, in case.', rarity: 'rare', slot: 'feet', level: 3, armor: 11, str: 3, int: 3, sta: 4, value: 110, icon: 'boots', color: '#4a5a66', accent: '#9ab8c8' },
  sorters_gloves: { name: "Sorter's Gloves", description: 'Small bones on the left. Large bones on the right.', rarity: 'rare', slot: 'hands', level: 3, armor: 10, str: 4, int: 4, sta: 3, value: 110, icon: 'gloves', color: '#b8ae98', accent: '#5a5066' },
  cinder_mantle: { name: 'Cinder Mantle', description: 'It is not on fire. Do not blow on it.', rarity: 'rare', slot: 'shoulders', level: 4, armor: 13, str: 4, int: 4, sta: 4, value: 120, icon: 'pauldron', color: '#4a3632', accent: '#ff8a4a' },
  rootbound_leggings: { name: 'Rootbound Leggings', description: 'They were going down anyway.', rarity: 'rare', slot: 'legs', level: 4, armor: 15, str: 3, int: 3, sta: 5, value: 120, icon: 'legs', color: '#5a6a42', accent: '#2f3a24' },
  borrowed_candle: { name: 'Borrowed Candle', description: 'It has been lent out many times and has always come back shorter.', rarity: 'rare', slot: 'amulet', level: 3, str: 3, int: 3, sta: 5, value: 110, icon: 'amulet', color: '#ffe3a0', accent: '#a07a3a' },
  quiet_band: { name: 'Quiet Band', description: 'Put it on and nobody asks where you have been.', rarity: 'rare', slot: 'ring', level: 5, str: 4, int: 4, sta: 5, value: 140, icon: 'ring', color: '#8a86a0', accent: '#4dffd2' },
  // Beyond Eldoria
  long_watch: { name: 'The Long Watch', description: 'It is heaviest just before dawn.', rarity: 'epic', slot: 'mainhand', cls: 'templar', level: 10, weapon: 36, str: 16, sta: 11, value: 950, icon: 'sword', color: '#cfe4ff', accent: '#4a6a9a' },
  polestar: { name: 'Polestar', description: 'It does not point north. North comes and stands behind it.', rarity: 'epic', slot: 'mainhand', cls: 'arcanist', level: 10, weapon: 36, int: 16, sta: 11, value: 950, icon: 'staff', color: '#dff0ff', accent: '#7fc8ff' },
  far_side: { name: 'The Far Side', description: 'An arrow from this arrives as if it had been on its way for days.', rarity: 'epic', slot: 'mainhand', cls: 'ranger', level: 10, weapon: 36, str: 16, sta: 11, value: 950, icon: 'bow', color: '#a8c4d8', accent: '#f0f8ff' },
  icebreaker: { name: 'Icebreaker', description: 'From the bow of a ship that was very nearly right about the weather.', rarity: 'epic', slot: 'mainhand', cls: 'reaver', level: 10, weapon: 36, str: 16, sta: 11, value: 950, icon: 'axe', color: '#8fb0c8', accent: '#c9a24d' },
  no_footprints: { name: 'No Footprints', description: 'You look back over the snow, and there is only the snow.', rarity: 'epic', slot: 'mainhand', cls: 'nightblade', level: 10, weapon: 36, str: 16, sta: 11, value: 950, icon: 'dagger', color: '#eef4ff', accent: '#3a4a6a' },
  warm_heart: { name: 'A Warm Heart', description: 'Found under the ice, still beating. Somebody had tucked it in.', rarity: 'epic', slot: 'mainhand', cls: 'bloodweaver', level: 10, weapon: 36, int: 16, sta: 11, value: 950, icon: 'staff', color: '#a83240', accent: '#dff0ff' },
  spare_rib: { name: 'Spare Rib', description: 'The First Beast had twenty-six. It says that it can manage.', rarity: 'epic', slot: 'mainhand', cls: 'warden', level: 10, weapon: 36, str: 16, sta: 11, value: 950, icon: 'spear', color: '#eae4d4', accent: '#7fc8ff' },
  counted_nine: { name: 'Counted Nine', description: 'Eight notches, and a smooth place where your thumb goes.', rarity: 'epic', slot: 'mainhand', cls: 'soulbinder', level: 10, weapon: 36, int: 16, sta: 11, value: 950, icon: 'scythe', color: '#bfe8f0', accent: '#5a6a8a' },
  returned_boots: { name: 'Returned Boots', description: 'Handed in at the desk. The ticket says: "Owner went on without them."', rarity: 'rare', slot: 'feet', level: 7, armor: 16, str: 5, int: 5, sta: 7, value: 200, icon: 'boots', color: '#6a7a4a', accent: '#d8c078' },
  sentinels_mantle: { name: "Sentinel's Mantle", description: 'Moss on one side, so that you will always know which way it was facing.', rarity: 'rare', slot: 'shoulders', level: 7, armor: 20, str: 5, int: 5, sta: 7, value: 210, icon: 'pauldron', color: '#7a8a6a', accent: '#c9d49a' },
  marginal_gloves: { name: 'Marginal Gloves', description: 'Ink to the second knuckle. It does not come off, and it does not agree with you.', rarity: 'rare', slot: 'hands', level: 8, armor: 17, str: 6, int: 6, sta: 6, value: 220, icon: 'gloves', color: '#4a3a6a', accent: '#d8c8ff' },
  borrowed_page: { name: 'A Page on Loan', description: 'A copy. The due date has been left open, which they have never done for anybody.', rarity: 'epic', slot: 'amulet', level: 8, str: 8, int: 8, sta: 9, value: 420, icon: 'amulet', color: '#f0e4c0', accent: '#8a3a3a' },
  reading_coat: { name: 'The Reading Coat', description: 'Eleven pockets, and a book in every one. She has marked where you should stop.', rarity: 'epic', slot: 'chest', level: 8, armor: 32, str: 9, int: 9, sta: 12, value: 520, icon: 'robe', color: '#4a6a5a', accent: '#f0e4c0' },
  causeway_boots: { name: 'Causeway Boots', description: 'Dry inside. Nobody can explain it, and Ilona would like them back.', rarity: 'rare', slot: 'feet', level: 9, armor: 18, str: 6, int: 6, sta: 8, value: 240, icon: 'boots', color: '#3a3448', accent: '#a8323c' },
  harrowgate_girdle: { name: 'Harrowgate Trousers', description: 'Let out at the waist, twice, with evident satisfaction.', rarity: 'rare', slot: 'legs', level: 9, armor: 24, str: 6, int: 6, sta: 9, value: 260, icon: 'legs', color: '#5a4a42', accent: '#d8b25a' },
  heirs_hood: { name: "The Heir's Hood", description: 'It was made for a bigger head, and he had meant to grow into it.', rarity: 'rare', slot: 'head', level: 9, armor: 20, str: 7, int: 7, sta: 8, value: 270, icon: 'hood', color: '#5a1f34', accent: '#d8b25a' },
  third_ring: { name: 'The Third Ring', description: 'There are three of these. The other two cannot be taken off.', rarity: 'epic', slot: 'ring', level: 10, str: 9, int: 9, sta: 10, value: 480, icon: 'ring', color: '#c8323c', accent: '#f0e4d0' },
  dinner_gloves: { name: 'Dinner Gloves', description: 'White, and never once stained, which is the worst thing about them.', rarity: 'epic', slot: 'hands', level: 10, armor: 22, str: 9, int: 9, sta: 9, value: 520, icon: 'gloves', color: '#f0ece4', accent: '#a8323c' },
  wardens_greaves: { name: "Warden's Long Greaves", description: 'Thirty winters old. The knees are still arguing.', rarity: 'rare', slot: 'legs', level: 10, armor: 26, str: 7, int: 7, sta: 9, value: 290, icon: 'legs', color: '#5a6a70', accent: '#c9d8e8' },
  long_track_boots: { name: 'Long Track Boots', description: 'Eleven metres is too much to ask, but they do try.', rarity: 'rare', slot: 'feet', level: 10, armor: 20, str: 7, int: 7, sta: 9, value: 290, icon: 'boots', color: '#7a5a44', accent: '#e8f0f8' },
  unleashed_collar: { name: 'A Collar, Unbuckled', description: 'He asked you to keep it for him, until he is sure.', rarity: 'rare', slot: 'shoulders', level: 10, armor: 24, str: 8, int: 8, sta: 9, value: 300, icon: 'pauldron', color: '#8a7a68', accent: '#c8d8e8' },
  ninth_howl: { name: 'The Ninth Howl', description: 'Hold it to your ear. Somebody is taking a breath.', rarity: 'epic', slot: 'amulet', level: 10, str: 10, int: 10, sta: 11, value: 560, icon: 'amulet', color: '#cfe4ff', accent: '#4a6a9a' },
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
  [...Object.entries(defs), ...FIND_IDS.map((id): [string, G] => [id, { rarity: 'find', value: 0, cls: FINDS[id].cls, ...FINDS[id].item }])].map(([id, d]) => [id, { kind: 'gear', stack: 1, ...d, id } as ItemDef]),
);
/** An item with the numbers it has on somebody of this level. Only rare finds change with their owner. */
export function itemAt(id: string, level: number): ItemDef {
  const it = ITEMS[id]; if (!isFind(id)) return it; const k = growAt(level), n = (v?: number) => v && Math.max(1, Math.round(v * k));
  return { ...it, weapon: n(it.weapon), armor: n(it.armor), str: n(it.str), int: n(it.int), sta: n(it.sta) };
}
export interface ItemStack { id: string; qty: number }
export const BAG_SIZE = 24;
/** Weapons and finds belong to one class. Other class gear also fits its kin. */
export function canUse(id: string, cls: ClassId): boolean {
  const it = ITEMS[id]; if (!it.cls || it.cls === cls) return true;
  return it.slot !== 'mainhand' && it.slot !== 'offhand' && it.rarity !== 'find' && KIN[cls] === it.cls;
}
/** One number for how much a piece of gear does for a class. Used to point out upgrades. */
export function gearScore(id: string | undefined, cls: ClassId): number {
  const it = id ? ITEMS[id] : undefined; if (!it?.slot || !canUse(it.id, cls)) return 0;
  return (it.weapon ?? 0) * 3 + (it[CLASSES[cls].primary] ?? 0) * 2 + (it.sta ?? 0) * 1.5 + (it.armor ?? 0) * 0.6;
}
export const sellValue = (id: string) => Math.max(1, Math.floor(ITEMS[id].value * (ITEMS[id].kind === 'junk' ? 1 : 0.4)));
export const buyValue = (id: string) => ITEMS[id].value * (ITEMS[id].kind === 'potion' ? 1 : 2);
