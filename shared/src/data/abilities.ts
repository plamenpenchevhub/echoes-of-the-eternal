import { CLASS_IDS, type ClassId } from './progression';

export type School = 'physical' | 'holy' | 'arcane' | 'fire' | 'frost' | 'storm' | 'shadow' | 'nature' | 'blood';
export type AbilityId =
  | 'holy_strike' | 'shield_bash' | 'divine_shield' | 'consecration' | 'healing_light'
  | 'arcane_bolt' | 'fireball' | 'frost_nova' | 'lightning_strike' | 'arcane_shield'
  | 'swift_shot' | 'venom_arrow' | 'bramble_snare' | 'winds_grace' | 'rain_of_arrows'
  | 'cleave' | 'rend' | 'blood_howl' | 'crimson_feast' | 'whirlwind'
  | 'shadow_strike' | 'umbral_daggers' | 'crippling_cut' | 'veil_of_shadows'
  | 'sanguine_bolt' | 'siphon_life' | 'crimson_chains' | 'blood_pact'
  | 'wild_cleave' | 'thornbind' | 'natures_embrace' | 'spirit_companion'
  | 'soul_lance' | 'wraithcall' | 'spirit_ward' | 'soul_chains'
  | DeepId | ArtId | UltimateId;
/** Extra spells that finish a class story. */
export type ArtId = 'rift_step' | 'arcane_nova';
/** One for each class. Slow to return, and meant to end something. */
export type UltimateId = 'divine_reckoning' | 'cataclysm' | 'wild_hunt' | 'final_account' | 'deaths_embrace' | 'crimson_dominion' | 'wrath_of_the_ancients' | 'army_of_the_forgotten';
/** The abilities that take runes. */
export type PlainId = Exclude<AbilityId, DeepId | ArtId | UltimateId>;
/** Deep spells do little when pressed at random. Each asks for a plan, a moment or a place. */
export type DeepId =
  | 'verdict' | 'answering_shield' | 'road_of_light'
  | 'final_sentence' | 'mirror_page' | 'falling_star'
  | 'forty_first_arrow' | 'fox_step' | 'briar_line'
  | 'red_reckoning' | 'open_guard' | 'shared_debt'
  | 'quiet_work' | 'other_side' | 'two_places'
  | 'boiling_point' | 'red_cup' | 'even_trade'
  | 'closing_hedge' | 'standing_stone' | 'hold_ground'
  | 'true_name' | 'stand_in' | 'quiet_field';

export interface AbilityDef {
  id: AbilityId; cls: ClassId; /** Missing for ordinary abilities and deep spells. */ kind?: 'art' | 'ultimate'; slot: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11; name: string; school: School;
  description: string; unlock: number; /** Paid from the class's own resource: see `resources.ts`. */ mana: number; cooldown: number; castTime: number;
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
  holy_strike: A({ id: 'holy_strike', cls: 'templar', slot: 1, name: 'Radiant Strike', school: 'holy', description: 'A blow charged with dawnlight. Costs nothing and restores 4 Resolve on hit.', base: 8, coef: 0.6, weapon: 1, cooldown: 1.5, gain: 4 }),
  shield_bash: A({ id: 'shield_bash', cls: 'templar', slot: 2, name: 'Shield Bash', school: 'physical', description: 'Slam the target and stun it for 2 seconds. Interrupts attacks that are winding up.', mana: 14, cooldown: 8, base: 12, coef: 0.7, weapon: 0.4, duration: 2 }),
  divine_shield: A({ id: 'divine_shield', cls: 'templar', slot: 3, name: 'Aegis of Dawn', school: 'holy', description: 'Golden wards cut all damage you take by 60% for 6 seconds.', unlock: 3, target: 'self', mana: 22, cooldown: 24, duration: 6, power: 0.6 }),
  consecration: A({ id: 'consecration', cls: 'templar', slot: 4, name: 'Consecration', school: 'holy', description: 'Hallow the ground around you for 6 seconds, burning every enemy within 6 metres each second.', unlock: 4, target: 'self', mana: 28, cooldown: 14, radius: 6, base: 5, coef: 0.32, duration: 6, per: ' each second' }),
  healing_light: A({ id: 'healing_light', cls: 'templar', slot: 5, name: 'Healing Light', school: 'holy', description: 'Call down light to restore a large part of your health.', unlock: 2, target: 'self', mana: 26, cooldown: 9, castTime: 0.8, base: 34, coef: 1.7, verb: 'Heals' }),
  arcane_bolt: A({ id: 'arcane_bolt', cls: 'arcanist', slot: 1, name: 'Arcane Bolt', school: 'arcane', description: 'A quick bolt of raw magic. Costs nothing and restores 3 mana on hit.', range: 28, base: 7, coef: 0.55, weapon: 1, cooldown: 1.4, speed: 30, gain: 3 }),
  fireball: A({ id: 'fireball', cls: 'arcanist', slot: 2, name: 'Fireball', school: 'fire', description: 'Hurl a sphere of flame that bursts on impact, scorching enemies within 3 metres of the target.', range: 28, mana: 16, cooldown: 5, castTime: 1.1, base: 20, coef: 1.25, weapon: 0.6, speed: 22, radius: 3 }),
  frost_nova: A({ id: 'frost_nova', cls: 'arcanist', slot: 3, name: 'Frostbind', school: 'frost', description: 'Shatter the air around you, damaging enemies within 8 metres and slowing them by 60% for 5 seconds.', unlock: 2, target: 'self', mana: 20, cooldown: 12, radius: 8, base: 12, coef: 0.65, duration: 5, power: 0.6 }),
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

  verdict: A({ id: 'verdict', cls: 'templar', slot: 6, name: 'Judgment', school: 'holy', description: 'The light weighs your target. It strikes harder for each omen. On hallowed ground it judges every enemy standing there, and under your Aegis of Dawn it heals you.', unlock: 4, mana: 26, cooldown: 16, range: 5, base: 26, coef: 1.5, weapon: 1,
    deep: { kind: 'omens', omens: ['Stunned', 'On your Consecration', 'Aegis of Dawn on you'], ask: 'Which of your other spells do you spend first, so that all three are true at the same moment?' } }),
  answering_shield: A({ id: 'answering_shield', cls: 'templar', slot: 7, name: 'Answering Shield', school: 'holy', description: 'Plant your shield for 0.9 seconds. It stops everything. A heavy attack, the kind that marks the ground, is thrown back and stuns its owner for 2.5 seconds.', unlock: 5, target: 'self', mana: 14, cooldown: 13, base: 16, coef: 0.9, weapon: 0.6, duration: 2.5, power: 2.2,
    deep: { kind: 'answer', ask: 'Is a heavy attack about to land? The harder it would have hit you, the harder it returns.' } }),
  road_of_light: A({ id: 'road_of_light', cls: 'templar', slot: 8, name: 'Road of Light', school: 'holy', description: 'Set a lantern at your feet, then walk. Press again, and a road of light burns every enemy between you and the lantern. The longer the road, the hotter it burns, up to 14 metres.', unlock: 6, target: 'self', mana: 30, cooldown: 20, range: 22, radius: 1.5, base: 30, coef: 1.9, weapon: 1,
    deep: { kind: 'place', twice: { name: 'lantern', seconds: 12 }, ask: 'Where must you stand so that all of them are on the road?' } }),

  final_sentence: A({ id: 'final_sentence', cls: 'arcanist', slot: 6, name: 'Final Sentence', school: 'arcane', description: 'Fireball, Frostbind and Lightning Strike each write a sign on the enemies they strike. This reads the signs on your target, and spends them. Ember and Rime shatter and stun it. Ember and Storm explode around it. Rime and Storm root everything near it. All three do all of that at once.', unlock: 4, range: 30, mana: 28, cooldown: 14, castTime: 0.6, radius: 7, base: 32, coef: 1.8, weapon: 0.8,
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
  quiet_work: A({ id: 'quiet_work', cls: 'nightblade', slot: 6, name: 'Quiet Work', school: 'shadow', description: 'One cut, placed rather than swung. It strikes harder for each omen. If it kills, Veil of Shadows is ready again at once.', unlock: 4, mana: 30, cooldown: 14, range: 4, base: 32, coef: 1.9, weapon: 1.2,
    deep: { kind: 'omens', omens: ['You are behind it', 'Your Crippling Cut in it', 'Out of the Veil'], ask: 'It turns to face you. What makes it stop turning, so that you can walk round it before the Veil wears off?' } }),
  other_side: A({ id: 'other_side', cls: 'nightblade', slot: 7, name: 'The Other Side', school: 'shadow', description: 'Be hardly there for 0.9 seconds. Nothing touches you. A heavy attack, the kind that marks the ground, goes through where you were: you step out behind its owner, cut it, and it cannot find you for 1.6 seconds.', unlock: 5, target: 'self', mana: 20, cooldown: 13, base: 16, coef: 0.9, weapon: 0.6, duration: 1.6, power: 1.8,
    deep: { kind: 'answer', ask: 'Is a heavy attack about to land? You will be standing behind it, for a moment and a half. What do you do there?' } }),
  two_places: A({ id: 'two_places', cls: 'nightblade', slot: 8, name: 'Two Places at Once', school: 'shadow', description: 'Leave your shadow where you stand, for 12 seconds. Press again to change places with it, up to 24 metres away. Everything within 4 metres of either end is cut, and harder the further apart the two of you were.', unlock: 6, target: 'self', mana: 30, cooldown: 20, radius: 4, base: 30, coef: 1.8, weapon: 1,
    deep: { kind: 'place', twice: { name: 'shadow', seconds: 12 }, ask: 'Can you leave your shadow among some of them, and be among the others when you swap? Or is it your way out?' } }),
  boiling_point: A({ id: 'boiling_point', cls: 'bloodweaver', slot: 6, name: 'Boiling Point', school: 'blood', description: 'Bring everything in the target to the boil. It strikes harder for each omen, and takes whatever your Siphon Life still had to take, all at once. You heal for a quarter of it, and what you cannot use becomes a shield.', unlock: 4, mana: 34, cooldown: 15, range: 24, base: 30, coef: 1.75, weapon: 0.8, power: 0.25,
    deep: { kind: 'omens', omens: ['Your Siphon Life on it', 'Rooted, as by Crimson Chains', 'Blood Pact on you'], ask: 'The chains hold for two and a half seconds. What has to be done before you throw them?' } }),
  red_cup: A({ id: 'red_cup', cls: 'bloodweaver', slot: 7, name: 'The Red Cup', school: 'blood', description: 'Hold out an empty cup for 0.9 seconds. It stops everything. A heavy attack, the kind that marks the ground, fills it for 8 seconds. Press again to drink it and heal, or throw it with your next Sanguine Bolt.', unlock: 5, target: 'self', mana: 14, cooldown: 14, base: 16, coef: 0.95, weapon: 0.4, power: 2.4,
    deep: { kind: 'answer', ask: 'Is a heavy attack about to land? And when the cup is full, which of you needs it more?' } }),
  even_trade: A({ id: 'even_trade', cls: 'bloodweaver', slot: 8, name: 'An Even Trade', school: 'blood', description: 'Offer the target your wounds for its own. The nearer to death you are than it is, by share of health, the harder this strikes and the more it heals you. If you are the healthier one, it accepts, and the trade costs you.', unlock: 6, range: 20, mana: 36, cooldown: 22, base: 30, coef: 1.7, weapon: 0.6, power: 0.55,
    deep: { kind: 'place', ask: 'How low dare you go before you make the offer? Blood Pact will take you there faster than they will.' } }),
  closing_hedge: A({ id: 'closing_hedge', cls: 'warden', slot: 6, name: 'The Closing Hedge', school: 'nature', description: 'The hedge shuts. It strikes harder for each omen, and with two or more it closes on every enemy within 3 metres of the target, and your wolf stays 8 seconds longer.', unlock: 4, mana: 32, cooldown: 15, range: 5, radius: 3, base: 30, coef: 1.75, weapon: 1,
    deep: { kind: 'omens', omens: ['Rooted, as by Thornbind', 'Your wolf beside it', 'Struck in the last 3 seconds'], ask: 'Thorns hold for two seconds, and the wolf needs a moment to arrive. Can you afford to be hit in between?' } }),
  standing_stone: A({ id: 'standing_stone', cls: 'warden', slot: 7, name: 'Standing Stone', school: 'nature', description: 'Be a stone for 0.9 seconds. It stops everything. A heavy attack, the kind that marks the ground, goes through you into the earth. It comes up under its owner and every enemy within 7 metres, and roots them for 2.5 seconds.', unlock: 5, target: 'self', mana: 14, cooldown: 14, radius: 7, base: 15, coef: 0.85, weapon: 0.5, duration: 2.5, power: 1.7,
    deep: { kind: 'answer', ask: 'Is a heavy attack about to land? And how many of them are standing near enough to feel it come up?' } }),
  hold_ground: A({ id: 'hold_ground', cls: 'warden', slot: 8, name: 'Hold This Ground', school: 'nature', description: 'Drive your spear in and stand by it. Every 2 seconds you stay within 3 metres adds a ring, up to 5, and each ring takes 5% off what hurts you. Press again to let them go and strike everything within 4 metres, and 1 more for each ring. Step away, and you lose them.', unlock: 6, target: 'self', mana: 30, cooldown: 24, radius: 4, base: 26, coef: 1.5, weapon: 0.8,
    deep: { kind: 'place', twice: { name: 'spear', seconds: 14 }, ask: 'What will they do to make you move, and what do you have to answer it with? Is one more ring worth it?' } }),
  true_name: A({ id: 'true_name', cls: 'soulbinder', slot: 6, name: 'True Name', school: 'shadow', description: 'Say who it was. It strikes harder for each omen, and spends every Soul Fragment you hold. If it kills, the dead one stands up on your side for 15 seconds, stronger than any wraith.', unlock: 4, mana: 1, cooldown: 15, range: 24, base: 32, coef: 1.85, weapon: 0.9, duration: 15,
    deep: { kind: 'omens', omens: ['Slowed, as by Soul Chains', 'Two of your dead beside it', '5 Soul Fragments or more'], ask: 'Wraiths and chains both cost fragments. In which order do you spend them, so that you still hold five at the end?' } }),
  stand_in: A({ id: 'stand_in', cls: 'soulbinder', slot: 7, name: 'Stand In', school: 'shadow', description: 'Ask one of them to stand in for you. For 0.9 seconds nothing reaches you. A heavy attack, the kind that marks the ground, takes the oldest of your dead instead, and comes back 35% harder for each one you have out, up to 4. It leaves you 2 Soul Fragments.', unlock: 5, target: 'self', mana: 1, cooldown: 13, base: 16, coef: 0.9, weapon: 0.5, power: 1.7,
    deep: { kind: 'answer', ask: 'Is a heavy attack about to land? And is there somebody out who would do that for you?' } }),
  quiet_field: A({ id: 'quiet_field', cls: 'soulbinder', slot: 8, name: 'The Quiet Field', school: 'shadow', description: 'Set down three candles, 4 to 16 metres apart, within 16 seconds. When the third is lit, everyone between them is struck and held for 3 seconds. The closer the three stand, the harder it strikes.', unlock: 6, target: 'self', mana: 3, cooldown: 24, range: 16, base: 32, coef: 1.9, weapon: 0.8, duration: 3,
    deep: { kind: 'place', ask: 'They follow you. What three points can you walk to, so that they are inside the shape when you close it, and is it a small one?' } }),
  shadow_strike: A({ id: 'shadow_strike', cls: 'nightblade', slot: 1, name: 'Shadow Strike', school: 'shadow', description: 'Two quick cuts through your own shadow. Deals 35% more damage to enemies that are slowed, rooted or stunned.', mana: 15, cooldown: 1.2, base: 9, coef: 0.62, weapon: 1, power: 0.35 }),
  umbral_daggers: A({ id: 'umbral_daggers', cls: 'nightblade', slot: 2, name: 'Umbral Daggers', school: 'shadow', description: 'Throw three daggers of dusk. Each seeks a different enemy near the target, and any left over find the target too.', range: 18, mana: 30, cooldown: 6, base: 8, coef: 0.55, weapon: 0.5, speed: 30, per: ' with each' }),
  crippling_cut: A({ id: 'crippling_cut', cls: 'nightblade', slot: 3, name: 'Crippling Cut', school: 'shadow', description: 'Cut where it will not close. Slows the target by 50% for 5 seconds, and the wound keeps hurting for 6.', unlock: 2, mana: 25, cooldown: 9, base: 9, coef: 0.55, weapon: 0.6, duration: 6, power: 0.5, dot: { base: 13, coef: 0.85 } }),
  veil_of_shadows: A({ id: 'veil_of_shadows', cls: 'nightblade', slot: 4, name: 'Veil of Shadows', school: 'shadow', description: 'Step into the gap for 2.5 seconds. Nothing can see or hurt you, and your next hit deals double damage.', unlock: 3, target: 'self', mana: 25, cooldown: 20, duration: 2.5 }),
  sanguine_bolt: A({ id: 'sanguine_bolt', cls: 'bloodweaver', slot: 1, name: 'Sanguine Bolt', school: 'blood', description: 'A needle of blood on a long thread. Costs nothing and draws 12 Blood Essence on hit.', range: 28, base: 7, coef: 0.55, weapon: 1, cooldown: 1.4, speed: 30, gain: 12 }),
  siphon_life: A({ id: 'siphon_life', cls: 'bloodweaver', slot: 2, name: 'Siphon Life', school: 'blood', description: 'Tie a thread to the target and pull for 6 seconds. You heal for 60% of what it loses.', range: 24, mana: 26, cooldown: 8, base: 6, coef: 0.4, weapon: 0.4, duration: 6, power: 0.6, dot: { base: 18, coef: 1.25 } }),
  crimson_chains: A({ id: 'crimson_chains', cls: 'bloodweaver', slot: 3, name: 'Crimson Chains', school: 'blood', description: 'Chains rise from the target and from 2 enemies within 8 metres of it, and hold them in place for 2.5 seconds.', unlock: 2, range: 26, mana: 30, cooldown: 14, radius: 8, base: 11, coef: 0.65, weapon: 0.4, duration: 2.5 }),
  blood_pact: A({ id: 'blood_pact', cls: 'bloodweaver', slot: 4, name: 'Blood Pact', school: 'blood', description: 'Pay 15% of the health you have left. You gain 45 Blood Essence, and deal 20% more damage for 8 seconds.', unlock: 3, target: 'self', cooldown: 16, duration: 8, gain: 45, power: 0.2 }),
  wild_cleave: A({ id: 'wild_cleave', cls: 'warden', slot: 1, name: 'Wild Cleave', school: 'nature', description: 'A low sweep that hits the target and deals half damage to other enemies around you. Costs nothing and rouses 10 Spirit.', base: 8, coef: 0.54, weapon: 1, cooldown: 1.6, radius: 4, gain: 10 }),
  thornbind: A({ id: 'thornbind', cls: 'warden', slot: 2, name: 'Thornbind', school: 'nature', description: 'Thorns take hold of every enemy within 5.5 metres of you for 2 seconds and cut them for 6. They will all want a word with you.', target: 'self', mana: 30, cooldown: 12, radius: 5.5, base: 7, coef: 0.4, duration: 6, power: 2, dot: { base: 12, coef: 0.75 } }),
  natures_embrace: A({ id: 'natures_embrace', cls: 'warden', slot: 3, name: "Nature's Embrace", school: 'nature', description: 'Moss, rain and patience. Heals you and allies within 12 metres over 8 seconds.', unlock: 2, target: 'self', mana: 35, cooldown: 15, radius: 12, duration: 8, base: 36, coef: 1.75, verb: 'Heals' }),
  spirit_companion: A({ id: 'spirit_companion', cls: 'warden', slot: 4, name: 'Spirit Companion', school: 'nature', description: 'A wolf of moonlight runs at your side for 20 seconds and bites what you fight.', unlock: 3, target: 'self', mana: 40, cooldown: 28, duration: 20, base: 6, coef: 0.42, weapon: 0.3, interval: 1.3, per: ' with each bite' }),
  soul_lance: A({ id: 'soul_lance', cls: 'soulbinder', slot: 1, name: 'Soul Lance', school: 'shadow', description: 'A voice, thrown straight. Costs nothing and frees 1 Soul Fragment on hit.', range: 28, base: 7, coef: 0.55, weapon: 1, cooldown: 1.5, speed: 32, gain: 1 }),
  wraithcall: A({ id: 'wraithcall', cls: 'soulbinder', slot: 2, name: 'Wraithcall', school: 'shadow', description: 'Ask somebody to stay a little longer. A wraith fights beside you for 15 seconds. You can have 2.', target: 'self', mana: 2, cooldown: 6, duration: 15, power: 2, base: 5, coef: 0.33, weapon: 0.3, interval: 1.4, per: ' with each touch' }),
  spirit_ward: A({ id: 'spirit_ward', cls: 'soulbinder', slot: 3, name: 'Spirit Ward', school: 'shadow', description: 'The dead stand between you and the living. Absorbs damage for 10 seconds, for you and allies within 12 metres.', unlock: 2, target: 'self', mana: 2, cooldown: 18, radius: 12, duration: 10, base: 28, coef: 1.75, verb: 'Absorbs' }),
  soul_chains: A({ id: 'soul_chains', cls: 'soulbinder', slot: 4, name: 'Soul Chains', school: 'shadow', description: 'Bind the target and up to 3 enemies within 9 metres of it. Slows them by half for 5 seconds and wears at them for 6.', unlock: 3, range: 26, mana: 3, cooldown: 14, radius: 9, base: 8, coef: 0.45, weapon: 0.4, duration: 6, power: 0.5, dot: { base: 15, coef: 1 } }),

  rift_step: A({ id: 'rift_step', cls: 'arcanist', kind: 'art', slot: 10, name: 'Rift Step', school: 'arcane', description: 'Turn one page and be 9 metres further on, the way you are facing. Leaves the page behind, and it bursts.', unlock: 5, target: 'self', mana: 14, cooldown: 12, range: 9, radius: 3.5, base: 10, coef: 0.6 }),
  arcane_nova: A({ id: 'arcane_nova', cls: 'arcanist', kind: 'art', slot: 11, name: 'Arcane Nova', school: 'arcane', description: 'Read every word you have left at once. Strikes all enemies within 7 metres and throws them back.', unlock: 7, target: 'self', mana: 32, cooldown: 16, castTime: 0.5, radius: 7, base: 24, coef: 1.4, weapon: 0.6 }),

  divine_reckoning: A({ id: 'divine_reckoning', cls: 'templar', kind: 'ultimate', slot: 9, name: 'Divine Reckoning', school: 'holy', description: 'Every candle you ever lit answers at once. Light falls on all enemies within 10 metres and stuns them for 2 seconds. You heal 5% of your health for each.', unlock: 5, target: 'self', mana: 40, cooldown: 75, castTime: 0.6, radius: 10, base: 60, coef: 3.2, weapon: 1.4, duration: 2, power: 0.05 }),
  cataclysm: A({ id: 'cataclysm', cls: 'arcanist', kind: 'ultimate', slot: 9, name: 'Cataclysm', school: 'fire', description: 'Read the last clause aloud. Fire, then frost, then storm fall within 7 metres of the target, one after the other. The storm stuns.', unlock: 5, range: 28, mana: 44, cooldown: 75, castTime: 0.8, radius: 7, base: 30, coef: 1.7, weapon: 0.8, duration: 1.2, per: ' three times' }),
  wild_hunt: A({ id: 'wild_hunt', cls: 'ranger', kind: 'ultimate', slot: 9, name: 'The Wild Hunt', school: 'nature', description: 'For 8 seconds every Warden who ever carried a bow shoots beside you, twice a second, at whatever is nearest.', unlock: 5, target: 'self', mana: 40, cooldown: 75, duration: 8, range: 26, interval: 0.5, base: 7, coef: 0.42, weapon: 0.3, per: ' with each arrow' }),
  final_account: A({ id: 'final_account', cls: 'reaver', kind: 'ultimate', slot: 9, name: 'Final Account', school: 'blood', description: 'Open the ledger and collect all of it. One turn of the axe strikes everything within 7 metres, up to twice as hard the more health you have lost, and heals you for 40% of it.', unlock: 5, target: 'self', mana: 36, cooldown: 75, radius: 7, base: 46, coef: 2.5, weapon: 1.4, power: 0.4 }),
  deaths_embrace: A({ id: 'deaths_embrace', cls: 'nightblade', kind: 'ultimate', slot: 9, name: "Death's Embrace", school: 'shadow', description: 'Step out of the target\'s own shadow, up to 18 metres away. Deals 80% more damage below 40% health. If it dies, you vanish for 2 seconds and this returns in half the time.', unlock: 5, range: 18, mana: 40, cooldown: 70, base: 78, coef: 4.4, weapon: 2, power: 0.8 }),
  crimson_dominion: A({ id: 'crimson_dominion', cls: 'bloodweaver', kind: 'ultimate', slot: 9, name: 'Crimson Dominion', school: 'blood', description: 'For 8 seconds every vein within 8 metres is yours. It drains all enemies around you as you move, and gives you 35% of it.', unlock: 5, target: 'self', mana: 50, cooldown: 75, radius: 8, duration: 8, interval: 0.8, base: 9, coef: 0.52, weapon: 0.2, power: 0.35, per: ' each time' }),
  wrath_of_the_ancients: A({ id: 'wrath_of_the_ancients', cls: 'warden', kind: 'ultimate', slot: 9, name: 'Wrath of the Ancients', school: 'nature', description: 'The First Beast looks up. For 12 seconds you deal 20% more damage and take 25% less, and every 2 seconds the ground around you breaks open.', unlock: 5, target: 'self', mana: 50, cooldown: 75, radius: 6, duration: 12, interval: 2, base: 14, coef: 0.8, weapon: 0.4, power: 0.2, per: ' each time' }),
  army_of_the_forgotten: A({ id: 'army_of_the_forgotten', cls: 'soulbinder', kind: 'ultimate', slot: 9, name: 'Army of the Forgotten', school: 'shadow', description: 'Read out the whole list. Five of the forgotten stand up and fight for you for 12 seconds.', unlock: 5, target: 'self', mana: 5, cooldown: 75, castTime: 0.6, duration: 12, power: 5, base: 6, coef: 0.33, weapon: 0.3, interval: 1.4, per: ' with each touch' }),
};
/** Every class with the abilities of its own that `fits`, in the order of their keys. */
const slots = (fits: (a: AbilityDef) => boolean) => Object.fromEntries(CLASS_IDS.map((cls) => [cls, Object.values(ABILITIES).filter((a) => a.cls === cls && fits(a)).sort((a, b) => a.slot - b.slot)])) as Record<ClassId, AbilityDef[]>;
export const CLASS_ABILITIES = slots((a) => !a.deep && !a.kind);
/** Three for each class: one that reads omens, one that answers a blow, and one that needs a plan. */
export const DEEP_SPELLS = slots((a) => !!a.deep);
export const ARTS = slots((a) => a.kind === 'art');
export const ULTIMATES = Object.fromEntries(CLASS_IDS.map((cls) => [cls, Object.values(ABILITIES).find((a) => a.cls === cls && a.kind === 'ultimate')!])) as Record<ClassId, AbilityDef>;
/** Everything a class can ever press, by key. */
export const spellAt = (cls: ClassId, slot: number): AbilityDef | undefined => [...CLASS_ABILITIES[cls], ...DEEP_SPELLS[cls], ULTIMATES[cls], ...ARTS[cls]].find((a) => a.slot === slot);
/** The keys of slots 6 and up: three deep spells, the ultimate, and two arts. The ordinary abilities use their number. */
export const SPELL_KEYS = ['T', 'H', 'N', 'Y', 'U', 'O'] as const;
export const keyOf = (a: Pick<AbilityDef, 'slot'>) => (a.slot > 5 ? SPELL_KEYS[a.slot - 6] : String(a.slot));
/** Strength of an `omens` spell with none, one, two or all three of its omens. */
export const OMEN_POWER = [0.25, 0.7, 1.8, 3.2] as const;
/** A deep spell used well is ready again in this share of its time. */
export const WELL_COOLDOWN = 0.6;
/** How long an `answer` spell waits for a heavy attack, and how long the omens an Arcanist writes last. */
export const ANSWER_WINDOW = 0.9, SIGN_SECONDS = 14;
export const MAX_RANK = 5;
/** Each rank adds 12% to damage, healing and absorption. */
export const rankMultiplier = (rank: number) => 1 + 0.12 * (rank - 1);
