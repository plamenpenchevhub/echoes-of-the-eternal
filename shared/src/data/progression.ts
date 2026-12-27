export type ClassId = 'templar' | 'arcanist';
export type RaceId = 'human';
export const LEVEL_CAP = 10;
export const xpToNext = (level: number) => (level >= LEVEL_CAP ? 0 : Math.round(90 * Math.pow(level, 1.4)));

export interface Attributes { str: number; int: number; sta: number; armor: number }
export interface ClassDef {
  id: ClassId; name: string; tagline: string; description: string;
  base: Attributes; perLevel: Attributes; primary: 'str' | 'int';
  attackRange: number; attackInterval: number;
  starting: { equipment: Record<string, string>; bag: [string, number][] };
}
export const CLASSES: Record<ClassId, ClassDef> = {
  templar: {
    id: 'templar', name: 'Templar', tagline: 'Oathbound shield of the old gods',
    description: 'A heavily armoured melee fighter. Stuns foes, burns the ground with holy fire and heals through punishment.',
    base: { str: 12, int: 7, sta: 13, armor: 8 }, perLevel: { str: 2.4, int: 1, sta: 2.2, armor: 2 }, primary: 'str',
    attackRange: 3.4, attackInterval: 1.8,
    starting: { equipment: { mainhand: 'rusty_sword', offhand: 'oak_shield', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 2]] },
  },
  arcanist: {
    id: 'arcanist', name: 'Arcanist', tagline: 'Reader of the runes beneath the world',
    description: 'A fragile ranged caster. Freezes packs in place, calls down lightning and burns enemies before they get close.',
    base: { str: 5, int: 14, sta: 10, armor: 3 }, perLevel: { str: 0.8, int: 2.6, sta: 1.7, armor: 1 }, primary: 'int',
    attackRange: 24, attackInterval: 1.9,
    starting: { equipment: { mainhand: 'apprentice_staff', legs: 'roughspun_trousers' }, bag: [['health_potion', 3], ['mana_potion', 3]] },
  },
};
