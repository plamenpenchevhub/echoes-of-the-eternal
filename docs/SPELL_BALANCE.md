# Spell balance

Labels: **In the game** (playable today), **Foundation** (true, only hinted at), **Proposed** (an idea for later). See [WORLD_LORE.md](WORLD_LORE.md).

Everything here is **In the game**. The numbers were read from `shared/src/data/abilities.ts`, `powers.ts` and `resources.ts`. If a table and the code differ, the code is right.

## How a number is made

`amount = base + coefficient x primary attribute + weapon share x weapon damage`, then rank, talents, critical hits and the target's armour. Damage over time is listed after the plus sign and is spread over the duration.

## Resources

| Resource | Maximum | In a fight, each second | Rests at | Also gained from |
| --- | --- | --- | --- | --- |
| Resolve | grows with intelligence | 1.5% | 100% | blows taken (4%) |
| Mana | grows with intelligence | 2% | 100% | the first ability |
| Focus | 100 | 10% | 100% | the first ability |
| Blood Essence | 100 | none | 50% | the first ability |
| Spirit | 100 | none | 30% | blows taken (6%) |
| Soul Fragments | 8 | 1.2% | 40% | kills (25%) |

## Abilities

Range is in metres, times in seconds. "Self" spells need no target. Gains are written with a plus sign.

### Templar (Resolve)

| Ability | Key | Level | Cost | Cooldown | Cast | Range / radius | Amount | Duration |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Radiant Strike | 1 | 1 | +4 | 1.5 | instant | 3.6 | 8 + 0.6 x + 100% weapon | - |
| Shield Bash | 2 | 1 | 14 | 8 | instant | 3.6 | 12 + 0.7 x + 40% weapon | 2 |
| Aegis of Dawn | 3 | 3 | 22 | 24 | instant | self | - | 6 |
| Consecration | 4 | 4 | 28 | 14 | instant | self / 6 | 5 + 0.32 x each second | 6 |
| Healing Light | 5 | 2 | 26 | 9 | 0.8 | self | 34 + 1.7 x (heals) | - |
| Judgment | T | 4 | 26 | 16 | instant | 5 | 26 + 1.5 x + 100% weapon | - |
| Answering Shield | H | 5 | 14 | 13 | instant | self | 16 + 0.9 x + 60% weapon | 2.5 |
| Road of Light | N | 6 | 30 | 20 | instant | self / 1.5 | 30 + 1.9 x + 100% weapon | - |
| Divine Reckoning | Y | 5 | 40 | 75 | 0.6 | self / 10 | 60 + 3.2 x + 140% weapon | 2 |

### Arcanist (Mana)

| Ability | Key | Level | Cost | Cooldown | Cast | Range / radius | Amount | Duration |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Arcane Bolt | 1 | 1 | +3 | 1.4 | instant | 28 | 7 + 0.55 x + 100% weapon | - |
| Fireball | 2 | 1 | 16 | 5 | 1.1 | 28 / 3 | 20 + 1.25 x + 60% weapon | - |
| Frostbind | 3 | 2 | 20 | 12 | instant | self / 8 | 12 + 0.65 x | 5 |
| Lightning Strike | 4 | 4 | 30 | 14 | 0.5 | 30 | 42 + 2.3 x + 100% weapon | - |
| Arcane Shield | 5 | 3 | 24 | 20 | instant | self | 30 + 1.9 x (absorbs) | 10 |
| Rift Step | U | 5 | 14 | 12 | instant | self / 3.5 | 10 + 0.6 x | - |
| Arcane Nova | O | 7 | 32 | 16 | 0.5 | self / 7 | 24 + 1.4 x + 60% weapon | - |
| Final Sentence | T | 4 | 28 | 14 | 0.6 | 30 / 7 | 32 + 1.8 x + 80% weapon | - |
| Mirror Page | H | 5 | 10 | 15 | instant | self | 18 + 1 x + 60% weapon | - |
| Falling Star | N | 6 | 36 | 24 | instant | self / 7 | 62 + 3.6 x + 140% weapon | - |
| Cataclysm | Y | 5 | 44 | 75 | 0.8 | 28 / 7 | 30 + 1.7 x + 80% weapon three times | 1.2 |

### Nightblade (Focus)

| Ability | Key | Level | Cost | Cooldown | Cast | Range / radius | Amount | Duration |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Shadow Strike | 1 | 1 | 15 | 1.2 | instant | 3.6 | 9 + 0.62 x + 100% weapon | - |
| Umbral Daggers | 2 | 1 | 30 | 6 | instant | 18 | 8 + 0.55 x + 50% weapon with each | - |
| Crippling Cut | 3 | 2 | 25 | 9 | instant | 3.6 | 9 + 0.55 x + 60% weapon, plus 13 + 0.85 x | 6 |
| Veil of Shadows | 4 | 3 | 25 | 20 | instant | self | - | 2.5 |
| Death's Embrace | Y | 5 | 40 | 70 | instant | 18 | 78 + 4.4 x + 200% weapon | - |

### Bloodweaver (Blood Essence)

| Ability | Key | Level | Cost | Cooldown | Cast | Range / radius | Amount | Duration |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sanguine Bolt | 1 | 1 | +12 | 1.4 | instant | 28 | 7 + 0.55 x + 100% weapon | - |
| Siphon Life | 2 | 1 | 26 | 8 | instant | 24 | 6 + 0.4 x + 40% weapon, plus 18 + 1.25 x | 6 |
| Crimson Chains | 3 | 2 | 30 | 14 | instant | 26 / 8 | 11 + 0.65 x + 40% weapon | 2.5 |
| Blood Pact | 4 | 3 | +45 | 16 | instant | self | - | 8 |
| Crimson Dominion | Y | 5 | 50 | 75 | instant | self / 8 | 9 + 0.52 x + 20% weapon each time | 8 |

### Warden (Spirit)

| Ability | Key | Level | Cost | Cooldown | Cast | Range / radius | Amount | Duration |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Wild Cleave | 1 | 1 | +10 | 1.6 | instant | 3.6 / 4 | 8 + 0.54 x + 100% weapon | - |
| Thornbind | 2 | 1 | 30 | 12 | instant | self / 5.5 | 7 + 0.4 x, plus 12 + 0.75 x | 6 |
| Nature's Embrace | 3 | 2 | 35 | 15 | instant | self / 12 | 36 + 1.75 x (heals) | 8 |
| Spirit Companion | 4 | 3 | 40 | 28 | instant | self | 6 + 0.42 x + 30% weapon with each bite | 20 |
| Wrath of the Ancients | Y | 5 | 50 | 75 | instant | self / 6 | 14 + 0.8 x + 40% weapon each time | 12 |

### Soulbinder (Soul Fragments)

| Ability | Key | Level | Cost | Cooldown | Cast | Range / radius | Amount | Duration |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Soul Lance | 1 | 1 | +1 | 1.5 | instant | 28 | 7 + 0.55 x + 100% weapon | - |
| Wraithcall | 2 | 1 | 2 | 6 | instant | self | 5 + 0.33 x + 30% weapon with each touch | 15 |
| Spirit Ward | 3 | 2 | 2 | 18 | instant | self / 12 | 28 + 1.75 x (absorbs) | 10 |
| Soul Chains | 4 | 3 | 3 | 14 | instant | 26 / 9 | 8 + 0.45 x + 40% weapon, plus 15 + 1 x | 6 |
| Army of the Forgotten | Y | 5 | 5 | 75 | 0.6 | self | 6 + 0.33 x + 30% weapon with each touch | 12 |

### Ranger (Mana)

| Ability | Key | Level | Cost | Cooldown | Cast | Range / radius | Amount | Duration |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Swift Shot | 1 | 1 | +3 | 1.4 | instant | 28 | 7 + 0.5 x + 100% weapon | - |
| Venom Arrow | 2 | 1 | 14 | 7 | instant | 28 | 8 + 0.5 x + 50% weapon, plus 14 + 0.95 x | 8 |
| Bramble Snare | 3 | 2 | 18 | 14 | instant | 26 / 5 | 9 + 0.5 x | 3 |
| Wind's Grace | 4 | 3 | 18 | 20 | instant | self | - | 6 |
| Rain of Arrows | 5 | 4 | 30 | 14 | 0.5 | 28 / 5 | 6 + 0.42 x per volley | 4 |
| The Forty-First Arrow | T | 4 | 24 | 15 | 1.6 | 32 | 44 + 2.5 x + 160% weapon | - |
| Fox Step | H | 5 | 12 | 14 | instant | self | 14 + 0.8 x + 50% weapon | 3 |
| Briar Line | N | 6 | 26 | 20 | instant | self | 34 + 2.1 x + 100% weapon | 15 |
| The Wild Hunt | Y | 5 | 40 | 75 | instant | self | 7 + 0.42 x + 30% weapon with each arrow | 8 |

### Reaver (Mana)

| Ability | Key | Level | Cost | Cooldown | Cast | Range / radius | Amount | Duration |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Cleave | 1 | 1 | +4 | 1.6 | instant | 3.6 / 3.8 | 8 + 0.55 x + 100% weapon | - |
| Rend | 2 | 1 | 14 | 7 | instant | 3.6 | 7 + 0.4 x + 50% weapon, plus 16 + 1.05 x | 8 |
| Blood Howl | 3 | 2 | 18 | 20 | instant | self | - | 8 |
| Crimson Feast | 4 | 3 | 22 | 10 | instant | 3.6 | 18 + 1.1 x + 80% weapon | - |
| Whirlwind | 5 | 4 | 28 | 14 | instant | self / 4.5 | 5 + 0.36 x per strike | 3 |
| Red Reckoning | T | 4 | 14 | 14 | instant | 3.6 | 36 + 2.1 x + 130% weapon | - |
| Open Guard | H | 5 | 8 | 12 | instant | self | 18 + 1 x + 80% weapon | - |
| Shared Debt | N | 6 | 28 | 22 | instant | 14 / 10 | 24 + 1.4 x + 80% weapon when one dies | 9 |
| Final Account | Y | 5 | 36 | 75 | instant | self / 7 | 46 + 2.5 x + 140% weapon | - |

### Racial abilities

They cost nothing. An amount scales with the character's own power.

| Ability | Race | Key | Cooldown | Range | Effect |
| --- | --- | --- | --- | --- | --- |
| Indomitable Will | Human | 8 | 60 | self | You have been told to lie down before. Heals 30% of the health you have lost, and for 6 seconds you take 20% less damage. |
| Mortal Resolve | Human | 9 | 75 | self | There is not much time, so do it properly. For 8 seconds you deal 15% more damage. Restores 30% of what your abilities run on. |
| Ancient Sight | Highborn Elf | 8 | 45 | self | You have seen this before, and how it ended. For 8 seconds, enemies within 20 metres take 15% more damage from you. |
| Elven Grace | Highborn Elf | 9 | 40 | self | For 5 seconds you run 30% faster and take 20% less damage. Your dodge is ready at once. |
| Blood Essence | Vampyre | 8 | 40 | 10 | Take back what the target did not need. Heals you for all of the damage it deals. |
| Blood Surge | Vampyre | 9 | 70 | self | For 8 seconds you heal for 12% of the damage you deal, and run 15% faster. |
| Primal Instinct | Werekin | 8 | 45 | self | You smell it before it moves. For 8 seconds you run 20% faster and your critical chance is 15% higher. |
| Feral Transformation | Werekin | 9 | 90 | self | Let her out halfway. For 12 seconds your basic attacks come 35% faster and hit 40% harder, and you take 10% less damage. You keep your hands, and your spells. |
| Celestial Resistance | Nephilim | 8 | 65 | self | For 6 seconds you take 25% less damage and heal 3% of your health each second. |
| Radiant Pulse | Nephilim | 9 | 45 | self | You stop holding it in. Strikes enemies within 8 metres, and heals you and allies there for 10% of their health. |
| Abyssal Resistance | Ashborn | 8 | 60 | self | The embers close over you. Absorbs damage equal to 22% of your health for 8 seconds, and burns whoever strikes you. |
| Infernal Surge | Ashborn | 9 | 45 | self | For once you do not count to ten. Fire strikes enemies within 7 metres and burns them for another 60% over 5 seconds. |

## Measured (28 December 2026)

**Whole story, played by a test program.** Three runs for each class, with changing races, from the first quest to level 10. The program plays simply and does not use deep spells, so read this as a floor.

| Class | Game time, seconds | Deaths in three runs |
| --- | --- | --- |
| Templar | 1071 to 1086 | 0 |
| Arcanist | 964 to 979 | 0 |
| Nightblade | 970 to 993 | 0 |
| Bloodweaver | 977 to 995 | 0 |
| Warden | 1039 to 1061 | 0 |
| Soulbinder | 1053 to 1070 | 0 |
| Ranger | 1042 to 1065 | 0 |
| Reaver | 976 to 1089 | 2 |

The slowest run took 13% longer than the fastest.

**Damage each second on a training dummy**, over 90 seconds, in suitable gear, against one target that does not hit back:

| Class | Level 3 | Level 8 | Maximum health, level 8 | Armour, level 8 |
| --- | --- | --- | --- | --- |
| Templar | 19 | 45 | 656 | 177 |
| Arcanist | 69 | 178 | 589 | 122 |
| Nightblade | 33 | 78 | 589 | 138 |
| Bloodweaver | 57 | 139 | 603 | 122 |
| Warden | 28 | 93 | 650 | 157 |
| Soulbinder | 75 | 227 | 596 | 122 |
| Ranger | 73 | 209 | 589 | 138 |
| Reaver | 31 | 72 | 636 | 146 |

The dummy flatters ranged classes. Four things that melee classes live on are missing there: being hit, several enemies at once, wounded enemies, and healing. The gap between ranged and melee was there before the new classes, and combat was to stay as it is, so it was left alone. The story times show the real difference.

## Races

Each race is worth a few percent, and in a different situation, so none is the right answer for a class. All 48 race and class pairs are created, equipped, saved and loaded by `tests/callings.test.ts`.

## What changed for existing classes

- Templar: each blow taken returns 4% of the resource, now called Resolve.
- Arcanist: 8% more damage when the school changes. Rift Step and Arcane Nova were added.
- Ranger: 25% more damage to enemies that are not hurt yet.
- Reaver: up to 12% more damage at low health.
- All four have an ultimate, from level 5. No existing spell became weaker.

## Watch list (Proposed)

- Soulbinder has the highest damage on one target at level 8. Its ultimate was already trimmed. Look at Wraithcall next.
- Nightblade has not been measured with a skilled player who dodges on purpose.
- Group play with Warden and Soulbinder healing has not been measured.
