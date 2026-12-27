import type { School } from './abilities';

/** Skills that grow by being used. Each damage school is one, so what you fight with shapes you. */
export type Discipline = School | 'evasion' | 'endurance' | 'mending' | 'swiftness';
export interface DisciplineDef { id: Discipline; name: string; how: string; each: string; mastery: { name: string; text: string }; /** Work needed for rank 1. Later ranks need more. */ base: number; color: string }
const D = (id: Discipline, name: string, color: string, base: number, how: string, each: string, mastery: string, text: string): DisciplineDef => ({ id, name, color, base, how, each, mastery: { name: mastery, text } });
const hit = (s: string) => `Deal ${s} damage.`, more = (s: string) => `+2% ${s} damage`;
export const DISCIPLINES: Record<Discipline, DisciplineDef> = {
  physical: D('physical', 'Steel', '#ffe2b8', 450, hit('physical'), more('physical'), 'Weapon-Wise', 'Your physical hits ignore half of the target\'s armour.'),
  holy: D('holy', 'Light', '#ffd76a', 450, hit('holy'), more('holy'), 'Warmth', 'You heal for 5% of your holy damage.'),
  arcane: D('arcane', 'Arcana', '#c08bff', 450, hit('arcane'), more('arcane'), 'Wellspring', 'You regain mana worth 4% of your arcane damage.'),
  fire: D('fire', 'Fire', '#ff7a2e', 450, hit('fire'), more('fire'), 'Embers', 'Your fire keeps burning for another 25% of its damage over 4 seconds.'),
  frost: D('frost', 'Frost', '#8fe3ff', 450, hit('frost'), more('frost'), 'Bitter Cold', 'Your frost slows by 25% for 3 seconds.'),
  storm: D('storm', 'Storm', '#a9c8ff', 450, hit('storm'), more('storm'), 'Live Wire', 'Your storm damage is 12% more likely to be critical.'),
  shadow: D('shadow', 'Shadow', '#3dffc4', 450, hit('shadow'), more('shadow'), 'Soul Sip', 'You heal for 8% of your shadow damage.'),
  nature: D('nature', 'Wild', '#8ee06a', 450, hit('nature'), more('nature'), 'Withering', 'Enemies you hurt with nature deal 12% less damage for 5 seconds.'),
  blood: D('blood', 'Blood', '#ff4a5a', 450, hit('blood'), more('blood'), 'Red Mercy', 'Your blood damage is 20% higher against enemies below half health.'),
  evasion: D('evasion', 'Evasion', '#cfe0ff', 2.5, 'Dodge through attacks.', '+3% faster dodge recovery', 'Counterstep', 'After you dodge an attack, your next hit deals 40% more damage.'),
  endurance: D('endurance', 'Endurance', '#e0a07a', 110, 'Take damage and live.', '+1% maximum health', 'Scar Tissue', 'You take 8% less damage.'),
  mending: D('mending', 'Mending', '#9dff9a', 130, 'Heal yourself.', '+2% healing', 'Overflow', 'A quarter of what you heal also becomes a shield.'),
  swiftness: D('swiftness', 'Wayfaring', '#e8dcc0', 180, 'Travel on foot.', '+0.6% speed', 'Second Wind', 'Your mana returns twice as fast while you fight.'),
};
export const DISCIPLINE_IDS = Object.keys(DISCIPLINES) as Discipline[];
export const GROWTH_CAP = 10, MASTERY_RANK = 5;
/** Total work for a rank. */
export const growthNeed = (d: Discipline, rank: number) => Math.round(DISCIPLINES[d].base * Math.pow(rank, 1.7));
export function growthRank(d: Discipline, work: number) { let r = 0; while (r < GROWTH_CAP && work >= growthNeed(d, r + 1)) r++; return r; }
