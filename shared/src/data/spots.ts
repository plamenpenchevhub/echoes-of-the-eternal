import type { ChampionId } from './enemies';
import { HOME_SPOTS } from './homes';
import { FAR_SPOTS } from './lands';

/** Small things to find and read. Each belongs to one quest and is only there while that quest runs. */
export type SpotLook = 'candle' | 'stone' | 'satchel' | 'lantern' | 'blade' | 'ribbon' | 'page';
export interface SpotDef { x: number; z: number; look: SpotLook; /** Heading of the page. */ name: string; /** What the E key offers. */ act: string; text: string }
const S = (x: number, z: number, look: SpotLook, name: string, act: string, text: string): SpotDef => ({ x, z, look, name, act, text });

const defs = {
  ...HOME_SPOTS, ...FAR_SPOTS,
  /* ---------- Main story ---------- */
  m1_satchel: S(-22, 12, 'satchel', "Tobin's satchel", 'Open the satchel', "Anwen's stitching on the strap. Inside: a heel of bread, a whittled horse, a knife. He had food and a blade, and he set them both down neatly at the side of the road, the way you do when you are sure you will not need them again."),
  m1_tracks: S(-42, 8, 'lantern', 'Nine pairs of boots', 'Look at the tracks', 'A lantern, burned dry. Around it, tracks: nine people, one behind the other, all of them in step. Nobody limped and nobody ran. Grey ash is pressed into every heel, and it is colder than the mud around it.'),
  m1_order: S(-85, -4, 'page', "Varrik's order", 'Read the notice', 'Nailed up where every sentry must pass it, in a soldier\'s square hand:\n\n"If they come through at night, let them. Do not count them. Do not speak to them. Whatever walks in front, do not look at it. They go north. We saw nothing. Varrik, Captain."'),
  m2_first: S(-3, -72, 'stone', "The first founder's stone", 'Read the stone', '"Here lies Osric Vane, who carried the box and did not open it. We were forty when we left Vael. We dug for a year. What we buried under this hill is not ours, and it is not dead."'),
  m2_second: S(17, -76, 'stone', "The second founder's stone", 'Read the stone', '"Here lies Maud Hollow, who asked a knight to stand at the door for ever. He was the best of us and he said yes before she had finished asking. She asked the gods to forgive her, and did not wait for the answer."'),
  m2_third: S(-15, -93, 'stone', "The third founder's stone", 'Read the stone', 'This one was scratched, not carved, and somebody tried to scrape it off again:\n\n"If the knight should ever fail, nine shall be called from the houses to stand his watch between them. So we have promised, for ourselves and for all who come after. Gods forgive us, we did not think he could."'),
  m4_ribbon: S(28, -19, 'ribbon', 'A red ribbon', 'Take the ribbon', 'Tied to a branch at the height of a young woman\'s shoulder, in a careful double bow. This was not lost. Somebody was marking a way back.'),
  m4_page: S(53, -30, 'page', 'A page from a song book', 'Read the page', 'One verse, in pencil, smudged by rain:\n\n"I can hear him counting, gran. He counts all of Vael, every night, and he always comes out one short. I think if someone just answered, he might stop."'),
  m4_lantern: S(72, -37, 'lantern', "Ilse's lantern", 'Pick up the lantern', 'It should have burned out months ago. It has not. When you lift it, the flame leans east, towards the ruins, although there is no wind. Very far away, and very patiently, a young voice is saying numbers.'),

  /* ---------- Templar ---------- */
  t1_chapel: S(-6, 76, 'candle', 'A candle for Joan Weir', 'Light the candle', '"Joan Weir, who went back for the children." The wick catches before your hand is quite there.'),
  t1_shrine: S(6, 68, 'candle', 'A candle for Piet', 'Light the candle', '"Piet, no other name, who held the gate with a hayfork." You could swear that someone behind you laughed, kindly.'),
  t1_square: S(3, 52.8, 'candle', 'A candle for nobody', 'Light the candle', '"For the one we did not know, who stood with us all the same." This flame is the warmest of the three.'),
  t2_shield: S(-42, 13, 'blade', "Ser Aldric's shield", 'Lift the shield', 'Half a Templar\'s shield, face down in the grass. The other half is not here. There are eleven dents in it. Every one is on the left, where somebody else would have been standing.'),
  t3_ring: S(-8, -58, 'candle', 'The ring that does not burn', 'Kneel in the ring', 'A circle of grass, twelve paces across and still green, in a field where nothing has grown for thirty years. In the middle are two deep prints, a little apart. He did not take one step back.'),
  t4_glove: S(-8, -137, 'blade', "The knight's glove", 'Take the glove', 'A steel glove on the tomb of nobody. Words are engraved inside, where only the hand would know them. You have never seen the script. You have said every line of it aloud, in battle, this same week.'),
  t5_grave: S(-9, -74, 'candle', 'A candle for Ser Aldric', 'Light the candle', 'You say his name. All over the field, along the wall, up the road and as far as the village, candles that nobody has touched in years come alight, one after the other.'),

  /* ---------- Arcanist ---------- */
  a1_well: S(11, 61.5, 'stone', 'The word on the well', 'Read the mark', 'To anyone else, a mason\'s scratch. To you it is a word, and it says KEEP.'),
  a1_statue: S(-2.8, 50, 'stone', 'The word on the statue', 'Read the mark', 'Under the moss on the plinth, in the same hand: COLD.'),
  a1_inn: S(-16.4, 40, 'stone', 'The word on the inn', 'Read the mark', 'Behind the drainpipe, where the wall is always a little frosted, even in June: WHAT IS. The three of them together make a sentence. It has been holding this village up.'),
  a2_lectern: S(-42, 13, 'page', 'A travelling lectern', 'Read what is left', 'Fire took the books and left the reader\'s notes. "Third day. The word for SKIN will not sit still on the page. I have written it on myself. It works. It itches."'),
  a3_tree: S(-8, -58, 'stone', 'The split oak', 'Touch the scar', 'Lightning came down here on a clear day. The scar runs along the trunk in lines, from left to right, like handwriting. It is a receipt.'),
  a4_school: S(97, -64, 'page', 'The last page of the school', 'Read the page', 'A clerk\'s copy, in eleven different hands: "...for his crown, FOR EVER, the breath and names of all who dwell in Vael. Drawn up by the undersigned, readers of this school, who were told it was a matter of taxes."'),
  a5_stone: S(17, -76, 'stone', 'An empty line', 'Read the stone', 'Eleven names in eleven hands, going back to Vael, one under another: each reader who taught the next. The last of them is Maren\'s. Below it the stone has been smoothed, and a chisel has been left out for you.'),

  /* ---------- Ranger ---------- */
  r1_thorn: S(8, -3, 'ribbon', 'A knotted thorn', 'Untie the thorn', 'A bramble tied in a warden\'s knot. It opens at a touch, and a wren leaves the hedge as if it had only been waiting to be asked.'),
  r1_birch: S(-9, -1, 'stone', 'A warden\'s mark', 'Feel the mark', 'Three short cuts and a long one, low down, where a child would look. It means: this way is safe if you are kind.'),
  r1_stump: S(16, 3, 'satchel', 'A gift on a stump', 'Look at the gift', 'Bread, salt, and a button. The bread is fresh. Somebody in Hollowmere has been leaving gifts for the wood, and has not told a soul.'),
  r2_cloak: S(45, 2, 'ribbon', "Warden Sorrel's cloak", 'Lift the cloak', 'Green once. It has been hung on a branch with care, facing the wind. When you put your hand in the pocket there is a second hand\'s warmth in there, just leaving.'),
  r3_quiver: S(22, -52, 'satchel', "Sorrel's quiver", 'Count the arrows', 'Empty. She carried forty. Around it, in a neat circle, forty iron points are standing in the ground, all of them straight down. She never aimed at the enemy. She aimed at the sky, and trusted it.'),
  r4_den: S(118, -4, 'stone', 'The place where they slept', 'Kneel and look', 'Two hollows in the leaves, side by side: one the size of a woman and one the size of a bear. Hers is thirty years old. His is from last night.'),
  r5_seed: S(64, 130, 'ribbon', 'An acorn in a ring of stones', 'Plant the acorn', 'You press it in with your thumb. For a moment nothing happens. Then every tree you can see leans, very slightly, towards you, as people do when they are about to be introduced.'),

  /* ---------- Reaver ---------- */
  v1_post: S(17.5, 41, 'blade', 'Marks on the smithy post', 'Count the marks', 'Tallies, cut deep, in three different hands. The first says: "Hakon. One mule. Paid."'),
  v1_well: S(11, 61.5, 'blade', 'Marks on the well', 'Count the marks', '"Varrik. One life, his own, at Harrow. Owed to Runa." The mark is not crossed out.'),
  v1_gate: S(4, 11.5, 'blade', 'Marks on the gate', 'Count the marks', '"Runa. Two fools, carried home." Under it, very small, in Hakon\'s hand: "We never paid."'),
  v2_axe: S(-42, 13, 'blade', "Runa's hand axe", 'Pull it free', 'Sunk to the eye in a tree, at the height of a man\'s neck. There is no man. There is a dark stain, and thirty yards of road where something heavy tried to crawl away from her.'),
  v3_ground: S(-8, -58, 'blade', 'Where the company stood', 'Read the ground', 'A ring of old iron: buckles, blades, rivets. All of it lies outside a circle about nine feet across. Inside the circle there is nothing, except the heel mark of somebody turning.'),
  v4_ledger: S(-115, -50, 'page', 'The Red Ledger', 'Read the last page', 'The company book, wrapped in oilcloth. On the last page: "The voice under the hill says it can give her back. It asks for very little. I know what Hakon would say, so I have not told him. V."'),
  v5_cairn: S(5, -102, 'stone', "Runa's cairn", 'Set down a stone', 'You add a stone. There are two others on top already, worn smooth by thirty years of thumbs. One of them is still warm.'),

  /* ---------- Nightblade ---------- */
  n1_post: S(17.5, 41, 'blade', 'A mark on the smithy post', 'Feel under the ledge', 'A thumb, pressed into the wood while it was still wet. Under it, a shallow cut that says: a good man lives here, take nothing.'),
  n1_well: S(11, 61.5, 'blade', 'A mark on the well', 'Feel under the ledge', 'The same thumb. This cut says: deep, and something at the bottom is awake. Somebody has added, later and in a hurry: leave it.'),
  n1_inn: S(-16.4, 40, 'blade', 'A mark on the inn', 'Feel under the ledge', 'Behind the drainpipe. The cut says: she will feed you if you ask. You can feel that the thief stood here for a while, and then went round to the front.'),
  n2_gap: S(-42, 13, 'lantern', 'A gap in the road', 'Put your hand in', 'There is a place here, the width of one person, where the grass has no shadow. You put your hand in and it is not in the other side of the air. It is just gone, and warm. Somebody on the other side is holding very still.'),
  n3_case: S(-8, -137, 'satchel', 'A case of fine tools', 'Open the case', 'Lock picks, in velvet, for a man with small hands. The tomb beside it was opened from the outside and shut again from the inside. A note: "It was not treasure. Put it back. If I cannot, somebody put it back."'),

  /* ---------- Bloodweaver ---------- */
  n4_east: S(45, 2, 'lantern', 'A gap that was looked into', 'Put your hand in', 'Another thin place, no wider than a coat. The grass around it has been cut short with something very sharp, in a neat square, the way one clears a table. A mark is pressed into the mud. It is not a boot. It is the print of somebody kneeling, for a long time, to listen.'),
  n4_north: S(22, -52, 'blade', 'A gap that was looked into', 'Put your hand in', 'The same neat square of grass. There are cuts in the bark beside it, in rows of seven. You count them twice. Thirty years, a little over. After the last one somebody has scratched an arrow. It points west.'),
  n5_gap: S(-42, 13, 'lantern', "Fen's gap", 'Stand in front of it', 'The place with no shadow. Somebody has cleared the grass around it, in a neat square, this very morning. Inside, a breath is being held. You turn round, put your back to the gap, and wait to be seen.'),
  c1_inn: S(-16.4, 40, 'page', 'A recipe on the wall', 'Read the recipe', '"To hold a guest who wishes to leave: one length of his own thread, tied before the soup." It is in chalk, in the hand of someone who wrote a great many menus.'),
  c1_well: S(11, 61.5, 'page', 'A recipe on the well', 'Read the recipe', '"Never draw more than you would lend." Underneath, crossed out and written again: "Never draw more than you would lend."'),
  c1_gate: S(4, 11.5, 'page', 'A recipe on the gate', 'Read the recipe', '"If they come for you, salt the step, bar the door, and remember that they were your guests first. You know what each of them is allergic to."'),
  c2_coach: S(-42, 13, 'lantern', 'A black coach lamp', 'Lift the lamp', 'Silver, with a crest filed off. It came from a coach of House Carrow. The driver stopped here, got down, and walked away from three hundred years of service without taking his hat.'),
  c3_grave: S(17, -76, 'stone', 'The grave of a cook', 'Read the stone', '"Here lies Marta, who fed them." On the back, where the family would not look: "and did not let them eat us. Forty years. I counted every cup."'),

  /* ---------- Warden ---------- */
  c4_smithy: S(17.5, 41, 'satchel', 'A silver cup on the ledge', 'Look into the cup', 'Good silver, with a crest. Under the rim is a small engraved scale, like the one on a medicine glass. It is full to the line marked "Hakon". He has been complaining that he feels tired.'),
  c4_shrine: S(6, 68, 'satchel', 'A silver cup at the shrine', 'Look into the cup', 'It stands among the candles as if it had always been there. The line says "the seamstress". It is only half full. Somebody means to come back for the rest.'),
  c4_chapel: S(-6, 76, 'page', 'A card under a cup', 'Read the card', '"The House regrets that it could not wait for a reply. The table will be laid on the west road, where our coach was mislaid. One place. The guest will be so good as to bring the recipe, and wash."'),
  c5_table: S(-42, 13, 'satchel', 'A table for one', 'Sit down', 'White linen, on the open road. One chair, one cup, and a coachman\'s hat, brushed, on the second hook of a stand made for coats. You sit down. Behind you, somebody pushes in your chair.'),
  w1_hedge: S(8, -3, 'ribbon', 'A mended hedge', 'Look at the stitches', 'Somebody has sewn a gap in the hedge shut with green thread. The stitches are Anwen\'s. The hedge has grown over them like skin over a splinter.'),
  w1_birch: S(-9, -1, 'ribbon', 'A bandaged birch', 'Look at the bandage', 'A strip of good linen around a torn branch, tied in a bow. The tree has put out one leaf, on the bow.'),
  w1_nest: S(16, 3, 'satchel', 'A nest in a glove', 'Look inside', 'A lost glove, a wren, four eggs. The glove has been darned since it was lost.'),
  w2_coat: S(45, 2, 'ribbon', 'Four beds in the leaves', 'Kneel and look', 'People slept here, in a ring, with their backs to each other so that somebody was always looking out. The leaves in the middle are pressed flat by something much larger. It slept in the middle. They were guarding it.'),
  w3_bone: S(118, -4, 'stone', 'A place to stand', 'Stand in it', 'Two footprints, worn into the rock by a great many different boots, one pair after another, for longer than there have been boots. From here you can see the bones, and the whole wood, and the smoke of the village. You fit.'),

  /* ---------- Soulbinder ---------- */
  w4_prints: S(118, -4, 'stone', 'Prints between the footprints', 'Put your hand in one', 'Between the two worn footprints there are four more, and they are not boots. They are paws, and they are deep. Whoever stood here after the Wardens did not lie down once. You find grey hair in the crack of the rock, and further in, under it, black.'),
  w4_beds: S(45, 2, 'ribbon', 'A fifth bed', 'Kneel and look', 'The four beds are still here, and the great hollow in the middle. But there is another now, outside the ring, by the wind, where Anwen\'s mother used to lie. It is long, and pressed deep, and still warm. It comes here in the daytime to see whether anybody is back.'),
  w5_place: S(45, 2, 'ribbon', 'The place by the wind', 'Sit down beside it', 'You sit down where a Warden would have sat, with your back to the ring and your face to the wood. You say good morning. Between the trees something gets up. It has waited so long for somebody to say that, that it has forgotten what it means.'),
  s1_chapel: S(-6, 76, 'candle', 'A name on the chapel wall', 'Say the name', '"Joan Weir." You say it, and a door that is not there opens a very little way, and somebody brisk says: yes? What is it?'),
  s1_shrine: S(6, 68, 'candle', 'A name at the shrine', 'Say the name', '"Piet." He is delighted. He has been standing just behind you all morning, hoping that somebody would ask.'),
  s1_square: S(3, 52.8, 'candle', 'No name at all', 'Say something', 'There is nothing to say. So you say: "I am sorry. We did not know you." The silence that comes back is the friendliest you have ever heard.'),
  s2_stone: S(-8, -58, 'stone', 'A stone with nothing on it', 'Kneel and listen', 'Someone lies here with a blank stone. When you listen, it is like pressing your ear to a door while someone on the other side does the same. After a long time, she tells you. It is a pretty name. She had thought that nobody would ever want it.'),
  s3_book: S(-9, -74, 'page', "The gravekeeper's roll", 'Read the last page', 'A list of everyone in this field, in nine different hands, going back to the founders. After the last entry, in Ysolde\'s writing: "Those I could not find out. Those I got wrong. Those who came after, when I am here too. Somebody go on."'),
  s4_first: S(-8, -58, 'stone', 'A stone turned face down', 'Feel underneath', 'It has been laid on its face, with care. There are letters under it. You can get two fingers in. They do not make a name. They make a groove, as deep as a knuckle, where a name was.'),
  s4_second: S(17, -76, 'stone', 'The edge of a stone', 'Feel along the edge', 'The founders are carved on this one, side by side, holding hands. There are nine of them. The last has a hand held out to the side, and in it, if you feel for it, there are the tips of four more fingers.'),
  s4_third: S(5, -102, 'page', 'A page folded very small', 'Unfold the page', 'It was pushed into a crack where the rain does not come. "We asked him to stand at a door for ever, and he said yes. One of us said: ask him if he knows what for ever is. We have agreed that this was not said."'),
  s5_wall: S(22, -52, 'candle', 'Outside the wall', 'Read out the empty line', 'They did not bury the tenth among the others. You light a candle on bare ground. You open the roll at the line that has been scratched out, and you read it aloud, exactly as it is written: the silence, and how deep it goes. Something draws breath to answer.'),

  /* ---------- The Sundering ---------- */
  e2_stag: S(42, 28, 'ribbon', 'A stag, standing', 'Look at the stag', 'It died on its feet, facing east, and it has not fallen over. There is no wound. Moss has started on its back. All around it the grass is combed flat in one direction, as if everything here had bowed.'),
  e2_echo: S(56, 34, 'lantern', 'The first Echo', 'Reach out', 'A hollow in the ground, shaped like a hand. A hand the size of a door, pressed down hard, as one does when trying to get up. In the middle of the palm something small is shining. It is not a stone. It is a note, held for a very long time by somebody who has forgotten the tune.\n\nWhen you reach for it, it goes out, and you can hear it behind your own ribs instead.'),
  e3_ring: S(-2, 139, 'stone', 'The middle of the ring', 'Ask who is there', 'Eight names are cut around the edge of the slab, one towards each stone. There is a place for a ninth. The name was there once. It has been chiselled out with great care, by somebody who wanted it to be noticed that it was missing.\n\nYou ask who is there. Eight silences turn to look at you. And then, from the empty place, from under it, from very far down, a ninth.'),
  e4_throne: S(103, -57, 'stone', 'Under the throne', 'Look into the crack', 'The seal burned the paving away. Below it there is a crack, no wider than a finger, with perfectly straight sides. It has no bottom. The king\'s workmen built round it. You can see where they tried to fill it, and with what, and how often. It goes south-west, under everything, as straight as a ruled line. Towards Hollowmere.'),
  e4_well: S(8.6, 57.4, 'stone', 'Under the well', 'Look into the well', 'You send a lamp down on a rope. Past the water line, behind the founders\' stonework, is the same crack, with the same straight sides. On one side of it the rock is grey. On the other side it is a colour that you have no word for, and there are stars in it.\n\nSomething has scratched a message on that side, long ago, in letters as tall as a man. It takes you a while to see that it is not a warning. It says: ARE YOU ALL RIGHT?'),

  /* ---------- Your people ---------- */
  h_lamp: S(38, 50, 'lantern', 'The late lamp', 'Light the lamp', 'The key fits. It should not, it was made for another village altogether, but they were all made by people with the same idea. The wick is dry. You breathe on it, as you were taught, and tell it who is late.'),
  h_page: S(-22, 88, 'stone', 'A marker in old elven', 'Read the marker', '"To those who stood with us on the last day, when they might have stood aside. We do not forget. Signed for all of us by" and then a neat square hole, exactly as large as one name.'),
  h_cup: S(-37, 50, 'satchel', 'A silver cup', 'Look into the cup', 'Empty, polished, and still cold. A card is folded into it: "Dearest. You left without your coat. We are not angry. The house is so quiet. Do come home before the ground opens. C."'),
  h_tracks: S(7, 2, 'stone', 'Tracks like dinner plates', 'Put your hand in one', 'Your hand does not fill it. It is warm. She stood here for most of the night, with her nose towards the wall, and breathed in: one, two, three, all the way up to the number of people in the village. Then she breathed in once more, for you.'),
  h_feather: S(13, 72, 'ribbon', 'A burned circle', 'Pick up the feather', 'One white feather, as long as your arm, standing upright on its point. Fine gold letters run down the shaft, in a hand that has never been in a hurry: "Subject has reached the seam. Do not assist. Observe."'),
  h_ember: S(-3, 63, 'stone', 'A smoking stone', 'Put your hand on it', 'It does not burn you. It has been waiting not to. A voice comes up through your palm, warm, reasonable and very tired: "Little coal. You belong to me. It was agreed, before you were born, by people who loved you." It waits. It really does seem to want an answer.'),
};
export type SpotId = keyof typeof defs;
/** Places where somebody waits, and what they say when they are called. The ground they stand on is in the quest. */
export const DUELS: Partial<Record<SpotId, { who: ChampionId; type: 'bandit' | 'wolf' | 'skeleton'; calls: string }>> = {
  n5_gap: { who: 'follower', type: 'bandit', calls: 'You are not her. But you have stood where she stands. You will do.' },
  c5_table: { who: 'steward', type: 'bandit', calls: 'Good evening. The House will have its own back. Do not get up.' },
  w5_place: { who: 'watcher', type: 'wolf', calls: 'It does not know you. It only knows that nobody may pass.' },
  s5_wall: { who: 'unwritten', type: 'skeleton', calls: 'WHO READ THAT? WHO READ THAT ALOUD?' },
};
export const DUELISTS = new Set(Object.values(DUELS).map((d) => d.who));
export const SPOTS: Record<SpotId, SpotDef> = defs;
export const SPOT_IDS = Object.keys(defs) as SpotId[];
