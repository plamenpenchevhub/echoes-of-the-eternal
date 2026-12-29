import { dist2 } from '../math';
import { inHome, isFar, type FarId } from '../world/homeland';
import { FAR_MEMORIES, FAR_PLACE_LIST, type FarPlaceId } from './lands';

/** Middle of every place, in metres. Terrain, scenery and enemies are laid out around these. */
export const PLACES = {
  village: { x: 0, z: 50 },
  camp: { x: -100, z: 0 },
  graveyard: { x: 0, z: -80 },
  ruins: { x: 105, z: -60 },
  lake: { x: 95, z: 88 },
  crypt: { x: 0, z: -108 },
  oaths: { x: -2, z: 141 },
  farm: { x: -62, z: -72 },
  mire: { x: -100, z: -112 },
  keep: { x: -138, z: -47 },
  choir: { x: 61, z: -130 },
  boneyard: { x: 133, z: 0 },
  heartwood: { x: -134, z: 100 },
  falls: { x: -72, z: 132 },
  starfall: { x: 64, z: 138 },
  gate: { x: 0, z: 159 },
  colossus: { x: 66, z: -50 },
} as const;

/** Places the player can find. `r` is how close counts as being there. */
export type PlaceId = FarPlaceId | EldoriaPlaceId;
export type EldoriaPlaceId = 'village' | 'camp' | 'graveyard' | 'ruins' | 'lake' | 'oaths' | 'farm' | 'mire' | 'keep' | 'choir' | 'boneyard' | 'heartwood' | 'falls' | 'starfall' | 'gate' | 'colossus';
export interface PlaceDef { id: PlaceId; name: string; x: number; z: number; r: number; /** Said once, on arrival. */ line: string; /** Where the name stands on the map, if not in the middle. */ label?: { x: number; z: number } }
const at = (id: EldoriaPlaceId, name: string, r: number, line: string, label?: { x: number; z: number }): PlaceDef => ({ id, name, ...PLACES[id], r, line, label });
export const PLACE_LIST: PlaceDef[] = [
  at('village', 'Hollowmere Village', 46, 'The last lit village in Eldoria.', { x: 0, z: 4 }),
  at('camp', 'Ashfang Camp', 27, 'Smoke, bad meat, and nobody singing.', { x: -100, z: -24 }),
  at('graveyard', 'Field of Quiet Stones', 32, 'The stones all face the crypt. They were not set that way.', { x: 0, z: -54 }),
  at('ruins', 'Ruins of Vael', 24, 'A city of forty thousand. You could walk round what is left in a minute.', { x: 108, z: -84 }),
  at('lake', 'Mirrormere', 42, 'Still enough to show you the sky, and one bell tower too many.', { x: 95, z: 118 }),
  at('oaths', 'Ring of Oaths', 17, 'Eight stones. Each one is listening.', { x: -4, z: 124 }),
  at('farm', 'Withered Farm', 21, 'The table is still laid. The mill still turns, and grinds nothing.', { x: -56, z: -88 }),
  at('mire', 'Drowned Mire', 34, 'The road used to go through here. So did the village.', { x: -106, z: -138 }),
  at('keep', 'Harrow Keep', 22, 'Built to watch the pass. Whatever it was watching for came from behind.', { x: -140, z: -68 }),
  at('choir', 'The Broken Choir', 23, 'The roof is gone and the choir is not.', { x: 62, z: -154 }),
  at('boneyard', "Greymaw's Boneyard", 23, 'Something lay down here before there were trees.', { x: 134, z: 24 }),
  at('heartwood', 'The Heartwood', 20, 'The oldest thing in Eldoria that is still alive.', { x: -128, z: 122 }),
  at('falls', 'Weeping Falls', 18, 'They say the mountain has been crying since Vael fell. The mountain has not said why.', { x: -72, z: 152 }),
  at('starfall', 'Starfall Hollow', 20, 'The night it came down, every dog in Hollowmere faced this way and sat.', { x: 66, z: 160 }),
  at('gate', 'The Shut Gate', 16, 'The way south. It was locked from this side.', { x: 0, z: 172 }),
  at('colossus', 'The Fallen King', 12, 'He was ninety feet tall and looked towards Vael. He still does, from lower down.', { x: 62, z: -62 }),
];
export const PLACE_BY_ID = Object.fromEntries([...PLACE_LIST, ...FAR_PLACE_LIST].map((p) => [p.id, p])) as Record<PlaceId, PlaceDef>;
/** The place someone stands in. Where two overlap, the one whose middle is nearer in proportion wins. */
export function placeAt(x: number, z: number): PlaceDef | null {
  let best: PlaceDef | null = null, near = 1;
  for (const p of inHome(x) ? FAR_PLACE_LIST : PLACE_LIST) { const d = dist2(x, z, p.x, p.z) / p.r; if (d < near) { near = d; best = p; } }
  return best;
}

/** Old travellers' stones. Once touched, they carry you to any other stone you have touched. */
/** Every people also has a stone at home. It answers only to its own. The far lands have one each, and ask for nothing but strength. */
export type StoneId = PlaceId | 'home' | FarId;
export const farStoneId = (id: unknown): id is FarId => typeof id === 'string' && isFar(id);
export interface WaystoneDef { id: PlaceId; x: number; z: number }
export const WAYSTONES: WaystoneDef[] = [
  { id: 'village', x: -5, z: 22 }, { id: 'graveyard', x: -6, z: -52 }, { id: 'ruins', x: 92, z: -43 }, { id: 'lake', x: 61, z: 71 },
  { id: 'farm', x: -56, z: -56 }, { id: 'choir', x: 53, z: -109 }, { id: 'boneyard', x: 114, z: 2 }, { id: 'heartwood', x: -117, z: 95 }, { id: 'gate', x: 7, z: 152 },
];
export const WAYSTONE_BY_ID = Object.fromEntries(WAYSTONES.map((w) => [w.id, w])) as Partial<Record<PlaceId, WaystoneDef>>;

/** Echoes of people who were here before. Each is a few seconds of somebody else's day. `up` lifts one onto something you can climb. */
export interface MemoryDef { id: string; place: PlaceId; x: number; z: number; up?: number; title: string; text: string }
export const MEMORIES: MemoryDef[] = [
  { id: 'well', place: 'village', x: 13.4, z: 60.6, title: 'The Bucket', text: '"Do not look down when you draw it up," a girl tells her brother. "Why?" "Because then it knows you are thirsty." He looks. They both laugh, and then only one of them does.' },
  { id: 'fire', place: 'camp', x: -98, z: 3.4, title: 'Four Bowls', text: 'Four men share a pot of soup. One says his hands have gone black. The others say it is only soot. He keeps washing them. By the bottom of the pot, all four are washing.' },
  { id: 'mason', place: 'graveyard', x: -24, z: -74, title: "The Mason's Count", text: '"One hundred and twelve stones," says the mason, "and one hundred and twelve names." He counts again before dark. One hundred and thirteen. He knows the lettering on the last one. It is his.' },
  { id: 'market', place: 'ruins', x: 97, z: -68, title: 'Market Day in Vael', text: 'So many voices. Someone sells oranges. Someone swears the price is a crime. A bell rings and nobody looks up, because the bells ring every day, and it is only noon, and there is always more time.' },
  { id: 'ferry', place: 'lake', x: 83.4, z: 82.8, up: 1.7, title: 'The Ferryman', text: '"There was a village under there," the ferryman tells his passenger. "They heard the water coming and rang the bell to warn us." He stops rowing. "We heard it. We thought it was a wedding."' },
  { id: 'miller', place: 'farm', x: -55, z: -78, title: 'A Good Year', text: 'The miller holds his daughter up to the sails. "See? The wind works for us." She asks who the wind worked for before. He has never thought about it. He thinks about it for the rest of the evening.' },
  { id: 'lantern', place: 'mire', x: -108, z: -118, title: 'Follow the Light', text: 'A woman walks the boards with a green lantern, calling a name. Behind her, further out, something else has learned to carry a lantern. It has learned the name too.' },
  { id: 'watch', place: 'keep', x: -146, z: -53.4, up: 7.2, title: 'Red Ledger', text: 'Three soldiers share the last biscuit on the tower. The bridge is gone and the stair is narrow. "Somebody has to hold it," says one of the men, looking at his boots. The woman is already buckling her helmet. "Put it on my account," she says.' },
  { id: 'rehearsal', place: 'choir', x: 61, z: -141.5, title: 'Rehearsal', text: 'Boys in white, bored, scratching. "Again," says the choirmaster, gently, "and this time as if somebody were listening." They sing. In the silence afterwards somebody, somewhere under the floor, applauds.' },
  { id: 'hunter', place: 'boneyard', x: 133, z: -19, title: 'Teeth', text: 'A hunter and his apprentice stand inside the ribs, out of the rain. "What killed it?" asks the boy. The hunter shows him: every rib is gnawed, all along the inside. "It was not killed," he says. "It was left."' },
  { id: 'lovers', place: 'heartwood', x: -138, z: 93.5, title: 'Two Names', text: 'They carve their names in the bark and promise to come back when the letters have healed. The oak remembers. It has kept the letters open for three hundred years, in case they are only late.' },
  { id: 'pilgrim', place: 'falls', x: -81, z: 136, title: 'What the Water Says', text: 'A pilgrim fills a flask. He came to ask the mountain a question, and he has walked a year to do it. He listens for a long time. "Oh," he says at last, and he pours the water back.' },
  { id: 'stargazer', place: 'starfall', x: 59, z: 141, title: 'A Wish', text: '"Quick, make a wish!" Two old friends on a blanket, a bottle between them. The light grows. "I wished it would last longer," says one. It is as bright as noon now. "Edda," says the other. "It is not going past."' },
  { id: 'porter', place: 'gate', x: -7, z: 156, title: 'The Gatekeeper', text: 'Rain on helmets. "Once this is shut it does not open again," says the gatekeeper. "Anybody who wants to be on the other side goes now." Nobody moves. Then, from the back of the line, a child: "Which side is the bad one?"' },
  { id: 'sculptor', place: 'colossus', x: 60, z: -53, title: 'A Likeness', text: '"Majesty, I have made the face kind, as you asked." The king studies it for a while. "It is a very good likeness," he says, "of my brother." The sculptor does not ask which of them he is speaking to.' },
  ...FAR_MEMORIES,
];
/** Chests of the far places. What is in them stands in `enemies.ts`. */
export const FAR_CHESTS = [{ x: -79.5, z: -111 }, { x: -143.5, z: -60 }, { x: 66.5, z: -143.5 }, { x: 127.5, z: -24 }, { x: -81.5, z: 129.5 }, { x: 69, z: 145 }, { x: 8, z: 156 }, { x: 72, z: -47 }, { x: -52.5, z: -81.5 }];
/** Finding this many memories also uncovers a rune. */
export const MEMORY_GIFTS = [5, 10, 15, MEMORIES.length] as const;
/** Experience for a first arrival and for a memory, as a share of the next level. */
export const PLACE_XP = 0.05, MEMORY_XP = 0.04;
