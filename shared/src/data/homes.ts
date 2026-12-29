import { HOME_RACES, homeOf, HOMELANDS, homeX, isFar, type LandId } from '../world/homeland';
import type { EnemyType } from './enemies';
import { FAR, FAR_LOCALS, FAR_NPCS, farPlaces, farSpawns, farStone, type FarLocalId } from './lands';
import type { NpcDef } from './npcs';
import { everyClass, type RaceId } from './progression';
import type { QuestDef } from './quests';
import type { SpotDef, SpotLook } from './spots';

/** An ordinary enemy as it looks and behaves in one homeland. `hp`, `damage` and `xp` multiply those of its kind. */
export interface LocalDef { type: EnemyType; race: LandId; name: string; hp: number; damage: number; xp: number; size: number; tint: string; /** The one with a name. It speaks when it sees you. */ says?: string }
export type LocalId = FarLocalId | `${RaceId}_${'a' | 'b' | 'chief'}`;
type Three = 1 | 2 | 3;
export type HomeQuestId = `home_${RaceId}_${Three}`;
export type HomeSpotId = `home_${RaceId}_${'west' | 'east' | 'den'}`;

type Look = NpcDef['look'];
interface Person { id: string; name: string; title: string; look: Look; greeting: string; idle: string[] }
type Told = Pick<QuestDef, 'name' | 'offer' | 'summary' | 'progress' | 'complete'>;
type Find = [label: string, look: SpotLook, name: string, act: string, text: string];
interface Home {
  /** The village, the land around it, and one line about them. */
  village: string; land: string; line: string; far: string; west: string; east: string; quiet: string; den: string;
  /** The elder, a trader, a guard, and somebody with an ordinary problem. */
  people: [Person, Person, Person, Person];
  foes: [a: Omit<LocalDef, 'race' | 'xp'>, b: Omit<LocalDef, 'race' | 'xp'>, chief: Omit<LocalDef, 'race' | 'xp'>];
  slain: [a: string, chief: string];
  quests: [Told, Told, Told]; finds: [west: Find, east: Find, den: Find];
}
const p = (id: string, name: string, title: string, look: Look, greeting: string, ...idle: string[]): Person => ({ id, name, title, look, greeting, idle });

export const HOMES: Record<RaceId, Home> = {
  human: {
    village: 'Wickfield', land: 'The Lantern Villages', line: 'Every window keeps a light for whoever is late.', far: 'The Wheat Road', west: 'The Thieves\' Fire', east: 'The Fallen Barn', quiet: 'The Late Pond', den: 'The Dark Field',
    people: [
      p('tilda', 'Gammer Tilda', 'Keeper of the Lamps', { robe: '#7a4a2c', trim: '#ffcf6a', hair: '#e4e0d8', skin: '#dca47c', kind: 'elder', female: true, staff: true }, 'You are up late. Good. Somebody has to be.', 'Forty windows, forty lamps. I count them the way other people count sheep.', 'If you are in a hurry, the waystone by the south road will take you to Hollowmere. Nobody ever is, from here.'),
      p('joss', 'Joss Penny', 'Oil and Sundries', { robe: '#4f6b4a', trim: '#e0c078', hair: '#8a4a22', skin: '#f0c8a4', kind: 'keeper' }, 'Lamp oil, wicks, and things for people who get bitten.', 'I sell to thieves too, if they queue.', 'A red bottle for blood, a blue one for whatever it is that you people run on.'),
      p('wat', 'Wat Hobb', 'Night Watch', { robe: '#4a5a6e', trim: '#c9a24d', hair: '#3a2417', skin: '#b97b52', kind: 'guard' }, 'All quiet. Except for the stealing.', 'They come for the lamps and leave the silver. I do not like a thief with principles.', 'Wolves on the east side, thieves on the west. I stand in the middle, so as to be fair.'),
      p('posy', 'Posy Farrow', 'Farmer', { robe: '#8a6a9a', trim: '#e9d9b0', hair: '#d9a94f', skin: '#dca47c', kind: 'villager', female: true }, 'Have you seen a goose? She answers to nothing.', 'The wheat is good this year. I keep waiting for the bad news.', 'My brother went to Hollowmere to find work. He writes that it is quiet. He has never once called a place quiet and liked it.'),
    ],
    foes: [{ type: 'bandit', name: 'Lamp Thief', hp: 0.72, damage: 0.62, size: 0.97, tint: '#d8d0c0' }, { type: 'wolf', name: 'Hedge Wolf', hp: 0.85, damage: 0.7, size: 0.94, tint: '#d8b48c' }, { type: 'bandit', name: 'Snuffer Cobb', hp: 3.4, damage: 0.95, size: 1.16, tint: '#ffd9a8', says: 'Put that light OUT!' }],
    slain: ['Lamp Thieves driven off', 'Snuffer Cobb stopped'],
    quests: [
      { name: 'A Light for the Late', offer: 'You have been restless since the harvest. Stretch your legs, hit something made of straw, and then come and see me by the well.', summary: 'Get used to moving and fighting, then speak to Gammer Tilda by the well in Wickfield.', progress: 'The straw men are by the south road, dear. They have never minded.', complete: 'There. You move like somebody who is going somewhere. I was afraid of that. Sit a moment, because it is the lamps that I want to talk to you about.' },
      { name: 'Eleven Dark Windows', offer: 'Eleven lamps gone in a week. Not the silver, not the bread. Only the lamps. We light them for whoever is late, you see, and now there are eleven places where nobody could find the door. The thieves have a fire out west. Something has been at the old barn in the east as well. Go and look at both, would you?', summary: 'Drive off Lamp Thieves along the Wheat Road. Search their fire in the west and the fallen barn in the east. Then return to Gammer Tilda.', progress: 'West along the wheat for the fire, and east past the fork for the barn. Mind the wolves. They were here first, and they mention it.', complete: 'They were burying them? Lit? ...No. That is not stealing. That is somebody who is frightened of what might follow a light home. I know that kind of fear, and I know who has it. Oh, Cobb. You silly man.' },
      { name: 'The Man Who Put Out Lamps', offer: 'Cobb was our lamplighter for thirty years. One night he lit the last lamp, out in the north field, and something came to it that was not anybody late. He has not let a light burn since. Go to the Dark Field and stop him. And look at that last lamp for me. I have always wondered.', summary: 'Stop Snuffer Cobb in the Dark Field, north along the Wheat Road, and look at the last lamp. Then return to Gammer Tilda.', progress: 'North, to the end of the wheat. You will know the place. It is the only field that the moon does not like.', complete: 'Nine wicks. My mother told me that the lamps were first lit for eight people who went away to a war, and that a ninth was lit by somebody who would not say why. So the old one still burns, and something came to look. ...You had better take that to Hollowmere. Elder Maren keeps lists, and hers has started to grow. Use the waystone, and we shall leave a light in the window. We always do.' },
    ],
    finds: [
      ['The fire in the west', 'lantern', 'Eleven little graves', 'Look at the graves', 'Eleven lamps, buried up to the glass in a neat row, and every one of them is still alight. Somebody has patted the earth down with his hands. Next to the last one he has scratched into the mud: "Sorry. It can see them."'],
      ['The fallen barn', 'page', 'A lamplighter\'s book', 'Read the book', 'Thirty years of small, careful ticks. The last entry has no tick. "North field. Lit it at dusk as always. Somebody came up to the light and stood there. I held up the lamp to see who was late. There was nobody in the coat."'],
      ['The last lamp', 'candle', 'The last lamp', 'Look at the lamp', 'An iron lamp, older than the village. It has nine wicks. Eight are cold and dusty, and look as if they had been waiting politely for a very long time. The ninth is burning. There is no oil in it.'],
    ],
  },
  elf: {
    village: 'Rootward Court', land: 'The Rootward Reach', line: 'The trees were asked first. Most of them said yes.', far: 'The Root Terraces', west: 'The Sentinel\'s Rest', east: 'The Reading Tree', quiet: 'The Listening Pool', den: 'The Closed Shelf',
    people: [
      p('ilvane', 'Ilvane of the Third Shelf', 'Speaker of the Court', { robe: '#3f6a52', trim: '#d8e0a8', hair: '#efe6c8', skin: '#f3dcc4', kind: 'elder', female: true, staff: true, race: 'elf' }, 'You are four minutes early. We shall say no more about it.', 'I have been meaning to answer a letter from Hollowmere. It came in my mother\'s time.', 'The waystone on the south steps leads to Hollowmere. One may leave at any time. One should merely have said so a season ago.'),
      p('sael', 'Sael', 'Bottler of Things', { robe: '#6a5a8a', trim: '#c9ccd6', hair: '#6f8f6a', skin: '#e2c3a2', kind: 'keeper', race: 'elf' }, 'Everything is labelled. Kindly put it back the same way round.', 'The red ones close a wound. The blue ones open a thought.', 'I had a customer in spring. It was very exciting.'),
      p('corin', 'Corin Halfleaf', 'Watcher of the Steps', { robe: '#4a5a34', trim: '#c9d49a', hair: '#5a2f1c', skin: '#c79a78', kind: 'guard', race: 'elf' }, 'The sentinels used to nod to me. Now they draw.', 'Page-eaters on the lower terraces. They have a taste for footnotes.', 'I am a hundred and forty. My aunt still calls me "the boy" in front of the soldiers.'),
      p('nim', 'Nim', 'Junior Reader', { robe: '#8fa86a', trim: '#f0e8c8', hair: '#d9a24a', skin: '#f3dcc4', kind: 'villager', female: true, race: 'elf' }, 'I have lent out a book. Please do not tell anyone.', 'It was only for ninety years, and he seemed so nice.', 'Do you think that a tree minds, when one turns down the corner of a leaf?'),
    ],
    foes: [{ type: 'wolf', name: 'Page-Eater', hp: 0.8, damage: 0.66, size: 0.92, tint: '#fff0c4' }, { type: 'skeleton', name: 'Mossbound Sentinel', hp: 0.72, damage: 0.62, size: 1.05, tint: '#8fc47a' }, { type: 'skeleton', name: 'The Corrector', hp: 3.1, damage: 0.9, size: 1.3, tint: '#c8ffb0', says: 'THAT IS NOT HOW IT IS WRITTEN.' }],
    slain: ['Page-Eaters chased off', 'The Corrector corrected'],
    quests: [
      { name: 'The Proper Way to Stand', offer: 'You have been sitting with a book for eleven years. It was a good book. Now walk about a little, strike something that does not mind, and present yourself at the moonwell.', summary: 'Get used to moving and fighting, then speak to Ilvane by the moonwell in the Rootward Court.', progress: 'The straw figures stand by the south steps. They are older than you are. Do be polite.', complete: 'Acceptable. The left foot is a little informal. I am not calling you here to talk about your feet, however. Somebody has been into the library.' },
      { name: 'Eaten in the Margins', offer: 'Page-eaters have come up from the lower roots. They always come for old ink, and lately they come for one shelf only. Thin them out, please. Then look in at the Reading Tree in the east, and at the sentinel who has gone to lie down in the west. Sentinels do not lie down. It is rather the point of them.', summary: 'Chase off Page-Eaters on the Root Terraces. Visit the Reading Tree in the east and the fallen sentinel in the west. Then return to Ilvane.', progress: 'East for the tree, west for the sentinel. Kindly do not read anything aloud in between.', complete: 'So the book falls open at the place where the page was cut, and the cut is still warm. After three thousand years. Child, a page that is only missing goes cold. I do not think that it is missing. I think that somebody has it open.' },
      { name: 'The Closed Shelf', offer: 'There is a shelf at the top of the terraces that we do not mention. The Corrector stands before it. He was set there to see that nobody ever changed a word, and now he changes everybody who comes near. Put an end to it. And since you will be standing there anyway, look at the shelf. I cannot ask you to. I have just not asked you.', summary: 'Stop the Corrector at the top of the Root Terraces, and look at the closed shelf. Then return to Ilvane.', progress: 'Up, and to the north, to the oldest tree. If he starts to correct your grammar, duck.', complete: 'A gap the width of one page, and dust everywhere but there. And on the wood a mark, made by a careful hand: borrowed. Well. The histories say that our people took no side in the war of the gods. I believe that we had better find out who is reading the page that says otherwise. There is a stone in Hollowmere in our script, with its last line gone. Begin there. Take the waystone. You need not announce it a season ahead. I shall say that I forgot to write it down.' },
    ],
    finds: [
      ['The sentinel in the west', 'blade', 'A sentinel, lying down', 'Kneel by the sentinel', 'Moss has grown over the armour like a blanket. He did not fall. He set down his sword, folded his hands, and lay on his side with one ear to the ground. Whatever he heard down there, he preferred it to standing.'],
      ['The Reading Tree', 'page', 'A book that falls open', 'Read the book', 'A history of the first wars, in a clear old hand. It falls open by itself where one page has been cut out. The page before it ends: "and when they asked us to choose, we said". You touch the cut edge. It is warm.'],
      ['The closed shelf', 'page', 'The gap on the shelf', 'Look at the shelf', 'Dust lies on everything, as deep as a finger. There is one clean line in it, the width of a single page. Under it somebody has written on the wood, neatly, and dated it last week: "Borrowed. Will return when finished."'],
    ],
  },
  upir: {
    village: 'Late Carrow', land: 'The Carrow Marches', line: 'All the lamps are lit. Nobody has slept here for three hundred years.', far: 'The Causeway', west: 'The Family Plot', east: 'The Coach in the Reeds', quiet: 'The Dry Bench', den: 'The Third House',
    people: [
      p('ottoline', 'Dame Ottoline', 'Hostess of the Late Table', { robe: '#4a1626', trim: '#d8b25a', hair: '#ece8f0', skin: '#e6e0ea', kind: 'elder', female: true, staff: true, race: 'upir' }, 'You came without an invitation. How refreshing. Do sit.', 'We have not hunted for two centuries. One gets so much more reading done.', 'The waystone at the south gate goes to Hollowmere. They will ask you in, if you stand on the step and look patient.'),
      p('pavel', 'Pavel Vint', 'Purveyor', { robe: '#2f2b40', trim: '#a8323c', hair: '#15131c', skin: '#c9c4d8', kind: 'keeper', race: 'upir' }, 'Everything here was given under contract. I have the receipts.', 'The red bottle is not what you think. People are always a little disappointed.', 'I closed once, in the afternoon. I did not care for it.'),
      p('greta', 'Greta Holm', 'Gate Warden', { robe: '#3a3f52', trim: '#c9a24d', hair: '#5a1420', skin: '#b3b9cc', kind: 'guard', female: true, race: 'upir' }, 'If anybody asks, you were already dead when I found you.', 'Those hounds have a better family tree than I do. They know it, too.', 'Bailiffs on the east road. They do not bite. They write things down.'),
      p('tomas', 'Tomas', 'Graveborn', { robe: '#5a5048', trim: '#8a8078', hair: '#7a7488', skin: '#d8c6c0', kind: 'villager', race: 'upir' }, 'Do you also wake up hungry, and a bit embarrassed?', 'I was a baker. I still get up at four. Now it is when I go to bed.', 'Nobody asked me whether I wanted this. Dame Ottoline did ask whether I wanted soup. It helped, I think.'),
    ],
    foes: [{ type: 'wolf', name: 'Hound of Good Family', hp: 0.82, damage: 0.68, size: 0.98, tint: '#7a6a80' }, { type: 'bandit', name: 'Carrow Bailiff', hp: 0.7, damage: 0.62, size: 1, tint: '#c0b8d0' }, { type: 'bandit', name: 'Mister Quill', hp: 3.3, damage: 0.95, size: 1.18, tint: '#ffc8d0', says: 'You are in arrears.' }],
    slain: ['Hounds of Good Family sent home', 'Mister Quill dismissed'],
    quests: [
      { name: 'Awake, More or Less', offer: 'You have been lying down since Tuesday. It is a habit that one should not let get serious. Walk about, hit the straw gentlemen at the gate, and then come to me by the statue.', summary: 'Get used to moving and fighting, then speak to Dame Ottoline by the statue in Late Carrow.', progress: 'The straw gentlemen are by the south gate. They are the best listeners in the Marches.', complete: 'Much better. There is some colour in your cheeks. Not yours, I hope? Never mind. We have callers, and they are not the sort that one gives a chair.' },
      { name: 'Hounds at the Door', offer: 'House Carrow has let its hounds out on the causeway. One does not do that to neighbours. One does it to debtors. Send them home. Then find out what they were guarding: somebody has been digging in the family plot to the west, and there is a coach in the reeds in the east that nobody has claimed.', summary: 'Send off the Hounds of Good Family along the causeway. Look at the family plot in the west and the coach in the east. Then return to Dame Ottoline.', progress: 'Keep to the causeway. The water is quite shallow, but it has opinions.', complete: 'An empty grave with this village\'s name on it, and a coach full of contracts, all made out for tonight. They mean to collect us. All of us, like spoons. I am almost flattered. Almost.' },
      { name: 'Arrears', offer: 'The bailiffs have taken the Third House, at the end of the causeway. Their senior man is called Quill. He has never raised his voice, and he has never lost a case. Go and be his first. And bring me the wording of that contract. The real one. I have only ever seen copies.', summary: 'Dismiss Mister Quill at the Third House, north along the causeway, and read the first contract. Then return to Dame Ottoline.', progress: 'North, to the house with all of its windows lit. They will not have invited you. Go in regardless. It is good for them.', complete: 'Signed by three houses, and witnessed by a fourth hand that has been scratched out. And it is older than the houses. So somebody wrote our contract before there was anybody to sign it. That is either very sinister or very good planning. ...You must not be here when Carrow counts its hounds. There is a village called Hollowmere, with an innkeeper who asks people in and means it. Take the waystone, darling. Write. None of the others ever do.' },
    ],
    finds: [
      ['The family plot', 'stone', 'A grave dug in advance', 'Read the stone', 'A new stone, very well cut: "Here lies Late Carrow, all of it, with everybody in. Much missed." The date is tonight. The hole in front of it is quite small. It has been dug for paper.'],
      ['The coach in the reeds', 'satchel', 'A coach without horses', 'Look inside', 'Velvet seats, a warm brazier, and forty contracts in a rack, one for each door in the village. They are filled in already, down to the signatures. Yours is very like. They have even got the little hook on the last letter.'],
      ['The first contract', 'page', 'The first contract', 'Read the contract', '"For as long as there is blood, it shall be owed." Three houses have signed. Beside them a fourth hand has signed as witness, and somebody has scratched out the name, with great care, until the paper is almost through. The ink is older than the houses are.'],
    ],
  },
  vargr: {
    village: 'Winterden', land: 'The Winter Run', line: 'Nobody conquered it. A few tried, and are now place names.', far: 'The Long Tracks', west: 'The Cold Camp', east: 'The Old Skull', quiet: 'The Warm Water', den: 'The Ribs',
    people: [
      p('hrefna', 'Mother Hrefna', 'First at the Fire', { robe: '#5a5f7a', trim: '#d8d4cc', hair: '#f0eee8', skin: '#d4d2d6', kind: 'elder', female: true, staff: true, race: 'vargr' }, 'You smell of sleep. Come here and smell of smoke instead.', 'A name is earned twice. You have had the first one. The second one has teeth.', 'The waystone by the south tracks goes to Hollowmere. Small houses, small doors. Mind your head.'),
      p('ulf', 'Ulf Two-Kettles', 'Trader', { robe: '#6e4424', trim: '#c8b890', hair: '#6e4424', skin: '#a8794c', kind: 'keeper', race: 'vargr' }, 'I have two kettles. One is for tea. Do not ask about the other one.', 'Red bottle, you mend. Blue bottle, you howl better.', 'I traded with elves once. It took a year, and they wanted it in writing.'),
      p('sigrun', 'Sigrun Snow-Ear', 'Den Guard', { robe: '#46607a', trim: '#b9b2a8', hair: '#3c3d4a', skin: '#7d7f8c', kind: 'guard', female: true, race: 'vargr' }, 'I heard you coming since breakfast.', 'The wolves on the plain do not know us any more. That is not anger. I would like it better if it were.', 'The Unleashed used to come in for the feast. They stand outside the light now, and count us.'),
      p('kari', 'Kari', 'Cub, nearly', { robe: '#8a3a24', trim: '#e0d0b0', hair: '#2c211c', skin: '#5a4a40', kind: 'villager', race: 'vargr' }, 'I am nearly grown. I have bitten a table.', 'Ulf says that the wolf will swallow the sun. Mother Hrefna says that it gives it back. I want to know if it chews.', 'I built a snow bear. It was gone in the morning, and there were tracks. Big ones. Leaving.'),
    ],
    foes: [{ type: 'wolf', name: 'Frost-Mad Wolf', hp: 0.86, damage: 0.72, size: 1.04, tint: '#dcecff' }, { type: 'bandit', name: 'The Unleashed', hp: 0.74, damage: 0.66, size: 1.1, tint: '#e6ecf8' }, { type: 'bandit', name: 'Rimejaw', hp: 3.5, damage: 1, size: 1.34, tint: '#c8e0ff', says: 'You still go home at night. WHY?' }],
    slain: ['Frost-Mad Wolves turned back', 'Rimejaw brought down'],
    quests: [
      { name: 'Warm Your Legs', offer: 'Up, sleeper. The snow does not run by itself. Move until your breath smokes, knock some straw about, and then come to me at the fire.', summary: 'Get used to moving and fighting, then speak to Mother Hrefna at the fire in Winterden.', progress: 'Straw men, by the south tracks. The cubs have only eaten one of them.', complete: 'Ha! There she is, behind your eyes. Do not hide her, she has walked a long way to see you. Sit. The pack has a trouble, and it has your size.' },
      { name: 'What the Cold Took', offer: 'The wolves on the plain have gone frost-mad. They were our cousins last winter. Turn them back, and be quick about it, because it hurts them. Then use your nose. There is a camp in the west with no smoke, and the Old Skull in the east has been moved. Nobody moves the Old Skull. It is the size of a hut.', summary: 'Turn back Frost-Mad Wolves along the Long Tracks. Look at the cold camp in the west and the Old Skull in the east. Then return to Mother Hrefna.', progress: 'Follow the ribs. West at the bend for the camp, east at the first cairn for the skull.', complete: 'So they put out their own fire, and they turned the skull round so that it looks at us. The Unleashed do not play games. Something has told them to count the pack. And only one of them was ever any good with numbers.' },
      { name: 'The One Who Stayed Out', offer: 'His name was Rimmer, and he was my brother. One winter he went out as the wolf, and he did not come back in. They call him Rimejaw now. He is at the Ribs. I cannot do it, little one. I have tried twice, and both times I brought him soup. Go. And look at the tracks there. Tell me which way hers go.', summary: 'Bring down Rimejaw at the Ribs, north along the Long Tracks, and look at the great tracks. Then return to Mother Hrefna.', progress: 'North, where the bones stand up out of the snow. He will hear you. He taught me how.', complete: 'He is resting, then. Good. That is good. ...And her tracks come in from the north, as always, one set, and very large. And one set goes the other way. Back to where she started. I have never heard of that. The First Beast does not go back for anything. Unless she has left something behind. Her tracks run by Hollowmere, they say. So shall yours. Take the waystone. Eat before you go. That is not advice.' },
    ],
    finds: [
      ['The cold camp', 'blade', 'A fire that was put out', 'Look at the fire', 'Good logs, dry, hardly burned. The fire did not die. Somebody covered it with snow, slowly, handful by handful, and there are eleven sets of prints around it, all facing in. After that there are eleven sets of paws, all facing out.'],
      ['The Old Skull', 'stone', 'The Old Skull', 'Look at the skull', 'It lay with its nose to the north for longer than there have been people. Now it looks straight at Winterden. There is no drag mark in the snow. Inside, where a cub might hide, somebody has scratched a row of short lines. It is one for everybody in the pack. The last line is fresh.'],
      ['The great tracks', 'stone', 'Tracks as long as you are', 'Look at the tracks', 'Each one could hold you, lying down. They come out of the north and pass between the ribs, unhurried, as they do every winter. But beside them is a second set, just as large, that goes back the way it came. Whoever made those was running.'],
    ],
  },
  nephilim: {
    village: 'Lowest Landing', land: 'The Unfinished Stair', line: 'Built downwards, from the sky, by people who stopped.', far: 'The White Terraces', west: 'The Fallen Flight', east: 'The Measuring Yard', quiet: 'The Bench at the Edge', den: 'The Top Step',
    people: [
      p('oriel', 'Aunt Oriel', 'Head of the Household', { robe: '#e4dcc8', trim: '#e8c46a', hair: '#b9c6e8', skin: '#e0b890', kind: 'elder', female: true, staff: true, race: 'nephilim' }, 'You are glowing. Was it a dream, or are you embarrassed?', 'Most of us were the one bright child in some village. Here, nobody has to hold the lamp.', 'The waystone by the south edge goes to Hollowmere. It is on the ground. You will get used to it.'),
      p('bastian', 'Bastian Crumb', 'Dealer in Fallen Stone', { robe: '#7a6a58', trim: '#d8cdb8', hair: '#5a4a3a', skin: '#c79a78', kind: 'keeper' }, 'It falls, I pick it up, I sell it. It is an honest living, if you look up.', 'I am from below. I came for a week. It is the light, I suppose.', 'Bottles are at the front. Do not drop them. They will not stop for some time.'),
      p('sefa', 'Sefa', 'Watch of the Landing', { robe: '#b9c0d8', trim: '#e8c46a', hair: '#4a3426', skin: '#8a6046', kind: 'guard', female: true, race: 'nephilim' }, 'If you fall off, the clouds put you back. It is very undignified.', 'The armour on the terraces still salutes. Then it tries to kill you. I salute back, it seems only right.', 'The measurers used to measure stone. Now they measure us.'),
      p('lio', 'Lio', 'Painter of Railings', { robe: '#8fb0c8', trim: '#f0e8d8', hair: '#c8794a', skin: '#f6e2cc', kind: 'villager', race: 'nephilim' }, 'I paint the railings. There are no railings. I have raised it with Aunt Oriel.', 'I cut mine off, you know. The feathers. I am much colder, and I sleep on my back now.', 'Somebody wrote to me from up there. It said "noted". I have been thinking about it for two years.'),
    ],
    foes: [{ type: 'skeleton', name: 'Empty Armour', hp: 0.7, damage: 0.6, size: 1.06, tint: '#fff2d0' }, { type: 'archer', name: 'Measurer', hp: 0.75, damage: 0.5, size: 1, tint: '#eaf2ff' }, { type: 'skeleton', name: 'The Last Overseer', hp: 3.1, damage: 0.9, size: 1.34, tint: '#ffe8a0', says: 'BACK TO WORK.' }],
    slain: ['Empty Armour laid down', 'The Last Overseer relieved'],
    quests: [
      { name: 'Before the Others Are Up', offer: 'You are awake early again. It is the light, it gets in even when it is yours. Walk about, hit the straw people for me, and come to the moonwell when you are quite solid.', summary: 'Get used to moving and fighting, then speak to Aunt Oriel by the moonwell on the Lowest Landing.', progress: 'The straw people are by the south edge. Do not dodge backwards over there. Everybody does it once.', complete: 'There you are, all in one piece, and hardly shining at all. I am sorry to spoil it. The armour has started to walk about at night, and it has been facing the wrong way: towards us.' },
      { name: 'It Still Salutes', offer: 'The builders went home, and they left their armour standing guard. It has been harmless for a thousand years. Now it marches, and the measurers are out with their strings. Lay some of that armour to rest, please. Then look at the Fallen Flight in the west, and at the measuring yard in the east. Somebody has given an order, and I should like to know what it says.', summary: 'Lay Empty Armour to rest on the White Terraces. Look at the fallen flight in the west and the measuring yard in the east. Then return to Aunt Oriel.', progress: 'Over the ramp, then left for the flight and right for the yard. Keep to the middle, dear.', complete: 'So the work is to be taken up again, and first the site must be cleared. We are the site. I have been called a great many things by that side of the family. "Rubble" is new.' },
      { name: 'Relieved of Duty', offer: 'There was one overseer who did not go home with the others. He is on the Top Step, still waiting for somebody to say that he may stop. I believe that you will have to say it rather firmly. And look at the step itself. Nobody down here has ever seen it. My mother said there was something on it that explained why they left.', summary: 'Relieve the Last Overseer on the Top Step, at the north end of the terraces, and look at the step. Then return to Aunt Oriel.', progress: 'North, across the long ramp. If it says "back to work", you are close.', complete: 'Footprints. Bare ones, and ordinary, with five toes, going up. Not down. So before any of them came to us, one of us had gone to them. And then they stopped building the stair. I wonder what was said. ...Sister Ysolde in Hollowmere has read every holy book there is, and she does not kneel. Ask her. Take the waystone, and do not try to hide your light on their account. You were never any good at it.' },
    ],
    finds: [
      ['The fallen flight', 'stone', 'The order on the stair', 'Read the stone', 'Twelve white steps that lead up to nothing. Letters have come up on the lowest one like damp: "Work is to be resumed. The site is to be cleared of rubble, and of residents." The last two words are in a smaller hand, as if somebody had been asked whether it was really necessary.'],
      ['The measuring yard', 'page', 'A measurer\'s sheet', 'Read the sheet', 'It is a plan of the Landing, exact to the width of a finger. Every house is on it, and beside each house is a name, a height, and a small number. Next to yours it says "half". Somebody has underlined it, and then put a question mark.'],
      ['The Top Step', 'stone', 'The Top Step', 'Look at the step', 'It is whiter than the others, because nobody has ever walked here. Nearly nobody. Pressed into the stone, as if it had been soft that day, are the prints of two bare feet, neither large nor holy. They go up. They do not come back.'],
    ],
  },
  ashborn: {
    village: 'Kilnside', land: 'The Cinder Wastes', line: 'The ground split and did not close. They built a potter\'s shop next to it.', far: 'The Glass Dunes', west: 'The Old Kilns', east: 'The Glass Garden', quiet: 'The Cool Bench', den: 'The Far Counter',
    people: [
      p('ember', 'Old Sahra', 'First Potter', { robe: '#7a3a2a', trim: '#e8a04a', hair: '#ece4dc', skin: '#a8483a', kind: 'elder', female: true, staff: true, race: 'ashborn' }, 'Count to ten. Good. Now say what you wanted to say.', 'The wound is not wicked. It is a hole. You do not blame a hole. You put a rail round it and teach the children.', 'The waystone by the south dune goes to Hollowmere. Walk down the middle of the road when you get there.'),
      p('dov', 'Dov Glassman', 'Glazier', { robe: '#4a5a78', trim: '#8fd8d0', hair: '#1a1418', skin: '#5a5262', kind: 'keeper', race: 'ashborn' }, 'Forty colours. I have sold two of them.', 'I blow the bottles myself. What is in them is extra.', 'People down the road say that we made a bargain. We did. I bargained with a sand merchant. He won.'),
      p('mirel', 'Mirel', 'Wound Watch', { robe: '#5a3038', trim: '#d8893a', hair: '#c8421f', skin: '#c47a5a', kind: 'guard', female: true, race: 'ashborn' }, 'Do not lean on the edge. It leans back.', 'Collectors on the far side. They are very polite. They ask your name first, and that is the part that you must not do.', 'The glassbacks sleep in the kilns when it is cold. I would too, if I fitted.'),
      p('tavi', 'Tavi', 'Apprentice, Sixth Year', { robe: '#8a5a3a', trim: '#e0c090', hair: '#5a4a52', skin: '#7a3a44', kind: 'villager', race: 'ashborn' }, 'I made a pot. It holds water if you are quick.', 'Sahra says that a crack is where the pot tells you the truth. I have some very honest pots.', 'Do you ever hear somebody say your name from down there? No? Me neither.'),
    ],
    foes: [{ type: 'wolf', name: 'Glassback', hp: 0.84, damage: 0.7, size: 1, tint: '#ff9a6a' }, { type: 'bandit', name: 'Collector', hp: 0.72, damage: 0.64, size: 1.02, tint: '#ffb0a0' }, { type: 'bandit', name: 'Collector Vesh', hp: 3.4, damage: 0.95, size: 1.2, tint: '#ff8a70', says: 'And whom do YOU belong to?' }],
    slain: ['Glassbacks driven off', 'Collector Vesh turned away'],
    quests: [
      { name: 'Count to Ten', offer: 'You were talking in your sleep again. Nothing with names in it, I listened. Go and walk it off, hit some straw, and come to me at the well.', summary: 'Get used to moving and fighting, then speak to Old Sahra by the well in Kilnside.', progress: 'The straw men are by the south dune. We used to make them out of clay. It was hard on the knuckles.', complete: 'Ten already? You are quick. Good, because this is a thing for quick people. We have had visitors, and they did not come to buy pots.' },
      { name: 'Hot and Not Wicked', offer: 'The glassbacks have come in from the dunes. They only do that when something has frightened them. Drive them off the road, and mind the sharp end, which is all of them. Then look in at the old kilns in the west, and at the glass garden in the east. I hear voices from both, and I have only one apprentice.', summary: 'Drive off Glassbacks among the Glass Dunes. Look at the old kilns in the west and the glass garden in the east. Then return to Old Sahra.', progress: 'West for the kilns, east for the garden, and north for the wound. Not north yet.', complete: 'Tickets. They have been hanging tickets on us, as if we were coats that somebody had left. I have known the Abyss for sixty years, child. It has a stall like everybody else. It never sent anyone to collect. So who told them that we were owed?' },
      { name: 'Nobody\'s Servant', offer: 'Their counter is on the far side of the wound, over the land bridge. The one behind it is called Vesh. He will ask whom you belong to. You have been taught what to say to that. Say it with both hands. Then look at the edge there. Mirel says that somebody has tied something to it.', summary: 'Cross the wound to the far counter in the north, turn away Collector Vesh, and look over the edge. Then return to Old Sahra.', progress: 'North over the bridge. Walk down the middle. We always do.', complete: 'A rope. A good one, new, with a proper knot, and it goes all the way down. And it was tied on our side. So nobody is climbing up, child. Somebody from up here has gone in. I should like to know what they were so eager to fetch. ...Hollowmere has a crack under it too, did you know? Theirs has a well on top. Go and look at how they manage. Take the waystone. There is a smith there who burns his hands and does not blame the fire.' },
    ],
    finds: [
      ['The old kilns', 'satchel', 'Forty paper tickets', 'Read the tickets', 'They hang from the kiln door on red thread, one for each person in Kilnside. Each has a number, a name, and the words "To be called for". They smell of nothing at all. Yours is on top. Somebody has already torn off the corner.'],
      ['The glass garden', 'stone', 'A voice in the glass', 'Put your ear to the glass', 'Lightning made these, or something like lightning. When the wind drops, the tallest one hums. It is a tune that every mother in Kilnside sings, to keep children from the edge. The glass is much older than Kilnside.'],
      ['The edge of the wound', 'ribbon', 'A rope over the edge', 'Look over the edge', 'A good hemp rope, tied to an iron ring with a sailor\'s knot, goes over the edge and down into the light. It is new. It is taut. While you watch, it moves twice, slowly, the way a rope moves when somebody far below is taking their time.'],
    ],
  },
};

/** Where people, foes and finds stand, in metres from the middle of the homeland. */
interface Spots { people: [number, number][]; a: [number, number][]; b: [number, number][]; west: [number, number]; east: [number, number]; den: [number, number] }
const STAND: Record<RaceId, Spots> = {
  human: { people: [[0, 30], [7.6, 28], [-3.4, 15], [11, 46.5]], a: [[-3, -9], [2, -18], [-20, -3], [-34, -10], [-42, -20]], b: [[20, -23], [31, -27], [41, -36], [-1, -46]], west: [-49, -13], east: [45, -34], den: [2, -69] },
  elf: { people: [[0, 30], [8, 26.8], [-4.6, 13.5], [-8, 41]], a: [[7, -4], [0, -15], [18, -3], [34, -8], [41, -12]], b: [[-17, -19], [-32, -20], [-43, -23], [3, -42]], west: [-49, -29], east: [48.5, -9], den: [0, -65] },
  upir: { people: [[0, 32], [7.8, 28.3], [3.6, 17], [12, 47]], a: [[-5, 0], [5, -13], [-20, 3], [-33, -1], [-41, -9]], b: [[18, -13], [31, -14], [40, -18], [0, -41]], west: [-46.5, -9], east: [44.5, -20], den: [0, -65] },
  vargr: { people: [[0, 32.4], [7.2, 29.4], [-6.8, 18], [6, 42]], a: [[2, -4], [-6, -14], [18, 4], [36, 1], [44, -5]], b: [[-19, -16], [-34, -15], [-43, -20], [-3, -34]], west: [-49.5, -19.5], east: [48, -5], den: [0, -68] },
  nephilim: { people: [[0, 30], [7.9, 27.2], [-4.6, 17.5], [-14, 37]], a: [[0, -5], [-4, 2], [-26, -6], [-39, -6], [-44, -13]], b: [[29, -10], [41, -9], [46, -16], [0, -43]], west: [-43.5, -9.5], east: [45, -13], den: [0, -58.6] },
  ashborn: { people: [[0, 32], [8, 28.6], [-4, 17], [-7, 43]], a: [[-3, -3], [-18, 4], [-33, 3.6], [-40, 2], [8, 2.6]], b: [[24, 2], [36, 7], [45, 8], [0, -40]], west: [-46.5, 1.6], east: [46.5, 6], den: [8, -50] },
};
export const localId = (race: RaceId, kind: 'a' | 'b' | 'chief') => `${race}_${kind}` as LocalId;
export const LOCALS = { ...FAR_LOCALS, ...Object.fromEntries(HOME_RACES.flatMap((race) => (['a', 'b', 'chief'] as const).map((k, i) => [localId(race, k), { ...HOMES[race].foes[i], race, hp: HOMES[race].foes[i].hp * (k === 'chief' ? 1.6 : 0.8), xp: k === 'chief' ? 1.6 : 0.5 }]))) } as Record<LocalId, LocalDef>;

export const HOME_NPCS: NpcDef[] = [...FAR_NPCS, ...HOME_RACES.flatMap((race) => HOMES[race].people.map((o, i): NpcDef => { const [x, z] = STAND[race].people[i], sq = HOMELANDS[race].square; return { ...o, x: homeX(race) + x, z, facing: i === 0 ? 0 : i === 2 ? Math.PI * 0.9 : Math.atan2(sq.x - x, sq.z - z), sells: i === 1 ? ['health_potion', 'mana_potion'] : undefined }; }))];
const elder = (race: RaceId) => HOMES[race].people[0].id;

const spotAt = (race: RaceId, k: 'west' | 'east' | 'den') => { const [x, z] = STAND[race][k]; return { x: homeX(race) + x, z }; };
export const HOME_SPOTS = Object.fromEntries(HOME_RACES.flatMap((race) => (['west', 'east', 'den'] as const).map((k, i): [string, SpotDef] => { const [, look, name, act, text] = HOMES[race].finds[i]; return [`home_${race}_${k}`, { ...spotAt(race, k), look, name, act, text }]; }))) as Record<HomeSpotId, SpotDef>;

const id = (race: RaceId, n: Three): HomeQuestId => `home_${race}_${n}`;
export const firstQuest = (race: RaceId): HomeQuestId => id(race, 1);
const story = (race: RaceId): [HomeQuestId, QuestDef][] => {
  const h = HOMES[race], land = HOMELANDS[race], ox = homeX(race), own = { race, chapter: 'home' as const, giver: elder(race), turnIn: elder(race), level: 1 }, find = (k: 0 | 1 | 2, at: 'west' | 'east' | 'den') => ({ type: 'find' as const, label: h.finds[k][0], spots: [`home_${race}_${at}` as HomeSpotId], count: 1, at: { ...spotAt(race, at), r: 7 } });
  const hunt = { x: ox + STAND[race].a[1][0], z: STAND[race].a[1][1], r: 16 };
  return [
    [id(race, 1), { ...own, ...h.quests[0], id: id(race, 1), order: 0.1, objectives: [
      { type: 'move', label: 'Walk with WASD (metres)', count: 20 }, { type: 'jump', label: 'Jump with Space', count: 1 }, { type: 'dodge', label: 'Dodge with Q', count: 1 },
      { type: 'strike', label: 'Use an ability on a Training Dummy', count: 2, at: { x: ox + land.dummies[0][0] - 1.5, z: land.dummies[0][1], r: 6 } }], rewards: { xp: 20, gold: 2, items: everyClass([['health_potion', 1]]) }, marker: { x: ox, z: land.square.z, r: 12 } }],
    [id(race, 2), { ...own, ...h.quests[1], id: id(race, 2), order: 0.2, requires: [id(race, 1)], objectives: [{ type: 'kill', enemy: h.foes[0].type, local: localId(race, 'a'), label: h.slain[0], count: 4, at: hunt }, find(0, 'west'), find(1, 'east')], rewards: { xp: 35, gold: 4, items: everyClass([['health_potion', 1], ['mana_potion', 1]]) }, marker: hunt }],
    [id(race, 3), { ...own, ...h.quests[2], id: id(race, 3), order: 0.3, requires: [id(race, 2)], objectives: [{ type: 'kill', enemy: h.foes[2].type, local: localId(race, 'chief'), label: h.slain[1], count: 1, at: { x: ox + land.den.x, z: land.den.z, r: land.den.r } }, find(2, 'den')], rewards: { xp: 45, gold: 8, items: everyClass([['health_potion', 2]]) }, marker: { x: ox + land.den.x, z: land.den.z, r: land.den.r } }],
  ];
};
export const HOME_QUESTS = Object.fromEntries(HOME_RACES.flatMap(story)) as Record<HomeQuestId, QuestDef>;

export interface HomeSpawn { type: EnemyType; x: number; z: number; level: number; patrol: number; local?: LocalId }
/** Who walks about in one homeland. They are only there while a player is. */
export const homeSpawns = (race: LandId): HomeSpawn[] => {
  if (isFar(race)) return farSpawns(race);
  const h = HOMES[race], at = STAND[race], ox = homeX(race), land = HOMELANDS[race], [a, b, chief] = h.foes;
  return [...land.dummies.map(([x, z]): HomeSpawn => ({ type: 'dummy', x: ox + x, z, level: 1, patrol: 0 })), ...at.a.map(([x, z]): HomeSpawn => ({ type: a.type, x: ox + x, z, level: 1, patrol: 3, local: localId(race, 'a') })), ...at.b.map(([x, z]): HomeSpawn => ({ type: b.type, x: ox + x, z, level: 1, patrol: 3, local: localId(race, 'b') })), { type: chief.type, x: ox + land.den.x, z: land.den.z, level: 2, patrol: 2, local: localId(race, 'chief') }];
};

/** The waystone of a homeland. Its people always find the way back to it. */
export const homeStone = (race: LandId) => isFar(race) ? farStone(race) : ({ x: homeX(race) + HOMELANDS[race].stone.x, z: HOMELANDS[race].stone.z });
export const homeStart = (race: RaceId) => ({ x: homeX(race) + HOMELANDS[race].start.x, z: HOMELANDS[race].start.z, yaw: Math.PI });
/** Names on the map of a homeland, in world coordinates. */
export function homePlaces(race: LandId): { name: string; x: number; z: number; r: number }[] {
  if (isFar(race)) return farPlaces(race);
  const h = HOMES[race], l = HOMELANDS[race], ox = homeX(race), end = (i: number) => l.paths[i][l.paths[i].length - 1];
  const west = l.paths.findIndex((v) => v[v.length - 1][0] < -40 && v[v.length - 1][1] < 10), east = l.paths.findIndex((v) => v[v.length - 1][0] > 40 && v[v.length - 1][1] < 10), quiet = 3;
  const at = (name: string, [x, z]: [number, number], r: number) => ({ name, x: ox + x, z, r });
  return [at(h.village, [0, l.square.z], 21), at(h.west, end(west), 13), at(h.east, end(east), 13), at(h.quiet, end(quiet), 11), at(h.den, [l.den.x, l.den.z], 17)];
}
export function homeZone(x: number, z: number): string {
  const race = homeOf(x)!; for (const o of homePlaces(race)) if (Math.hypot(x - o.x, z - o.z) < o.r) return o.name;
  if (isFar(race)) return FAR[race].land;
  return Math.abs(x - homeX(race)) < 24 && z < 18 ? HOMES[race].far : HOMES[race].land;
}
