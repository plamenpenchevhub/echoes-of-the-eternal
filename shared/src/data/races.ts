import type { PowerId } from './powers';

export type RaceId = 'human' | 'elf' | 'upir' | 'vargr' | 'nephilim' | 'ashborn';
export interface Attributes { str: number; int: number; sta: number; armor: number }

/** Racial numbers used by the simulation. Their texts are in `RACES`. */
export const HUMAN_XP = 1.1;
export const VARGR_EXECUTE = { below: 0.35, bonus: 0.15 };
export const UPIR_LEECH = 0.05;
export const ELF_CRIT = 0.04;
export const NEPHILIM_HEAL = 0.12;
/** Share of a magical hit that Ashborn blood shrugs off. */
export const ASHBORN_WARD = 0.15;

/** One people, and everything the rest of the game asks about them. The sim reads `bonus`, `size` and the ids; the rest is told to the player. */
export interface RaceDef {
  id: RaceId; name: string; /** What they, or their oldest families, call themselves. */ kin?: string; tagline: string; description: string;
  /** Where they come from, in a few sentences. */ history: string;
  /** Groups inside the people, who do not agree with each other. */ houses: { name: string; text: string }[];
  /** How they stand towards the powers older than they are. */ powers: string;
  bonus: Partial<Attributes>; trait: { name: string; text: string }; /** Used with keys 8 and 9. */ abilities: [PowerId, PowerId];
  /** Something from home. Everyone starts with one. */ heirloom: string;
  /** Body size next to a human. */ size: number;
}
export const RACES: Record<RaceId, RaceDef> = {
  human: {
    id: 'human', name: 'Human', tagline: 'The children of the Mortal Realm',
    description: 'Short-lived, stubborn and quick to learn. Nobody gave them a gift at the making of the world, so they went and got on with things.',
    history: 'Humans have lost more kingdoms than the other peoples have ever built. After the Sundering they were the first to plant again. Forty of them walked out of Vael with a box, and founded Hollowmere on top of it.',
    houses: [{ name: 'The Lantern Villages', text: 'Those who stayed on the land, and keep a light in the window for whoever is late.' }, { name: 'The Crown Remnants', text: 'Heirs of dead kingdoms, who still sign letters with titles nobody else remembers.' }, { name: 'The Open Hand', text: 'Scholars and thieves of Echoes, who believe that anything left lying about belongs to whoever is curious.' }],
    powers: 'They belong to no god in particular, which is why all of them keep asking.',
    bonus: {}, trait: { name: 'Quick Study', text: 'You earn 10% more experience.' }, abilities: ['indomitable_will', 'mortal_resolve'], heirloom: 'lantern_key', size: 1,
  },
  elf: {
    id: 'elf', name: 'Highborn Elf', tagline: 'Those who remember the first wars',
    description: 'Long-lived, exact and proud of it. Their libraries go back further than their honesty about what is in them.',
    history: 'The First Ones taught the elves to read the world, and for an age their cities grew like orchards. In the War they were asked to choose a side. The histories say that they refused. The oldest histories have a page cut out there.',
    houses: [{ name: 'The White Archive', text: 'Believes that everything should be written down, and very little of it lent out.' }, { name: 'The Rootward Courts', text: 'Went back to the forests, and would rather ask a tree.' }, { name: 'The Unsealed', text: 'Young elves, not yet two hundred, who have started to read the missing pages aloud.' }],
    powers: 'They speak of the First Ones as one speaks of teachers: with love, and with a list of grievances.',
    bonus: { int: 2, sta: -1 }, trait: { name: 'Long Memory', text: `Your critical chance is ${ELF_CRIT * 100}% higher.` }, abilities: ['ancient_sight', 'elven_grace'], heirloom: 'pressed_leaf', size: 1.04,
  },
  upir: {
    id: 'upir', name: 'Vampyre', kin: 'Upir', tagline: 'The pale courts that outlived their graves',
    description: 'They died once and found it overrated. The old families keep their manners, their libraries and their thirst.',
    history: 'The Bloodbound lines began with an Echo that somebody drank. Which house did it first is still a matter for duels. In the east they are called Upir, and the word is older than the houses.',
    houses: [{ name: 'House Carrow', text: 'Old, polite and very hungry. Holds that blood is a contract, and keeps copies.' }, { name: 'House Vesk', text: 'Has sworn off the living, and is unbearable about it.' }, { name: 'The Graveborn', text: 'Belong to no house, and were asked by nobody whether they wanted this.' }],
    powers: 'The Blood Sovereigns call them children. Most of the children do not write home.',
    bonus: { int: 2, str: 1, sta: -1 }, trait: { name: 'Crimson Thirst', text: 'You heal for 5% of the damage you deal.' }, abilities: ['blood_essence', 'blood_surge'], heirloom: 'house_signet', size: 1.02,
  },
  vargr: {
    id: 'vargr', name: 'Werekin', kin: 'Vargr', tagline: 'Children of the First Beast',
    description: 'They stand taller than humans, they laugh louder, and they do not let a wounded enemy go. The wolf is not a curse to them. It is a grandmother.',
    history: 'Before there were farms, the First Beast ran through the world, and some people ran with it instead of away. In the north they call themselves Vargr. They have a story that the wolf will swallow the sun one day, and another, for children, that it will give it back.',
    houses: [{ name: 'The Winter Pack', text: 'Vargr of the northern snow. They hold that the wolf should be let out often, and thanked.' }, { name: 'The Hearthkin', text: 'Live among humans, mend roofs, and lock themselves in the cellar out of courtesy.' }, { name: 'The Unleashed', text: 'Have stopped turning back.' }],
    powers: 'The First Beast is not their god. You do not worship family. You turn up when it calls.',
    bonus: { str: 2, sta: 1, int: -1 }, trait: { name: 'Scent of Blood', text: 'You deal 15% more damage to enemies below 35% health.' }, abilities: ['primal_instinct', 'feral_transformation'], heirloom: 'first_tooth', size: 1.07,
  },
  nephilim: {
    id: 'nephilim', name: 'Nephilim', tagline: 'Celestial blood in a mortal house',
    description: 'Children of a Celestial and somebody who had to be up early. They glow a little when they are embarrassed.',
    history: 'After the Sundering some Celestials came down to see what they had broken. Most went home. Those who stayed long enough to be forgiven left children behind. Temples have fought over them ever since, and villages have mostly been kind.',
    houses: [{ name: 'The Called', text: 'Believe that their light was given for a purpose, and are waiting to be told which.' }, { name: 'The Quiet Lamps', text: 'Would rather use it to read in bed.' }, { name: 'The Severed', text: 'Have cut off what grew on their backs, and do not discuss it.' }],
    powers: 'The Celestials watch them closely. Some see kin, some see evidence.',
    bonus: { sta: 2, str: 1, int: 1, armor: -2 }, trait: { name: 'Half a Star', text: `All healing on you is ${NEPHILIM_HEAL * 100}% stronger.` }, abilities: ['celestial_resistance', 'radiant_pulse'], heirloom: 'star_feather', size: 1.06,
  },
  ashborn: {
    id: 'ashborn', name: 'Ashborn', tagline: 'Marked by the Abyss, and nobody\'s servant',
    description: 'Born where the ground once split, with embers under the skin. People cross the road. The Ashborn have learned to walk down the middle.',
    history: 'In the wastes beyond the mountains, whole towns lived for years beside an open wound in the world, and gave up neither. Their children came out with horns, and with a great resistance to being told what they are.',
    houses: [{ name: 'The Cinder Towns', text: 'Potters and glassmakers who live by the wound, and send its things back down it.' }, { name: 'The Bargained', text: 'Families who once said yes to an Abyssal Lord, and have been reading the small print since.' }, { name: 'The Banked Fire', text: 'An order who vowed never to lose their temper. It is hard work.' }],
    powers: 'The Abyssal Lords claim them. The claim has never survived a conversation.',
    bonus: { sta: 1, str: 1, int: 1, armor: 1 }, trait: { name: 'Cinder Blood', text: `Magic hurts you ${ASHBORN_WARD * 100}% less.` }, abilities: ['abyssal_resistance', 'infernal_surge'], heirloom: 'cold_ember', size: 1.05,
  },
};
export const RACE_IDS = Object.keys(RACES) as RaceId[];
