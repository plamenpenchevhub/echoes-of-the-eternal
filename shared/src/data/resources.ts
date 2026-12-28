import type { ClassId } from './progression';

/**
 * What a class spends on its abilities. The simulation keeps it in `save.mp`, whatever it is called on the screen.
 * `per second` numbers are shares of the maximum.
 */
export interface ResourceDef {
  name: string; color: string; light: string; text: string;
  /** A fixed maximum. Without one it grows with intelligence, as mana does. */
  max?: number;
  /** Gained each second in a fight. */
  fight: number;
  /** How quickly it returns to `rest` after five seconds of peace. */
  calm: number;
  /** Where it settles in peace. Some resources drain away to it. */
  rest: number;
  /** Size of the whole pool next to mana. Powers, potions and flat gains use it. */
  unit: number;
  /** Gained from each blow taken, and from each enemy that falls. */
  hurt?: number; kill?: number;
}
export type ResourceId = 'mana' | 'resolve' | 'focus' | 'essence' | 'spirit' | 'souls';
export const RESOURCES: Record<ResourceId, ResourceDef> = {
  mana: { name: 'Mana', color: '#2f63cf', light: '#a9c8ff', text: 'Returns slowly in a fight and quickly in peace. Intelligence raises it.', fight: 0.02, calm: 0.07, rest: 1, unit: 1 },
  resolve: { name: 'Resolve', color: '#c98a1e', light: '#ffe2a0', text: 'Grows by standing your ground: every blow you take gives some back. Intelligence raises it.', fight: 0.015, calm: 0.07, rest: 1, unit: 1, hurt: 0.04 },
  focus: { name: 'Focus', color: '#7a56c8', light: '#d8c6ff', text: 'Runs out in seconds and comes back in seconds. Spend it, then wait for your moment.', max: 100, fight: 0.1, calm: 0.2, rest: 1, unit: 0.8 },
  essence: { name: 'Blood Essence', color: '#a3182f', light: '#ff9aa6', text: 'Does not return by itself in a fight. Draw it with Sanguine Bolt, or pay for it with Blood Pact.', max: 100, fight: 0, calm: 0.08, rest: 0.5, unit: 0.8 },
  spirit: { name: 'Spirit', color: '#3f8f4a', light: '#c4f0b0', text: 'Rises with every blow you give or take, and settles again when the wood is quiet.', max: 100, fight: 0, calm: 0.06, rest: 0.3, unit: 0.8, hurt: 0.06 },
  souls: { name: 'Soul Fragments', color: '#2b9a94', light: '#b8fff2', text: 'A handful, never more. Soul Lance frees one, and so does every enemy that falls to you.', max: 8, fight: 0.012, calm: 0.08, rest: 0.4, unit: 0.1, kill: 0.25 },
};
export const CLASS_RESOURCE: Record<ClassId, ResourceId> = { templar: 'resolve', arcanist: 'mana', nightblade: 'focus', bloodweaver: 'essence', warden: 'spirit', soulbinder: 'souls', ranger: 'mana', reaver: 'mana' };
export const resourceOf = (cls: ClassId): ResourceDef => RESOURCES[CLASS_RESOURCE[cls]];
/** A cost or gain written for mana, in the resource of this class. */
export const inResource = (cls: ClassId, mana: number) => (mana ? Math.max(1, Math.round(mana * resourceOf(cls).unit)) : 0);
