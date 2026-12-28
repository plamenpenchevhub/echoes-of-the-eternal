# Polish pass, version 11

What changed, how it was checked and what is still open. No system was rebuilt or added; everything here improves what was already there.

## Bugs fixed

**Controls**
- Enter opened the chat and closed it again in the same press.
- An ability pressed during the half-second pause after another one was lost. It now waits and fires, and the simulation accepts a press up to 0.06 s early (`EARLY` in `casting.ts`), because the player's clock can run a moment ahead.
- A dodge pressed just before it was ready was dropped. It is now remembered for 0.25 s.
- After clicking a button or slider, Space and Enter pressed that button again instead of jumping or opening the chat.
- On macOS, letting go of a key while holding Command left the character running.

**Combat, loot and saving**
- A corpse or chest could be looted from any distance. The limit is now 7 m, also on the server.
- Gold left in a chest was gone when it was opened again.
- Hitting an enemy on its way home did nothing and said nothing. It now shows "Immune".
- An archer's aiming line stayed on the ground after the archer was interrupted.
- Some ground effects ended twice, or kept sparkling after they were over.
- The potion sound played even when no potion was used.
- Solo play saved over and over while paused, and a full browser storage lost the character. It now stays playable until the page is closed.
- Wind kept blowing on the menus, and sound went on in a hidden tab.

**Picture and memory**
- Graphics memory was not freed when leaving the world or closing a character preview.
- Inside a tree crown the whole picture was leaves. Crowns between the camera and the player now open wide.
- Auto quality could settle at a low preset and never climb back.

## Measurements

Same scenes, same random seed, same camera, 1280x720. This machine has no graphics card, so **these numbers say how much work a frame is, not how many frames a real computer draws**.

Thousands of triangles per frame, shadows included, before and after. The number of draw calls stayed the same, within 5.

| Scene | Low | Medium | High |
| --- | --- | --- | --- |
| Village | 333 to 226 | 619 to 442 | 1011 to 739 |
| Square at dusk | 282 to 206 | 597 to 429 | 982 to 711 |
| Forest | 177 to 150 | 422 to 337 | 753 to 561 |
| Bandit camp | 421 to 290 | 703 to 523 | 1032 to 720 |
| Graveyard | 376 to 232 | 773 to 405 | 1124 to 687 |
| Crypt | 182 to 169 | 302 to 213 | 429 to 280 |

Whole frame at Medium on the software renderer, one run each, in milliseconds: village 230 to 200, dusk 235 to 212, forest 212 to 233, camp 265 to 228, graveyard 270 to 193, crypt 183 to 155. The forest was slower in this run. Software rendering is slow at filling pixels, so treat this as a rough guide.

Interface, the same 40 s of play: changes to the page per second went from 9.2 to 1.6 standing still, 11.1 to 3.4 walking and 17.3 to 10 fighting. React itself redraws as often as before, 5 to 8 times a second. Game logic takes 0.2 to 0.5 ms per frame, so it is not what limits the frame rate.

Leaving and re-entering the world four times: memory on the character screen 24.9, 25.3, 25.9 and 26.2 MB. A small rise remains.

What did it: characters more than about 16 m away use a lighter model, all enemies of one type share one, and far trees use their simple shape. Close up nothing changed.

## Checked

- `npm test`: 32 of 32, including a bot that finishes the whole story with all four classes, and two players on a real server.
- 29 checks in Chromium with real keys and clicks: creating a character, walking, jumping, dodging, abilities and mana, talking, handing in and accepting quests, enemies noticing, biting and giving up, kills, loot, equipping, skill points, talents, every window, settings, chat, death, return, saving, reloading and choosing the character. Positions, levels and enemy health were set by the script to keep it short.
- All abilities and two powers of all four classes at Medium, without console errors.
- Two browsers on one server: accounts, seeing each other move, chat and dodge.
- The interface at 800x506, 1024x768, 1366x768, 1920x1080 and 2560x1300, with a boss, bags, path, settings, and more.

## Still open

- Frame rate on a real graphics card was not measured.
- Nobody has judged the balance over hours of play.
- In narrow browser windows, open panels lie over the frames in the corners.
- The body always turns towards where it walks, so there is no sideways step. Enemy swings now show an arc, but not the exact area they hit.
- There are only four kinds of ordinary enemy.
- Firefox, Safari, phones and touch are not tested.

# Second pass, version 23

Another read through the rules, the server, the graphics and the interface. No new systems, and no change to balance.

## Bugs fixed

- An enemy killed twice in the same moment, which could happen when a boss in the Deep fell, paid twice.
- A short stun cut a longer one short. Enemies on their way home could be stunned, slowed, rooted or pulled, which broke their return.
- When a player died or left, their burning ground and traps stayed on everybody's screen.
- When Hecate's third gift made a spell ready again, other rules did not see that it had been cast.
- Tomorrow's Wound and Borrowed Heartbeat could be taken off to escape what was still owed.
- Gold in a chest that was opened but not emptied was lost when the game was closed.
- Unspent skill points above 10 were lost on loading, although quests give extra ones.
- When two flashes overlapped, the lights fought over which one to show. An old field that ended could take a newer one with it.
- After a hidden tab came back online, everything it had missed went off at once.
- Music that failed to load once stayed silent until the next change of scene.
- On the server, one character that could not be written stopped the others from being saved, and an error in the rules could stop the server.
- Leaving the world did not give back the player's room in the Deep or free the shapes of other players.

## Faster

- Buildings are cut into smaller squares. Far ones use simpler shapes that keep their wood and slates, and those behind the fog are not drawn.
- Spell effects are prepared while loading. The graphics card used to build them in the middle of a fight, which is what a stutter on the first cast is.
- Things that never move, or cannot be seen, are no longer worked out every frame.
- On an older graphics card, Auto starts at Lowest and climbs, instead of starting high and dropping.

Triangles per frame in thousands, before and after. Enemies wander, so a few thousand either way is chance.

| Scene | Lowest | Low | Medium |
| --- | --- | --- | --- |
| Village | 78 to 68 | 315 to 253 | 674 to 547 |
| Forest edge | 60 to 49 | 275 to 183 | 640 to 494 |
| North road | 76 to 74 | 328 to 290 | 735 to 620 |
| Lake | 70 to 45 | 512 to 245 | 886 to 595 |

Shaders built during the same short fight (240 frames) at Medium: 15 to 17 before, 2 after. Processor time per frame fell by about 10% at Medium. This was measured without a graphics card, so the frame rate on a real computer is still unknown.
