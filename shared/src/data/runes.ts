import type { AbilityDef, AbilityId, DeepId } from './abilities';
import type { ClassId } from './progression';

/** Something extra that happens to every enemy the ability strikes. */
export interface HitExtra {
  /** Leaves this share of the hit burning, bleeding or poisoning for `s` seconds. */
  burn?: { k: number; s: number };
  slow?: { k: number; s: number };
  root?: number; stun?: number;
  /** Heals for this share of the damage dealt. */
  leech?: number;
  /** Heals for this share of maximum health for each enemy struck. */
  mend?: number;
  /** Extra damage below 35% health. */
  execute?: number;
  /** Jumps on to `n` more enemies for `k` of the hit. */
  chain?: { n: number; k: number };
}
/** Another way to deliver the ability. */
export type Form =
  | { f: 'throw' } | { f: 'leap' } | { f: 'hook' } | { f: 'ride' } | { f: 'follow' } | { f: 'distant' }
  /** Hits everything near the target. */
  | { f: 'blast'; r: number }
  | { f: 'trap'; r: number }
  | { f: 'wall'; half: number; s: number; k: number }
  /** Seeks out `n` different enemies. */
  | { f: 'split'; n: number; k: number }
  /** Leaves a cloud where it lands. */
  | { f: 'cloud'; r: number; s: number; k: number }
  /** All of it lands at once after a moment. */
  | { f: 'sunken'; after: number; k: number };
export type RuneId = string;
export interface RuneDef { id: RuneId; ability: AbilityId; name: string; text: string; /** Values that replace the ability's own. */ set?: Partial<AbilityDef>; /** Multiplies damage, healing and absorption. */ k?: number; hit?: HitExtra; form?: Form }

type R = Omit<RuneDef, 'ability'>;
const defs: Record<Exclude<AbilityId, DeepId>, [R, R, R]> = {
  holy_strike: [
    { id: 'thrown_dawn', name: 'Thrown Dawn', text: 'You hurl the light as a hammer. It reaches 18 metres.', set: { range: 18, speed: 26 }, k: 0.9, form: { f: 'throw' } },
    { id: 'burning_brand', name: 'Burning Brand', text: 'Marks the target with fire that burns for another 70% of the hit over 6 seconds.', set: { school: 'fire' }, hit: { burn: { k: 0.7, s: 6 } } },
    { id: 'choir_of_light', name: 'Choir of Light', text: 'The blow leaps on to 2 more enemies for half its damage.', hit: { chain: { n: 2, k: 0.5 } } },
  ],
  shield_bash: [
    { id: 'battering_ram', name: 'Battering Ram', text: 'You charge a target up to 15 metres away and crash into it.', set: { range: 15 }, form: { f: 'leap' } },
    { id: 'quake', name: 'Quake', text: 'You strike the ground instead, stunning everything within 4.5 metres of the target for 1.5 seconds.', set: { duration: 1.5 }, k: 0.8, form: { f: 'blast', r: 4.5 } },
    { id: 'chained_hook', name: 'Chained Hook', text: 'A chain drags the target to you from 16 metres away. The stun lasts 1.5 seconds.', set: { range: 16, duration: 1.5 }, form: { f: 'hook' } },
  ],
  divine_shield: [
    { id: 'mirror_ward', name: 'Mirror Ward', text: 'Whoever hits you while it holds takes the damage it stopped.' },
    { id: 'last_light', name: 'Last Light', text: 'When it ends, it bursts and burns every enemy within 7 metres.' },
    { id: 'open_hand', name: 'Open Hand', text: 'Stops only 40% of the damage, but heals 4% of your health each second.', set: { power: 0.4 } },
  ],
  consecration: [
    { id: 'walking_sun', name: 'Walking Sun', text: 'The holy ground moves with you. It is a little smaller.', set: { radius: 5 }, form: { f: 'follow' } },
    { id: 'grave_frost', name: 'Grave Frost', text: 'Turns the ground to ice that slows enemies by half.', set: { school: 'frost', power: 0.5 } },
    { id: 'sunken_sun', name: 'Sunken Sun', text: 'The light gathers for 1.5 seconds, then bursts for all of its damage at once.', form: { f: 'sunken', after: 1.5, k: 5 } },
  ],
  healing_light: [
    { id: 'smiting_mercy', name: 'Smiting Mercy', text: 'Heals you for 65%, and strikes enemies within 7 metres for as much as it heals.', k: 0.65 },
    { id: 'slow_dawn', name: 'Slow Dawn', text: 'Instant. Heals for 150%, spread over 8 seconds.', set: { castTime: 0 }, k: 1.5 },
    { id: 'borrowed_breath', name: 'Borrowed Breath', text: 'Free, instant and ready twice as often, but heals only half as much.', set: { castTime: 0, mana: 0, cooldown: 4.5 }, k: 0.5 },
  ],
  arcane_bolt: [
    { id: 'splinters', name: 'Splinters', text: 'Breaks into 3 bolts that seek different enemies for 60% each.', form: { f: 'split', n: 3, k: 0.6 } },
    { id: 'bone_whisper', name: 'Bone Whisper', text: 'Becomes shadow, and heals you for 25% of its damage.', set: { school: 'shadow' }, hit: { leech: 0.25 } },
    { id: 'frostbite', name: 'Frostbite', text: 'Becomes frost, and slows by 35% for 3 seconds.', set: { school: 'frost' }, hit: { slow: { k: 0.35, s: 3 } } },
  ],
  fireball: [
    { id: 'wall_of_fire', name: 'Wall of Fire', text: 'Raises a burning wall across the target for 7 seconds. Anything that stands in it burns.', form: { f: 'wall', half: 5.5, s: 7, k: 0.34 } },
    { id: 'three_skulls', name: 'Three Skulls', text: 'Three burning skulls hunt down different enemies for 55% each.', set: { school: 'shadow', radius: 0 }, form: { f: 'split', n: 3, k: 0.55 } },
    { id: 'buried_ember', name: 'Buried Ember', text: 'Buries the fire at your feet, without a cast. It bursts for 110% when an enemy steps on it. You can have 3.', set: { target: 'self', castTime: 0, range: 0, radius: 4 }, k: 1.1, form: { f: 'trap', r: 4 } },
  ],
  frost_nova: [
    { id: 'distant_winter', name: 'Distant Winter', text: 'Shatters the air around your target instead, up to 24 metres away.', set: { target: 'enemy', range: 24, radius: 6 }, form: { f: 'distant' } },
    { id: 'ice_grave', name: 'Ice Grave', text: 'Freezes enemies in place for 3 seconds instead of slowing them.', hit: { root: 3 } },
    { id: 'shatter', name: 'Shatter', text: 'Deals 220% damage in a tight 5 metre burst, but slows nobody.', set: { radius: 5, power: 0 }, k: 2.2 },
  ],
  lightning_strike: [
    { id: 'storm_cell', name: 'Storm Cell', text: 'A cloud hangs over the place for 6 seconds and keeps striking everything within 5 metres.', k: 0.45, form: { f: 'cloud', r: 5, s: 6, k: 0.32 } },
    { id: 'ride_the_bolt', name: 'Ride the Bolt', text: 'Instant. You arrive with the lightning, beside your target.', set: { castTime: 0 }, k: 0.9, form: { f: 'ride' } },
    { id: 'forked', name: 'Forked', text: 'Jumps on to 3 more enemies for 55% of its damage.', hit: { chain: { n: 3, k: 0.55 } } },
  ],
  arcane_shield: [
    { id: 'volatile', name: 'Volatile', text: 'Explodes when it breaks or ends, striking enemies within 7 metres.' },
    { id: 'spellthief', name: 'Spellthief', text: 'Turns the damage it absorbs into mana.' },
    { id: 'featherward', name: 'Featherward', text: 'Absorbs a third less, but you run 30% faster while it holds.', k: 0.67 },
  ],
  swift_shot: [
    { id: 'ricochet', name: 'Ricochet', text: 'The arrow bounces to 2 more enemies for half its damage.', hit: { chain: { n: 2, k: 0.5 } } },
    { id: 'rime_arrow', name: 'Rime Arrow', text: 'Becomes frost, and slows by 35% for 3 seconds.', set: { school: 'frost' }, hit: { slow: { k: 0.35, s: 3 } } },
    { id: 'long_draw', name: 'Long Draw', text: 'You take a full second to aim, then hit for 210%.', set: { castTime: 1, range: 34 }, k: 2.1 },
  ],
  venom_arrow: [
    { id: 'plague_cloud', name: 'Plague Cloud', text: 'Bursts into a cloud that poisons everything within 4.5 metres for 7 seconds.', form: { f: 'cloud', r: 4.5, s: 7, k: 0.24 } },
    { id: 'spreading_rot', name: 'Spreading Rot', text: 'When a poisoned enemy dies, the poison jumps to everything within 7 metres.' },
    { id: 'burning_pitch', name: 'Burning Pitch', text: 'Becomes fire. The arrow hits for 170% and the burn lasts half as long.', set: { school: 'fire', duration: 4, base: 13.6, coef: 0.85, weapon: 0.85 } },
  ],
  bramble_snare: [
    { id: 'thorn_trap', name: 'Thorn Trap', text: 'Hides the thorns at your feet. They spring when an enemy steps close, for 160% damage. You can have 3.', set: { target: 'self', range: 0, cooldown: 9 }, k: 1.6, form: { f: 'trap', r: 5 } },
    { id: 'briar_wall', name: 'Briar Wall', text: 'Grows a hedge across the target for 8 seconds. It cuts and slows whoever pushes through.', set: { power: 0.6 }, form: { f: 'wall', half: 5.5, s: 8, k: 0.35 } },
    { id: 'hungry_roots', name: 'Hungry Roots', text: 'The roots drink, and heal you for 5% of your health for each enemy they catch.', hit: { mend: 0.05 } },
  ],
  winds_grace: [
    { id: 'gale', name: 'Gale', text: 'Also throws back every enemy within 7 metres and slows them by half.' },
    { id: 'slipstream', name: 'Slipstream', text: 'While it lasts, you can dodge three times as often.' },
    { id: 'updraft', name: 'Updraft', text: 'While it lasts, you also deal 25% more damage.' },
  ],
  rain_of_arrows: [
    { id: 'rain_of_fire', name: 'Rain of Fire', text: 'The arrows burn, and each volley leaves half of its damage behind as fire.', set: { school: 'fire', power: 0 }, hit: { burn: { k: 0.5, s: 4 } } },
    { id: 'following_storm', name: 'Following Storm', text: 'The arrows fall around you, and move as you move.', set: { target: 'self', range: 0, castTime: 0 }, form: { f: 'follow' } },
    { id: 'the_great_arrow', name: 'The Great Arrow', text: 'One arrow the size of a tree lands after 1.2 seconds, with all of the damage at once.', form: { f: 'sunken', after: 1.2, k: 5 } },
  ],
  cleave: [
    { id: 'reaping_arc', name: 'Reaping Arc', text: 'Heals you for 2% of your health for each enemy it hits.', hit: { mend: 0.02 } },
    { id: 'thrown_axe', name: 'Thrown Axe', text: 'You throw the axe up to 16 metres. It cuts everything near the target and comes back.', set: { range: 16, speed: 24 }, form: { f: 'throw' } },
    { id: 'headsman', name: 'Headsman', text: 'Deals 80% more damage to enemies below 35% health.', hit: { execute: 0.8 } },
  ],
  rend: [
    { id: 'contagion', name: 'Contagion', text: 'Opens the wound on every enemy within 4.5 metres of the target.', k: 0.8, form: { f: 'blast', r: 4.5 } },
    { id: 'deep_cut', name: 'Deep Cut', text: 'The first cut barely hurts. The bleeding is twice as strong.', set: { base: 2, coef: 0.1, weapon: 0.1, dot: { base: 32, coef: 2.1 } } },
    { id: 'red_harvest', name: 'Red Harvest', text: 'You heal for 40% of what the bleeding takes.' },
  ],
  blood_howl: [
    { id: 'terror', name: 'Terror', text: 'Also stuns every enemy within 8 metres for 1.5 seconds.' },
    { id: 'blood_price', name: 'Blood Price', text: 'Costs 12% of your health instead of mana, and gives 45% more damage.', set: { mana: 0, power: 0.45 } },
    { id: 'battle_trance', name: 'Battle Trance', text: 'Every kill makes it last 3 seconds longer.' },
  ],
  crimson_feast: [
    { id: 'leap_of_hunger', name: 'Leap of Hunger', text: 'You leap at a target up to 15 metres away.', set: { range: 15 }, form: { f: 'leap' } },
    { id: 'overflowing_cup', name: 'Overflowing Cup', text: 'Healing you do not need becomes a shield for 8 seconds.' },
    { id: 'feeding_frenzy', name: 'Feeding Frenzy', text: 'If the blow kills, it is ready again at once and costs nothing.' },
  ],
  whirlwind: [
    { id: 'maelstrom', name: 'Maelstrom', text: 'Drags enemies within 8 metres towards you as you spin.' },
    { id: 'red_mist', name: 'Red Mist', text: 'Every strike leaves half of its damage bleeding for 4 seconds.', set: { school: 'blood' }, hit: { burn: { k: 0.5, s: 4 } } },
    { id: 'steel_storm', name: 'Steel Storm', text: 'The blades leave your hands and spin around the target, up to 16 metres away, for 5 seconds.', set: { target: 'enemy', range: 16, duration: 5 }, form: { f: 'distant' } },
  ],
};
export const RUNES: Record<RuneId, RuneDef> = Object.fromEntries((Object.entries(defs) as [AbilityId, R[]][]).flatMap(([ability, l]) => l.map((r) => [r.id, { ...r, ability }])));
/** Deep spells take no runes. */
export const runesFor = (ability: AbilityId): RuneDef[] => (Object.hasOwn(defs, ability) ? defs[ability as Exclude<AbilityId, DeepId>] : []).map((r) => RUNES[r.id]);
export const classRunes = (cls: ClassId, abilities: Record<ClassId, AbilityDef[]>) => abilities[cls].flatMap((a) => runesFor(a.id));
export const TRAPS_MAX = 3;
/** What Hakon asks to carve a rune you do not have yet. */
export const carveCost = (owned: number) => 40 + owned * 15;
