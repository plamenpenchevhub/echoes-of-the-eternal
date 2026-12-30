import { HOME_QUESTS, type HomeQuestId, type LocalId } from './homes';
import { FAR_QUESTS, type FarQuestId } from './lands';
import { everyClass, perClass, xpToNext, type ClassId, type RaceId } from './progression';
import { CHAMPIONS, SEAL, WARDS, type ChampionId, type EnemyType } from './enemies';
import { NPC_BY_ID } from './npcs';
import type { PlaceId } from './places';
import type { PowerId } from './powers';
import { ULTIMATES, type AbilityId, type DeepId } from './abilities';
import type { RuneId } from './runes';
import type { CharacterSave } from '../sim/types';
import { DUELS, SPOTS, type SpotId } from './spots';
import { CALLING_QUESTS, type CallingId } from './callings';
import { ECHO_QUESTS, KIN_QUESTS, type EchoQuestId, type KinQuestId } from './sundering';
import { LESSON_QUESTS, type LessonId } from './lessons';

/** Words that may depend on what the character has done so far. */
export type Text = string | ((s: CharacterSave) => string);
export const textOf = (t: Text, s: CharacterSave) => (typeof t === 'string' ? t : t(s));

/** `at` moves the map marker to one objective while it is unfinished. */
export type Objective = { at?: Marker } & (
  | { type: 'move' | 'jump' | 'dodge' | 'strike' | 'enter' | 'artifact' | 'ward' | 'seal'; label: string; count: number }
  | { type: 'kill'; enemy: EnemyType; /** Only as it looks in one homeland. */ local?: LocalId; label: string; count: number }
  | { type: 'champion'; champion: ChampionId; label: string; count: number }
  /** Arriving at a place. Having been there before counts too. */
  | { type: 'visit'; place: PlaceId; label: string; count: number }
  | { type: 'crate'; label: string; count: number }
  | { type: 'talk'; npc: string; label: string; count: number; /** What they have to say about it. */ line?: Text }
  | { type: 'find'; spots: SpotId[]; label: string; count: number }
  /** Using a deep spell the way it is meant to be used. */
  | { type: 'well'; ability: DeepId; label: string; count: number }
  /** Using an echo, a miracle or a gift of birth. */
  | { type: 'power'; power: PowerId; label: string; count: number }
  | { type: 'cast'; ability: AbilityId; label: string; count: number });
export interface Marker { x: number; z: number; r: number }
export type QuestId = 'q1' | 'q2' | 'q3' | 'q4' | 'q5' | 'q6' | 'q7' | 'q8' | 'm1' | 'm2' | 'm3' | 'm4' | 'm5' | 'b1' | 'b2' | 'b3' | 'b4' | EchoQuestId | KinQuestId | CallingId | LessonId | HomeQuestId | FarQuestId;
/** A question asked when the quest is handed in. The answer is remembered, and can leave a rune. */
export interface QuestChoice { ask: string; options: [QuestOption, QuestOption] }
export interface QuestOption { label: string; after: string; rune?: RuneId }
export interface QuestDef {
  id: QuestId; order: number; /** Bounties can be taken again after each turn-in. */ chapter: 1 | 2 | 3 | 'kin' | 'calling' | 'deep' | 'bounty' | 'home' | 'far'; /** Only this class, or this people, can take it. */ cls?: ClassId; race?: RaceId; name: string; giver: string; turnIn: string; level: number; /** All of these must be done. */ requires?: QuestId[];
  offer: Text; progress: Text; complete: Text; summary: string; choice?: QuestChoice; /** Spell learned when it is handed in. */ teaches?: AbilityId | 'ultimate'; /** Spell learned at the start, so that it can be practised. The five ordinary ones come first. */ lends?: DeepId;
  objectives: Objective[];
  rewards: { xp: number; gold: number; /** Skill points. */ points?: number; items: Record<ClassId, [string, number][]> };
  /** Where the map marker points while the quest is active. */
  marker: Marker;
}
const both = (l: [string, number][]) => everyClass(l), own = (...l: Parameters<typeof perClass<[string, number][]>>) => perClass<[string, number][]>(...l);
export const CHAPTERS: Record<QuestDef['chapter'], string> = { 1: 'The Awakening of the Crypt', 2: 'The King at the Door', 3: 'After the Door', kin: 'Your People', calling: 'Your Calling', deep: 'Deep Spells', bounty: 'Bounties', home: 'Where You Come From', far: 'Beyond Eldoria' };
const bounty = (id: 'b1' | 'b2' | 'b3' | 'b4', order: number, requires: QuestId, level: number, enemy: EnemyType, count: number, gold: number, marker: Marker, name: string, label: string, offer: string): QuestDef => ({
  id, order, chapter: 'bounty', name, giver: 'guard2', turnIn: 'guard2', level, requires: [requires], offer, summary: `${label}: ${count}. Ilka at the north gate pays for this as often as you like.`,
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
    id: 'q2', order: 2, chapter: 1, name: 'Threat in the Forest', giver: 'maren', turnIn: 'maren', level: 1, requires: ['q1'],
    offer: 'The wolves of the Gloamwood used to run from our torches. Something has driven them out of the deep woods, and now they hunt on the road. Thin the pack so the searchers can leave the gate. Kill five.',
    summary: 'Kill 5 Forest Wolves in the Gloamwood, east and west of the village.',
    progress: 'I can still hear them. East gate or west gate, it makes no difference. They are on both sides.',
    complete: 'Their eyes were already clouded, you say? Then it was not hunger that drove them. They were running from something. Go and see Anwen, by the stalls. Her brother walked out of here the same week, and she thinks that he was not running at all.',
    objectives: [{ type: 'kill', enemy: 'wolf', label: 'Forest Wolves slain', count: 5 }],
    rewards: { xp: 170, gold: 12, items: own({ templar: [['militia_blade', 1]], arcanist: [['runed_staff', 1]], ranger: [['yew_longbow', 1]], reaver: [['raiders_cleaver', 1]] }, { nightblade: [['dusk_knife', 1]], bloodweaver: [['thread_staff', 1]], warden: [['gloam_spear', 1]], soulbinder: [['tally_scythe', 1]] }) }, marker: { x: 62, z: 24, r: 24 },
  },
  q3: {
    id: 'q3', order: 3, chapter: 1, name: 'The Missing Supplies', giver: 'dobrava', turnIn: 'dobrava', level: 2, requires: ['q2'],
    offer: 'The Ashfang took our winter stores off the west road. I knew some of those lads. They did not look at me like they knew me. Their veins were black. Break the camp and bring back three crates, or this village starves before it is haunted.',
    summary: 'Defeat 4 Corrupted Bandits and recover 3 supply crates from Ashfang Camp, west of the village.',
    progress: 'Follow the west road from the north gate. You will smell the smoke before you see the palisade.',
    complete: 'Flour, salt, candles. You have bought us a month. And this ash on the lids... Sister Ysolde should hear about it. She knows ash the way that I know flour.',
    objectives: [{ type: 'kill', enemy: 'bandit', label: 'Corrupted Bandits defeated', count: 4 }, { type: 'crate', label: 'Supply crates recovered', count: 3 }],
    rewards: { xp: 280, gold: 25, items: own({ templar: [['iron_chestplate', 1]], arcanist: [['starwoven_robe', 1]], ranger: [['trackers_jerkin', 1]], reaver: [['spiked_hauberk', 1]] }) }, marker: { x: -100, z: 0, r: 22 },
  },
  q4: {
    id: 'q4', order: 4, chapter: 1, name: 'The Forgotten Dead', giver: 'ysolde', turnIn: 'ysolde', level: 3, requires: ['q3', 'm1'],
    offer: 'Grave ash. I thought so. The Field of Quiet Stones is not quiet any more. They climb up at dusk and stand facing the crypt, as if waiting for orders. Put five of them back to rest. Be gentle, if you can.',
    summary: 'Lay 5 Skeleton Warriors to rest in the Field of Quiet Stones, north of the village.',
    progress: 'North road, all the way. There is a shrine at the edge of the field. If you fall, you will wake beside it.',
    complete: 'Thank you. I heard five voices stop. But there is a sixth, below, and it is much older. Tell Maren the seal has broken. And tell her that I want to know what our founders promised, before anyone goes down there.',
    objectives: [{ type: 'kill', enemy: 'skeleton', label: 'Skeleton Warriors laid to rest', count: 5 }],
    rewards: { xp: 380, gold: 35, items: both([['crypt_ring', 1], ['health_potion', 3]]) }, marker: { x: 0, z: -80, r: 27 },
  },
  q5: {
    id: 'q5', order: 5, chapter: 1, name: 'The Crypt Guardian', giver: 'maren', turnIn: 'maren', level: 4, requires: ['q4', 'm2'],
    offer: 'Then it is true. Our founders buried a god\'s heart under that hill and set an oath-bound knight to guard it. The oath has rotted, and so has he. He is the one taking our people, to stand a watch that never ends. End it. Bring me the Heart.',
    summary: 'Enter the Crypt of the Forgotten, defeat the Crypt Guardian and take the Heart of the Eternal from the altar.',
    progress: 'Watch the ground in there. When it burns, be somewhere else.',
    complete: 'It is beating. Gods. The Guardian was only the first lock, then, and something on the other side has been knocking. You have given Hollowmere its dawn, champion. The rest of Eldoria will need you soon.',
    objectives: [{ type: 'enter', label: 'Enter the crypt', count: 1 }, { type: 'kill', enemy: 'guardian', label: 'Crypt Guardian defeated', count: 1 }, { type: 'artifact', label: 'Retrieve the Heart of the Eternal', count: 1 }],
    rewards: { xp: 700, gold: 100, items: own({ templar: [['raven_helm', 1], ['wolfhide_mantle', 1]], arcanist: [['seers_hood', 1], ['wolfhide_mantle', 1]], ranger: [['stalkers_cowl', 1], ['wolfhide_mantle', 1]], reaver: [['bonebrow_helm', 1], ['wolfhide_mantle', 1]] }) }, marker: { x: 0, z: -145, r: 30 },
  },
  q6: {
    id: 'q6', order: 6, chapter: 2, name: 'Three Names', giver: 'maren', turnIn: 'maren', level: 6, requires: ['m3'],
    offer: 'So the door is real. I had better tell you the rest, then. I kept the Heart by my bed, fool that I am. It talks. Between the beats it says three names, over and over: Greymaw. Varrik. The Choirmaster. A beast, a man and a dead thing, and all three heard the knocking and answered it. They are his heralds, champion. Whoever he is. Silence them before he learns the way here.',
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
    id: 'q7', order: 7, chapter: 2, name: 'Cold Stones', giver: 'ysolde', turnIn: 'ysolde', level: 7, requires: ['q6'],
    offer: 'There are three stones on the old roads. My order lit them, long ago, so that a certain door would stay a wall. I thought it was a story. I let them go cold. That is mine to carry, but I need your hands. Rekindle them. The dead will come when you do. They remember what the light is for.',
    summary: 'Rekindle the three wardstones on the west, east and south-west roads. Each one calls the dead, and stays lit only if you defeat them.',
    progress: 'Light the stone, then hold your ground beside it. If you fall or run, it goes cold again.',
    complete: 'All three. I can feel them from here, like candles in the next room. Now the door can be only in one place, and only from this side. We have made him a lock, champion. Maren holds the key, and she knows it. She has not been sleeping. Be kind to her, if you can.',
    objectives: [{ type: 'ward', label: 'Wardstones rekindled', count: 3 }],
    rewards: { xp: 1150, gold: 110, items: own({ templar: [['sunforged_plate', 1]], arcanist: [['veilspun_robe', 1]], ranger: [['greenmans_coat', 1]], reaver: [['berserkers_hide', 1]] }) }, marker: { x: 0, z: 0, r: 20 },
  },
  q8: {
    id: 'q8', order: 8, chapter: 2, name: 'The King at the Door', giver: 'maren', turnIn: 'maren', level: 8, requires: ['m4'],
    offer: 'Vael had a king once. When the dying began he bargained: his people for his crown, for ever. The gods took the first part and hid his heart so that he could never collect the second. That is what our founders buried. He is not coming for us, champion. We are only what stands between him and his heart. Take it to Vael. Hold it up where his throne was. And when he comes for it, finish what the gods were too polite to.',
    summary: 'Carry the Heart to the Ruins of Vael, east of the graveyard road. Break the seal there and defeat the Hollow King.',
    progress: 'The Ruins of Vael, at the end of the east road. Drink something first. Bring more of it with you.',
    complete: 'Look. It has stopped. After all that noise it is only a stone, and rather a small one. Ilse walked in at dawn, champion, with grass in her hair, asking what day it was. I told her: the first one. She says he stopped counting. She says that he came out right, in the end. Go and sleep. Eldoria is wide, and other doors will need shutting. But not today.',
    objectives: [{ type: 'seal', label: 'Break the seal at the Ruins of Vael', count: 1 }, { type: 'kill', enemy: 'king', label: 'The Hollow King defeated', count: 1 }],
    rewards: { xp: 1900, gold: 250, items: both([['doorkeepers_ring', 1]]) }, marker: { ...SEAL, r: 14 },
  },
  // Chapter one and two are one search: for nine people who walked out of the village.
  m1: {
    id: 'm1', order: 2.5, chapter: 1, name: 'Nine Pairs of Boots', giver: 'anwen', turnIn: 'maren', level: 2, requires: ['q2'],
    offer: 'You are the one who cleared the road? Then please, listen. My brother Tobin did not get lost, and no wolf took him. He got up in the night, folded his blanket and walked out. I heard the latch. He went west, and he was in step with somebody. Look along the west road for me. I have looked as far as I dare.',
    summary: 'Follow the trail of the missing along the west road, as far as the edge of Ashfang Camp. Then tell Elder Maren what you found.',
    progress: 'He had a satchel. I did the stitching on it myself, so you cannot mistake it. The west road, from the north gate.',
    complete: 'In step. With ash on their heels, going north, and a grown man\'s sentries told to look the other way. I have nine names on this list, champion, and I had been hoping that they were nine accidents. Somebody is calling them. Somebody is calling them by name.',
    objectives: [{ type: 'find', label: 'Traces of the missing', count: 3, spots: ['m1_satchel', 'm1_tracks', 'm1_order'] }],
    rewards: { xp: 55, gold: 10, items: both([['health_potion', 1]]) }, marker: { x: -42, z: 8, r: 8 },
  },
  m2: {
    id: 'm2', order: 4.5, chapter: 1, name: 'What the Founders Promised', giver: 'ysolde', turnIn: 'maren', level: 3, requires: ['q3', 'm1'],
    offer: 'There is one more thing, while you are up there. Nine, Maren says. Always nine. My order has a saying about nine, and nobody will tell me where it comes from. The founders lie in that field, three of them under stones that they cut for themselves. Read what they wrote, and take it to Maren. She will not like it.',
    summary: "Read the three founders' stones in the Field of Quiet Stones, and bring their words to Elder Maren.",
    progress: 'One close to the road, one to the east by the mausoleum, and one at the very back. That last one is hard to read. I think that it was meant to be.',
    complete: 'Nine shall be called from the houses. They promised us. Four hundred years ago they sat down in my own kitchen and they promised my neighbours to a door, and then they scratched it out and hoped. So that is where they are, champion. They are not dead. They are standing guard.',
    objectives: [{ type: 'find', label: "Founders' stones read", count: 3, spots: ['m2_first', 'm2_second', 'm2_third'] }],
    rewards: { xp: 70, gold: 15, items: both([['mana_potion', 1]]) }, marker: { x: 0, z: -80, r: 20 },
  },
  m3: {
    id: 'm3', order: 5.5, chapter: 1, name: 'Eight Came Home', giver: 'anwen', turnIn: 'maren', level: 5, requires: ['q5'],
    offer: 'Tobin is home! He walked in at sunrise, he ate four eggs, and he asked me why I was crying. They are all home. Well. Eight of them. Nobody will say anything about that, and Tobin keeps looking at the door. Ask the others, would you? Ask Dobrava, for they are sleeping it off at the inn. Ask Sister Ysolde. And then ask Maren, for she has the list.',
    summary: 'Eight of the nine have come home. Speak to Dobrava, Sister Ysolde and Milo about what they remember, then ask Elder Maren about the ninth.',
    progress: 'Dobrava, Sister Ysolde, and Milo, who has been sitting up with them. People tell Milo things. It is because he does not listen.',
    complete: 'Eight. Yes, I can count. ...They all dreamed about the same door, did they, and they all woke when your knight went down. And one of them was in front, and she did not wake. She walked on. I know. There is a ninth name on my list, and I have not read it out to anybody.',
    objectives: [
      { type: 'talk', npc: 'dobrava', label: 'Ask Dobrava at the inn', count: 1, line: 'Eight beds, eight bowls, and not one of them has said good night to me. They lie there in a row and breathe at the same time. In their sleep they say "one short". All eight of them, together. "One short." I have moved my own bed into the kitchen.' },
      { type: 'talk', npc: 'ysolde', label: 'Ask Sister Ysolde', count: 1, line: (s) => (s.path.fates.guardian === 'mercy' ? 'They say that the knight thanked them. At the end, when the armour came apart, he thanked each of them by name, and told them to go home to bed. But there was a girl in front of them all, with a lantern. He called her too. She did not turn round.' : 'They stood behind him in the dark for weeks, and he never once looked at them. They think he was ashamed. When he fell, eight of them woke. But there was a girl in front of them all, with a lantern. She did not wake. She walked on, through the wall, as if there were a door in it.') },
      { type: 'talk', npc: 'milo', label: 'Ask Milo by the stalls', count: 1, line: 'I did ask who the ninth was. They went quiet, and then old Harl says, "The one who sang." I know who sings around here, friend. There is only one who sings. I took her a trout every Friday. Ask the Elder. Be gentle about it.' },
    ],
    choice: { ask: 'Maren is holding the list so tightly that it has begun to tear.', options: [
      { label: 'Ask her for the ninth name', after: 'She looks at you for a long time. "No," she says. "Not tonight. When you need it to walk into the dark with, I will give it to you. I promise you that. I come from people who keep promises, and just look where it got us."' },
      { label: 'Let her keep it for now', after: 'You put your hand over hers, and over the list, and you do not ask. After a while she says, "Thank you, child." And after another while, "She sings, you know." And that is all she says until it gets dark.' }] },
    rewards: { xp: 110, gold: 20, items: both([['health_potion', 1]]) }, marker: { x: 0, z: 43, r: 20 },
  },
  m4: {
    id: 'm4', order: 7.5, chapter: 2, name: 'The Ninth Name', giver: 'maren', turnIn: 'maren', level: 7, requires: ['q7'],
    offer: (s) => `${s.quests.m3?.choice === 0 ? 'You asked me for a name once, and I promised that you would have it when you needed it. You need it now.' : s.quests.m3?.choice === 1 ? 'You let me keep a name once, when you could have asked. I have not forgotten it. You need it now.' : 'There is a ninth name on my list, and I have never read it out.'} Ilse. It is Ilse. She is my granddaughter. She heard the Heart before I ever did, and she thought that it was only lonely. She will have gone to Vael. She will have marked the way, for I taught her to. Look along the east road, before you do anything that cannot be undone.`,
    summary: 'Follow the marks that Ilse left along the east road, towards the Ruins of Vael. Then return to Elder Maren.',
    progress: 'Red ribbon. She never went anywhere without a pocketful of it. The east road, out of the crossroads, towards Vael.',
    complete: 'Counting. She is standing on the far side of that door, and she is counting for him, so that he does not come out one short. So that he does not come here to look. All this time I thought that he had taken her. She is holding it shut, champion. My silly, singing girl. Give me a moment. And then I will give you the key.',
    objectives: [{ type: 'find', label: "Ilse's marks found", count: 3, spots: ['m4_ribbon', 'm4_page', 'm4_lantern'] }],
    rewards: { xp: 160, gold: 40, items: both([['health_potion', 2], ['mana_potion', 2]]) }, marker: { x: 53, z: -30, r: 8 },
  },
  m5: {
    id: 'm5', order: 9, chapter: 3, name: 'Rather a Small Stone', giver: 'maren', turnIn: 'maren', level: 9, requires: ['q8'],
    offer: 'It is still on my shelf. A god\'s heart, and I have been using it to keep the window open. It wants a place, champion. Not a grave with a knight on top, we have tried that. Ask around. Ask the people who paid for it. Then come and tell me what you think, because I have decided to be old, and to let somebody else choose for once.',
    summary: 'Ask Sister Ysolde, Hakon and Anwen what should become of the silent Heart. Then decide, with Elder Maren.',
    progress: 'Ysolde, Hakon and Anwen. One who prayed, one who fought and one who waited. That ought to cover it.',
    complete: 'Well, that is three answers, and all of them good, which is no help at all. It comes down to this, I think. We can keep it here, in the square, where everyone will step over it on the way to buy fish, and nobody will ever again forget what is under their feet. Or we can give it to the deep water, and forget it on purpose, and be a village. You carried it. You choose.',
    objectives: [
      { type: 'talk', npc: 'ysolde', label: 'Ask Sister Ysolde', count: 1, line: (s) => (s.path.fates.king === 'power' ? 'I would ask it to forgive us, and then I would ask you to take off that crown. ...No? Then somewhere we can see it, please. If I have learned one thing, it is that you should never bury anything that you are ashamed of. It only listens.' : 'I listened to it all night. It is not asleep, and it is not dead. It is what a heart does when it no longer has to be anybody\'s. If I have learned one thing, it is that you should never bury anything that you are ashamed of. Put it where the children can see it.') },
      { type: 'talk', npc: 'hakon', label: 'Ask Hakon', count: 1, line: 'I could make something of it. A bell, or a plough. ...No. It has been useful to people for four hundred years, poor thing, and that is what was wrong. Sink it. Let it be a stone, on the bottom, with fish. I would like that myself, when it comes to it.' },
      { type: 'talk', npc: 'anwen', label: 'Ask Anwen', count: 1, line: 'Tobin still sets out nine cups. He does not notice. Ilse comes by and drinks the ninth one, and says nothing, and they laugh. I do not know what you should do with it. But do not hide it from us. We are quite good at things, when somebody tells us.' },
    ],
    choice: { ask: 'What becomes of the Heart?', options: [
      { label: 'Set it in the square', after: 'Hakon lifts one stone out of the square, and the Heart goes in, level with the rest. Ilse sings something, only a few bars. In the morning there is already a boy sitting on it, eating an apple. It is the best place in the village, he says. It is always a little warm.' },
      { label: 'Give it to Mirrormere', after: 'You row out, you and Maren and Ilse, and nobody makes a speech. It goes down without a sound, shining green, then blue, then not at all. For a long time you watch the place. Then every bell in the drowned tower rings once, quite softly, as if somebody had come home.' }] },
    rewards: { xp: 500, gold: 120, items: both([['health_potion', 3], ['mana_potion', 3]]) }, marker: { x: 0, z: 50, r: 20 },
  },
  ...ECHO_QUESTS,
  ...KIN_QUESTS, ...HOME_QUESTS, ...FAR_QUESTS,
  ...CALLING_QUESTS,
  ...LESSON_QUESTS,
  b1: bounty('b1', 11, 'q2', 2, 'wolf', 6, 18, { x: 62, z: 24, r: 24 }, 'Bounty: Pelts', 'Forest Wolves slain', 'Six wolves, any size, any temper. The traders will not use the east road until it is quieter.'),
  b2: bounty('b2', 12, 'q3', 3, 'bandit', 5, 26, { x: -100, z: 0, r: 22 }, 'Bounty: Black Veins', 'Corrupted Bandits defeated', 'For every Ashfang we drop, another walks in out of the trees with black veins. Five of them. Quick, if you can manage it.'),
  b3: bounty('b3', 13, 'q4', 4, 'skeleton', 6, 34, { x: 0, z: -80, r: 27 }, 'Bounty: Restless Bones', 'Skeleton Warriors laid to rest', 'Ysolde pays for this one out of her own purse, and pretends she does not. Six skeletons, back where they belong.'),
  b4: bounty('b4', 14, 'q5', 6, 'guardian', 1, 70, { x: 0, z: -160, r: 24 }, 'Bounty: The Old Oath', 'Crypt Guardian defeated', 'You put him down and he stood up again. Oaths are like that. Go and remind him that he is relieved of duty.'),
};
/** The spell a quest teaches this class, if it does. */
export const taughtBy = (q: QuestDef, cls: ClassId): AbilityId | undefined => (q.teaches === 'ultimate' ? ULTIMATES[cls].id : q.teaches);
/** Bounties pay a share of the next level, so they stay worth doing. */
export const questXp = (q: QuestDef, level: number) => (q.chapter === 'bounty' ? Math.round(xpToNext(level) * (q.id === 'b4' ? 0.24 : 0.16)) : q.rewards.xp);
/** Map markers for a quest in progress: unfinished places, or the person waiting for you. */
export function questMarkers(q: QuestDef, st: { status: string; progress: number[] }, save: Pick<CharacterSave, 'wards' | 'found'>): Marker[] {
  if (st.status === 'ready') { const n = NPC_BY_ID[q.turnIn]; return [{ x: n.x, z: n.z, r: 0 }]; }
  if (st.status !== 'active') return [];
  if (q.id === 'q7') return WARDS.filter((_, i) => !save.wards.includes(i)).map((w) => ({ x: w.x, z: w.z, r: 9 }));
  const own = q.objectives.flatMap((o, i): Marker[] => {
    if (st.progress[i] >= o.count) return [];
    if (o.type === 'find') return o.spots.filter((id) => !save.found.includes(id)).map((id) => ({ x: SPOTS[id].x, z: SPOTS[id].z, r: 5 }));
    if (o.type === 'talk' && o.line) return [{ x: NPC_BY_ID[o.npc].x, z: NPC_BY_ID[o.npc].z, r: 3 }];
    return o.at ? [o.at] : [];
  });
  // A spell can be practised anywhere.
  return own.length || q.objectives.every((o, i) => o.type === 'cast' || o.type === 'power' || o.type === 'well' || st.progress[i] >= o.count) ? own : [q.marker];
}
export const QUEST_LIST = Object.values(QUESTS).sort((a, b) => a.order - b.order);

/** Which quest a spot belongs to. */
export const SPOT_QUEST = Object.fromEntries(QUEST_LIST.flatMap((q) => q.objectives.flatMap((o) => (o.type === 'find' ? o.spots.map((id) => [id, q.id]) : [])))) as Record<SpotId, QuestId>;
/** Somebody still has to be faced at this place, so it can be touched again. */
export function foeWaits(save: Pick<CharacterSave, 'quests'>, id: SpotId) { const q = SPOT_QUEST[id], st = save.quests[q]; return !!DUELS[id] && st?.status === 'active' && QUESTS[q].objectives.some((o, i) => o.type === 'champion' && st.progress[i] < o.count); }
