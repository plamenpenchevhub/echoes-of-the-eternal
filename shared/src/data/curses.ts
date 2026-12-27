import type { PowerId } from './powers';

export type CurseId = 'blood' | 'moon';
export interface CurseDef { id: CurseId; name: string; place: string; label: string; color: string; x: number; z: number; story: string; power: PowerId; gifts: string[]; price: string[] }
export const CURSE_LEVEL = 4;
export const CURE_COST = 120;
/** Kills under the curse that deepen it. Deeper means more power and a higher price. */
export const CURSE_DEPTHS = [0, 30, 90] as const;
/** Values for each depth. */
export const BLOOD = { leech: [0.08, 0.11, 0.14], dark: [0.1, 0.15, 0.2], day: [0.1, 0.12, 0.14] };
export const MOON = { form: [0.35, 0.5, 0.65], tame: [0.06, 0.08, 0.1], mana: 0.15 };
export const MARKUP = 1.25;
const pct = (n: number) => `${Math.round(n * 100)}%`;
export const CURSES: Record<CurseId, CurseDef> = {
  blood: { id: 'blood', name: 'The Red Thirst', place: 'The Red Chalice, in the crypt hall', label: 'Look into the Red Chalice', color: '#ff4a5a', x: 6.4, z: -143.6, power: 'mist_form', story: 'The chalice is full, although nobody has filled it for a thousand years. It is warm. It knows your name, and it is saying it very politely.',
    gifts: ['You heal for {leech} of all damage you deal.', 'In the dark you deal {dark} more damage. Night and the crypt count as dark.', 'You can become mist.'], price: ['In daylight you deal {day} less damage, and your wounds do not close by themselves.', 'Health potions give you only half.', 'Villagers charge you a quarter more.'] },
  moon: { id: 'moon', name: "The Wolf's Bargain", place: "The Moonstone, in Greymaw's wood", label: 'Touch the Moonstone', color: '#a9c8ff', x: 139.5, z: -8.5, power: 'beast_form', story: 'Claw marks cover the stone as high as a man can reach, and then higher. Lay your hand in the deepest one. It fits.',
    gifts: ['You can become the beast. Its bites deal {form} more damage.', 'You see the pack in every shadow: 6% critical chance.'], price: ['Outside beast form you deal {tame} less damage.', 'You have 15% less mana.', 'Villagers charge you a quarter more, and bar their doors to you at night.'] },
};
export const CURSE_IDS = Object.keys(CURSES) as CurseId[];
export const curseDepth = (kills: number) => CURSE_DEPTHS.filter((n) => kills >= n).length as 1 | 2 | 3;
/** Curse texts with the numbers for a depth. */
export function curseLines(id: CurseId, kind: 'gifts' | 'price', depth: number) {
  const i = depth - 1, v: Record<string, number> = { leech: BLOOD.leech[i], dark: BLOOD.dark[i], day: BLOOD.day[i], form: MOON.form[i], tame: MOON.tame[i] };
  return CURSES[id][kind].map((s) => s.replace(/\{(\w+)\}/g, (_, k: string) => pct(v[k])));
}
