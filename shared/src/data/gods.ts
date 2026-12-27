import type { School } from './abilities';
import type { PowerId } from './powers';
import { PLACES } from '../world/terrain';

export type GodId = 'hel' | 'skadi' | 'hecate' | 'ares' | 'morrigan' | 'cernunnos' | 'perun' | 'veles';
export interface GodDef {
  id: GodId; name: string; people: 'Norse' | 'Greek' | 'Celtic' | 'Slavic'; title: string; color: string; school: School;
  voice: string;
  /** What earns favour. Kills are counted in `earnFavour`. */
  deed: string;
  first: { name: string; text: string }; miracle: PowerId; third: { name: string; text: string };
}
/** Favour needed for the miracle and for the last gift. The first gift comes with the oath. */
export const FAVOUR = [0, 80, 260] as const;
export const FAVOUR_MAX = 400;
/** Levels at which the first and second oath can be sworn. */
export const OATH_LEVELS = [3, 6] as const;
export const GODS: Record<GodId, GodDef> = {
  hel: { id: 'hel', name: 'Hel', people: 'Norse', title: 'Keeper of the unremembered', color: '#7fb8c9', school: 'shadow', voice: 'Everyone comes to me in the end. You may as well arrive with a gift.', deed: 'Lay the undead to rest.', first: { name: 'Grave Tithe', text: 'An enemy you kill bursts with grave cold, striking others within 5 metres.' }, miracle: 'open_gate', third: { name: 'Not Yet Yours', text: 'Once every 90 seconds, a blow that would kill you leaves you with a quarter of your health.' } },
  skadi: { id: 'skadi', name: 'Skadi', people: 'Norse', title: 'Huntress of the long winter', color: '#a9e4ff', school: 'frost', voice: 'Run them down slowly. The mountain is in no hurry, and neither am I.', deed: 'Kill enemies that are slowed, rooted or stunned.', first: { name: 'Winter Tracks', text: 'Your basic attacks slow by 30%, and you deal 12% more damage to slowed, rooted or stunned enemies.' }, miracle: 'avalanche', third: { name: 'Patient Hunter', text: 'Your first hit on an unhurt enemy deals 70% more damage.' } },
  hecate: { id: 'hecate', name: 'Hecate', people: 'Greek', title: 'She who stands at the crossroads', color: '#c79bff', school: 'arcane', voice: 'Three roads, child. I have never understood why people take only one.', deed: 'Use echo powers and miracles against enemies.', first: { name: 'Third Road', text: 'Every third ability you use costs no mana.' }, miracle: 'three_torches', third: { name: 'Threefold', text: 'An ability has a 20% chance to be ready again at once.' } },
  ares: { id: 'ares', name: 'Ares', people: 'Greek', title: 'The red joy of battle', color: '#ff6a4a', school: 'blood', voice: 'Outnumbered? No. Well supplied.', deed: 'Kill an enemy while another is fighting you.', first: { name: 'Battle Fever', text: 'Each hit gives you 2% more damage, up to 20%. It fades after 5 seconds without a hit.' }, miracle: 'war_cry', third: { name: 'No Retreat', text: 'With two or more enemies within 8 metres, you deal 15% more damage and take 15% less.' } },
  morrigan: { id: 'morrigan', name: 'The Morrigan', people: 'Celtic', title: 'Washer at the ford', color: '#b56a86', school: 'shadow', voice: 'I was washing your shirt this morning. There is still time to change whose blood is on it.', deed: 'Kill enemies while you are below half health.', first: { name: 'Marked for Crows', text: 'Your critical chance is 15% higher against enemies below half health.' }, miracle: 'murder_of_crows', third: { name: 'The Ford', text: 'Below 40% health you deal 30% more damage and heal for 6% of it.' } },
  cernunnos: { id: 'cernunnos', name: 'Cernunnos', people: 'Celtic', title: 'Antlered lord of the wild', color: '#8ee06a', school: 'nature', voice: 'The wolves are sick, and the axes never stop. Help me with one or the other.', deed: 'Put down maddened wolves and the bandits who burn the wood.', first: { name: 'Sap and Marrow', text: 'You recover 1% of your health each second, even while fighting.' }, miracle: 'living_wood', third: { name: 'Thornhide', text: 'Whoever hits you takes half as much back, before your armour.' } },
  perun: { id: 'perun', name: 'Perun', people: 'Slavic', title: 'Thunder over the oak', color: '#8fb4ff', school: 'storm', voice: 'Stand up straight. If you must be struck by lightning, be the one holding it.', deed: 'Finish enemies with critical hits.', first: { name: 'Thunderstruck', text: 'Your critical chance is 4% higher, and critical hits call lightning on the target and one enemy near it.' }, miracle: 'axe_of_perun', third: { name: 'Stormstep', text: 'Your dodge leaves lightning where you stood, striking enemies within 4 metres.' } },
  veles: { id: 'veles', name: 'Veles', people: 'Slavic', title: 'Horned lord of cattle, coin and the dead below', color: '#d9b35a', school: 'nature', voice: 'Perun shouts. I prefer to be owed.', deed: 'Dodge attacks, open chests and search the fallen.', first: { name: 'Snake in the Grass', text: 'After you dodge an attack, your next hit deals 80% more damage. You find 50% more gold.' }, miracle: 'shed_skin', third: { name: 'The Hoard', text: 'You deal 1% more damage for every 40 gold you carry, up to 18%.' } },
};
export const GOD_IDS = Object.keys(GODS) as GodId[];
export const favourRank = (favour: number) => FAVOUR.filter((f) => favour >= f).length as 1 | 2 | 3;
/** The Ring of Oaths, south of the village. One stone for each god. */
export const RING = { ...PLACES.oaths, r: 8.5 };
export const OATH_STONES = GOD_IDS.map((god, i) => { const a = ((i + 0.5) / GOD_IDS.length) * Math.PI * 2; return { god, x: RING.x + Math.sin(a) * RING.r, z: RING.z + Math.cos(a) * RING.r, rot: a + Math.PI }; });
