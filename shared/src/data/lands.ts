import { FAR_IDS, homeX, HOMELANDS, type FarId } from '../world/homeland';
import type { EnemyType } from './enemies';
import type { HomeSpawn, LocalDef } from './homes';
import type { NpcDef } from './npcs';
import type { MemoryDef, PlaceDef } from './places';
import { everyClass, type ClassId } from './progression';
import type { Marker, QuestChoice, QuestDef } from './quests';
import type { SpotDef, SpotLook } from './spots';

/**
 * The far lands: the first three regions beyond Eldoria, for characters who have outgrown it. This file holds who lives there, what they want and what is
 * wrong. The ground is in `homeland.ts`, the buildings in `homeLayout.ts`, and how the three lords fight in `sim/lords.ts`.
 */
export type FarKind = 'a' | 'b' | 'c' | 'd' | 'chief';
export type FarLocalId = `${FarId}_${FarKind}`;
export type LordType = 'librarian' | 'carrow' | 'shape';
type Part = 'hub' | 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'lord';
export type FarPlaceId = `${FarId}_${Part}`;
type Five = 1 | 2 | 3 | 4 | 5;
export type FarQuestId = `far_${FarId}_${Five}`;
type SpotKey = 'one' | 'two' | 'three' | 'four' | 'five';
export type FarSpotId = `far_${FarId}_${SpotKey}`;

type Look = NpcDef['look'];
interface Person { id: string; name: string; title: string; look: Look; greeting: string; idle: string[]; at: [x: number, z: number, facing: number]; sells?: string[] }
type Told = Pick<QuestDef, 'name' | 'offer' | 'summary' | 'progress' | 'complete'>;
type Find = [label: string, x: number, z: number, look: SpotLook, name: string, act: string, text: string];
type Foe = Omit<LocalDef, 'race' | 'xp'>;
export interface FarLand {
  /** Its name, the place people arrive at, and one line about it. */ land: string; line: string;
  /** From which level the waystones let somebody through, and how strong its enemies are. */ level: number; foesFrom: number; foesTo: number;
  /** Who in Hollowmere tells of it, and who in the land itself. */ sender: string; host: string;
  places: Record<Part, [name: string, x: number, z: number, r: number, line: string]>;
  people: Person[]; foes: Record<FarKind, Foe>; lord: { type: LordType; level: number };
  /** Where each kind walks: x, z, level. */ packs: Record<Exclude<FarKind, 'chief'>, [number, number, number][]>; chief: [number, number, number];
  slain: Record<'first' | 'second' | 'chief' | 'lord', string>;
  finds: Record<SpotKey, Find>; quests: [Told, Told, Told, Told, Told]; choice: QuestChoice;
  gifts: [string, string, string]; memories: { id: string; x: number; z: number; part: Part; title: string; text: string }[];
  chests: [name: string, x: number, z: number, rot: number, gold: number, items: [string, number][]][];
}
const p = (id: string, name: string, title: string, at: Person['at'], look: Look, greeting: string, ...idle: string[]): Person => ({ id, name, title, look, greeting, idle, at });
const shop = (o: Person): Person => ({ ...o, sells: ['health_potion', 'mana_potion'] });

export const FAR: Record<FarId, FarLand> = {
  reach: {
    land: 'The Rootward Reach', line: 'The courts moved here when the cities emptied. The trees were asked first.', level: 6, foesFrom: 7, foesTo: 9, sender: 'maren', host: 'perpetua',
    places: {
      hub: ['Halfway Shelf', 0, 104, 22, 'Half elven court, half filing system. Both halves blame the other.'],
      a: ['The Charcoal Hollow', -76, 80, 16, 'They may burn only what has already fallen. They are very patient people.'],
      b: ['The Glade That Stands', 84, 46, 18, 'Nothing has lain down here since the page was cut. Not even to sleep.'],
      c: ['Sentinels\' Row', -90, -10, 17, 'Six of them, in step, lying on their sides.'],
      d: ['The Lost Property Office', 92, -14, 16, 'Run by the White Archive. Everything that history has mislaid, with a ticket on it.'],
      e: ['The Quiet Shelf', -82, -94, 14, 'Nothing happens here. It has been arranged.'],
      f: ['The Thorned Margin', 90, -92, 17, 'Somebody has been making notes in the hedge.'],
      g: ['The Lending Tree', 0, 5, 16, 'Forty thousand books and one rule, which is to bring them back.'],
      lord: ['The Archive Steps', 0, -114, 22, 'The library goes on downwards from here. Somebody is reading aloud.'],
    },
    people: [
      p('perpetua', 'Perpetua Lyle', 'White Archive, Second Class', [0, 99, 0], { robe: '#e4ddd0', trim: '#8a3a3a', hair: '#8a8a94', skin: '#dcb394', kind: 'elder', female: true, staff: true }, 'Name, purpose, and do you have anything on loan?', 'I was sent for a fortnight, to count the books. That was eleven years ago. I am at the letter C.', 'The waystone will take you back. Do try to return in the same condition.'),
      shop(p('fennel', 'Fennel', 'Refreshments, No Ink', [8, 96.6, -0.8], { robe: '#5f7a48', trim: '#d8c078', hair: '#c88a3a', skin: '#f3dcc4', kind: 'keeper', race: 'elf' }, 'Red, blue, or tea. The tea is for looking at.', 'No drinks past the arch. We lost a whole century to a cup of tea.')),
      p('orrin', 'Orrin Hale', 'Watcher of the Bridge', [-4.2, 86.6, 2.8], { robe: '#3f5a48', trim: '#c9d49a', hair: '#e8e0c0', skin: '#c79a78', kind: 'guard', race: 'elf' }, 'Over the root bridge, one at a time, and thank it afterwards.', 'We asked the root to grow across. It took ninety years. We did not like to hurry it.', 'If you fall in, the river gives you back. It has never liked the taste of us.'),
      p('hob', 'Hob Cinder', 'Charcoal Burner', [-74, 82.5, 1.2], { robe: '#4a3c34', trim: '#8a7a68', hair: '#2a221e', skin: '#9a7058', kind: 'villager' }, 'We are tolerated. It says so on a sign.', 'Only what has fallen. My gran waited thirty years under one oak. It outlived her. Good tree.', 'You can hear it at night, up at the steps. A woman reading out loud. Always the same line, and then she stops, as if somebody ought to say the next.'),
      p('quillon', 'Quillon', 'Finder, Lost Property', [90, -9.6, 0], { robe: '#6a5a8a', trim: '#e8dcc0', hair: '#5a4a3a', skin: '#b97b52', kind: 'villager' }, 'Have you lost something? No? You would be amazed how many people are wrong about that.', 'Yesterday somebody handed in an afternoon. It was in quite good condition.', 'Umbrellas, crowns, the reason you came into the room. All on the third shelf.'),
    ],
    foes: {
      a: { type: 'wolf', name: 'Old Page-Eater', hp: 0.62, damage: 0.8, size: 1.12, tint: '#f0dca0' }, b: { type: 'skeleton', name: 'Mossbound Veteran', hp: 0.66, damage: 0.8, size: 1.12, tint: '#8fc47a' },
      c: { type: 'stag', name: 'Stag That Will Not Lie Down', hp: 0.66, damage: 0.8, size: 1.1, tint: '#d8ffd0' }, d: { type: 'archer', name: 'Unsealed Reader', hp: 0.62, damage: 0.72, size: 1, tint: '#ffffff' },
      chief: { type: 'skeleton', name: 'The Marginalist', hp: 13, damage: 1.9, size: 1.34, tint: '#d8c8ff', says: 'SEE NOTE.' },
    },
    lord: { type: 'librarian', level: 9 },
    packs: {
      a: [[-36, 71, 7], [-52, 78, 7], [38, 44, 7], [-3, 56, 7], [24, 30, 7], [-22, 28, 7]], b: [[-50, -2, 8], [-66, -8, 8], [-84, -6, 8], [-92, -14, 8], [-30, -86, 9], [-56, -92, 9]],
      c: [[74, 44, 7], [86, 36, 7], [90, 48, 7], [60, 40, 7], [56, 20, 7]], d: [[52, -6, 8], [72, -12, 8], [8, -72, 8], [-14, -84, 8], [40, -84, 9], [66, -90, 9]],
    },
    chief: [92, -93, 9], slain: { first: 'Page-Eaters chased off', second: 'Standing Stags laid to rest', chief: 'The Marginalist erased', lord: 'The Librarian Who Stayed relieved' },
    finds: {
      one: ['The lending ledger', 11.6, 6.5, 'page', 'The lending ledger', 'Read the last entry', 'Forty thousand names in forty thousand hands. The last line is very neat. "One page. Borrower: did not give a name. Returned: not yet, but it has asked very politely for another evening." Under that somebody has added a tick for every evening since. There are more than a million ticks.'],
      two: ['The stag that lay down', 95.4, 41.6, 'ribbon', 'A stag, asleep', 'Sit beside the stag', 'One of them is lying in the grass after all. There is a strip of paper tied round its neck with a library ribbon, and on it, in the same neat hand: "You may rest. I will stand for you." It breathes out when you read it.'],
      three: ['The sentinels\' orders', -90, -10, 'stone', 'Orders cut in stone', 'Read the orders', '"Stand until the reading is finished." And below, in smaller letters, scratched with the point of a sword: "We can hear her. We have heard the line eleven hundred thousand times. We should like to know how it ends. We have lain down, to listen better."'],
      four: ['A note in the margin', 96, -94.6, 'page', 'A note in the thorns', 'Read the note', 'Every leaf of the hedge has writing on it. It is one sentence, corrected over and over. "When they asked us to choose, we said NO." The NO is crossed out. "We said YES." Crossed out. "We said nothing." Crossed out, twice. Then, very small: "I was there. We said: not yet."'],
      five: ['The page', 0, -122, 'page', 'The missing page', 'Look at the page', 'It is lying on the top step, open, facing down into the dark, with a small stone on each corner. She has turned it round so that somebody below can see it. The last line is not finished. It says: "and when they asked us to choose, we said not yet; and one of them, who was tired, said that it would wait, and would we read to it until then."'],
    },
    quests: [
      { name: 'Overdue', offer: 'I have had a letter from the White Archive. It is a reminder. It says that Hollowmere has a book on loan, that it is three hundred years late, and that they would rather have somebody strong than the money. They have a post up in the Rootward Reach. The waystone knows the way, now that you have been about a bit. Do be careful. Librarians are not like other people. They remember.', summary: 'Travel to the Rootward Reach from any waystone, and speak to Perpetua Lyle at Halfway Shelf.', progress: 'Any waystone will do. Open the map while you stand at one, and choose the Reach.', complete: 'Oh, the book was only to get you here. Nobody comes if one writes "help". Sit down, not on that, that is the ninth century. A page has been cut out of our oldest history, and ever since then nothing in these woods has known how to finish. Come. I shall show you what I mean.' },
      { name: 'One Rule', offer: 'Page-eaters. They come up to the Lending Tree in packs now, and they only eat endings. Chase them off, would you, and then look at the lending ledger for me. It is on the stump behind the tree. I have not looked at it myself, because I am fairly sure that I should not like it.', summary: 'Chase off Page-Eaters on the southern terraces, and read the last entry in the ledger at the Lending Tree. Then return to Perpetua.', progress: 'North along the lamps. You cannot miss the tree. People have tried.', complete: 'Borrowed. Not stolen. It has been borrowed, by somebody who asks every evening if it might keep it a little longer. ...I have worked in libraries for forty years, and I think that is the saddest thing I ever heard. Who is lending it out?' },
      { name: 'Not Even to Sleep', offer: 'There is a glade in the east where the stags have stopped lying down. They stand until they die, and then they go on standing. The sentinels in the west have done the opposite. I believe that it is the same trouble, seen from two sides. Give the stags some peace, and find out what the sentinels were told.', summary: 'Lay the Standing Stags to rest in the eastern glade, find the one that sleeps, and read the sentinels\' orders in the west. Then return to Perpetua.', progress: 'East for the stags, and mind the antlers. West for the sentinels, and mind your feet.', complete: '"I will stand for you." So she takes it on herself, one creature at a time. That is Sabeth\'s hand. She was the last librarian, when the cities emptied. Everybody else left. The books say she missed the cart. Nobody misses a cart for three thousand years.' },
      { name: 'See Note', offer: 'Before I send you up to the steps, there is somebody in the thorns to the north-east. He was Sabeth\'s assistant. He could not bear a sentence without an end, so he has been writing endings, and he writes them on whoever passes. Stop him, please. And bring me the version that he crossed out last. He was always at his most honest in the small letters.', summary: 'Cross the root bridge, stop the Marginalist in the Thorned Margin, and read his last note. Then return to Perpetua.', progress: 'Over the bridge, then east along the hedge. If he says "see note", do not see it. Duck.', complete: '"Not yet." That is what the elves said, when the gods asked them to choose a side. Not no, and not yes. We have been ashamed of it for three thousand years, and cut it out of every copy. And all the time it was simply true.' },
      { name: 'The Librarian Who Stayed', offer: 'She is on the steps of the Archive Below. She reads to it. Whatever is down there, it is quiet as long as somebody reads, and she has one page, and no more, and she has not slept since. She will not thank you. She thinks that if she stops, it will come up and ask for the rest. Go and relieve her. That is the word we use, when a watch is over.', summary: 'Relieve the Librarian Who Stayed at the Archive Steps, in the far north of the Reach, and look at the page. Then return to Perpetua.', progress: 'All the way north, past the bridge. Listen for the reading, and do not finish the sentence for her.', complete: 'It said that it would wait. One of the gods, or whatever they are, sat down on the far side of that stair and asked to be read to until we had made up our minds. And it has kept its word, all this time, like a child who has been told five more minutes. ...Well. I have a page, and a chair, and I am only at the letter C. What do we do with it?' },
    ],
    choice: { ask: 'What becomes of the page?', options: [
      { label: 'Let the reading go on', after: 'They take it in turns. Perpetua does Mondays. Hob comes up from the kilns and reads about soup, because he says that nobody ever finishes a war. On the ninth evening somebody down there laughs. It is a very old laugh, and out of practice. In the glade every stag lies down at once.' },
      { label: 'Finish the sentence', after: 'You kneel, and write one word at the end of the line, and turn the page round. For a long time there is nothing. Then footsteps, going down, not in a hurry. In the morning there is a small white stone on the top step, warm, with a ticket tied to it. RETURNED WITH THANKS. Nobody has ever asked you what you wrote.' }] },
    gifts: ['sentinels_mantle', 'marginal_gloves', 'borrowed_page'],
    memories: [
      { id: 'reach_cart', x: -6.4, z: 112.4, part: 'hub', title: 'The Last Cart', text: '"Sabeth! We are going!" The cart is so full of books that the children have to walk. She stands on the steps with one hand on the door. "I have only one more to put back," she calls. She waits until they are round the bend. Then she sits down, and opens it.' },
      { id: 'reach_asked', x: -87, z: -91, part: 'e', title: 'Asking the Trees', text: 'Nine elves stand in a clearing with their hats off. "We should like to live here," says the eldest, to an oak. They wait. It gets dark. Someone brings soup. On the fourth day a single leaf comes down, and lands in the soup. "I believe," says the eldest, "that that was a yes."' },
    ],
    chests: [['A Reader\'s Trunk', 101.5, -88, 3.6, 60, [['health_potion', 3], ['mana_potion', 3]]], ['Box of Returned Umbrellas', 94.5, -7, 0.4, 40, [['returned_boots', 1]]], ['Charcoal Burner\'s Savings', -86, 85.5, 2, 35, [['health_potion', 3]]]],
  },
  marches: {
    land: 'The Carrow Marches', line: 'Three houses, one bloodline, and eleven versions of it.', level: 8, foesFrom: 9, foesTo: 11, sender: 'dobrava', host: 'lucan',
    places: {
      hub: ['Vesk Landing', 0, 104, 22, 'Every window is lit, and in every window somebody is pretending not to look.'],
      a: ['The Sunken Churchyard', -86, 66, 17, 'The dead were moved to higher ground. The dead moved back.'],
      b: ['The Cooks\' Guild', 86, 58, 18, 'The only honest house in the Marches. They tell you what is in it.'],
      c: ['House Vesk', -92, -24, 19, 'Second in rank. They mention it.'],
      d: ['The House That Said No', 92, -28, 19, 'It burned for a month. Nobody came to put it out, but everybody sent flowers.'],
      e: ['The Tied Boat', -84, -86, 13, 'It is not going anywhere. That is rather the point of it.'],
      f: ['The Heir\'s Toll', 88, -90, 17, 'A fence across the road, and a very old name on it.'],
      g: ['The Causeway Cross', 0, -30, 13, 'Four roads meet here. Three of them lead to dinner.'],
      lord: ['House Carrow', 0, -112, 24, 'The table is laid for three. He has been waiting to sit down for four hundred years.'],
    },
    people: [
      p('lucan', 'Lucan Vesk', 'Second Son of the Second House', [0, 99.4, 0], { robe: '#2f2440', trim: '#d8b25a', hair: '#d8d4e0', skin: '#e0dae8', kind: 'elder', staff: true, race: 'upir' }, 'You were expected. Not by me. I was hoping for you.', 'One is born into the family, and spends the next four centuries at dinner with it.', 'Do not eat anything at Carrow. Do not be eaten, either. People remember the first and forget the second.'),
      shop(p('ferenc', 'Ferenc', 'Bottles, With Receipts', [7.8, 96.3, -0.8], { robe: '#3a2f40', trim: '#a8323c', hair: '#2a2028', skin: '#c9c4d8', kind: 'keeper', race: 'upir' }, 'It is all paid for. I can show you by whom.', 'We do sell garlic. It is for the soup. Honestly, who starts these things?')),
      p('ilona', 'Ilona Rusk', 'Causeway Watch', [3.8, 86.6, 2.9], { robe: '#4a4458', trim: '#9aa3b2', hair: '#7a2a2a', skin: '#b3b9cc', kind: 'guard', female: true, race: 'upir' }, 'Stay on the stones. The water has opinions.', 'The thralls used to be villagers. They still say good evening. That is the worst of it.', 'The hounds have pedigrees. The bailiffs have paperwork. I have a spear, and a bad knee.'),
      p('marta', 'Marta Nine-Spoons', 'Mistress of the Cooks\' Guild', [84, 61.5, 0.4], { robe: '#e8dcc8', trim: '#8a3a3a', hair: '#a8683a', skin: '#dca47c', kind: 'keeper', female: true }, 'Sit. Eat. Then talk. In that order, or I do not listen.', 'My great-great-aunt cooked for all three houses. She said that there is no such thing as a cursed family. There are only people whom nobody dares to tell that the soup is cold.', 'Dobrava, down in Hollowmere, is my cousin. She burns the onions on purpose. It is a signature.'),
      p('pim', 'Pim', 'Ferryman, Retired', [-81, -84.6, 2.6], { robe: '#4a5a5e', trim: '#8a8078', hair: '#c8c4bc', skin: '#c8a084', kind: 'villager' }, 'I am not rowing you anywhere. I only like to sit by it.', 'Forty years I took people across. Nobody ever asked if I wanted to go somewhere.'),
    ],
    foes: {
      a: { type: 'wolf', name: 'Pedigree Hound', hp: 0.6, damage: 0.74, size: 1.16, tint: '#8a6a78' }, b: { type: 'bandit', name: 'Polite Thrall', hp: 0.62, damage: 0.76, size: 1.02, tint: '#ffffff' },
      c: { type: 'skeleton', name: 'Bailiff of Carrow', hp: 0.62, damage: 0.76, size: 1.08, tint: '#ffffff' }, d: { type: 'archer', name: 'Graveborn Lamplighter', hp: 0.6, damage: 0.66, size: 1, tint: '#ffffff' },
      chief: { type: 'bandit', name: 'The Heir Nobody Invited', hp: 15, damage: 1.9, size: 1.2, tint: '#ffffff', says: 'I have a letter. It proves everything. Hold still and I will READ it to you.' },
    },
    lord: { type: 'carrow', level: 11 },
    packs: {
      a: [[-34, 60, 9], [-56, 62, 9], [-46, -14, 10], [-70, -22, 10], [2, 6, 9], [30, -70, 10]], b: [[34, 50, 9], [54, 54, 9], [10, 32, 9], [-22, -44, 9], [-50, -70, 10], [3, -46, 10]],
      c: [[-84, -20, 10], [-86, -30, 10], [46, -12, 10], [66, -20, 10], [84, -30, 10], [88, -20, 10]], d: [[-82, 62, 9], [-90, 72, 9], [-2, -72, 10], [58, -80, 10], [78, -86, 10]],
    },
    chief: [87, -90, 11], slain: { first: 'Pedigree Hounds sent home', second: 'Bailiffs of Carrow turned away', chief: 'The Heir Nobody Invited sent off', lord: 'Old Carrow shown the door' },
    finds: {
      one: ['The churchyard register', -88.5, 66.5, 'page', 'The register of burials', 'Read the register', 'Three columns, one for each house. The Carrows have no entries. Neither do the Vesks. The third column is very long. It is headed "Family of Harrowgate, who declined", and against every name is written the same cause: "Old age."'],
      two: ['The kitchen book', 88.8, 59.8, 'page', 'The kitchen book', 'Read the kitchen book', 'Between a recipe for dumplings and a stain there is a page in a shaking hand. "Served at the signing. I stood by the wall and heard it. They asked never to be hungry again. The guest at the end of the table said: I can do that. But I must warn you that I am not able to make you full. And they laughed, and said it was the same thing."'],
      three: ['The third chair', 92, -27, 'candle', 'A chair in the ashes', 'Look at the chair', 'Everything burned but the chair. There is a card on the seat, with a black edge. "To our cousins of Harrowgate, who would not sign: we are so sorry about your house. Your place at table will always be laid. We do hope that you will be hungry soon." There is dust on the seat, and a small dry flower that somebody has changed this week.'],
      four: ['The heir\'s letter', 91.6, -92.4, 'satchel', 'The heir\'s letter', 'Read the letter', 'It does prove everything. He is the last of Harrowgate, by a side door. But there is a second sheet which he has not shown to anybody. "My boy. They will offer you the chair. We were the only ones who ever got up from that table. Please do not sit down for the sake of a cushion. Your loving Grandmother, aged 91, and full."'],
      five: ['The menu', 0, -121, 'candle', 'The menu', 'Read the menu', 'A card in a silver stand, with four hundred years of wax on it. One course only. "Whoever comes." On the back, very faint, in his own hand, over and over like a boy kept in after school: "I am not hungry. I am not hungry. I am not hungry."'],
    },
    quests: [
      { name: 'A Dinner Invitation', offer: 'My cousin cooks up in the Marches. She has sent me her good spoon. She would not send that spoon unless the house was on fire. And with it an invitation, gold edge, to a dinner at House Carrow, with nobody\'s name on it. They always have three chairs up there, and only two families. You are strong enough now. Go and see who is meant to sit in the third. And eat before you go.', summary: 'Travel to the Carrow Marches from any waystone, and speak to Lucan Vesk at Vesk Landing.', progress: 'Any waystone, and then the Marches. Take the spoon. Marta will want it back.', complete: 'Ah. They have sent the invitation to everybody, then. He does that when he is getting desperate. You will want to know the family history. There are eleven versions. I shall spare you the ones with a horse in them.' },
      { name: 'Those Who Declined', offer: 'We were three houses, when the pact was signed. Carrow signed, and Vesk signed, and Harrowgate did not. I was always told that they came to a bad end. I have begun to notice who tells me that. There is a churchyard to the west, half under water. The hounds have been let out on it, which is interesting. One does not guard a thing that does not matter.', summary: 'Send home the Pedigree Hounds along the western causeway, and read the register in the Sunken Churchyard. Then return to Lucan.', progress: 'West, at the first bend. If a hound bows to you, it is about to jump.', complete: '"Old age." All of them. ...I am four hundred and six. I have not been full since the spring that I was twenty-two. And they got old, and had grandchildren, and died in bed. Excuse me. I believe that I have something in my eye. It will be envy.' },
      { name: 'What the Cook Heard', offer: 'The gods never put their names to anything if they could help it. But there are always servants in the room, and nobody ever counts them. Go to the Cooks\' Guild, in the east, and ask for the kitchen book. And then look at Harrowgate itself. Carrow keeps bailiffs there, to guard a heap of ashes. You will have to be firm with them.', summary: 'Read the kitchen book at the Cooks\' Guild, turn away the Bailiffs of Carrow, and find what is left in the House That Said No. Then return to Lucan.', progress: 'The guild is east at the second bend. The ashes are further north, on the same side.', complete: '"I am not able to make you full." It warned them. Whatever it was that sat at the end of our table, it was honest, and we laughed at it. All my life I have thought that we were cheated. I think that I liked it better that way.' },
      { name: 'The Heir', offer: 'There is a boy in the north-east who says that he is the last Harrowgate. He has put a fence across the road and he is charging people for it, which I admit is a family trait. If he sits down in that chair, then the third house has signed after all, and there is nobody left who ever said no. Take the letter off him. Leave him his pride, if you can find it.', summary: 'Send off the Heir Nobody Invited at his toll in the north-east, and read his letter. Then return to Lucan.', progress: 'North, and then right, past the causeway cross. He has a flag. He made it himself.', complete: 'Aged ninety-one, and full. May I keep this? ...Thank you. He ran south, you say, with half a fence on his foot. Good. Let somebody in this family run in the right direction for once.' },
      { name: 'The Third Seat', offer: 'Then it is only grandfather. Tonight he is hungry, properly hungry, and when that happens the lamps go out one by one from here to the river. He was a kind man. He signed so that nobody on his land would ever starve again. Go up to the house. Do not sit. Do not be polite. When he has been beaten he is himself for an hour or so, and I should like to have that hour.', summary: 'Show Old Carrow the door at House Carrow, in the far north of the Marches, and read the menu. Then return to Lucan.', progress: 'Straight up the causeway, to the house with too many windows.', complete: 'We talked. Only for an hour. He asked me if I was eating properly. ...He said that it is still at the end of the table, most nights. The guest. It does not say anything. It looks as though it wished somebody would ask it to leave. Four hundred years, and nobody has liked to be rude. So there is a third chair, and it is empty, and I have to tell them something.' },
    ],
    choice: { ask: 'Who sits in the third seat?', options: [
      { label: 'The cooks', after: 'Marta sits down in it with her sleeves rolled up, looks along four hundred years of silver, and says that the soup is cold. There is a terrible silence. Then Old Carrow puts down his spoon. "Yes," he says. "It has been cold for some time." It is the first true thing that anybody has said at that table, and the guest at the far end laughs out loud.' },
      { label: 'Nobody', after: 'You carry it out to the causeway yourself, and set it down facing the water. In the morning Pim is sitting on it, with his boots off. The guest at the end of the table is gone. It has folded its napkin. Lucan says that he is still hungry, but that it has begun to feel more like hunger, and less like manners.' }] },
    gifts: ['harrowgate_girdle', 'heirs_hood', 'third_ring'],
    memories: [
      { id: 'marches_sign', x: 3.6, z: -121.5, part: 'lord', title: 'The Signing', text: 'Rain, and a good fire. Three chairs, and a fourth at the end that nobody remembers bringing in. "My people ate grass this winter," says a young man with ink on his fingers. "I do not care what it costs." He signs. The guest looks at the name for a long time, as if it were hoping to have misread it.' },
      { id: 'marches_flowers', x: 85.5, z: -22, part: 'd', title: 'Flowers for a Fire', text: 'The house is still smoking. An old woman sits on the lawn in her nightdress with a cup of tea, and all her grandchildren are round her. "They have sent lilies," says one. "Put them in water," she says. "It is not the lilies\' fault." Then she looks at the ruin, and starts to laugh, and asks who is hungry. Everybody is. There are eggs.' },
    ],
    chests: [['Vesk Christening Box', -99, -14.5, 1.6, 80, [['health_potion', 3], ['mana_potion', 3]]], ['The Good Silver', 98.5, -42, 5.4, 70, [['causeway_boots', 1]]], ['Grave Goods, Unclaimed', -84.5, 75.5, 0.2, 55, [['health_potion', 3]]]],
  },
  run: {
    land: 'The Winter Run', line: 'Nobody conquered it. A few tried, and are now place names.', level: 10, foesFrom: 11, foesTo: 12, sender: 'guard1', host: 'asta',
    places: {
      hub: ['Nine Fires', 0, 104, 22, 'There are eight, and one that they are careful not to light.'],
      a: ['The Three Springs', -88, 60, 20, 'The snow stops here to take its boots off.'],
      b: ['The Frozen Mere', 92, 52, 27, 'Two ships came up it in a warm year. It was not a long year.'],
      c: ['The Standing Bones', -92, -9, 19, 'Somebody set these up on end, and somebody had to be very tall.'],
      d: ['The Unleashed Camp', 95, -13, 18, 'They ran so far from the pack that they forgot what they were running from.'],
      e: ['The Last Fire', -88, -95, 15, 'Six bedrolls, and one man awake.'],
      f: ['The Tracks Going Back', 88, -93, 14, 'Everything else on the Run goes north. One pair of boots did not.'],
      g: ['The Den', 0, -54, 24, 'You have been walking up its back for some time.'],
      lord: ['The Horizon', 0, -116, 24, 'It was further away a moment ago.'],
    },
    people: [
      p('asta', 'Old Asta', 'She Who Counts', [0, 99, 0], { robe: '#4a4450', trim: '#c8d8e8', hair: '#f0f4f8', skin: '#a8a4a8', kind: 'elder', female: true, staff: true, race: 'vargr' }, 'Shh. ...Seven. Go on, you can talk now, until the next one.', 'My grandmother counted, and hers. When it gets to nine we shall know what we have been counting.', 'Stand by the fires, not between them. Between them is where it looks.'),
      shop(p('oskar', 'Oskar Tarn', 'Trader, Snowed In', [6, 93.6, -0.6], { robe: '#6a4a34', trim: '#e0c078', hair: '#a8683a', skin: '#e8b898', kind: 'keeper' }, 'I came for one night. That was in autumn. I shall not say which.', 'The red ones have frozen a little. You can suck them.')),
      p('bjorn', 'Bjorn Broad', 'Fire Watch', [-4.4, 91, 2.8], { robe: '#4a5a6e', trim: '#9ab8d0', hair: '#5a4a40', skin: '#8f8a86', kind: 'guard', race: 'vargr' }, 'Walk in the prints if you like. Everybody does. It is easier than the snow, and it lets you feel small.', 'Elk, mad with frost. The Unleashed, mad with everything else. And the things that follow the tracks, which are not mad at all.'),
      p('runa', 'Runa', 'Taking the Waters', [-81.5, 56.4, -1.2], { robe: '#5a7a8a', trim: '#d8e8f0', hair: '#d8a45a', skin: '#c8a894', kind: 'villager', female: true, race: 'vargr' }, 'Boots off. That is the only law up here.', 'It walks past, you know. Every few nights. It is very careful of the springs. It steps over.', 'My feet have been cold since I was born, and now they are not. I am thinking of staying for ever.'),
      p('halvard', 'Halvard', 'Warden, Not Relieved', [-85.4, -93.4, 0.8], { robe: '#3a4a40', trim: '#a88a54', hair: '#b8b4ac', skin: '#c8a084', kind: 'guard' }, 'Password? ...No, I have forgotten it as well. Sit down.', 'Six of us came up here to stop it. Five went out one night to have a better look. They are still on duty. They would not hear of anything else.', 'I have watched it for thirty years. I do not think it is coming for us. I think that it is on patrol.'),
    ],
    foes: {
      a: { type: 'stag', name: 'Frost-Mad Elk', hp: 0.6, damage: 0.7, size: 1.35, tint: '#c8e4ff' }, b: { type: 'bandit', name: 'The Long Unleashed', hp: 0.58, damage: 0.7, size: 1.12, tint: '#ffffff' },
      c: { type: 'wolf', name: 'Follower of the Tracks', hp: 0.58, damage: 0.68, size: 1.3, tint: '#5a78b8' }, d: { type: 'skeleton', name: 'Warden Still on Duty', hp: 0.6, damage: 0.7, size: 1.08, tint: '#ffffff' },
      chief: { type: 'bandit', name: 'Hrolf Who Runs in Front', hp: 17, damage: 1.85, size: 1.34, tint: '#ffffff', says: 'It is behind us. It is ALWAYS behind us. RUN!' },
    },
    lord: { type: 'shape', level: 12 },
    packs: {
      a: [[-30, 48, 11], [-52, 54, 11], [30, 60, 11], [52, 58, 11], [-20, 8, 11], [27, -30, 11]], b: [[48, 0, 11], [66, -6, 11], [84, -8, 12], [88, -20, 12], [100, -12, 12]],
      c: [[4, 24, 11], [-4, -8, 11], [2, -36, 12], [-4, -64, 12], [26, -84, 12], [56, -86, 12]], d: [[-56, 0, 11], [-76, -4, 11], [-88, -4, 11], [-34, -86, 12], [-60, -90, 12]],
    },
    chief: [90, -14, 12], slain: { first: 'Frost-Mad Elk brought down', second: 'Wardens Still on Duty relieved', chief: 'Hrolf Who Runs in Front stopped', lord: 'The Shape on the Horizon turned aside' },
    finds: {
      one: ['The frozen log', 90, 53, 'page', 'A ship\'s log, in the ice', 'Read the log', 'It lies open under a hand\'s breadth of clear ice. "Day 40. Thaw holds. Day 41. Saw it. It is as high as the mast. It walked round us once and went on. Day 42. It came past again at the same hour. Day 43. Same hour. The mate says it is hunting. I was a night watchman for nine years. That is not hunting. That is rounds."'],
      two: ['The mark on the bones', -92, -11.6, 'stone', 'A mark on the tallest bone', 'Look at the mark', 'Lines, cut in rows of eight, thousands of them, up to a height that no ladder reaches. Next to every row there is an empty space for one more. The oldest are worn quite smooth. Down here at the height of your own hand somebody has cut one more row, small and shaky, and signed it: Asta, aged six.'],
      three: ['The heart of the Den', 1.6, -56.5, 'ribbon', 'The middle of the Den', 'Stand still and listen', 'You have been standing in its ribs. It did not die in a fight. It lay down across the pass with its back to the south, like a dog across a door, and it stayed. Under the snow, very slowly, about once in every breath of yours, the ground goes: seven. It is not in the ground. It is in you. You were counting too.'],
      four: ['The boots that went back', 86, -95, 'stone', 'One pair of boots', 'Follow them with your eyes', 'A small foot, a mortal one, with a nail missing in the left heel. They come out of the north, from the place where nobody lives, and go south past the Den and on towards Vael. They are four hundred years old and the snow has never filled them. Beside them, for the first hundred steps, go the great prints: slow, and close, and very careful. It walked her home.'],
      five: ['The ninth stone', 4, -126, 'stone', 'The ninth stone', 'Put your hand on the stone', 'Eight stones stand round this place, and one lies flat. There is room for a name on it, and somebody has tried to cut one, and stopped, and tried again. It has never got past the first letter. All around it the snow is worn away in a ring, by something that comes here at the end of every round, and stands a while, and goes on.'],
    },
    quests: [
      { name: 'Seven', offer: 'You will think that I have had a drop. I was on the north wall last night, and I heard howling, a very long way off. One. Then nothing, and then another one. I counted seven, and after that every dog in the village got up and faced north. My mother was from the Run. She used to say that they count up there, and that nobody should be about when they get to nine. I cannot leave the gate. You can. Take a scarf.', summary: 'Travel to the Winter Run from any waystone, and speak to Old Asta at Nine Fires.', progress: 'Any waystone, then the Run. It is the cold one. You will know.', complete: 'Seven, yes. You heard it as far as that? Hm. When I was a girl it was four. Something walks round the top of the world, child, and every time that it comes past my people howl once, so that it knows we are here. And every few years it needs one more.' },
      { name: 'Rounds', offer: 'I count it. I have never dared to ask what it is. You have a different sort of face; you look as if you ask. There are ships in the ice on the Mere, in the east. Those people saw it closer than we ever did, and they were the kind who write things down. The elk are bad this year. Bring down a few, for their own sake.', summary: 'Bring down Frost-Mad Elk on the plain, and read the log in the ice of the Frozen Mere. Then return to Asta.', progress: 'East for the Mere. Walk flat. If the ice sings, sing back.', complete: 'Rounds. ...A watchman. All these years I told the little ones that it was the winter, coming to see who had been bad. I shall have to apologise. To them, and I suppose to it.' },
      { name: 'Aged Six', offer: 'If it is a watchman, then somebody posted it. The old bones in the west are older than the pack. I went there once, when I was very small, and did something that I should not have. And there are Wardens on that road who came to kill it, and died, and have not been told. Tell them. Then go into the Den, and stand in the middle, and do nothing at all. That is harder than it sounds.', summary: 'Relieve the Wardens Still on Duty, look at the Standing Bones in the west, and listen in the middle of the Den. Then return to Asta.', progress: 'The Bones are west. The Den is north, on the Long Track. You will not see that it is a den until you are inside.', complete: 'You found my row. I was so proud of it, and then I could not sleep for a week. ...Across the pass, with its back to us. Then the First Beast was not keeping us in, and it was not keeping us out. It was keeping something else off our backs. And when it died, there was still a watch to be kept, so somebody else took the next one.' },
      { name: 'Who Runs in Front', offer: 'My son\'s son is out there. Hrolf. He heard the eighth howl two winters ago, before anybody else did, and he took off his collar and ran, and thirty went with him. They have been running round the Run in front of it ever since. They think that they are being chased. Stop him. He will not thank you till he has slept. Then go and look at the tracks in the north-east, the ones that go the wrong way.', summary: 'Stop Hrolf in the Unleashed Camp in the east, and follow the tracks that go back, in the north-east. Then return to Asta.', progress: 'East, past the fork. He is the big one. He was always the big one, and he was afraid of geese.', complete: 'He is asleep by the third fire, with his feet in my lap. ...A mortal woman, coming out of the north, and it walked her home. So it lets people out. In four hundred years it has only ever turned back what was going the other way. Do you see? It is not guarding us from the north. It is guarding a door, and she had been through it.' },
      { name: 'Turned Aside', offer: 'Eight, last night. The next one is nine, and it is tired, child. You can hear it in the steps. It has begun to wander off its round. It came as near as the Den. If it ever comes down here, it will not mean any harm, and there will be nothing left of us. You cannot kill it. I should never forgive you. But it can be turned. Stand in front of it, and be so much trouble that it goes back to work.', summary: 'Turn aside the Shape on the Horizon, in the far north of the Run, and look at the ninth stone. Then return to Asta.', progress: 'Follow the Long Track until there is no more of it. Watch the feet. It does not look down.', complete: 'It has gone back to its round. I heard it go by an hour ago, as even as a clock. ...Nine stones, and the ninth has no name. Nine of them went to shut something, long ago, and eight are written down. And this great patient thing comes past every night and tries to remember the last one, so that it can stand down. So then. Do we howl nine?' },
    ],
    choice: { ask: 'Does the pack howl the ninth?', options: [
      { label: 'Howl nine', after: 'They light the ninth fire. Then all of them together, the old and the small, and Hrolf, who starts too early. It goes out over the snow, and a long way off the steps stop. Everybody waits. And then, from the top of the world, so deep that it shakes the snow from the tents, something answers. It is not a howl. It is somebody saying: here.' },
      { label: 'Keep it at eight', after: '"No," says Asta. "Not until we know the name. One should not tell a watchman that he may go home and then be wrong." So they howl eight, and leave the space, and she cuts a new row in the bone with you holding the ladder. The steps go by, slow and even. She says that it slowed down a little, outside the tents. She says that it was only to be polite.' }] },
    gifts: ['long_track_boots', 'unleashed_collar', 'ninth_howl'],
    memories: [
      { id: 'run_child', x: -99.5, z: -8, part: 'c', title: 'Aged Six', text: 'A very small girl with a very large knife is standing on tiptoe. Scratch, scratch. Behind her the light goes, as if a hill had walked in front of the moon. She turns round. She looks up, and up. "I am only helping," she says. After a while something bends down and breathes out, and all her hair stands on end, and it is warm.' },
      { id: 'run_ship', x: 101, z: 52.5, part: 'b', title: 'A Warm Year', text: '"Ice by the end of the week," says the mate. "Then we had better have the fiddle out tonight," says the captain. They dance on deck in their coats. Far off on the shore somebody else has stopped to listen. It is as high as the mast. It is keeping time with one foot, and every lamp on the ship is swinging.' },
    ],
    chests: [['Captain\'s Sea Chest', 86, 61.5, 2.2, 90, [['health_potion', 4], ['mana_potion', 4]]], ['The Pack\'s Share', 103.5, -11.5, 4.6, 80, [['wardens_greaves', 1]]], ['Halvard\'s Spare Socks', -92, -101, 0.6, 60, [['health_potion', 4]]]],
  },
};

const cap = (s: string) => s.replace(/^the /, 'The ');
const at = <T extends { x: number }>(id: FarId, o: T): T => ({ ...o, x: homeX(id) + o.x });
const PARTS: Part[] = ['hub', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'lord'];
export const FAR_KINDS: FarKind[] = ['a', 'b', 'c', 'd', 'chief'];
/** Places to find in the far lands, in world coordinates. */
export const farPlaces = (id: FarId): PlaceDef[] => PARTS.map((k) => { const [name, x, z, r, line] = FAR[id].places[k]; return { id: `${id}_${k}` as FarPlaceId, name: cap(name), x: homeX(id) + x, z, r, line }; });
export const FAR_PLACE_LIST: PlaceDef[] = FAR_IDS.flatMap(farPlaces);
export const FAR_NPCS: NpcDef[] = FAR_IDS.flatMap((id) => FAR[id].people.map(({ at: [x, z, facing], ...o }): NpcDef => ({ ...o, x: homeX(id) + x, z, facing })));
export const FAR_LOCALS = Object.fromEntries(FAR_IDS.flatMap((id) => FAR_KINDS.map((k) => [`${id}_${k}`, { ...FAR[id].foes[k], race: id, xp: k === 'chief' ? 5 : 1 }]))) as Record<FarLocalId, LocalDef>;
const KEYS: SpotKey[] = ['one', 'two', 'three', 'four', 'five'];
export const FAR_SPOTS = Object.fromEntries(FAR_IDS.flatMap((id) => KEYS.map((k): [string, SpotDef] => { const [, x, z, look, name, act, text] = FAR[id].finds[k]; return [`far_${id}_${k}`, { x: homeX(id) + x, z, look, name, act, text }]; }))) as Record<FarSpotId, SpotDef>;
export const FAR_MEMORIES: MemoryDef[] = FAR_IDS.flatMap((id) => FAR[id].memories.map(({ part, ...m }): MemoryDef => at(id, { ...m, place: `${id}_${part}` as FarPlaceId })));
export const FAR_CHEST_LIST = FAR_IDS.flatMap((id) => FAR[id].chests.map(([name, x, z, rot, gold, items], i) => ({ id: `${id}_${i}`, name, x: homeX(id) + x, z, rot, gold, items: everyClass(items) as Record<ClassId, [string, number][]> })));
/** Everybody who fights in a far land. They are only there while a player is. */
export function farSpawns(id: FarId): HomeSpawn[] {
  const l = FAR[id], ox = homeX(id), den = HOMELANDS[id].den;
  return [...(['a', 'b', 'c', 'd'] as const).flatMap((k) => l.packs[k].map(([x, z, level]): HomeSpawn => ({ type: l.foes[k].type, x: ox + x, z, level, patrol: 4, local: `${id}_${k}` }))),
    { type: l.foes.chief.type, x: ox + l.chief[0], z: l.chief[1], level: l.chief[2], patrol: 2, local: `${id}_chief` }, { type: l.lord.type, x: ox + den.x, z: den.z, level: l.lord.level, patrol: 0 }];
}

const story = (id: FarId, index: number): [FarQuestId, QuestDef][] => {
  const l = FAR[id], ox = homeX(id), q = (n: Five) => `far_${id}_${n}` as FarQuestId, host = l.people.find((v) => v.id === l.host)!, hub: Marker = { x: ox + host.at[0], z: host.at[1], r: 4 };
  const near = (k: Part): Marker => { const [, x, z, r] = l.places[k]; return { x: ox + x, z, r }; }, find = (k: SpotKey) => ({ type: 'find' as const, label: l.finds[k][0], spots: [`far_${id}_${k}` as FarSpotId], count: 1, at: { x: ox + l.finds[k][1], z: l.finds[k][2], r: 8 } });
  const hunt = (k: Exclude<FarKind, 'chief'>, label: string, count: number, from = 0) => { const list = l.packs[k].slice(from, from + 3), x = list.reduce((n, v) => n + v[0], 0) / list.length, z = list.reduce((n, v) => n + v[1], 0) / list.length; return { type: 'kill' as const, enemy: l.foes[k].type, local: `${id}_${k}` as FarLocalId, label, count, at: { x: ox + x, z, r: 18 } }; };
  const kill = (enemy: EnemyType, label: string, k: Part, local?: FarLocalId) => ({ type: 'kill' as const, enemy, local, label, count: 1, at: near(k) });
  const make = (n: Five, giver: string, objectives: QuestDef['objectives'], rewards: Omit<QuestDef['rewards'], 'items'>, items: [string, number][], marker: Marker, more: Partial<QuestDef> = {}): [FarQuestId, QuestDef] => [q(n), { ...l.quests[n - 1], id: q(n), order: 20 + index + n / 10, chapter: 'far', giver, turnIn: l.host, level: l.level, requires: n > 1 ? [q((n - 1) as Five)] : undefined, objectives, rewards: { ...rewards, items: everyClass(items) }, marker, ...more }];
  const k = 1 + index * 0.35, pay = (xp: number, gold: number) => ({ xp: Math.round(xp * k), gold: Math.round(gold * k) });
  const second = id === 'reach' ? [hunt('c', l.slain.second, 4), find('two'), find('three')] : id === 'marches' ? [find('two'), hunt('c', l.slain.second, 4, 3), find('three')] : [hunt('d', l.slain.second, 4), find('two'), find('three')];
  return [
    make(1, l.sender, [{ type: 'visit', place: `${id}_hub`, label: `Travel to ${cap(l.land).replace(/^The /, 'the ')}`, count: 1, at: hub }], pay(120, 20), [['health_potion', 2]], hub),
    make(2, l.host, [hunt('a', l.slain.first, 4), find('one')], pay(260, 40), [[l.gifts[0], 1]], near('g')),
    make(3, l.host, second, pay(320, 50), [['health_potion', 3], ['mana_potion', 3]], near('b')),
    make(4, l.host, [kill(l.foes.chief.type, l.slain.chief, id === 'run' ? 'd' : 'f', `${id}_chief`), find('four')], pay(380, 70), [[l.gifts[1], 1]], near('f')),
    make(5, l.host, [kill(l.lord.type, l.slain.lord, 'lord'), find('five')], { ...pay(560, 120), points: 1 }, [[l.gifts[2], 1], ['health_potion', 3]], near('lord'), { choice: l.choice }),
  ];
};
export const FAR_QUESTS = Object.fromEntries(FAR_IDS.flatMap(story)) as Record<FarQuestId, QuestDef>;
/** The waystone of a far land. */
export const farStone = (id: FarId) => ({ x: homeX(id) + HOMELANDS[id].stone.x, z: HOMELANDS[id].stone.z });
