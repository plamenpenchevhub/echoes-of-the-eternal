# Asset licences

No assets were bought, ripped, or taken from another game.

## Third-party assets

| Asset | Source | Author | License | Attribution requirements | Intended use |
| --- | --- | --- | --- | --- | --- |
| Grenze Gotisch (600) | https://github.com/Omnibus-Type/Grenze-Gotisch, npm `@fontsource/grenze-gotisch` | The Grenze Gotisch Project Authors (Omnibus-Type) | SIL Open Font License 1.1 | Keep the copyright notice and licence with the font files. Do not sell the font by itself. | Titles, names, headings |
| Alegreya (400 italic) | https://github.com/huertatipografica/Alegreya, npm `@fontsource/alegreya` | The Alegreya Project Authors (Huerta Tipográfica) | SIL Open Font License 1.1 | Same as above | Quest and dialogue text |
| Alegreya Sans (400, 700) | https://github.com/huertatipografica/Alegreya-Sans, npm `@fontsource/alegreya-sans` | The Alegreya Sans Project Authors (Huerta Tipográfica) | SIL Open Font License 1.1 | Same as above | Interface text |

The full licence texts are installed at `node_modules/@fontsource/<font>/LICENSE`.

## Made for this project

Source is this repository, and no attribution is needed. The code is under the MIT licence named in `package.json`.

| Asset | Where | Intended use |
| --- | --- | --- |
| Characters, enemies, armour, weapons | `client/src/game/characters` | Player, villagers, enemies |
| Buildings, props, crypt, trees, terrain, water, sky | `client/src/game/world`, `client/src/game/render` | The world |
| Spell, weapon and warning effects | `client/src/game/combat` | Combat feedback |
| Item and ability icons (SVG), title painting (SVG) | `client/src/components/Icons.tsx`, `Menus.tsx` | Interface |
| Music and sound effects, synthesised live with Web Audio | `client/src/game/audio/Audio.ts` | Sound |
| Names, dialogue, quests, item texts | `shared/src/data` | Story |

## Libraries

These are code, not art. MIT: three, react, react-dom, zustand, socket.io, socket.io-client, vite, @vitejs/plugin-react, tsx, esbuild, rollup, node-sqlite3-wasm.
Apache 2.0: @dimforge/rapier3d-compat, typescript.
