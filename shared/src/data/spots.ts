/** Small things to find and read. Each belongs to one quest and is only there while that quest runs. */
export type SpotLook = 'candle' | 'stone' | 'satchel' | 'lantern' | 'blade' | 'ribbon' | 'page';
export interface SpotDef { x: number; z: number; look: SpotLook; /** Heading of the page. */ name: string; /** What the E key offers. */ act: string; text: string }
const S = (x: number, z: number, look: SpotLook, name: string, act: string, text: string): SpotDef => ({ x, z, look, name, act, text });

const defs = {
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
};
export type SpotId = keyof typeof defs;
export const SPOTS: Record<SpotId, SpotDef> = defs;
export const SPOT_IDS = Object.keys(defs) as SpotId[];
