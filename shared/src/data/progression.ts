export type ClassId = 'templar' | 'arcanist' | 'ranger' | 'reaver';
export type RaceId = 'human' | 'vargr' | 'upir';
export const LEVEL_CAP = 10;
export const xpToNext = (level: number) => (level >= LEVEL_CAP ? 0 : Math.round(90 * Math.pow(level, 1.4)));

export interface Attributes { str: number; int: number; sta: number; armor: number }

/** Racial numbers used by the simulation. Their texts are in `RACES`. */
export const HUMAN_XP = 1.1;
export const VARGR_EXECUTE = { below: 0.35, bonus: 0.15 };
export const UPIR_LEECH = 0.05;
export interface RaceDef { id: RaceId; name: string; tagline: string; description: string; bonus: Partial<Attributes>; trait: { name: string; text: string }; /** Body size next to a human. */ size: number }
export const RACES: Record<RaceId, RaceDef> = {
  human: { id: 'human', name: 'Human', tagline: 'The first people of Eldoria', description: 'Stubborn, short-lived and quick to learn. They built Hollowmere, and the crypt under it.', bonus: {}, trait: { name: 'Quick Study', text: 'You earn 10% more experience.' }, size: 1 },
  vargr: { id: 'vargr', name: 'Vargr', tagline: 'Wolf-blooded wanderers of the north', description: 'Their ancestors ran with the wolf that will swallow the sun. They stand taller than humans, and they do not let a wounded enemy go.', bonus: { str: 2, sta: 1, int: -1 }, trait: { name: 'Scent of Blood', text: 'You deal 15% more damage to enemies below 35% health.' }, size: 1.07 },
  upir: { id: 'upir', name: 'Upir', tagline: 'The pale courts that outlived their graves', description: 'They died once and found it overrated. The old families keep their manners, their libraries and their thirst.', bonus: { int: 2, str: 1, sta: -1 }, trait: { name: 'Crimson Thirst', text: 'You heal for 5% of the damage you deal.' }, size: 1.02 },
};

export interface ClassDef {
  id: ClassId; name: string; plural: string; tagline: string; description: string;
  base: Attributes; perLevel: Attributes; primary: 'str' | 'int';
  attack: 'melee' | 'wand' | 'shot'; attackRange: number; attackInterval: number;
  /** How strongly enemies react to this class's damage. */
  threat: number;
  starting: { equipment: Record<string, string>; bag: [string, number][] };
}
export const CLASSES: Record<ClassId, ClassDef> = {
  templar: {
    id: 'templar', name: 'Templar', plural: 'Templars', tagline: 'Oathbound shield of the old gods',
    description: 'A heavily armoured melee fighter. Stuns foes, burns the ground with holy fire and heals through punishment.',
    base: { str: 12, int: 7, sta: 13, armor: 8 }, perLevel: { str: 2.4, int: 1, sta: 2.2, armor: 2 }, primary: 'str',
    attack: 'melee', attackRange: 3.4, attackInterval: 1.8, threat: 1.5,
    starting: { equipment: { mainhand: 'rusty_sword', offhand: 'oak_shield', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 2]] },
  },
  arcanist: {
    id: 'arcanist', name: 'Arcanist', plural: 'Arcanists', tagline: 'Reader of the runes beneath the world',
    description: 'A fragile ranged caster. Freezes packs in place, calls down lightning and burns enemies before they get close.',
    base: { str: 5, int: 14, sta: 10, armor: 3 }, perLevel: { str: 0.8, int: 2.6, sta: 1.7, armor: 1 }, primary: 'int',
    attack: 'wand', attackRange: 24, attackInterval: 1.9, threat: 1,
    starting: { equipment: { mainhand: 'apprentice_staff', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 3]] },
  },
  ranger: {
    id: 'ranger', name: 'Ranger', plural: 'Rangers', tagline: 'Last warden of the living wood',
    description: 'A mobile archer. Poisons targets, roots packs in brambles and outruns whatever is left.',
    base: { str: 12, int: 8, sta: 10, armor: 5 }, perLevel: { str: 2.5, int: 1.1, sta: 1.8, armor: 1.4 }, primary: 'str',
    attack: 'shot', attackRange: 26, attackInterval: 1.8, threat: 1,
    starting: { equipment: { mainhand: 'worn_shortbow', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 3]] },
  },
  reaver: {
    id: 'reaver', name: 'Reaver', plural: 'Reavers', tagline: 'Exile who pays every debt in red',
    description: 'A reckless axe fighter. Hits whole groups at once, leaves them bleeding and drinks the wounds closed.',
    base: { str: 14, int: 7, sta: 12, armor: 6 }, perLevel: { str: 2.7, int: 1, sta: 2.1, armor: 1.6 }, primary: 'str',
    attack: 'melee', attackRange: 3.6, attackInterval: 2, threat: 1.2,
    starting: { equipment: { mainhand: 'chipped_axe', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 2]] },
  },
};
export const CLASS_IDS = Object.keys(CLASSES) as ClassId[];
export const RACE_IDS = Object.keys(RACES) as RaceId[];
