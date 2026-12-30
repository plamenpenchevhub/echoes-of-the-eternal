import type { AbilityId, DeepId, School } from '../data/abilities';
import type { ChampionId, EnemyType } from '../data/enemies';
import type { TalentId, TalentTier } from '../data/talents';
import type { ItemStack, SlotId } from '../data/items';
import type { ClassId, RaceId } from '../data/progression';
import type { QuestId } from '../data/quests';
import type { LocalId } from '../data/homes';
import type { SpotId } from '../data/spots';
import type { FateId, Verdict } from '../data/fates';
import type { GodId } from '../data/gods';
import type { CurseId } from '../data/curses';
import type { EchoSource } from '../data/echoes';
import type { PowerId } from '../data/powers';
import type { HitExtra, RuneId } from '../data/runes';
import type { PathSave } from './pathSave';
import type { FindSave } from './findSave';
import type { FindId } from '../data/finds';
import type { PlaceId, StoneId } from '../data/places';
import type { DelveSave, MarkId, RewardId, RoomKind, RunEnd, RunView, ThemeId } from '../data/delve';
import type { Run } from './delve';

/* ---------- Persistent data ---------- */
export interface Appearance { skin: number; hair: number; hairStyle: number; /** Characters made before this choice existed have none, and are male. */ female?: boolean }
export interface QuestState { status: 'active' | 'ready' | 'done'; progress: number[]; /** What was answered when it was handed in. */ choice?: 0 | 1 }
export interface CharacterSave {
  version: 1;
  id: string; name: string; race: RaceId; cls: ClassId; appearance: Appearance;
  level: number; xp: number; gold: number; skillPoints: number;
  hp: number; mp: number;
  /** Spells the character has learned. */
  spells: AbilityId[];
  ranks: Partial<Record<AbilityId, number>>;
  bag: (ItemStack | null)[];
  equipment: Partial<Record<SlotId, string>>;
  quests: Partial<Record<QuestId, QuestState>>;
  /** Chest id to the items still inside it. A missing key means unopened. */
  chests: Record<string, ItemStack[]>;
  crates: number[];
  /** Wardstones rekindled for the current quest. */
  wards: number[];
  /** Places found, waystones touched, and memories seen. */
  places: PlaceId[]; stones: PlaceId[]; memories: string[];
  /** Story spots found for quests in progress. */
  found: SpotId[];
  talents: Partial<Record<TalentTier, TalentId>>;
  path: PathSave;
  /** What is left of runs through the Restless Deep. */
  delve: DelveSave;
  /** Rare finds, and the hunt for the ones still missing. */
  finds: FindSave;
  pos: { x: number; y: number; z: number; yaw: number };
  playedSeconds: number; updatedAt: number;
}
export interface CharacterSummary { id: string; name: string; race: RaceId; cls: ClassId; level: number; appearance: Appearance; equipment: Partial<Record<SlotId, string>>; updatedAt: number }

/* ---------- Derived stats ---------- */
export interface Stats { str: number; int: number; sta: number; armor: number; maxHp: number; maxMp: number; weapon: number; power: number; crit: number; speed: number }

/* ---------- Commands: everything a client may ask for ---------- */
export type Command =
  | { c: 'move'; x: number; y: number; z: number; yaw: number; g: boolean }
  | { c: 'jump' }
  | { c: 'dodge' }
  | { c: 'target'; id: number | null }
  | { c: 'attack'; on: boolean }
  | { c: 'ability'; id: AbilityId; target: number | null }
  | { c: 'interact'; kind: 'npc' | 'chest' | 'corpse' | 'crate' | 'artifact' | 'ward' | 'seal' | 'oath' | 'curse' | 'stone' | 'memory' | 'spot' | 'stair' | 'door' | 'altar' | 'hidden'; id: string }
  /** Rare finds: put one on or take it off, melt spare copies into it, or ask a villager for a rumour. */
  | { c: 'find'; do: 'wear' | 'melt'; id: FindId } | { c: 'find'; do: 'ask'; npc: string }
  /** The Restless Deep: go in, take one of the things on offer or none of them, buy lasting help, or give up. */
  | { c: 'delve'; do: 'enter' | 'leave' } | { c: 'delve'; do: 'choose'; pick: number | null } | { c: 'delve'; do: 'mark'; id: MarkId }
  | { c: 'travel'; to: StoneId }
  | { c: 'loot'; source: string; index: number | 'all' }
  | { c: 'accept'; quest: QuestId }
  | { c: 'turnin'; quest: QuestId; choice?: 0 | 1 }
  | { c: 'equip'; index: number }
  | { c: 'unequip'; slot: SlotId }
  | { c: 'moveItem'; from: number; to: number }
  | { c: 'use'; index: number }
  | { c: 'discard'; index: number }
  | { c: 'buy'; npc: string; item: string }
  | { c: 'sell'; npc: string; index: number }
  | { c: 'sellJunk'; npc: string }
  | { c: 'rank'; ability: AbilityId }
  | { c: 'talent'; id: TalentId }
  | { c: 'power'; slot: number; target: number | null }
  | { c: 'socket'; ability: AbilityId; rune: RuneId | null }
  | { c: 'carve' }
  | { c: 'echo'; kind: 'power' | 'passive'; slot: number; source: EchoSource | null }
  | { c: 'swear'; god: GodId }
  | { c: 'forsake'; god: GodId }
  | { c: 'patron'; god: GodId }
  | { c: 'curse'; id: CurseId }
  | { c: 'cure' }
  | { c: 'fate'; id: FateId; verdict: Verdict }
  | { c: 'respawn' }
  | { c: 'chat'; text: string };

/* ---------- Snapshots ---------- */
export type ShieldKind = 'none' | 'divine' | 'arcane' | 'wind' | 'rage' | 'spirit';
export interface PlayerSnap {
  id: string; name: string; race: RaceId; cls: ClassId; appearance: Appearance; equipment: Partial<Record<SlotId, string>>;
  x: number; y: number; z: number; yaw: number; g: boolean;
  level: number; hp: number; maxHp: number; mp: number; maxMp: number;
  dead: boolean; shield: ShieldKind; spinning: boolean; cast: { id: AbilityId; t0: number; t1: number } | null;
  /** Shape and look given by curses and gods. */
  form: 'beast' | 'mist' | 'veil' | 'feral' | null; torches: boolean;
  /** Which omens of the class's deep spell hold for the current target. */
  omens: [boolean, boolean, boolean] | null;
  /** A copy that a dodge left behind. */
  copy: { x: number; y: number; z: number; yaw: number } | null;
}
export type EnemyState = 'idle' | 'patrol' | 'chase' | 'windup' | 'return' | 'stunned' | 'dead';
export interface EnemySnap {
  id: number; type: EnemyType; level: number; x: number; y: number; z: number; yaw: number;
  hp: number; maxHp: number; state: EnemyState; slowed: boolean; rooted: boolean; ailment: 'bleed' | 'poison' | 'burn' | null; target: string | null; enraged: boolean; /** Takes extra damage, or deals less. */ hexed: boolean; champion?: ChampionId; /** The Hollow King called back, and how many times. */ depth?: number;
  /** The strongest of a hard room, and the one whose fall ends a fight. */ prime?: true; marked?: true;
  /** A shield is up in front. */ guard?: true;
  /** The ability a Listener is waiting to hear again. */ heard?: AbilityId;
  /** An enemy of one homeland, with its own name and looks. */ local?: LocalId;
  /** Whom a Grave Singer is healing. */ song?: number;
  /** What an ordinary enemy is doing that has to be answered. */ mood?: FoeMood;
  /** Embers and arrows that are waiting in it. */ embers?: number; arrows?: number;
}
/** Somebody who fights for a player: a wolf of moonlight, or one of the dead. `strikes` counts its blows, so that each can be shown. */
export interface AllySnap { id: number; kind: 'wolf' | 'wraith'; owner: string; x: number; y: number; z: number; yaw: number; strikes: number; size: number }
export interface Snapshot { t: number; players: PlayerSnap[]; enemies: EnemySnap[]; allies: AllySnap[] }

export interface LootBag { source: string; title: string; gold: number; items: ItemStack[] }
/** Private state only its owner receives. */
export interface SelfState {
  save: CharacterSave; stats: Stats; xpNext: number;
  cooldowns: Partial<Record<AbilityId | PowerId | 'dodge' | 'potion', { t0: number; t1: number }>>;
  effects: { id: AbilityId; until: number; amount: number }[];
  inCombat: boolean; autoAttack: boolean; lootable: number[];
  /** No ability or power can start before this time. */
  gcd: number;
  /** Running speed multiplier, and whether darkness counts for curses. */
  speed: number; dark: boolean; night: boolean;
  /** Temporary effects from the path, for the buff row. */
  boons: Boon[];
  /** The run through the Restless Deep, while there is one. */
  run: RunView | null;
}
export interface Boon { id: string; name: string; text: string; color: string; n?: number }

/* ---------- Events ---------- */
/** What a deep spell leaves standing until its second half. */
export type PostLook = 'lantern' | 'stake' | 'shadow' | 'spear' | 'candle';
export type BoltKind = 'arcane_bolt' | 'fireball' | 'wand' | 'shot' | 'swift_shot' | 'venom_arrow' | 'hammer' | 'axe' | 'skull' | 'torch' | 'bone' | 'dagger' | 'spear' | 'sanguine_bolt' | 'soul_lance';
export type SimEvent =
  | { e: 'damage'; target: string | number; source: string | number; amount: number; crit: boolean; school: School; absorbed: number }
  /** A player dodged the hit, or an enemy on its way home ignored it. */
  | { e: 'evade'; target: string | number }
  | { e: 'heal'; target: string; amount: number }
  | { e: 'mana'; target: string; amount: number }
  | { e: 'swing'; source: string | number; kind: 'melee' | 'cast' | 'bow' | 'slam' | 'heavy' }
  | { e: 'ability'; source: string; id: AbilityId; rune: RuneId | null; target: number | null; x: number; z: number }
  /** How a deep spell turned out. `well` when the player had thought it through. */
  | { e: 'deep'; source: string; id: DeepId; result: string; well: boolean; target: number | null; x: number; z: number }
  | { e: 'star'; x: number; z: number; r: number; time: number }
  | { e: 'road'; x: number; z: number; tx: number; tz: number }
  /** Two or more enemies bound together. */
  | { e: 'bond'; targets: number[]; time: number }
  | { e: 'power'; source: string; id: PowerId; target: number | null; x: number; z: number }
  | { e: 'projectile'; kind: BoltKind | 'arrow'; source: string | number; target: number | null; from: [number, number, number]; to: [number, number, number]; time: number; school?: School }
  /** Ground that a player has made dangerous. `follow` keeps it on its owner. */
  | { e: 'zone'; id: number; source: string; follow: boolean; shape: 'circle' | 'wall'; x: number; z: number; r: number; yaw: number; time: number; school: School; look: 'field' | 'cloud' | 'trap' | 'mark' | PostLook }
  | { e: 'zoneEnd'; id: number }
  /** Lightning, chains and ricochets between two points. */
  | { e: 'arc'; from: [number, number, number]; to: [number, number, number]; school: School }
  | { e: 'dash'; source: string; x: number; y: number; z: number; fx: number; fz: number }
  | { e: 'gain'; kind: 'rune' | 'echo' | 'favour' | 'growth' | 'curse' | 'spell' | 'page' | 'find' | 'clue'; id: string; rank: number }
  | { e: 'fate'; id: FateId }
  /** Something to read: a thing that was found, or how a story ended. */
  | { e: 'story'; title: string; text: string }
  | { e: 'oath'; god: GodId }
  | { e: 'temptation'; curse: CurseId }
  | { e: 'place'; id: PlaceId }
  | { e: 'stone'; id: StoneId; first: boolean }
  | { e: 'memory'; id: string }
  | { e: 'telegraph'; id: number; source: number; shape: 'circle' | 'cone' | 'line'; x: number; z: number; r: number; yaw: number; arc: number; time: number; /** Hollow middle of a ring. */ inner?: number }
  | { e: 'telegraphEnd'; id: number; hit: boolean }
  | { e: 'impact'; x: number; z: number; r: number; school: School }
  | { e: 'death'; target: string | number; name: string }
  | { e: 'aggro'; enemy: number }
  /** A shield, or a Listener that had heard this before, stopped most of a hit. */
  | { e: 'block'; target: number; source: string; heard: boolean }
  | { e: 'heard'; enemy: number; id: AbilityId }
  /** An ordinary enemy does something that asks for an answer, or has just been answered. */
  | { e: 'trick'; enemy: number; what: 'guard' | 'riposte' | 'howl' | 'howled' | 'stopped' | 'fall' | 'rise' | 'open' }
  | { e: 'song'; source: number; target: number; time: number }
  | { e: 'mended'; target: number; amount: number }
  | { e: 'stair' }
  | { e: 'delve'; what: 'room'; slot: number; seed: number; n: number; floor: number; kind: RoomKind; theme: ThemeId }
  | { e: 'delve'; what: 'clear'; kind: RoomKind; reward: RewardId | null; text: string }
  | { e: 'delve'; what: 'offer' }
  | { e: 'delve'; what: 'wave'; text: string }
  | { e: 'delve'; what: 'end'; end: RunEnd }
  | { e: 'boss'; name: string; text: string; x: number; z: number }
  | { e: 'respawn'; target: string }
  | { e: 'levelup'; target: string; level: number }
  | { e: 'xp'; amount: number }
  | { e: 'gold'; amount: number }
  | { e: 'item'; id: string; qty: number }
  | { e: 'quest'; kind: 'accepted' | 'progress' | 'ready' | 'done'; id: QuestId; text: string }
  | { e: 'dialogue'; npc: string }
  | { e: 'lootOpen'; loot: LootBag }
  | { e: 'lootUpdate'; loot: LootBag }
  | { e: 'notice'; text: string; good?: boolean }
  | { e: 'teleport'; x: number; y: number; z: number }
  | { e: 'chat'; from: string; text: string; system?: boolean };
/** `to` restricts delivery to one player. */
export interface Outgoing { to?: string; ev: SimEvent }

/* ---------- Runtime entities ---------- */
export interface Player {
  save: CharacterSave; stats: Stats; dirty: boolean;
  x: number; y: number; z: number; yaw: number; g: boolean;
  allowance: number; dead: boolean; diedAt: number;
  target: number | null; autoAttack: boolean; nextSwing: number;
  cooldowns: SelfState['cooldowns']; gcdUntil: number;
  casting: { id: AbilityId; target: number | null; t0: number; t1: number } | null;
  dodgeUntil: number; combatUntil: number;
  divineUntil: number; absorb: number; absorbUntil: number; graceUntil: number; howlUntil: number; undyingAt: number;
  /** Areas that keep hitting. `follow` keeps one centred on the player. */
  grounds: Ground[];
  traps: Trap[];
  /** Named timers from the path: when each one ends or is ready again. */
  until: Record<string, number>;
  /** Named counters that fade. */
  stacks: Record<string, { n: number; until: number }>;
  /** The last ability, and whether its magic was of another school than the one before. */
  last: { id: AbilityId | null; school: School | null; turned: boolean };
  /** Abilities used, for effects that count them. */
  casts: number;
  /** Bodies already searched, so each pleases Veles once. */
  searched: Set<number>;
  /** A wardstone being defended, and the enemies it called. */
  ward: { index: number; foes: number[] } | null;
  run: Run | null;
  deep: DeepState;
  finds: FindState;
  loot: Map<string, LootBag>;
  chatTimes: number[];
}
export interface Ground {
  /** The ability or power that made it. Shown as a buff when it is an ability. */
  id: AbilityId | PowerId; zone: number; follow: boolean; shape: 'circle' | 'wall'; x: number; y: number; z: number; r: number; yaw: number;
  until: number; nextTick: number; every: number;
  /** Damage of one tick before luck and armour. */
  amount: number; school: School; crits: boolean; slow: number; pull: number; leech: number; hit?: HitExtra;
  /** Kept burning past its time, and how much hotter it has become. */ kept?: true; heat?: number;
}
/** Fights for its owner until its time is up. Enemies pay it no attention. */
export interface Ally extends AllySnap { ability: AbilityId; school: School; /** Where in the ring around its owner it belongs. */ turn: number; amount: number; every: number; next: number; until: number; /** When it next has to be fed. */ meal?: number }
export interface Trap { id: AbilityId; zone: number; x: number; y: number; z: number; r: number; armedAt: number; until: number }
/** An area that erupts once, after a delay. */
export interface Blast { owner: string; id: AbilityId | PowerId; x: number; y: number; z: number; r: number; at: number; amount: number; school: School; stun: number; hit?: HitExtra }
export interface Dot { key: string; owner: string; school: School; amount: number; left: number; next: number; leech?: number; /** Moves on when the target dies: to everything near, or to one. */ spread?: 'all' | 'one'; /** Never runs out: what `left` is set back to, and how much worse it has become. */ endless?: number; worse?: number }
export interface Enemy {
  id: number; type: EnemyType; level: number; homeX: number; homeZ: number; patrol: number;
  x: number; y: number; z: number; yaw: number; hp: number; maxHp: number; damage: number;
  state: EnemyState; target: string | null; threat: Map<string, number>; tagged: Set<string>;
  nextAttack: number; stateUntil: number; stunUntil: number; slowUntil: number; slow: number;
  wx: number; wz: number; attackCount: number; pending: number | null; diedAt: number; losLostAt: number; stuck: number; side: number;
  phase: number; summoned: number; rootUntil: number; dots: Dot[]; champion?: ChampionId; group?: string; depth?: number; local?: LocalId;
  /** Takes and deals changed damage until these times. */
  hexUntil: number; hexBy: string; weakUntil: number;
  /** Signs that Arcanists have written on it, and until when. */
  signs: { by: string; sign: 0 | 1 | 2; until: number }[];
  prime?: true; marked?: true;
  /** Moves and strikes this much faster. */
  haste: number;
  /** A shield is down until this time. */
  openUntil: number;
  /** The last ability a Listener heard, which cast of it, and whether that cast is being stopped. */
  heard: { id: AbilityId; cast: number; stopped: boolean; /** When it may strike back again. */ next: number } | null;
  /** The enemy a Grave Singer is healing, until its wind-up ends. */
  song: { target: number; hp: number } | null;
  /** Where a charge or a leap will end. */
  leap: { x: number; z: number } | null;
  /** Has already risen once. */
  risen?: true;
  foe: FoeState;
}
/** What an ordinary enemy is up to: see `foes.ts`. */
export interface FoeState {
  /** When it may next leap or raise its guard. */ trickAt: number;
  /** Off balance, or driven on by a howl, until then. */ openUntil: number; frenzyUntil: number;
  guard: { since: number } | null; /** The cast that the guard has just stopped. */ stopped: string;
  /** Health when it began to howl. */ howl: { hp: number } | null; howled: boolean;
  /** A heap that will stand up again, and whether it has been one. */ bones: boolean; fell: boolean;
  dash: { x: number; z: number; from: number; until: number } | null;
  /** Arrows of a volley that is being drawn. */ volley: { id: number; yaw: number }[];
}
export type FoeMood = 'bones' | 'guard' | 'howl' | 'open' | 'frenzy';
/** What rare finds keep track of. */
export interface FindState {
  /** Fireballs and arrows that are waiting in enemies. */
  embers: { enemy: number; amount: number; until: number }[]; arrows: { enemy: number; amount: number; until: number }[];
  nailed: { enemy: number; until: number } | null;
  copy: { x: number; y: number; z: number; yaw: number; until: number } | null; copyAt: number;
  quarry: number | null;
  /** Enemies whose first blow has been forgiven. */
  forgiven: Set<number>;
  /** Where the player stopped, and when. */
  still: { x: number; z: number; since: number };
  /** Damage that still has to be paid, bit by bit. */
  owed: { left: number; rate: number }[];
  /** The one cast that was made stronger. */
  bold: { id: AbilityId; cast: number } | null;
  /** When borrowed time runs out, or 0. */
  brink: number;
  /** What a wager cost, until it is won back. */
  staked: number;
  /** Chains that hold while their owner stands in one place. */
  leash: { x: number; z: number; ids: number[]; since: number } | null;
  /** Thorns that remember what was done to an enemy. */
  thorns: { enemy: number; sum: number; until: number }[];
  /** What a ward has taken so far. */
  taken: number;
}
/** What a player's deep spells have left in the world. */
export interface DeepState {
  /** The first half of a spell that is pressed twice. */
  post: { id: DeepId; zone: number; x: number; y: number; z: number; until: number } | null;
  /** Waiting for a heavy attack. */
  answer: { id: DeepId; until: number } | null;
  /** The rest of an attack that was just answered passes by. */
  clearUntil: number;
  stars: { x: number; y: number; z: number; at: number }[];
  lines: { zone: number; x: number; y: number; z: number; tx: number; tz: number; until: number; caught: Set<number>; /** Enemies that stood on it when it was tied. */ under: Set<number> }[];
  bond: { ids: number[]; until: number } | null;
  /** A heavy attack, kept in a cup until it is drunk or thrown. */
  cup: { heal: number; harm: number; until: number } | null;
  /** Rings that have grown around a planted spear, and when the next one comes. */
  rings: { n: number; next: number } | null;
  /** Candles of a field that is not closed yet. */
  candles: { zone: number; x: number; y: number; z: number; until: number }[];
  /** When something last hurt the player. */
  hurtAt: number;
}
/** An attack that is winding up. It lands on whoever stands in the shape when the time runs out. */
export interface Hazard { id: number; source: number; shape: 'circle' | 'cone' | 'line'; x: number; z: number; r: number; yaw: number; /** Half the angle of a cone, or half the width of a line. */ arc: number; /** Hollow middle of a ring. */ inner?: number; /** Lands even when its source has died. */ grim?: true; /** Hitting nobody leaves its source off balance for this many seconds. */ tires?: number; at: number; damage: number; school: School; visible: boolean }
export interface Arrow { x: number; y: number; z: number; dx: number; dz: number; until: number; damage: number; source: number }
export interface Bolt { kind: BoltKind; owner: string; target: number; at: number; /** The ability it carries, at `k` of its strength. */ ability?: AbilityId; k: number; /** Set when a power threw it. */ raw?: { amount: number; school: School } }
/** What a hit came from. Only abilities and basic attacks set off other effects. */
export type HitTag = 'ability' | 'basic' | 'dot' | 'proc' | /** Passed on from another enemy, with every bonus already counted. */ 'debt';
