import type { AbilityId, School } from '../data/abilities';
import type { ChampionId, EnemyType } from '../data/enemies';
import type { TalentId, TalentTier } from '../data/talents';
import type { ItemStack, SlotId } from '../data/items';
import type { ClassId, RaceId } from '../data/progression';
import type { QuestId } from '../data/quests';

/* ---------- Persistent data ---------- */
export interface Appearance { skin: number; hair: number; hairStyle: number; /** Characters made before this choice existed have none, and are male. */ female?: boolean }
export interface QuestState { status: 'active' | 'ready' | 'done'; progress: number[] }
export interface CharacterSave {
  version: 1;
  id: string; name: string; race: RaceId; cls: ClassId; appearance: Appearance;
  level: number; xp: number; gold: number; skillPoints: number;
  hp: number; mp: number;
  ranks: Partial<Record<AbilityId, number>>;
  bag: (ItemStack | null)[];
  equipment: Partial<Record<SlotId, string>>;
  quests: Partial<Record<QuestId, QuestState>>;
  /** Chest id to the items still inside it. A missing key means unopened. */
  chests: Record<string, ItemStack[]>;
  crates: number[];
  /** Wardstones rekindled for the current quest. */
  wards: number[];
  talents: Partial<Record<TalentTier, TalentId>>;
  pos: { x: number; y: number; z: number; yaw: number };
  playedSeconds: number; updatedAt: number;
}
export interface CharacterSummary { id: string; name: string; race: RaceId; cls: ClassId; level: number; appearance: Appearance; equipment: Partial<Record<SlotId, string>>; updatedAt: number }

/* ---------- Derived stats ---------- */
export interface Stats { str: number; int: number; sta: number; armor: number; maxHp: number; maxMp: number; weapon: number; power: number; crit: number }

/* ---------- Commands: everything a client may ask for ---------- */
export type Command =
  | { c: 'move'; x: number; y: number; z: number; yaw: number; g: boolean }
  | { c: 'jump' }
  | { c: 'dodge' }
  | { c: 'target'; id: number | null }
  | { c: 'attack'; on: boolean }
  | { c: 'ability'; id: AbilityId; target: number | null }
  | { c: 'interact'; kind: 'npc' | 'chest' | 'corpse' | 'crate' | 'artifact' | 'ward' | 'seal'; id: string }
  | { c: 'loot'; source: string; index: number | 'all' }
  | { c: 'accept'; quest: QuestId }
  | { c: 'turnin'; quest: QuestId }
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
  | { c: 'respawn' }
  | { c: 'chat'; text: string };

/* ---------- Snapshots ---------- */
export type ShieldKind = 'none' | 'divine' | 'arcane' | 'wind' | 'rage';
export interface PlayerSnap {
  id: string; name: string; race: RaceId; cls: ClassId; appearance: Appearance; equipment: Partial<Record<SlotId, string>>;
  x: number; y: number; z: number; yaw: number; g: boolean;
  level: number; hp: number; maxHp: number; mp: number; maxMp: number;
  dead: boolean; shield: ShieldKind; spinning: boolean; cast: { id: AbilityId; t0: number; t1: number } | null;
}
export type EnemyState = 'idle' | 'patrol' | 'chase' | 'windup' | 'return' | 'stunned' | 'dead';
export interface EnemySnap {
  id: number; type: EnemyType; level: number; x: number; y: number; z: number; yaw: number;
  hp: number; maxHp: number; state: EnemyState; slowed: boolean; rooted: boolean; ailment: 'bleed' | 'poison' | 'burn' | null; target: string | null; enraged: boolean; champion?: ChampionId;
}
export interface Snapshot { t: number; players: PlayerSnap[]; enemies: EnemySnap[] }

export interface LootBag { source: string; title: string; gold: number; items: ItemStack[] }
/** Private state only its owner receives. */
export interface SelfState {
  save: CharacterSave; stats: Stats; xpNext: number;
  cooldowns: Partial<Record<AbilityId | 'dodge' | 'potion', { t0: number; t1: number }>>;
  effects: { id: AbilityId; until: number; amount: number }[];
  inCombat: boolean; autoAttack: boolean; lootable: number[];
}

/* ---------- Events ---------- */
export type BoltKind = 'arcane_bolt' | 'fireball' | 'wand' | 'shot' | 'swift_shot' | 'venom_arrow';
export type SimEvent =
  | { e: 'damage'; target: string | number; source: string | number; amount: number; crit: boolean; school: School; absorbed: number }
  | { e: 'evade'; target: string }
  | { e: 'heal'; target: string; amount: number }
  | { e: 'mana'; target: string; amount: number }
  | { e: 'swing'; source: string | number; kind: 'melee' | 'cast' | 'bow' | 'slam' | 'heavy' }
  | { e: 'ability'; source: string; id: AbilityId; target: number | null; x: number; z: number }
  | { e: 'projectile'; kind: BoltKind | 'arrow'; source: string | number; target: number | null; from: [number, number, number]; to: [number, number, number]; time: number }
  | { e: 'telegraph'; id: number; source: number; shape: 'circle' | 'cone' | 'line'; x: number; z: number; r: number; yaw: number; arc: number; time: number }
  | { e: 'telegraphEnd'; id: number; hit: boolean }
  | { e: 'impact'; x: number; z: number; r: number; school: School }
  | { e: 'death'; target: string | number; name: string }
  | { e: 'aggro'; enemy: number }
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
  /** A wardstone being defended, and the enemies it called. */
  ward: { index: number; foes: number[] } | null;
  loot: Map<string, LootBag>;
  chatTimes: number[];
}
export interface Ground { id: AbilityId; follow: boolean; x: number; y: number; z: number; until: number; nextTick: number }
export interface Dot { ability: AbilityId; owner: string; school: School; amount: number; left: number; next: number }
export interface Enemy {
  id: number; type: EnemyType; level: number; homeX: number; homeZ: number; patrol: number;
  x: number; y: number; z: number; yaw: number; hp: number; maxHp: number; damage: number;
  state: EnemyState; target: string | null; threat: Map<string, number>; tagged: Set<string>;
  nextAttack: number; stateUntil: number; stunUntil: number; slowUntil: number; slow: number;
  wx: number; wz: number; attackCount: number; pending: number | null; diedAt: number; losLostAt: number; stuck: number; side: number;
  phase: number; summoned: number; rootUntil: number; dots: Dot[]; champion?: ChampionId; group?: string;
}
/** An attack that is winding up. It lands on whoever stands in the shape when the time runs out. */
export interface Hazard { id: number; source: number; shape: 'circle' | 'cone' | 'line'; x: number; z: number; r: number; yaw: number; arc: number; at: number; damage: number; school: School; visible: boolean }
export interface Arrow { x: number; y: number; z: number; dx: number; dz: number; until: number; damage: number; source: number }
export interface Bolt { kind: BoltKind; owner: string; target: number; at: number }
