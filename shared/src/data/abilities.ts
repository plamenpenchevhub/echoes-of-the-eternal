import type { ClassId } from './progression';

export type School = 'physical' | 'holy' | 'arcane' | 'fire' | 'frost' | 'storm' | 'shadow';
export type AbilityId =
  | 'holy_strike' | 'shield_bash' | 'divine_shield' | 'consecration' | 'healing_light'
  | 'arcane_bolt' | 'fireball' | 'frost_nova' | 'lightning_strike' | 'arcane_shield';

export interface AbilityDef {
  id: AbilityId; cls: ClassId; slot: 1 | 2 | 3 | 4 | 5; name: string; school: School;
  description: string; unlock: number; mana: number; cooldown: number; castTime: number;
  /** 'enemy' needs a target, 'self' never does. */
  target: 'enemy' | 'self';
  range: number; radius: number; base: number; coef: number; weapon: number; duration: number;
  /** Projectile speed in m/s. 0 lands instantly. */
  speed: number;
  /** Stun, slow, shield or tick strength, depending on the ability. */
  power: number;
}
const A = (d: Partial<AbilityDef> & Pick<AbilityDef, 'id' | 'cls' | 'slot' | 'name' | 'school' | 'description'>): AbilityDef => ({
  unlock: 1, mana: 0, cooldown: 1.5, castTime: 0, target: 'enemy', range: 3.6, radius: 0, base: 0, coef: 0, weapon: 0, duration: 0, speed: 0, power: 0, ...d,
});

export const ABILITIES: Record<AbilityId, AbilityDef> = {
  holy_strike: A({ id: 'holy_strike', cls: 'templar', slot: 1, name: 'Holy Strike', school: 'holy', description: 'A blow charged with dawnlight. Costs nothing and restores 4 mana on hit.', base: 8, coef: 0.6, weapon: 1, cooldown: 1.5 }),
  shield_bash: A({ id: 'shield_bash', cls: 'templar', slot: 2, name: 'Shield Bash', school: 'physical', description: 'Slam the target and stun it for 2 seconds. Interrupts attacks that are winding up.', mana: 14, cooldown: 8, base: 12, coef: 0.7, weapon: 0.4, duration: 2 }),
  divine_shield: A({ id: 'divine_shield', cls: 'templar', slot: 3, name: 'Divine Shield', school: 'holy', description: 'Golden wards cut all damage you take by 60% for 6 seconds.', unlock: 3, target: 'self', mana: 22, cooldown: 24, duration: 6, power: 0.6 }),
  consecration: A({ id: 'consecration', cls: 'templar', slot: 4, name: 'Consecration', school: 'holy', description: 'Hallow the ground around you for 6 seconds, burning every enemy within 6 metres each second.', unlock: 4, target: 'self', mana: 28, cooldown: 14, radius: 6, base: 5, coef: 0.32, duration: 6 }),
  healing_light: A({ id: 'healing_light', cls: 'templar', slot: 5, name: 'Healing Light', school: 'holy', description: 'Call down light to restore a large part of your health.', unlock: 2, target: 'self', mana: 26, cooldown: 9, castTime: 0.8, base: 34, coef: 1.7 }),
  arcane_bolt: A({ id: 'arcane_bolt', cls: 'arcanist', slot: 1, name: 'Arcane Bolt', school: 'arcane', description: 'A quick bolt of raw magic. Costs nothing and restores 3 mana on hit.', range: 28, base: 7, coef: 0.55, weapon: 1, cooldown: 1.4, speed: 30 }),
  fireball: A({ id: 'fireball', cls: 'arcanist', slot: 2, name: 'Fireball', school: 'fire', description: 'Hurl a sphere of flame that bursts on impact, scorching enemies within 3 metres of the target.', range: 28, mana: 16, cooldown: 5, castTime: 1.1, base: 20, coef: 1.25, weapon: 0.6, speed: 22, radius: 3 }),
  frost_nova: A({ id: 'frost_nova', cls: 'arcanist', slot: 3, name: 'Frost Nova', school: 'frost', description: 'Shatter the air around you, damaging enemies within 8 metres and slowing them by 60% for 5 seconds.', unlock: 2, target: 'self', mana: 20, cooldown: 12, radius: 8, base: 12, coef: 0.65, duration: 5, power: 0.6 }),
  lightning_strike: A({ id: 'lightning_strike', cls: 'arcanist', slot: 4, name: 'Lightning Strike', school: 'storm', description: 'Split the sky above a single enemy for massive damage.', unlock: 4, range: 30, mana: 30, cooldown: 14, castTime: 0.5, base: 42, coef: 2.3, weapon: 1 }),
  arcane_shield: A({ id: 'arcane_shield', cls: 'arcanist', slot: 5, name: 'Arcane Shield', school: 'arcane', description: 'Wrap yourself in runes that absorb damage for up to 10 seconds.', unlock: 3, target: 'self', mana: 24, cooldown: 20, duration: 10, base: 30, coef: 1.9 }),
};
export const CLASS_ABILITIES: Record<ClassId, AbilityDef[]> = {
  templar: Object.values(ABILITIES).filter((a) => a.cls === 'templar').sort((a, b) => a.slot - b.slot),
  arcanist: Object.values(ABILITIES).filter((a) => a.cls === 'arcanist').sort((a, b) => a.slot - b.slot),
};
export const MAX_RANK = 5;
/** Each rank adds 12% to damage, healing and absorption. */
export const rankMultiplier = (rank: number) => 1 + 0.12 * (rank - 1);
