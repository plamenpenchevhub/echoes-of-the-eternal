import type { PowerId } from './powers';
import { everyClass, RACES, type RaceId } from './progression';
import type { QuestDef } from './quests';
import { NPC_BY_ID } from './npcs';
import { SPOTS, type SpotId } from './spots';

export type EchoQuestId = 'e1' | 'e2' | 'e3' | 'e4';
export type KinQuestId = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
const find = (label: string, ...spots: SpotId[]) => ({ type: 'find' as const, label, spots, count: spots.length });
const near = (id: SpotId, r = 8) => ({ x: SPOTS[id].x, z: SPOTS[id].z, r });

/** The thread that ties Hollowmere to the Sundering. It runs beside the main story and never blocks it. */
export const ECHO_QUESTS: Record<EchoQuestId, QuestDef> = {
  e1: {
    id: 'e1', order: 1.5, chapter: 1, name: 'Small Signs', giver: 'maren', turnIn: 'maren', level: 1, requires: ['q1'],
    offer: 'You will hear that I am an old woman who frightens easily. So do not take my word. Ask Milo what the fish are doing. Ask Ilka what she sees from the gate at night. Ask Sister Ysolde why she has stopped sleeping. Then come and tell me that it is nothing. I should love it to be nothing.',
    summary: 'Ask Milo, Ilka and Sister Ysolde what has changed around Hollowmere, then return to Elder Maren.',
    progress: 'Milo is by the stalls, Ilka is at the north gate, and Ysolde is with her stones, behind the houses. They will all start by telling you that they are fine.',
    complete: 'Animals, lights, voices, and the dead turning over in bed. One of those is a bad year. All four is a tide. Something very old is awake under this valley, and it was here before our crypt, and before us. My grandmother had a word for the little pieces of it that wash up. Echoes. Mind where you step.',
    objectives: [
      { type: 'talk', npc: 'milo', label: 'Ask Milo about the animals', count: 1, line: 'The fish? They have all moved to one side of the lake. All of them. I row out, and there they are, shoulder to shoulder, looking at the shore. And the herons have gone. When a heron walks away from that many fish, friend, I sell my boat.' },
      { type: 'talk', npc: 'guard2', label: 'Ask Ilka about the lights', count: 1, line: 'Four carts went out this month that never got where they were going. And the ruins glow. Old Vael, out east, on nights with no moon. A sort of green, coming and going, like something breathing. Bram says that it is marsh gas. There is no marsh.' },
      { type: 'talk', npc: 'ysolde', label: 'Ask Sister Ysolde about the voices', count: 1, line: 'They have stopped lying still. I put my ear to the ground, as one does, and it used to be like listening to a full house asleep. Now it is a full house listening. And there is a voice from the trees after dark. It says names. Not ours. Very old ones, with too many vowels.' },
    ],
    rewards: { xp: 45, gold: 6, items: everyClass([['health_potion', 1]]) }, marker: { x: 0, z: 43, r: 20 },
  },
  e2: {
    id: 'e2', order: 2.2, chapter: 1, name: 'The First Echo', giver: 'dobrava', turnIn: 'dobrava', level: 1, requires: ['q2'],
    offer: 'You have been killing things out there, and it has left something in you. Do not make that face, I can see it from here, my gran had it too. She said there was a place in the east wood where they come out of the ground. She made me promise never to go. I am not going. I am only telling you roughly where it is.',
    summary: 'Look for the place in the eastern Gloamwood where the Echoes come up. Then tell Dobrava what you saw.',
    progress: 'East of the village, past the edge of the trees. If the birds stop, you are close. If they start saying words, you are too close.',
    complete: 'A hand? As big as a door? ...Gran only ever said that it was "a bit of somebody". She said there was a war once, before there were any people to lose it, and that whoever fought it broke, and that we have been treading on the pieces ever since. They wake up when something calls them. So here is what I should like to know. Who is calling?',
    objectives: [find('Signs in the wood', 'e2_stag', 'e2_echo')],
    rewards: { xp: 70, gold: 10, items: everyClass([['mana_potion', 1], ['health_potion', 1]]) }, marker: near('e2_stag'),
  },
  e3: {
    id: 'e3', order: 5.2, chapter: 1, name: 'What Answers', giver: 'ysolde', turnIn: 'ysolde', level: 5, requires: ['q5'], teaches: 'ultimate',
    offer: 'Since you brought that Heart up into the air, everything that you do is louder. Have you noticed? You swing at a wolf, and the ground leans in to watch. There is one place where it is loudest of all. Go and stand in the middle of the Ring of Oaths. Do not swear anything. Only ask who is there. I have wanted to for forty years, and I have never dared.',
    summary: 'Stand in the middle of the Ring of Oaths, south of the village, and read what is written there. Then return to Sister Ysolde.',
    progress: 'South, past the houses, where the eight stones are. The middle, mind. People always stand at the edge, by the god that they like best.',
    complete: 'Eight names, and a ninth place with the name cut out? Nine again. I do not like it when it is nine. ...But something answered you, did it not? I can hear it from here. It has not given you anything that was not already yours. It has only stopped holding it down. Try it. Not in the chapel, dear. Outside.',
    objectives: [find('What is written in the ring', 'e3_ring')],
    rewards: { xp: 140, gold: 20, items: everyClass([]) }, marker: near('e3_ring'),
  },
  e4: {
    id: 'e4', order: 8.5, chapter: 3, name: 'The Seam', giver: 'ysolde', turnIn: 'maren', level: 8, requires: ['q8'],
    offer: 'He is gone. I am sure of it, I have listened. So tell me why there is still a draught. It comes from Vael, from where his throne was, and it comes from right here, from the bottom of our own well. The same air. It smells of nothing at all. Look at both of them, please, before I start to have ideas.',
    summary: 'Look under the broken throne at the Ruins of Vael, and at the well in Hollowmere. Then speak to Elder Maren.',
    progress: 'The throne at Vael first, and then the well. If they should turn out to be the same hole, do not tell the children.',
    complete: 'So he did not make that door. He found it. A poor frightened king, and he found a crack in the world and thought that somebody had left it open for him. It is older than Vael. It is where the realms came apart, when the gods had their war, and it runs from his throne to my well. We did not carry the box to a safe place, all those years ago. We carried it along the crack, to the other end, and built a village on top. Well. Somebody has to live here. ...What did you say was on the far side? Knocking? No. You said that it was listening.',
    objectives: [find('Ends of the seam', 'e4_throne', 'e4_well')],
    rewards: { xp: 260, gold: 60, items: everyClass([['health_potion', 2], ['mana_potion', 2]]) }, marker: near('e4_throne'),
  },
};

type Kin = Pick<QuestDef, 'name' | 'giver' | 'offer' | 'summary' | 'progress' | 'complete'> & { spot: SpotId; label: string; power: PowerId; use: string };
/** One short story for each people: how the village takes them, and what they carry. */
const kin = (id: KinQuestId, race: RaceId, { spot, label, power, use, ...q }: Kin): [KinQuestId, QuestDef] => {
  const n = NPC_BY_ID[q.giver];
  return [id, { ...q, id, race, order: 40, chapter: 'kin', turnIn: q.giver, level: 1, requires: ['q1'], objectives: [find(label, spot), { type: 'power', power, label: use, count: 1 }], rewards: { xp: 40, gold: 8, items: everyClass([['health_potion', 1]]) }, marker: { x: n.x, z: n.z, r: 4 } }];
};
export const KIN_QUESTS = Object.fromEntries([
  kin('h1', 'human', { name: 'A Light in the Window', giver: 'anwen', spot: 'h_lamp', label: 'Light the lamp by the east road', power: 'indomitable_will', use: 'Use Indomitable Will (key 8)',
    offer: 'You are from one of the lantern villages. I can tell, you counted the windows. We had a late lamp too, by the wall where the east road comes in. It has not been lit since Tobin went. Nobody could bear to be the one. You have a key for that sort of thing, have you not?',
    summary: 'Light the late lamp inside the east wall of Hollowmere, and use Indomitable Will.',
    progress: 'Inside the wall, on the east side. It only wants somebody who believes in it a little.',
    complete: 'It is burning! I can see it from the stall. You know, the elves have their libraries, and the old houses have their blood, and what have we got? A lamp. And somebody who gets up to light it again. I would not swap.' }),
  kin('h2', 'elf', { name: 'A Page Cut Out', giver: 'maren', spot: 'h_page', label: 'Read the marker behind the chapel', power: 'ancient_sight', use: 'Use Ancient Sight (key 8)',
    offer: 'Highborn. Good gracious. We have not had one of you since my grandmother\'s day, and she said that he corrected her spelling. You will want to see something. There is a marker behind the chapel in your people\'s script. I have been able to read all of it for sixty years, except for the end, because the end is not there.',
    summary: 'Read the elven marker behind the chapel in Hollowmere, and use Ancient Sight.',
    progress: 'Behind the chapel, half in the grass. Do use the old way of looking. Ordinary eyes slide off it.',
    complete: 'Cut out, not worn away. I thought so. Your histories say that the elves took no side in the war of the gods. And here is a stone, in elven, thanking you for your help, with the name of the one who said thank you taken off. I should not worry about it tonight, child. It has kept for some time.' }),
  kin('h3', 'upir', { name: 'By Invitation', giver: 'dobrava', spot: 'h_cup', label: 'Find what was left on the wall', power: 'blood_essence', use: 'Use Blood Essence on an enemy or a dummy (key 8)',
    offer: 'You stopped at my door and waited to be asked in. That is manners, and I know which houses teach them that way. So, come in. You are asked. Now listen. Somebody has left a silver cup on the west wall, every week since harvest, and I do not think that it is meant for me.',
    summary: 'Find the cup on the west wall of Hollowmere, and use Blood Essence.',
    progress: 'The west wall, on the inside. If it is full, I do not want to hear about it.',
    complete: 'An invitation. House Carrow, no less, on the good paper. They know that you are here, and they would so like you to come home, and they are not cross at all. You know what that means better than I do. Finish your soup. We have had this village for four hundred years, and nobody has been fetched out of my inn yet.' }),
  kin('h4', 'vargr', { name: 'Grandmother\'s Road', giver: 'guard1', spot: 'h_tracks', label: 'Look at the tracks by the gate', power: 'primal_instinct', use: 'Use Primal Instinct (key 8)',
    offer: 'You are Werekin. It is all right, I am not going to shout, I worked with a warden for six years. It is only that there are tracks outside my gate. Every morning, new ones. They come up to the wall, they stand there, and they go away again. They are twice as big as a wolf\'s. I thought that you might know whose they are.',
    summary: 'Look at the great tracks just outside the north gate, and use Primal Instinct.',
    progress: 'Just outside the gate, on the east side of the road. Use your nose. I would, if I had yours.',
    complete: 'Not hunting. Counting? She is counting who is still here. The First Beast. And you say it as if it were your gran. ...Is it? Right. Well. If you see her, tell her that the gate is shut at dusk because of the others, and that I would open it for her. I think that I would. I would have to sit down first.' }),
  kin('h5', 'nephilim', { name: 'Too Bright to Sleep', giver: 'ysolde', spot: 'h_feather', label: 'Look at what fell by the shrine', power: 'radiant_pulse', use: 'Use Radiant Pulse (key 9)',
    offer: 'Oh, do stop trying to hide it, dear, the candles are all leaning towards you. I was taught to kneel to your sort, and I am not going to, because of my knees. Something came down by the shrine on the night that you arrived. Would you look? I believe that it is from the other side of the family.',
    summary: 'Look at what fell beside the shrine in Hollowmere, and use Radiant Pulse.',
    progress: 'By the shrine, behind the houses. It has burned a neat little circle. Celestials are always neat.',
    complete: 'They are watching you, then. Not to help. It says "observe". I have read a great many holy books, and I always wondered what it would be like if somebody up there wrote to one of us. I had hoped for better handwriting, and a kinder verb. You shine as much as you like in here. It saves on candles.' }),
  kin('h6', 'ashborn', { name: 'Middle of the Road', giver: 'hakon', spot: 'h_ember', label: 'Look at the scorched stone', power: 'infernal_surge', use: 'Use Infernal Surge (key 9)',
    offer: 'Ashborn. Hm. You will have had stones thrown at you, on the way here. Not in this street. I work with fire, and I know the difference between hot and wicked. There is a stone by the south side of the square that has started to smoke. Ordinary water does nothing. I thought to myself, that is not a smith\'s question.',
    summary: 'Look at the smoking stone south of the square in Hollowmere, and use Infernal Surge.',
    progress: 'South of the square, on the way to the chapel. Do not let the children toast things on it.',
    complete: 'So it called you by name, and it said that you belonged to somebody. And what did you say? ...Ha! Good. I shall put that over the door. Listen, I burn my hands on that forge every day, and nobody asks me whose side I am on. You are on your own side. We could use somebody on that side. Pull up a stool.' }),
]) as Record<KinQuestId, QuestDef>;
/** Which short story belongs to a people. */
export const kinQuest = (race: RaceId) => Object.values(KIN_QUESTS).find((q) => q.race === race)!;
export const kinName = (race: RaceId) => (RACES[race].kin ? `${RACES[race].name} (${RACES[race].kin})` : RACES[race].name);
