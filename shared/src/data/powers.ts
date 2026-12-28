import type { School } from './abilities';

/** Extra abilities from echoes, gods, curses and birth. Any class can use them, so they grow with strength or intelligence, whichever the class uses. */
export type PowerId =
  | 'wolfs_leap' | 'black_vein_flask' | 'bone_ward' | 'grave_volley' | 'greymaws_howl' | 'ground_breaker' | 'dirge' | 'soulfire' | 'rift'
  | 'open_gate' | 'avalanche' | 'three_torches' | 'war_cry' | 'murder_of_crows' | 'living_wood' | 'axe_of_perun' | 'shed_skin'
  | 'mist_form' | 'beast_form'
  | RacialId;
/** What people are born with: two for each race. */
export type RacialId = 'indomitable_will' | 'mortal_resolve' | 'ancient_sight' | 'elven_grace' | 'blood_essence' | 'blood_surge' | 'primal_instinct' | 'feral_transformation' | 'celestial_resistance' | 'radiant_pulse' | 'abyssal_resistance' | 'infernal_surge';
export interface PowerDef { id: PowerId; name: string; text: string; school: School; target: 'enemy' | 'self'; range: number; mana: number; cooldown: number; /** Share of strength or intelligence added to each hit. 0 when it does no direct damage. */ coef: number }
const P = (id: PowerId, name: string, school: School, target: 'enemy' | 'self', range: number, mana: number, cooldown: number, coef: number, text: string): PowerDef => ({ id, name, school, target, range, mana, cooldown, coef, text });
export const POWERS: Record<PowerId, PowerDef> = {
  wolfs_leap: P('wolfs_leap', "Wolf's Leap", 'physical', 'enemy', 16, 10, 12, 1.2, 'Leap at an enemy up to 16 metres away and bite.'),
  black_vein_flask: P('black_vein_flask', 'Black Vein Flask', 'nature', 'enemy', 20, 16, 16, 0.36, 'Throw a flask that leaves a poison cloud for 6 seconds. It hurts and slows enemies within 4 metres.'),
  bone_ward: P('bone_ward', 'Bone Ward', 'shadow', 'self', 0, 16, 22, 0, 'Bones close around you and absorb damage for 8 seconds.'),
  grave_volley: P('grave_volley', 'Grave Volley', 'shadow', 'self', 0, 16, 14, 0.9, 'Loose an arrow at each of up to 5 enemies within 22 metres.'),
  greymaws_howl: P('greymaws_howl', "Greymaw's Howl", 'physical', 'self', 0, 14, 24, 0, 'Enemies within 10 metres falter, and take 25% more damage for 8 seconds.'),
  ground_breaker: P('ground_breaker', 'Ground Breaker', 'physical', 'enemy', 14, 18, 16, 1.7, 'Break the earth under the target. After a moment it stuns and hurts everything within 4.5 metres.'),
  dirge: P('dirge', 'Dirge', 'shadow', 'self', 0, 20, 20, 0.6, 'Six voices leave you over 3 seconds, and each hunts an enemy within 20 metres.'),
  soulfire: P('soulfire', 'Soulfire', 'fire', 'self', 0, 22, 22, 2, 'Burning circles open under up to 4 enemies within 20 metres and erupt a second later.'),
  rift: P('rift', 'Rift', 'arcane', 'enemy', 20, 24, 24, 2.3, 'Tear the ground open in a line from you through the target.'),

  open_gate: P('open_gate', 'The Open Gate', 'shadow', 'self', 0, 20, 40, 0.55, "Hel's gate opens where you stand for 7 seconds. It drains enemies within 7 metres and gives you half of what it takes."),
  avalanche: P('avalanche', 'Avalanche', 'frost', 'self', 0, 20, 36, 1.7, 'Snow buries every enemy within 10 metres and holds them for 3 seconds.'),
  three_torches: P('three_torches', 'Three Torches', 'arcane', 'self', 0, 20, 38, 0.45, 'Three torches circle you for 10 seconds and throw fire at the nearest enemies.'),
  war_cry: P('war_cry', 'War Cry', 'blood', 'self', 0, 16, 38, 0, 'For 9 seconds you deal 25% more damage and heal for 15% of the damage you deal.'),
  murder_of_crows: P('murder_of_crows', 'Murder of Crows', 'shadow', 'enemy', 26, 18, 32, 2.8, 'Crows tear at the target for 8 seconds. If it dies, they fly to the next enemy.'),
  living_wood: P('living_wood', 'Living Wood', 'nature', 'self', 0, 20, 40, 0.28, 'For 8 seconds you heal 40% of your health, and thorns around you cut and slow enemies.'),
  axe_of_perun: P('axe_of_perun', 'Axe of Perun', 'storm', 'self', 0, 22, 38, 2, 'Lightning falls on every enemy within 12 metres and stuns them for 1.2 seconds.'),
  shed_skin: P('shed_skin', 'Shed Skin', 'shadow', 'self', 0, 14, 32, 0, 'You vanish for 4 seconds. Enemies lose you, nothing can hurt you, and your next hit deals 150% more damage.'),

  mist_form: P('mist_form', 'Red Mist Form', 'blood', 'self', 0, 0, 26, 0.45, 'You become mist for 2.5 seconds. Nothing can hurt you, you move faster, and you drink from everything within 4.5 metres.'),
  beast_form: P('beast_form', 'Beast Form', 'physical', 'self', 0, 0, 50, 0, 'You become the wolf for 18 seconds, or 27 in the dark. You run faster, your bites come quicker, hit harder and strike all around you, but you cannot use abilities or potions. Press again to turn back.'),

  // Racial abilities cost nothing but time. See `races.ts`.
  indomitable_will: P('indomitable_will', 'Indomitable Will', 'holy', 'self', 0, 0, 60, 0, 'You have been told to lie down before. Heals 30% of the health you have lost, and for 6 seconds you take 20% less damage.'),
  mortal_resolve: P('mortal_resolve', 'Mortal Resolve', 'physical', 'self', 0, 0, 75, 0, 'There is not much time, so do it properly. For 8 seconds you deal 15% more damage. Restores 30% of what your abilities run on.'),
  ancient_sight: P('ancient_sight', 'Ancient Sight', 'arcane', 'self', 0, 0, 45, 0, 'You have seen this before, and how it ended. For 8 seconds, enemies within 20 metres take 15% more damage from you.'),
  elven_grace: P('elven_grace', 'Elven Grace', 'nature', 'self', 0, 0, 40, 0, 'For 5 seconds you run 30% faster and take 20% less damage. Your dodge is ready at once.'),
  blood_essence: P('blood_essence', 'Blood Essence', 'blood', 'enemy', 10, 0, 40, 1.4, 'Take back what the target did not need. Heals you for all of the damage it deals.'),
  blood_surge: P('blood_surge', 'Blood Surge', 'blood', 'self', 0, 0, 70, 0, 'For 8 seconds you heal for 12% of the damage you deal, and run 15% faster.'),
  primal_instinct: P('primal_instinct', 'Primal Instinct', 'nature', 'self', 0, 0, 45, 0, 'You smell it before it moves. For 8 seconds you run 20% faster and your critical chance is 15% higher.'),
  feral_transformation: P('feral_transformation', 'Feral Transformation', 'physical', 'self', 0, 0, 90, 0, 'Let her out halfway. For 12 seconds your basic attacks come 35% faster and hit 40% harder, and you take 10% less damage. You keep your hands, and your spells.'),
  celestial_resistance: P('celestial_resistance', 'Celestial Resistance', 'holy', 'self', 0, 0, 65, 0, 'For 6 seconds you take 25% less damage and heal 3% of your health each second.'),
  radiant_pulse: P('radiant_pulse', 'Radiant Pulse', 'holy', 'self', 0, 0, 45, 1.1, 'You stop holding it in. Strikes enemies within 8 metres, and heals you and allies there for 10% of their health.'),
  abyssal_resistance: P('abyssal_resistance', 'Abyssal Resistance', 'fire', 'self', 0, 0, 60, 0, 'The embers close over you. Absorbs damage equal to 22% of your health for 8 seconds, and burns whoever strikes you.'),
  infernal_surge: P('infernal_surge', 'Infernal Surge', 'fire', 'self', 0, 0, 45, 1.2, 'For once you do not count to ten. Fire strikes enemies within 7 metres and burns them for another 60% over 5 seconds.'),
};
