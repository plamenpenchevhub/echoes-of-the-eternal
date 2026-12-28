import type { ClassId } from './progression';

export type School = 'physical' | 'holy' | 'arcane' | 'fire' | 'frost' | 'storm' | 'shadow' | 'nature' | 'blood';
export type AbilityId =
  | 'holy_strike' | 'shield_bash' | 'divine_shield' | 'consecration' | 'healing_light'
  | 'arcane_bolt' | 'fireball' | 'frost_nova' | 'lightning_strike' | 'arcane_shield'
  | 'swift_shot' | 'venom_arrow' | 'bramble_snare' | 'winds_grace' | 'rain_of_arrows'
  | 'cleave' | 'rend' | 'blood_howl' | 'crimson_feast' | 'whirlwind'
  | DeepId;
/** Deep spells do little when pressed at random. Each asks for a plan, a moment or a place. */
export type DeepId =
  | 'verdict' | 'answering_shield' | 'road_of_light'
  | 'final_sentence' | 'mirror_page' | 'falling_star'
  | 'forty_first_arrow' | 'fox_step' | 'briar_line'
  | 'red_reckoning' | 'open_guard' | 'shared_debt';

export interface AbilityDef {
  id: AbilityId; cls: ClassId; slot: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; name: string; school: School;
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
  deep?: DeepRules;
}
/** What a deep spell asks of the player. */
export interface DeepRules {
  /** `omens`: set things up, then spend them. `answer`: read a heavy attack. `place`: mind where everyone stands. */
  kind: 'omens' | 'answer' | 'place';
  /** What to think about before pressing the key. */
  ask: string;
  /** The three things that make it strong, for `omens`. */
  omens?: [string, string, string];
  /** Moving breaks the cast. */
  still?: true;
  /** Pressed twice: the name of what the first press leaves behind, and the seconds to press again. */
  twice?: { name: string; seconds: number };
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

  verdict: A({ id: 'verdict', cls: 'templar', slot: 6, name: 'Verdict', school: 'holy', description: 'The light weighs your target. It strikes harder for each omen. On hallowed ground it judges every enemy standing there, and under your Divine Shield it heals you.', unlock: 4, mana: 26, cooldown: 16, range: 5, base: 26, coef: 1.5, weapon: 1,
    deep: { kind: 'omens', omens: ['Stunned', 'On your Consecration', 'Divine Shield on you'], ask: 'Which of your other spells do you spend first, so that all three are true at the same moment?' } }),
  answering_shield: A({ id: 'answering_shield', cls: 'templar', slot: 7, name: 'Answering Shield', school: 'holy', description: 'Plant your shield for 0.9 seconds. It stops everything. A heavy attack, the kind that marks the ground, is thrown back and stuns its owner for 2.5 seconds.', unlock: 5, target: 'self', mana: 14, cooldown: 13, base: 16, coef: 0.9, weapon: 0.6, duration: 2.5, power: 2.2,
    deep: { kind: 'answer', ask: 'Is a heavy attack about to land? The harder it would have hit you, the harder it returns.' } }),
  road_of_light: A({ id: 'road_of_light', cls: 'templar', slot: 8, name: 'Road of Light', school: 'holy', description: 'Set a lantern at your feet, then walk. Press again, and a road of light burns every enemy between you and the lantern. The longer the road, the hotter it burns, up to 14 metres.', unlock: 6, target: 'self', mana: 30, cooldown: 20, range: 22, radius: 1.5, base: 30, coef: 1.9, weapon: 1,
    deep: { kind: 'place', twice: { name: 'lantern', seconds: 12 }, ask: 'Where must you stand so that all of them are on the road?' } }),

  final_sentence: A({ id: 'final_sentence', cls: 'arcanist', slot: 6, name: 'Final Sentence', school: 'arcane', description: 'Fireball, Frost Nova and Lightning Strike each write a sign on the enemies they strike. This reads the signs on your target, and spends them. Ember and Rime shatter and stun it. Ember and Storm explode around it. Rime and Storm root everything near it. All three do all of that at once.', unlock: 4, range: 30, mana: 28, cooldown: 14, castTime: 0.6, radius: 7, base: 32, coef: 1.8, weapon: 0.8,
    deep: { kind: 'omens', omens: ['Ember sign', 'Rime sign', 'Storm sign'], ask: 'Which pair do you need now, or can you keep the signs alive until you have all three?' } }),
  mirror_page: A({ id: 'mirror_page', cls: 'arcanist', slot: 7, name: 'Mirror Page', school: 'arcane', description: 'Hold up an empty page for 0.9 seconds. It stops everything. A heavy attack, the kind that marks the ground, is written on it and read back to its owner. You regain 25% of your mana, and it leaves one sign that the enemy was missing.', unlock: 5, target: 'self', mana: 10, cooldown: 15, base: 18, coef: 1, weapon: 0.6, power: 2,
    deep: { kind: 'answer', ask: 'Is a heavy attack about to land? And which sign will it write for you?' } }),
  falling_star: A({ id: 'falling_star', cls: 'arcanist', slot: 8, name: 'Falling Star', school: 'fire', description: 'Call a star down on the ground where you stand. It lands 2.5 seconds later. It is deadly at the centre and weak at the edge, 7 metres out. It does not care who called it, and will burn you too.', unlock: 6, target: 'self', mana: 36, cooldown: 24, radius: 7, base: 62, coef: 3.6, weapon: 1.4,
    deep: { kind: 'place', ask: 'How do you gather them here, hold them here, and be gone yourself?' } }),

  forty_first_arrow: A({ id: 'forty_first_arrow', cls: 'ranger', slot: 6, name: 'The Forty-First Arrow', school: 'physical', description: 'Draw for 1.6 seconds without taking a step. It strikes harder for each omen. If your Venom Arrow is still working, the rest of the poison is released at once.', unlock: 4, range: 32, mana: 24, cooldown: 15, castTime: 1.6, base: 44, coef: 2.5, weapon: 1.6,
    deep: { kind: 'omens', omens: ['14 m away or more', 'Rooted, slowed or stunned', 'Your Venom Arrow in it'], still: true, ask: 'Can you poison it, hold it, get away from it, and still have time to stand and draw?' } }),
  fox_step: A({ id: 'fox_step', cls: 'ranger', slot: 7, name: 'Fox Step', school: 'nature', description: 'Listen for 0.9 seconds. Nothing touches you. A heavy attack, the kind that marks the ground, finds only leaves: you land up to 11 metres away, and thorns cut its owner and root it for 3 seconds.', unlock: 5, target: 'self', mana: 12, cooldown: 14, base: 14, coef: 0.8, weapon: 0.5, duration: 3, power: 1.6,
    deep: { kind: 'answer', ask: 'Is a heavy attack about to land? You will be far away, and it will be rooted. What do you shoot next?' } }),
  briar_line: A({ id: 'briar_line', cls: 'ranger', slot: 8, name: 'Briar Line', school: 'nature', description: 'Set a stake at your feet, then walk. Press again to tie a line of briars to it, 3 to 14 metres long, for 15 seconds. Each enemy that runs into it is cut deeply and rooted for 2.5 seconds, once.', unlock: 6, target: 'self', mana: 26, cooldown: 20, range: 14, base: 34, coef: 2.1, weapon: 1, duration: 15, power: 2.5,
    deep: { kind: 'place', twice: { name: 'stake', seconds: 12 }, ask: 'Which way will they come at you, and is the line between you and them?' } }),

  red_reckoning: A({ id: 'red_reckoning', cls: 'reaver', slot: 6, name: 'Red Reckoning', school: 'blood', description: 'Pay 20% of the health you have left. It strikes harder for each omen. If it kills, you get back twice what you paid, and it is ready again at once.', unlock: 4, mana: 14, cooldown: 14, base: 36, coef: 2.1, weapon: 1.3,
    deep: { kind: 'omens', omens: ['Bleeding from your Rend', 'Blood Howl on you', 'Below 40% health'], ask: 'Will this blow end it? If not, can you afford the price?' } }),
  open_guard: A({ id: 'open_guard', cls: 'reaver', slot: 7, name: 'Open Guard', school: 'blood', description: 'Drop your guard for 0.9 seconds. Light blows still hurt. A heavy attack, the kind that marks the ground, does half its damage, and you return it threefold and leave the enemy bleeding as if from Rend.', unlock: 5, target: 'self', mana: 8, cooldown: 12, base: 18, coef: 1, weapon: 0.8, power: 3,
    deep: { kind: 'answer', ask: 'Is a heavy attack about to land? And will you still be standing after half of it?' } }),
  shared_debt: A({ id: 'shared_debt', cls: 'reaver', slot: 8, name: 'Shared Debt', school: 'blood', description: 'Bind your target to as many as three enemies within 10 metres of it for 9 seconds. Each takes 45% of the damage you deal to any other. When one dies, the debt bursts on the rest and stuns them for 1.5 seconds.', unlock: 6, range: 14, mana: 28, cooldown: 22, radius: 10, base: 24, coef: 1.4, weapon: 0.8, duration: 9, power: 0.45, per: ' when one dies',
    deep: { kind: 'place', ask: 'Are enough of them close together? Then which one do you kill first?' } }),
};
const slots = (cls: ClassId, deep = false) => Object.values(ABILITIES).filter((a) => a.cls === cls && !!a.deep === deep).sort((a, b) => a.slot - b.slot);
export const CLASS_ABILITIES: Record<ClassId, AbilityDef[]> = { templar: slots('templar'), arcanist: slots('arcanist'), ranger: slots('ranger'), reaver: slots('reaver') };
export const DEEP_SPELLS: Record<ClassId, AbilityDef[]> = { templar: slots('templar', true), arcanist: slots('arcanist', true), ranger: slots('ranger', true), reaver: slots('reaver', true) };
/** The key of an ability. The ordinary ones use their number. */
export const DEEP_KEYS = ['T', 'H', 'N'] as const;
export const keyOf = (a: Pick<AbilityDef, 'slot'>) => (a.slot > 5 ? DEEP_KEYS[a.slot - 6] : String(a.slot));
/** Strength of an `omens` spell with none, one, two or all three of its omens. */
export const OMEN_POWER = [0.25, 0.7, 1.8, 3.2] as const;
/** A deep spell used well is ready again in this share of its time. */
export const WELL_COOLDOWN = 0.6;
/** How long an `answer` spell waits for a heavy attack, and how long the omens an Arcanist writes last. */
export const ANSWER_WINDOW = 0.9, SIGN_SECONDS = 14;
export const MAX_RANK = 5;
/** Each rank adds 12% to damage, healing and absorption. */
export const rankMultiplier = (rank: number) => 1 + 0.12 * (rank - 1);
