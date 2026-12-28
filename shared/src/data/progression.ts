import type { School } from './abilities';
import type { Attributes } from './races';
export * from './races';

/** Six callings, then the two elder ones of Hollowmere. */
export type ClassId = 'templar' | 'arcanist' | 'nightblade' | 'bloodweaver' | 'warden' | 'soulbinder' | 'ranger' | 'reaver';
export const LEVEL_CAP = 10;
export const xpToNext = (level: number) => (level >= LEVEL_CAP ? 0 : Math.round(90 * Math.pow(level, 1.4)));

export interface ClassDef {
  id: ClassId; name: string; plural: string; tagline: string; description: string;
  /** What the class can do in a group, and where it came from. */
  roles: string[]; origin: string; weapons: string;
  /** Always on. The numbers are in `CLASS_TRAITS`. */ trait: { name: string; text: string };
  base: Attributes; perLevel: Attributes; primary: 'str' | 'int';
  attack: 'melee' | 'wand' | 'shot'; /** Magic of a `wand` attack. Arcane when missing. */ attackSchool?: School; attackRange: number; attackInterval: number;
  /** How strongly enemies react to this class's damage. */
  threat: number;
  starting: { equipment: Record<string, string>; bag: [string, number][] };
}
export const CLASSES: Record<ClassId, ClassDef> = {
  templar: {
    id: 'templar', name: 'Templar', plural: 'Templars', tagline: 'Oathbound shield of the old gods',
    description: 'A heavily armoured melee fighter. Stuns foes, burns the ground with holy fire and heals through punishment.',
    roles: ['Tank', 'Melee', 'Support'], weapons: 'Swords and shields',
    origin: 'The first Templar was one good man who was asked to stand at a door for ever. When he grew tired, others picked up the pieces of his yes.',
    trait: { name: 'Oathward', text: 'Every blow you take gives back 4% of your Resolve.' },
    base: { str: 12, int: 7, sta: 13, armor: 8 }, perLevel: { str: 2.4, int: 1, sta: 2.2, armor: 2 }, primary: 'str',
    attack: 'melee', attackRange: 3.4, attackInterval: 1.8, threat: 1.5,
    starting: { equipment: { mainhand: 'rusty_sword', offhand: 'oak_shield', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 2]] },
  },
  arcanist: {
    id: 'arcanist', name: 'Arcanist', plural: 'Arcanists', tagline: 'Reader of the runes beneath the world',
    description: 'A fragile ranged caster. Freezes packs in place, calls down lightning and burns enemies before they get close.',
    roles: ['Ranged', 'Control'], weapons: 'Staves and books',
    origin: 'All that was left of the oldest school of magic was a contract nobody should have signed. The Arcanists have been tearing words out of it ever since.',
    trait: { name: 'Resonance', text: 'A spell of a different school than your last one deals 8% more damage.' },
    base: { str: 5, int: 14, sta: 10, armor: 3 }, perLevel: { str: 0.8, int: 2.6, sta: 1.7, armor: 1 }, primary: 'int',
    attack: 'wand', attackRange: 24, attackInterval: 1.9, threat: 1,
    starting: { equipment: { mainhand: 'apprentice_staff', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 3]] },
  },
  nightblade: {
    id: 'nightblade', name: 'Nightblade', plural: 'Nightblades', tagline: 'Shadow assassin of the broken Veil',
    description: 'A quick killer with two knives. Slips in, hits hard, and is somewhere else when the answer arrives.',
    roles: ['Melee', 'Mobility'], weapons: 'Knives',
    origin: 'Where the Veil tore, there are gaps a person can stand in. The Thin Hand was a guild of thieves who found them, and came out with things that could not be sold.',
    trait: { name: 'Unseen Edge', text: 'After a dodge, your next hit deals 40% more damage.' },
    base: { str: 13, int: 7, sta: 10, armor: 5 }, perLevel: { str: 2.6, int: 1, sta: 1.8, armor: 1.4 }, primary: 'str',
    attack: 'melee', attackRange: 3.4, attackInterval: 1.5, threat: 0.9,
    starting: { equipment: { mainhand: 'worn_dirk', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 2]] },
  },
  bloodweaver: {
    id: 'bloodweaver', name: 'Bloodweaver', plural: 'Bloodweavers', tagline: 'Master of the forbidden thread',
    description: 'A ranged caster who treats health as something to spend. Yours, theirs, whichever is nearer.',
    roles: ['Ranged', 'Drain', 'Support'], weapons: 'Staves and books',
    origin: 'The craft was stolen from the Vampyre houses by their own cooks, who had been washing the cups for three hundred years and had started to understand them. You need not be a Vampyre. It only helps.',
    trait: { name: 'Open Vein', text: 'You heal for 6% of the damage your blood magic deals.' },
    base: { str: 5, int: 14, sta: 11, armor: 3 }, perLevel: { str: 0.8, int: 2.5, sta: 1.9, armor: 1 }, primary: 'int',
    attack: 'wand', attackSchool: 'blood', attackRange: 24, attackInterval: 1.9, threat: 1,
    starting: { equipment: { mainhand: 'butchers_wand', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 2]] },
  },
  warden: {
    id: 'warden', name: 'Warden', plural: 'Wardens', tagline: 'Guardian of the old wood',
    description: 'A sturdy spear fighter with thorns, a wolf made of moonlight, and a great deal of patience.',
    roles: ['Tank', 'Melee', 'Support'], weapons: 'Spears',
    origin: 'The first Wardens swore nothing to anybody. They only promised the First Beast that somebody would still be there in the morning.',
    trait: { name: 'Thornhide', text: 'Whoever strikes you takes 20% of the blow, and you gain 6 Spirit.' },
    base: { str: 12, int: 7, sta: 13, armor: 7 }, perLevel: { str: 2.4, int: 1, sta: 2.2, armor: 1.8 }, primary: 'str',
    attack: 'melee', attackRange: 3.8, attackInterval: 1.9, threat: 1.5,
    starting: { equipment: { mainhand: 'hedge_spear', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 2]] },
  },
  soulbinder: {
    id: 'soulbinder', name: 'Soulbinder', plural: 'Soulbinders', tagline: 'Keeper of those who stayed behind',
    description: 'A caster who does not fight alone. Calls the unquiet dead by name, and asks nicely.',
    roles: ['Ranged', 'Summoner', 'Support'], weapons: 'Scythes and lanterns',
    origin: 'When the Veil thinned, the gravekeepers noticed first. Most of them bought heavier stones. A few started to listen, and wrote down the names.',
    trait: { name: 'Gatherer', text: 'Every enemy that falls to you frees 2 Soul Fragments and heals you for 3%.' },
    base: { str: 5, int: 14, sta: 10, armor: 3 }, perLevel: { str: 0.8, int: 2.6, sta: 1.8, armor: 1 }, primary: 'int',
    attack: 'wand', attackSchool: 'shadow', attackRange: 24, attackInterval: 1.9, threat: 0.9,
    starting: { equipment: { mainhand: 'gravekeepers_hook', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 2]] },
  },
  ranger: {
    id: 'ranger', name: 'Ranger', plural: 'Rangers', tagline: 'Last warden of the living wood',
    description: 'A mobile archer. Poisons targets, roots packs in brambles and outruns whatever is left.',
    roles: ['Ranged', 'Control'], weapons: 'Bows',
    origin: 'An elder calling. When the order of Wardens broke, some kept the bow and the good manners, and let the rest go.',
    trait: { name: 'First Arrow', text: 'You deal 25% more damage to enemies that have not been hurt yet.' },
    base: { str: 12, int: 8, sta: 10, armor: 5 }, perLevel: { str: 2.5, int: 1.1, sta: 1.8, armor: 1.4 }, primary: 'str',
    attack: 'shot', attackRange: 26, attackInterval: 1.8, threat: 1,
    starting: { equipment: { mainhand: 'worn_shortbow', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 3]] },
  },
  reaver: {
    id: 'reaver', name: 'Reaver', plural: 'Reavers', tagline: 'Exile who pays every debt in red',
    description: 'A reckless axe fighter. Hits whole groups at once, leaves them bleeding and drinks the wounds closed.',
    roles: ['Melee', 'Area'], weapons: 'Axes',
    origin: 'An elder calling. Exiles of the Red Ledger, a company that had one rule: you pay what you owe.',
    trait: { name: 'Open Account', text: 'The lower your health, the harder you hit, up to 12% more.' },
    base: { str: 14, int: 7, sta: 12, armor: 6 }, perLevel: { str: 2.7, int: 1, sta: 2.1, armor: 1.6 }, primary: 'str',
    attack: 'melee', attackRange: 3.6, attackInterval: 2, threat: 1.2,
    starting: { equipment: { mainhand: 'chipped_axe', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 2]] },
  },
};
/** Numbers behind the class traits. Their texts are in `CLASSES`. Resolve and Soul Fragments are in `resources.ts`. */
export const CLASS_TRAITS = { resonance: 0.08, firstArrow: 0.25, openAccount: 0.12, unseenEdge: 0.4, openVein: 0.06, thornhide: 0.2, gatherer: 0.03 };
/** Which older class's armour also fits a class. Weapons stay with their owners. */
export const KIN: Partial<Record<ClassId, ClassId>> = { nightblade: 'ranger', bloodweaver: 'arcanist', warden: 'reaver', soulbinder: 'arcanist' };
/** One entry for each class, from what the four oldest have. The others take their kin's, unless `own` says better. */
export const perClass = <T>(old: Record<'templar' | 'arcanist' | 'ranger' | 'reaver', T>, own: Partial<Record<ClassId, T>> = {}): Record<ClassId, T> => ({ ...old, nightblade: old.ranger, bloodweaver: old.arcanist, warden: old.reaver, soulbinder: old.arcanist, ...own });
export const everyClass = <T>(v: T): Record<ClassId, T> => perClass({ templar: v, arcanist: v, ranger: v, reaver: v });
export const CLASS_IDS = Object.keys(CLASSES) as ClassId[];
