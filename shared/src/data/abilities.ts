import type { ClassId } from './progression';

export type School = 'physical' | 'holy' | 'arcane' | 'fire' | 'frost' | 'storm' | 'shadow' | 'nature' | 'blood';
export type AbilityId =
  | 'holy_strike' | 'shield_bash' | 'divine_shield' | 'consecration' | 'healing_light'
  | 'arcane_bolt' | 'fireball' | 'frost_nova' | 'lightning_strike' | 'arcane_shield'
  | 'swift_shot' | 'venom_arrow' | 'bramble_snare' | 'winds_grace' | 'rain_of_arrows'
  | 'cleave' | 'rend' | 'blood_howl' | 'crimson_feast' | 'whirlwind';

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
  /** Seconds between hits, for abilities that keep hitting an area. */
  interval: number;
  /** Mana gained when it hits. */
  gain: number;
  /** Damage left on the target, spread over `duration` seconds. */
  dot?: { base: number; coef: number };
  /** How the tooltip describes the main number. */
  verb?: 'Heals' | 'Absorbs'; per?: string;
}
const A = (d: Partial<AbilityDef> & Pick<AbilityDef, 'id' | 'cls' | 'slot' | 'name' | 'school' | 'description'>): AbilityDef => ({
  unlock: 1, mana: 0, cooldown: 1.5, castTime: 0, target: 'enemy', range: 3.6, radius: 0, base: 0, coef: 0, weapon: 0, duration: 0, speed: 0, power: 0, interval: 1, gain: 0, ...d,
});

export const ABILITIES: Record<AbilityId, AbilityDef> = {
  holy_strike: A({ id: 'holy_strike', cls: 'templar', slot: 1, name: 'Holy Strike', school: 'holy', description: 'A blow charged with dawnlight. Costs nothing and restores 4 mana on hit.', base: 8, coef: 0.6, weapon: 1, cooldown: 1.5, gain: 4 }),
  shield_bash: A({ id: 'shield_bash', cls: 'templar', slot: 2, name: 'Shield Bash', school: 'physical', description: 'Slam the target and stun it for 2 seconds. Interrupts attacks that are winding up.', mana: 14, cooldown: 8, base: 12, coef: 0.7, weapon: 0.4, duration: 2 }),
  divine_shield: A({ id: 'divine_shield', cls: 'templar', slot: 3, name: 'Divine Shield', school: 'holy', description: 'Golden wards cut all damage you take by 60% for 6 seconds.', unlock: 3, target: 'self', mana: 22, cooldown: 24, duration: 6, power: 0.6 }),
  consecration: A({ id: 'consecration', cls: 'templar', slot: 4, name: 'Consecration', school: 'holy', description: 'Hallow the ground around you for 6 seconds, burning every enemy within 6 metres each second.', unlock: 4, target: 'self', mana: 28, cooldown: 14, radius: 6, base: 5, coef: 0.32, duration: 6, per: ' each second' }),
  healing_light: A({ id: 'healing_light', cls: 'templar', slot: 5, name: 'Healing Light', school: 'holy', description: 'Call down light to restore a large part of your health.', unlock: 2, target: 'self', mana: 26, cooldown: 9, castTime: 0.8, base: 34, coef: 1.7, verb: 'Heals' }),
  arcane_bolt: A({ id: 'arcane_bolt', cls: 'arcanist', slot: 1, name: 'Arcane Bolt', school: 'arcane', description: 'A quick bolt of raw magic. Costs nothing and restores 3 mana on hit.', range: 28, base: 7, coef: 0.55, weapon: 1, cooldown: 1.4, speed: 30, gain: 3 }),
  fireball: A({ id: 'fireball', cls: 'arcanist', slot: 2, name: 'Fireball', school: 'fire', description: 'Hurl a sphere of flame that bursts on impact, scorching enemies within 3 metres of the target.', range: 28, mana: 16, cooldown: 5, castTime: 1.1, base: 20, coef: 1.25, weapon: 0.6, speed: 22, radius: 3 }),
  frost_nova: A({ id: 'frost_nova', cls: 'arcanist', slot: 3, name: 'Frost Nova', school: 'frost', description: 'Shatter the air around you, damaging enemies within 8 metres and slowing them by 60% for 5 seconds.', unlock: 2, target: 'self', mana: 20, cooldown: 12, radius: 8, base: 12, coef: 0.65, duration: 5, power: 0.6 }),
  lightning_strike: A({ id: 'lightning_strike', cls: 'arcanist', slot: 4, name: 'Lightning Strike', school: 'storm', description: 'Split the sky above a single enemy for massive damage.', unlock: 4, range: 30, mana: 30, cooldown: 14, castTime: 0.5, base: 42, coef: 2.3, weapon: 1 }),
  arcane_shield: A({ id: 'arcane_shield', cls: 'arcanist', slot: 5, name: 'Arcane Shield', school: 'arcane', description: 'Wrap yourself in runes that absorb damage for up to 10 seconds.', unlock: 3, target: 'self', mana: 24, cooldown: 20, duration: 10, base: 30, coef: 1.9, verb: 'Absorbs' }),
  swift_shot: A({ id: 'swift_shot', cls: 'ranger', slot: 1, name: 'Swift Shot', school: 'physical', description: 'A quick arrow on the move. Costs nothing and restores 3 mana on hit.', range: 28, base: 7, coef: 0.5, weapon: 1, cooldown: 1.4, speed: 38, gain: 3 }),
  venom_arrow: A({ id: 'venom_arrow', cls: 'ranger', slot: 2, name: 'Venom Arrow', school: 'nature', description: 'An arrow dipped in nightshade. The poison keeps working for 8 seconds.', range: 28, mana: 14, cooldown: 7, base: 8, coef: 0.5, weapon: 0.5, speed: 34, duration: 8, dot: { base: 14, coef: 0.95 } }),
  bramble_snare: A({ id: 'bramble_snare', cls: 'ranger', slot: 3, name: 'Bramble Snare', school: 'nature', description: 'Thorns burst from the ground and root every enemy within 5 metres of the target for 3 seconds.', unlock: 2, range: 26, mana: 18, cooldown: 14, radius: 5, base: 9, coef: 0.5, duration: 3 }),
  winds_grace: A({ id: 'winds_grace', cls: 'ranger', slot: 4, name: "Wind's Grace", school: 'nature', description: 'For 6 seconds you run 35% faster and take 45% less damage.', unlock: 3, target: 'self', mana: 18, cooldown: 20, duration: 6, power: 0.45 }),
  rain_of_arrows: A({ id: 'rain_of_arrows', cls: 'ranger', slot: 5, name: 'Rain of Arrows', school: 'physical', description: 'Arrows fall around the target for 4 seconds, striking everything within 5 metres and slowing it by 40%.', unlock: 4, range: 28, mana: 30, cooldown: 14, castTime: 0.5, radius: 5, base: 6, coef: 0.42, duration: 4, interval: 0.8, power: 0.4, per: ' per volley' }),
  cleave: A({ id: 'cleave', cls: 'reaver', slot: 1, name: 'Cleave', school: 'physical', description: 'A wide swing that hits the target and deals half damage to other enemies around you. Costs nothing and restores 4 mana.', base: 8, coef: 0.55, weapon: 1, cooldown: 1.6, radius: 3.8, gain: 4 }),
  rend: A({ id: 'rend', cls: 'reaver', slot: 2, name: 'Rend', school: 'blood', description: 'Tear a wound that bleeds for 8 seconds.', mana: 14, cooldown: 7, base: 7, coef: 0.4, weapon: 0.5, duration: 8, dot: { base: 16, coef: 1.05 } }),
  blood_howl: A({ id: 'blood_howl', cls: 'reaver', slot: 3, name: 'Blood Howl', school: 'blood', description: 'For 8 seconds you deal 25% more damage and take 15% less.', unlock: 2, target: 'self', mana: 18, cooldown: 20, duration: 8, power: 0.25 }),
  crimson_feast: A({ id: 'crimson_feast', cls: 'reaver', slot: 4, name: 'Crimson Feast', school: 'blood', description: 'A savage blow that heals you for 60% of the damage it deals.', unlock: 3, mana: 22, cooldown: 10, base: 18, coef: 1.1, weapon: 0.8, power: 0.6 }),
  whirlwind: A({ id: 'whirlwind', cls: 'reaver', slot: 5, name: 'Whirlwind', school: 'physical', description: 'Spin for 3 seconds, striking every enemy within 4.5 metres twice a second. You can move while you spin.', unlock: 4, target: 'self', mana: 28, cooldown: 14, radius: 4.5, base: 5, coef: 0.36, duration: 3, interval: 0.5, per: ' per strike' }),
};
const slots = (cls: ClassId) => Object.values(ABILITIES).filter((a) => a.cls === cls).sort((a, b) => a.slot - b.slot);
export const CLASS_ABILITIES: Record<ClassId, AbilityDef[]> = { templar: slots('templar'), arcanist: slots('arcanist'), ranger: slots('ranger'), reaver: slots('reaver') };
export const MAX_RANK = 5;
/** Each rank adds 12% to damage, healing and absorption. */
export const rankMultiplier = (rank: number) => 1 + 0.12 * (rank - 1);
