# Networking

The message types are in `shared/src/protocol.ts`. The server steps the world 30 times a second and sends
frames 15 times a second, each limited to what is within 95 metres of the player.

## What the server decides

Damage, healing, cooldowns, mana, ranges, line of sight, enemy behaviour, loot, gold, experience, quest progress,
shop prices and equipment rules. A client cannot send any of these as a value.

Movement is the exception: your browser moves you at once and reports the position. The server checks speed, walls
and height, and puts you back if a step was impossible.

## Accounts and safety

- Passwords are hashed with scrypt and a random salt. Session tokens are random, last 7 days, and only their hashes are stored.
- Sign-in attempts are limited to 8 a minute per connection. Commands are limited to 90 a second. Messages are capped at 16 KB.
- A character can be in the world once. Signing in elsewhere moves it there.
- Characters are saved every 20 seconds, on leaving, on disconnect and on server shutdown.
- Traffic is plain HTTP. Put a reverse proxy with HTTPS in front before exposing it to the internet.
- There is no password reset, because no email address is collected.

## Database

SQLite compiled to WebAssembly (`node-sqlite3-wasm`), writing a normal `.db` file. Tables: `accounts`, `sessions`, `characters` (one JSON save per
character, with name, class and level as columns). Saves are validated when loaded, so an edited file cannot
produce impossible items.
