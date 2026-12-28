import { xpToNext, type ClassId } from './progression';
import { CHAMPIONS, SEAL, WARDS, type ChampionId, type EnemyType } from './enemies';
import { NPC_BY_ID } from './npcs';
import type { PlaceId } from './places';

/** `at` moves the map marker to one objective while it is unfinished. */
export type Objective = { at?: Marker } & (
  | { type: 'move' | 'jump' | 'dodge' | 'strike' | 'enter' | 'artifact' | 'ward' | 'seal'; label: string; count: number }
  | { type: 'kill'; enemy: EnemyType; label: string; count: number }
  | { type: 'champion'; champion: ChampionId; label: string; count: number }
  /** Arriving at a place. Having been there before counts too. */
  | { type: 'visit'; place: PlaceId; label: string; count: number }
  | { type: 'crate'; label: string; count: number }
  | { type: 'talk'; npc: string; label: string; count: number });
export interface Marker { x: number; z: number; r: number }
export type QuestId = 'q1' | 'q2' | 'q3' | 'q4' | 'q5' | 'q6' | 'q7' | 'q8' | 'b1' | 'b2' | 'b3' | 'b4';
export interface QuestDef {
  id: QuestId; order: number; /** Bounties can be taken again after each turn-in. */ chapter: 1 | 2 | 'bounty'; name: string; giver: string; turnIn: string; level: number; requires?: QuestId;
  offer: string; progress: string; complete: string; summary: string;
  objectives: Objective[];
  rewards: { xp: number; gold: number; items: Record<ClassId, [string, number][]> };
  /** Where the map marker points while the quest is active. */
  marker: Marker;
}
const both = (l: [string, number][]): Record<ClassId, [string, number][]> => ({ templar: l, arcanist: l, ranger: l, reaver: l });
export const CHAPTERS: Record<QuestDef['chapter'], string> = { 1: 'The Awakening of the Crypt', 2: 'The King at the Door', bounty: 'Bounties' };
const bounty = (id: 'b1' | 'b2' | 'b3' | 'b4', order: number, requires: QuestId, level: number, enemy: EnemyType, count: number, gold: number, marker: Marker, name: string, label: string, offer: string): QuestDef => ({
  id, order, chapter: 'bounty', name, giver: 'guard2', turnIn: 'guard2', level, requires, offer, summary: `${label}: ${count}. Ilka at the north gate pays for this as often as you like.`,
  progress: 'Coin when the work is done. Those are the rules, and I did not write them.', complete: 'Clean work. Here is your pay. Come back when you want more; there is always more.',
  objectives: [{ type: 'kill', enemy, label, count }], rewards: { xp: 0, gold, items: both([['health_potion', 1], ['mana_potion', 1]]) }, marker,
});
export const QUESTS: Record<QuestId, QuestDef> = {
  q1: {
    id: 'q1', order: 1, chapter: 1, name: 'A New Beginning', giver: 'maren', turnIn: 'maren', level: 1,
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
    id: 'q2', order: 2, chapter: 1, name: 'Threat in the Forest', giver: 'maren', turnIn: 'maren', level: 1, requires: 'q1',
    offer: 'The wolves of the Gloamwood used to run from our torches. Something has driven them out of the deep woods, and now they hunt on the road. Thin the pack so the searchers can leave the gate. Kill five.',
    summary: 'Kill 5 Forest Wolves in the Gloamwood, east and west of the village.',
    progress: 'I can still hear them. East gate or west gate, it makes no difference. They are on both sides.',
    complete: 'Their eyes were already clouded, you say? Then it was not hunger that drove them. They were running from something.',
    objectives: [{ type: 'kill', enemy: 'wolf', label: 'Forest Wolves slain', count: 5 }],
    rewards: { xp: 170, gold: 12, items: { templar: [['militia_blade', 1]], arcanist: [['runed_staff', 1]], ranger: [['yew_longbow', 1]], reaver: [['raiders_cleaver', 1]] } }, marker: { x: 62, z: 24, r: 24 },
  },
  q3: {
    id: 'q3', order: 3, chapter: 1, name: 'The Missing Supplies', giver: 'dobrava', turnIn: 'dobrava', level: 2, requires: 'q2',
    offer: 'The Ashfang took our winter stores off the west road. I knew some of those lads. They did not look at me like they knew me. Their veins were black. Break the camp and bring back three crates, or this village starves before it is haunted.',
    summary: 'Defeat 4 Corrupted Bandits and recover 3 supply crates from Ashfang Camp, west of the village.',
    progress: 'Follow the west road from the north gate. You will smell the smoke before you see the palisade.',
    complete: 'Flour, salt, candles. You have bought us a month. And this ash on the lids... Sister Ysolde should hear about it.',
    objectives: [{ type: 'kill', enemy: 'bandit', label: 'Corrupted Bandits defeated', count: 4 }, { type: 'crate', label: 'Supply crates recovered', count: 3 }],
    rewards: { xp: 280, gold: 25, items: { templar: [['iron_chestplate', 1]], arcanist: [['starwoven_robe', 1]], ranger: [['trackers_jerkin', 1]], reaver: [['spiked_hauberk', 1]] } }, marker: { x: -100, z: 0, r: 22 },
  },
  q4: {
    id: 'q4', order: 4, chapter: 1, name: 'The Forgotten Dead', giver: 'ysolde', turnIn: 'ysolde', level: 3, requires: 'q3',
    offer: 'Grave ash. I thought so. The Field of Quiet Stones is not quiet any more. They climb up at dusk and stand facing the crypt, as if waiting for orders. Put five of them back to rest. Be gentle, if you can.',
    summary: 'Lay 5 Skeleton Warriors to rest in the Field of Quiet Stones, north of the village.',
    progress: 'North road, all the way. There is a shrine at the edge of the field. If you fall, you will wake beside it.',
    complete: 'Thank you. I heard five voices stop. But there is a sixth, below, and it is much older. Tell Maren the seal has broken.',
    objectives: [{ type: 'kill', enemy: 'skeleton', label: 'Skeleton Warriors laid to rest', count: 5 }],
    rewards: { xp: 380, gold: 35, items: both([['crypt_ring', 1], ['health_potion', 3]]) }, marker: { x: 0, z: -80, r: 27 },
  },
  q5: {
    id: 'q5', order: 5, chapter: 1, name: 'The Crypt Guardian', giver: 'maren', turnIn: 'maren', level: 4, requires: 'q4',
    offer: 'Then it is true. Our founders buried a god\'s heart under that hill and set an oath-bound knight to guard it. The oath has rotted, and so has he. He is the one taking our people, to stand a watch that never ends. End it. Bring me the Heart.',
    summary: 'Enter the Crypt of the Forgotten, defeat the Crypt Guardian and take the Heart of the Eternal from the altar.',
    progress: 'Watch the ground in there. When it burns, be somewhere else.',
    complete: 'It is beating. Gods. The Guardian was only the first lock, then, and something on the other side has been knocking. You have given Hollowmere its dawn, champion. The rest of Eldoria will need you soon.',
    objectives: [{ type: 'enter', label: 'Enter the crypt', count: 1 }, { type: 'kill', enemy: 'guardian', label: 'Crypt Guardian defeated', count: 1 }, { type: 'artifact', label: 'Retrieve the Heart of the Eternal', count: 1 }],
    rewards: { xp: 700, gold: 100, items: { templar: [['raven_helm', 1], ['wolfhide_mantle', 1]], arcanist: [['seers_hood', 1], ['wolfhide_mantle', 1]], ranger: [['stalkers_cowl', 1], ['wolfhide_mantle', 1]], reaver: [['bonebrow_helm', 1], ['wolfhide_mantle', 1]] } }, marker: { x: 0, z: -145, r: 30 },
  },
  q6: {
    id: 'q6', order: 6, chapter: 2, name: 'Three Names', giver: 'maren', turnIn: 'maren', level: 6, requires: 'q5',
    offer: 'I kept the Heart by my bed, fool that I am. It talks. Between the beats it says three names, over and over: Greymaw. Varrik. The Choirmaster. A beast, a man and a dead thing, and all three heard the knocking and answered it. They are his heralds, champion. Whoever he is. Silence them before he learns the way here.',
    summary: 'Hunt the three heralds: Old Greymaw in the eastern Gloamwood, Captain Varrik in the woods north-west of Ashfang Camp, and the Choirmaster in the dead forest north-east of the graveyard.',
    progress: 'Three names. It has not stopped saying any of them yet. They strike the ground hard, so do not stand where the earth turns red.',
    complete: 'It went quiet. One name, then two, then three. And then, champion, it said a new one. It said "door". Ysolde went white when I told her. Go to her, quickly.',
    objectives: [
      { type: 'champion', champion: 'greymaw', label: `${CHAMPIONS.greymaw.name} slain`, count: 1, at: { x: 133, z: -1, r: 14 } },
      { type: 'champion', champion: 'varrik', label: `${CHAMPIONS.varrik.name} slain`, count: 1, at: { x: -135, z: -47, r: 14 } },
      { type: 'champion', champion: 'choirmaster', label: `${CHAMPIONS.choirmaster.name} silenced`, count: 1, at: { x: 61, z: -130, r: 14 } },
    ],
    rewards: { xp: 900, gold: 80, items: both([['dawnwatch_pendant', 1], ['health_potion', 3]]) }, marker: { x: 0, z: 0, r: 20 },
  },
  q7: {
    id: 'q7', order: 7, chapter: 2, name: 'Cold Stones', giver: 'ysolde', turnIn: 'ysolde', level: 7, requires: 'q6',
    offer: 'There are three stones on the old roads. My order lit them, long ago, so that a certain door would stay a wall. I thought it was a story. I let them go cold. That is mine to carry, but I need your hands. Rekindle them. The dead will come when you do. They remember what the light is for.',
    summary: 'Rekindle the three wardstones on the west, east and south-west roads. Each one calls the dead, and stays lit only if you defeat them.',
    progress: 'Light the stone, then hold your ground beside it. If you fall or run, it goes cold again.',
    complete: 'All three. I can feel them from here, like candles in the next room. Now the door can be only in one place, and only from this side. We have made him a lock, champion. Maren holds the key, and she knows it.',
    objectives: [{ type: 'ward', label: 'Wardstones rekindled', count: 3 }],
    rewards: { xp: 1150, gold: 110, items: { templar: [['sunforged_plate', 1]], arcanist: [['veilspun_robe', 1]], ranger: [['greenmans_coat', 1]], reaver: [['berserkers_hide', 1]] } }, marker: { x: 0, z: 0, r: 20 },
  },
  q8: {
    id: 'q8', order: 8, chapter: 2, name: 'The King at the Door', giver: 'maren', turnIn: 'maren', level: 8, requires: 'q7',
    offer: 'Vael had a king once. When the dying began he bargained: his people for his crown, for ever. The gods took the first part and hid his heart so that he could never collect the second. That is what our founders buried. He is not coming for us, champion. We are only what stands between him and his heart. Take it to Vael. Hold it up where his throne was. And when he comes for it, finish what the gods were too polite to.',
    summary: 'Carry the Heart to the Ruins of Vael, east of the graveyard road. Break the seal there and defeat the Hollow King.',
    progress: 'The Ruins of Vael, at the end of the east road. Drink something first. Bring more of it with you.',
    complete: 'Look. It has stopped. After all that noise it is only a stone, and rather a small one. The ninth of our missing walked in at dawn, champion, asking what day it was. I told her: the first one. Go and sleep. Eldoria is wide, and other doors will need shutting. But not today.',
    objectives: [{ type: 'seal', label: 'Break the seal at the Ruins of Vael', count: 1 }, { type: 'kill', enemy: 'king', label: 'The Hollow King defeated', count: 1 }],
    rewards: { xp: 1900, gold: 250, items: both([['doorkeepers_ring', 1]]) }, marker: { ...SEAL, r: 14 },
  },
  b1: bounty('b1', 11, 'q2', 2, 'wolf', 6, 18, { x: 62, z: 24, r: 24 }, 'Bounty: Pelts', 'Forest Wolves slain', 'Six wolves, any size, any temper. The traders will not use the east road until it is quieter.'),
  b2: bounty('b2', 12, 'q3', 3, 'bandit', 5, 26, { x: -100, z: 0, r: 22 }, 'Bounty: Black Veins', 'Corrupted Bandits defeated', 'For every Ashfang we drop, another walks in out of the trees with black veins. Five of them. Quick, if you can manage it.'),
  b3: bounty('b3', 13, 'q4', 4, 'skeleton', 6, 34, { x: 0, z: -80, r: 27 }, 'Bounty: Restless Bones', 'Skeleton Warriors laid to rest', 'Ysolde pays for this one out of her own purse, and pretends she does not. Six skeletons, back where they belong.'),
  b4: bounty('b4', 14, 'q5', 6, 'guardian', 1, 70, { x: 0, z: -160, r: 24 }, 'Bounty: The Old Oath', 'Crypt Guardian defeated', 'You put him down and he stood up again. Oaths are like that. Go and remind him that he is relieved of duty.'),
};
/** Bounties pay a share of the next level, so they stay worth doing. */
export const questXp = (q: QuestDef, level: number) => (q.chapter === 'bounty' ? Math.round(xpToNext(level) * (q.id === 'b4' ? 0.24 : 0.16)) : q.rewards.xp);
/** Map markers for a quest in progress: unfinished places, or the person waiting for you. */
export function questMarkers(q: QuestDef, st: { status: string; progress: number[] }, wards: number[]): Marker[] {
  if (st.status === 'ready') { const n = NPC_BY_ID[q.turnIn]; return [{ x: n.x, z: n.z, r: 0 }]; }
  if (st.status !== 'active') return [];
  if (q.id === 'q7') return WARDS.filter((_, i) => !wards.includes(i)).map((w) => ({ x: w.x, z: w.z, r: 9 }));
  const own = q.objectives.flatMap((o, i) => (o.at && st.progress[i] < o.count ? [o.at] : []));
  return own.length ? own : [q.marker];
}
export const QUEST_LIST = Object.values(QUESTS).sort((a, b) => a.order - b.order);
