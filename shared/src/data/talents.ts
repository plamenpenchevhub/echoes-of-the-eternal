import type { ClassId } from './progression';

/** Levels at which a character picks one of two talents. */
export const TALENT_TIERS = [3, 5, 7, 9] as const;
export type TalentTier = (typeof TALENT_TIERS)[number];
export type TalentId =
  | 'iron_blood' | 'keen_edge' | 'quick_feet' | 'battle_hunger'
  | 'zealot' | 'martyr' | 'judgement' | 'sanctuary'
  | 'kindling' | 'deep_frost' | 'stormcaller' | 'mirrorglass'
  | 'split_shot' | 'creeping_venom' | 'deadeye' | 'tempest'
  | 'open_wounds' | 'bloodthirst' | 'undying' | 'cyclone'
  | 'long_knives' | 'cold_trail' | 'long_night' | 'executioner'
  | 'rich_blood' | 'second_thread' | 'bound_fate' | 'full_cup'
  | 'pack_leader' | 'deep_roots' | 'old_bark' | 'spring_flood'
  | 'third_voice' | 'cold_lance' | 'lantern_bearer' | 'kept_promise';
export interface TalentDef { id: TalentId; tier: TalentTier; /** Missing when every class can take it. */ cls?: ClassId; name: string; description: string }

const T = (id: TalentId, tier: TalentTier, name: string, description: string, cls?: ClassId): TalentDef => ({ id, tier, cls, name, description });
/** What each talent does is in `shared/src/sim/combat.ts` and `character.ts`; the numbers in these texts match it. */
export const TALENTS: Record<TalentId, TalentDef> = {
  iron_blood: T('iron_blood', 3, 'Iron Blood', 'Your maximum health is 12% higher.'),
  keen_edge: T('keen_edge', 3, 'Keen Edge', 'Your critical chance is 6% higher.'),
  quick_feet: T('quick_feet', 7, 'Quick Feet', 'Dodge is ready again in half the time.'),
  battle_hunger: T('battle_hunger', 7, 'Battle Hunger', 'Each enemy that falls to you restores 10% of your health and mana.'),

  zealot: T('zealot', 5, 'Zealot', 'Radiant Strike also hits other enemies around you for half its damage.', 'templar'),
  martyr: T('martyr', 5, 'Martyr', 'Healing Light also shields you for half of what it heals.', 'templar'),
  judgement: T('judgement', 9, 'Heavy Sentence', 'Shield Bash stuns for 1 second longer, and you deal 25% more damage to stunned enemies.', 'templar'),
  sanctuary: T('sanctuary', 9, 'Sanctuary', 'Consecration heals you for 3% of your maximum health each second.', 'templar'),

  kindling: T('kindling', 5, 'Kindling', 'Fireball sets its target alight for another 50% of its damage over 6 seconds.', 'arcanist'),
  deep_frost: T('deep_frost', 5, 'Deep Frost', 'Frostbind freezes enemies in place for its first 2 seconds.', 'arcanist'),
  stormcaller: T('stormcaller', 9, 'Stormcaller', 'Lightning Strike leaps to 2 enemies near the target for half its damage.', 'arcanist'),
  mirrorglass: T('mirrorglass', 9, 'Mirrorglass', 'Arcane Shield absorbs 50% more and costs no mana.', 'arcanist'),

  split_shot: T('split_shot', 5, 'Split Shot', 'Swift Shot also strikes one enemy within 8 metres of the target for half its damage.', 'ranger'),
  creeping_venom: T('creeping_venom', 5, 'Creeping Venom', 'Venom Arrow also slows its target by 40%.', 'ranger'),
  deadeye: T('deadeye', 9, 'Deadeye', 'You deal 20% more damage to enemies more than 12 metres away.', 'ranger'),
  tempest: T('tempest', 9, 'Tempest', 'Rain of Arrows lasts 2 seconds longer.', 'ranger'),

  open_wounds: T('open_wounds', 5, 'Open Wounds', 'Cleave renews your Rend on every enemy it hits.', 'reaver'),
  bloodthirst: T('bloodthirst', 5, 'Bloodthirst', 'Crimson Feast heals for all of the damage it deals.', 'reaver'),
  undying: T('undying', 9, 'Undying', 'Once a minute, a blow that would kill you leaves you with 30% of your health instead.', 'reaver'),
  cyclone: T('cyclone', 9, 'Cyclone', 'Whirlwind lasts 2 seconds longer.', 'reaver'),

  long_knives: T('long_knives', 5, 'Long Knives', 'Shadow Strike also hits other enemies around you for half its damage.', 'nightblade'),
  cold_trail: T('cold_trail', 5, 'Cold Trail', 'Crippling Cut costs nothing, and its wound hurts 40% more.', 'nightblade'),
  long_night: T('long_night', 9, 'Long Night', 'Veil of Shadows lasts 1.5 seconds longer.', 'nightblade'),
  executioner: T('executioner', 9, 'Executioner', 'You deal 25% more damage to enemies below 35% health.', 'nightblade'),

  rich_blood: T('rich_blood', 5, 'Rich Blood', 'Sanguine Bolt draws 6 more Blood Essence.', 'bloodweaver'),
  second_thread: T('second_thread', 5, 'Second Thread', 'Siphon Life also takes hold of one enemy within 8 metres of the target, for half.', 'bloodweaver'),
  bound_fate: T('bound_fate', 9, 'Bound Fate', 'You deal 25% more damage to enemies that are rooted.', 'bloodweaver'),
  full_cup: T('full_cup', 9, 'Full Cup', 'While you hold 60 Blood Essence or more, you deal 15% more damage.', 'bloodweaver'),

  pack_leader: T('pack_leader', 5, 'Pack Leader', 'Your Spirit Companion bites 50% harder.', 'warden'),
  deep_roots: T('deep_roots', 5, 'Deep Roots', 'Thornbind holds enemies for 1.5 seconds longer.', 'warden'),
  old_bark: T('old_bark', 9, 'Old Bark', 'You take 12% less damage.', 'warden'),
  spring_flood: T('spring_flood', 9, 'Spring Flood', "Nature's Embrace heals 50% more.", 'warden'),

  third_voice: T('third_voice', 5, 'Third Voice', 'You can have one more wraith at once.', 'soulbinder'),
  cold_lance: T('cold_lance', 5, 'Cold Lance', 'Soul Lance slows its target by 35% for 3 seconds.', 'soulbinder'),
  lantern_bearer: T('lantern_bearer', 9, 'Lantern Bearer', 'Your wraiths hit 35% harder.', 'soulbinder'),
  kept_promise: T('kept_promise', 9, 'Kept Promise', 'Spirit Ward absorbs 50% more.', 'soulbinder'),
};
export const talentsFor = (cls: ClassId, tier: TalentTier) => Object.values(TALENTS).filter((t) => t.tier === tier && (!t.cls || t.cls === cls));
/** Tiers the character has reached but not chosen from yet. */
export const openTalentTiers = (level: number, chosen: Partial<Record<TalentTier, TalentId>>) => TALENT_TIERS.filter((t) => level >= t && !chosen[t]);
