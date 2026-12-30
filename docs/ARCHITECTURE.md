# Architecture

## One simulation, two homes

`GameSim` (`shared/src/sim/GameSim.ts`) holds every player and enemy, and is the only code that changes
health, inventory, gold or quests. It has no browser or Node dependencies.

```
             Command                          Command (Socket.IO)
 Engine ───────────────▶ LocalTransport   Engine ───────────────▶ gateway ─▶ Realm
   ▲       Frame           └ GameSim         ▲        Frame                   └ GameSim
   └─────────────────────────┘               └───────────────────────────────────┘
          solo play                                   online play
```

A `Command` is a request ("use ability", "equip slot 3"). A `Frame` carries a snapshot of nearby players and
enemies, your private state when it changed, and events for effects and sound. The engine does not know which
transport it has, so solo and online play share all of their code.

## Where things live

| Area | Code |
| --- | --- |
| Core loop, input | `client/src/game/core` |
| Rendering, sky, materials, quality presets, name plates | `client/src/game/render` |
| World building | `client/src/game/world`, shape and colliders in `shared/src/world` |
| Character controller, camera, rigs, animation | `client/src/game/characters`, `client/src/game/physics` (Rapier) |
| Combat rules / effects and targeting | `shared/src/sim/combat.ts` / `client/src/game/combat` |
| 3D models / adding or changing one | `client/src/game/render/models.ts`, `GeoBuilder.model()` / `scripts/bake-models.mjs` (world, wolf), `scripts/bake-heroes.mjs` (people, clothes, weapons) |
| Moves: how they blend, and which clip belongs to which action / adding a clip | `client/src/game/characters/animate.ts` (`MOVES`), read by `motion.ts` / `scripts/bake-animations.mjs`, which writes `moves.json` |
| Beast proportions of the Vargr / their bolder painting. Everybody else keeps the stored bodies and `heroes.webp` | `client/src/game/characters/heroic.ts` (bends body, clothes, hair and armour together, and adds wrists and ankles for everyone), `wolfHead.ts` / `scripts/paint-people.py` (needs numpy and Pillow; run it again after `bake-heroes.mjs`) |
| Painted surfaces and leaves: painting them / using them in the world | `scripts/paint-textures.py` (needs numpy, scipy and Pillow) / `client/src/game/render/surfaces.ts`. `GeoBuilder` picks a surface from colour and size, or takes `surface` |
| Trees, bushes, boulders, grass and ivy | `client/src/game/render/Foliage.ts`, placed by `client/src/game/world/Vegetation.ts`. The Lowest preset keeps the simple models through `userData.lite` |
| Deep spells: omens, answers, places / their lessons | `shared/src/sim/deep.ts` / `shared/src/data/lessons.ts` |
| The Restless Deep: rules of a run / its enemies / room shapes / texts and numbers | `shared/src/sim/delve.ts` / `delveFoes.ts` / `shared/src/world/delveRooms.ts` / `shared/src/data/delve.ts` |
| The Restless Deep on screen: room / menus and run panel | `client/src/game/world/Delve.ts` / `client/src/components/Delve.tsx` |
| Rare finds: list, homes, texts / effects, drops, visitors / what a character has | `shared/src/data/finds.ts` / `shared/src/sim/finds.ts` / `shared/src/sim/findSave.ts` |
| Rare finds on screen: the book | `client/src/components/Finds.tsx` |
| Your Path: hooks into combat / abilities and runes / powers / saved part | `shared/src/sim/path.ts` / `casting.ts` / `powers.ts` / `pathSave.ts` |
| Your Path on screen: window / ground effects / stones | `client/src/components/Path.tsx` / `client/src/game/combat/Zones.ts` / `client/src/game/world/Sacred.ts` |
| Enemy AI / enemy models on screen | `shared/src/sim/EnemyAI.ts` / `client/src/game/enemies` |
| Quests, inventory, character stats | `shared/src/sim`, numbers and texts in `shared/src/data` |
| Interface | `client/src/components`, `client/src/stores`, `client/src/styles`. `Hud.tsx` lays out five stacks, `ActionBar.tsx` and `Maps.tsx` hold their parts, `hooks.ts` has the shared frame loop |
| Sound: playing it / which piece plays when / music that loops and cross-fades | `client/src/game/audio/Audio.ts` / `score.ts` / `music.ts` |
| Changing a piece or an effect | `scripts/compose-music.py` (needs fluidsynth, ffmpeg and the MuseScore_General sound font; keep `LOOPS` in `music.ts` in step) / `scripts/make-sounds.py` |
| Local saves / database | `client/src/game/persistence` / `server/src/database` |

## Adding content

- **Item:** add it to `shared/src/data/items.ts`, then to a shop, chest, quest or loot table.
- **Lore first:** check [WORLD_LORE.md](WORLD_LORE.md) and the document for the subject. If a change contradicts them, write down how both can be true before touching the story.
- **Race:** `RACES` in `shared/src/data/races.ts` for numbers and texts, `RACE_LOOKS` and `buildHumanoid` geometry in `client/src/game/characters/humanoid.ts` for the body.
- **Homeland:** people, foes, quests and texts in `shared/src/data/homes.ts`, land in `shared/src/world/homeland.ts`, buildings and trees in `homeLayout.ts`, rules in `shared/src/sim/homes.ts`. All six lie far west of Eldoria on the same plane, and are simulated and drawn only while somebody is there. Looks are in `client/src/game/world/Homeland.ts` and `HomeBuildings.ts`. `tests/homes.test.ts` walks and plays every one.
- **Far land:** the same machinery with a larger square (`halfOf`). People, foes, quests, places, memories and chests are in `shared/src/data/lands.ts`, the three world bosses in `shared/src/sim/lords.ts`, and land and buildings in the same files as the homelands. To add one, extend `FarId` in `homeland.ts` and follow the type errors. `tests/lands.test.ts` walks and plays every one (`WHO=run,ranger` picks a land and a class).
- **Class:** `CLASSES` in `progression.ts`, its resource in `resources.ts`, abilities in `abilities.ts`, runes, talents, a calling and spell pages. Effects are in `shared/src/sim/craft.ts`, drawn by `client/src/game/combat/callings.ts`, with a body in `humanoid.ts`, gestures in `animate.ts` and sounds in `Audio.ts`. `tests/callings.test.ts` tries every race with every class.
- **Summoned ally:** `shared/src/sim/allies.ts` for its mind, `EntityViews.ts` for its body.
- **Talent:** text in `shared/src/data/talents.ts`, effect in `shared/src/sim/combat.ts` or `character.ts`. The Talents tab reads the list.
- **Rune:** text and numbers in `shared/src/data/runes.ts`. `tune()` applies the numbers. A rune with a new shape gets a case in `shared/src/sim/casting.ts`. `tests/path.test.ts` tries every rune, and `TABLE=1 node --import tsx --test tests/path.test.ts` prints their damage side by side.
- **Echo or power:** `shared/src/data/echoes.ts` and `powers.ts` for texts and numbers, `shared/src/sim/powers.ts` for the effect.
- **God, curse, growth, choice:** `gods.ts`, `curses.ts`, `growth.ts` and `fates.ts` in `shared/src/data`, effects in `shared/src/sim/path.ts`. What people say about them is in `reactions.ts`.
- **Champion:** `CHAMPIONS` and a spawn with `champion` in `shared/src/data/enemies.ts`. It is an ordinary enemy with more health, its own name, size and loot.
- **Quest:** add it to `shared/src/data/quests.ts`. The journal, tracker, markers and dialogue read from there.
- **Something to find:** a spot in `shared/src/data/spots.ts`, then a `find` objective that names it. It is only there while its quest runs. `npm test` fails if it stands inside a wall.
- **Calling (class story):** the quests are in `shared/src/data/callings.ts`, the teacher and the pages of each spell in `spellbook.ts`. A quest with `teaches` gives that ability when it is handed in. `CharacterSave.spells` holds what a character knows, and `sanitizeSave` fills it by level for saves from before callings.
- **Duel at the end of a calling:** who waits at which spot is in `DUELS` in `shared/src/data/spots.ts`, their health and size in `CHAMPIONS`, and their attacks in `shared/src/sim/duels.ts`. Every blow must be one that can be walked out of.
- **Deep spell:** the definition with its `deep` rules is in `DEEP_SPELLS` in `shared/src/data/abilities.ts`, and what it does is in `shared/src/sim/deep.ts`. Omens are checked in `OMENS_OF`; answers are asked for in `damagePlayer`, only for attacks marked `heavy`. The lesson in `lessons.ts` uses `lends`, which gives the spell when the quest is accepted, and an objective of type `well`, which counts only good uses. The sim sends a `deep` event with the outcome, and `omens` in the player snapshot lights the lamps.
- **Bargain, blessing or lasting help:** text in `shared/src/data/delve.ts`, effect in `shared/src/sim/delve.ts` (`sworn`, `blessed` and `mark` ask whether it is active). `tests/delve.test.ts` fails if a bargain or blessing has no check of its own.
- **Rare find:** one entry in `FINDS` in `shared/src/data/finds.ts` (home, chance, texts, four strengths and the item itself), and its effect where the rule lives, asked with `findPower(save, id)`, which is 0 when it is not worn. Finds live in `save.finds`, never in the bag. `tests/finds.test.ts` fails if a find has no check of its own.
- **Room of the Deep:** a seed and a number give the same room to the simulation and the screen, so only those are sent. Rooms lie far outside the map (`DELVE_X`), one place per run (`claimSlot`), and their colliders come and go (`setRoomColliders`, `Physics.setRoom`). New shapes go into `SHAPES`. Keep gaps wider than `GAP`, or enemies cannot find a way through. `tests/delveBot.ts` plays whole runs, which helps when changing difficulty.
- **Place, waystone or memory:** `shared/src/data/places.ts` for names, texts and positions; the map, signs and saves read from there. Its ground is shaped in `terrain.ts` (`FLATS`, `TRAILS`), its buildings stand in `shared/src/world/landmarks.ts` and are drawn in `client/src/game/world/Landmarks.ts`. Colours of the ground are in `Terrain.ts`, its air in `Sky.ts` (`AIR`) and `Ambience.ts` (`DRIFT`). A quest can ask for a `visit`. `tests/world.test.ts` walks to every one.
- **Moving scenery and animals:** `Wilds.ts` (mill, falls, memories, waystones, signs) and `Wildlife.ts`. They live only on the screen; the simulation does not know them.
- **Behaviour of an ordinary enemy:** `shared/src/sim/foes.ts`, with its numbers in `FOES`, health and damage by level in `toughness` (`shared/src/data/enemies.ts`), signs above the head in `Overlay.ts` (`MOODS`) and effects in `Engine.trick`. A hazard with `tires` leaves its owner off balance when it hits nobody. Named enemies and whoever a boss or duel calls are left out by `plain`. `tests/foes.test.ts` compares a player who only mashes with one who answers.
- **Enemy placement:** `SPAWNS` in `shared/src/data/enemies.ts`. `npm test` fails if a spawn is inside a wall.
- **Building or tree:** `shared/src/world/layout.ts` places it and gives it a collider. `Buildings.ts` draws it.

## Performance

Characters beyond about 16 m use a lighter model, and all enemies of one type share the same geometry (`Body` in `Rig.ts`). `useSteady` in `hooks.ts` keeps a part of the interface from redrawing when what it shows is unchanged.

Trees, rocks and grass are instanced in patches. Buildings are merged into tiles. Each character is one mesh.
The crypt is only drawn near the graveyard. Scenery between the camera and the player dissolves. The interface
updates ten times a second, not every frame. A typical High view is 30 to 330 draw calls.

Nearly all frame time is pixel work, so that is where the savings are. `AutoQuality.ts` moves along a list of presets and
resolutions to hold the frame rate. `Post.ts` does glow at quarter size and everything else in one full-size pass. Low works
out light per corner instead of per pixel. Each preset has a cap on the number of pixels, so big screens cost no more.

Lowest is for old graphics hardware such as Intel HD 4000. A player's graphics test on that chip showed that
its speed follows the number of corners, not the size of the picture. So `Lite.ts` derives a light version of every model: small
parts dropped, corners shared, colour in four bytes, flat shading per pixel. `LiteWorld.ts` builds the scenery from those, with an
even lighter copy for distant squares. Lower steps of Auto also shorten the view. Low and Lowest pass bones as uniforms instead of a texture. `GraphicsTest.ts` times the real game with
one part left out at a time, for computers we cannot test on.
