import type { ClassId } from './progression';
import type { EnemyType } from './enemies';

export type Objective =
  | { type: 'move' | 'jump' | 'dodge' | 'strike' | 'enter' | 'artifact'; label: string; count: number }
  | { type: 'kill'; enemy: EnemyType; label: string; count: number }
  | { type: 'crate'; label: string; count: number }
  | { type: 'talk'; npc: string; label: string; count: number };
export type QuestId = 'q1' | 'q2' | 'q3' | 'q4' | 'q5';
export interface QuestDef {
  id: QuestId; order: number; name: string; giver: string; turnIn: string; level: number; requires?: QuestId;
  offer: string; progress: string; complete: string; summary: string;
  objectives: Objective[];
  rewards: { xp: number; gold: number; items: Record<ClassId, [string, number][]> };
  /** Where the map marker points while the quest is active. */
  marker: { x: number; z: number; r: number };
}
const both = (l: [string, number][]) => ({ templar: l, arcanist: l });
export const STORY_TITLE = 'The Awakening of the Crypt';
export const QUESTS: Record<QuestId, QuestDef> = {
  q1: {
    id: 'q1', order: 1, name: 'A New Beginning', giver: 'maren', turnIn: 'maren', level: 1,
    offer: 'You have reached Hollowmere, the last lit village in Eldoria. Find your feet, then speak with the elder in the square.',
    summary: 'Get used to moving and fighting, then speak to Elder Maren in the village square.',
    progress: 'Stretch your legs first. The training dummies are by the north gate, and they hit back less than most.',
    complete: 'So you are the one the ravens were arguing about. Good. People are vanishing from this village, and I am too old to go and look for them.',
    objectives: [
      { type: 'move', label: 'Walk with WASD (metres)', count: 20 }, { type: 'jump', label: 'Jump with Space', count: 1 }, { type: 'dodge', label: 'Dodge with Q', count: 1 },
      { type: 'strike', label: 'Use an ability on a Training Dummy', count: 2 }, { type: 'talk', npc: 'maren', label: 'Speak to Elder Maren', count: 1 },
    ],
    rewards: { xp: 95, gold: 5, items: both([['health_potion', 2], ['leather_gloves', 1]]) }, marker: { x: 5, z: 36, r: 12 },
  },
  q2: {
    id: 'q2', order: 2, name: 'Threat in the Forest', giver: 'maren', turnIn: 'maren', level: 1, requires: 'q1',
    offer: 'The wolves of the Gloamwood used to run from our torches. Something has driven them out of the deep woods, and now they hunt on the road. Thin the pack so the searchers can leave the gate. Kill five.',
    summary: 'Kill 5 Forest Wolves in the Gloamwood, east and west of the village.',
    progress: 'I can still hear them. East gate or west gate, it makes no difference. They are on both sides.',
    complete: 'Their eyes were already clouded, you say? Then it was not hunger that drove them. They were running from something.',
    objectives: [{ type: 'kill', enemy: 'wolf', label: 'Forest Wolves slain', count: 5 }],
    rewards: { xp: 170, gold: 12, items: { templar: [['militia_blade', 1]], arcanist: [['runed_staff', 1]] } }, marker: { x: 62, z: 24, r: 24 },
  },
  q3: {
    id: 'q3', order: 3, name: 'The Missing Supplies', giver: 'dobrava', turnIn: 'dobrava', level: 2, requires: 'q2',
    offer: 'The Ashfang took our winter stores off the west road. I knew some of those lads. They did not look at me like they knew me. Their veins were black. Break the camp and bring back three crates, or this village starves before it is haunted.',
    summary: 'Defeat 4 Corrupted Bandits and recover 3 supply crates from Ashfang Camp, west of the village.',
    progress: 'Follow the west road from the north gate. You will smell the smoke before you see the palisade.',
    complete: 'Flour, salt, candles. You have bought us a month. And this ash on the lids... Sister Ysolde should hear about it.',
    objectives: [{ type: 'kill', enemy: 'bandit', label: 'Corrupted Bandits defeated', count: 4 }, { type: 'crate', label: 'Supply crates recovered', count: 3 }],
    rewards: { xp: 280, gold: 25, items: { templar: [['iron_chestplate', 1]], arcanist: [['starwoven_robe', 1]] } }, marker: { x: -100, z: 0, r: 22 },
  },
  q4: {
    id: 'q4', order: 4, name: 'The Forgotten Dead', giver: 'ysolde', turnIn: 'ysolde', level: 3, requires: 'q3',
    offer: 'Grave ash. I thought so. The Field of Quiet Stones is not quiet any more. They climb up at dusk and stand facing the crypt, as if waiting for orders. Put five of them back to rest. Be gentle, if you can.',
    summary: 'Lay 5 Skeleton Warriors to rest in the Field of Quiet Stones, north of the village.',
    progress: 'North road, all the way. There is a shrine at the edge of the field. If you fall, you will wake beside it.',
    complete: 'Thank you. I heard five voices stop. But there is a sixth, below, and it is much older. Tell Maren the seal has broken.',
    objectives: [{ type: 'kill', enemy: 'skeleton', label: 'Skeleton Warriors laid to rest', count: 5 }],
    rewards: { xp: 380, gold: 35, items: both([['crypt_ring', 1], ['health_potion', 3]]) }, marker: { x: 0, z: -80, r: 27 },
  },
  q5: {
    id: 'q5', order: 5, name: 'The Crypt Guardian', giver: 'maren', turnIn: 'maren', level: 4, requires: 'q4',
    offer: 'Then it is true. Our founders buried a god\'s heart under that hill and set an oath-bound knight to guard it. The oath has rotted, and so has he. He is the one taking our people, to stand a watch that never ends. End it. Bring me the Heart.',
    summary: 'Enter the Crypt of the Forgotten, defeat the Crypt Guardian and take the Heart of the Eternal from the altar.',
    progress: 'Watch the ground in there. When it burns, be somewhere else.',
    complete: 'It is beating. Gods. The Guardian was only the first lock, then, and something on the other side has been knocking. You have given Hollowmere its dawn, champion. The rest of Eldoria will need you soon.',
    objectives: [{ type: 'enter', label: 'Enter the crypt', count: 1 }, { type: 'kill', enemy: 'guardian', label: 'Crypt Guardian defeated', count: 1 }, { type: 'artifact', label: 'Retrieve the Heart of the Eternal', count: 1 }],
    rewards: { xp: 700, gold: 100, items: { templar: [['raven_helm', 1], ['wolfhide_mantle', 1]], arcanist: [['seers_hood', 1], ['wolfhide_mantle', 1]] } }, marker: { x: 0, z: -145, r: 30 },
  },
};
export const QUEST_LIST = Object.values(QUESTS).sort((a, b) => a.order - b.order);
