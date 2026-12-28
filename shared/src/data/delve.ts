import type { EnemyType } from './enemies';
import type { ItemStack } from './items';

/**
 * The Restless Deep: a dungeon that is never the same twice. This file holds its texts and numbers.
 * Rooms are drawn in `world/delveRooms.ts`, and the rules of a run are in `sim/delve.ts`.
 */
export const DELVE_LEVEL = 3;
export const DELVE_NAME = 'The Restless Deep';
/** The way in, beside the waystone at the Field of Quiet Stones. `out` is where a player comes back up. */
export const STAIR = { x: -17, z: -48, rot: 2.2, out: { x: -13.4, z: -50.2 } };
/** Rooms before the boss of each floor, not counting the threshold. The boss is one more. */
export const ROOMS_PER_FLOOR = 4;
/** Share of the haul that is left after falling. */
export const KEEP_ON_FALL = 0.5;
export const BASE_SIPS = 3;

/* ---------- Floors ---------- */
export type ThemeId = 'ossuary' | 'cistern' | 'forge' | 'roots';
export interface ThemeDef { id: ThemeId; name: string; line: string; brick: string[]; dark: string; floor: string[]; glow: string; light: number }
export const THEMES: Record<ThemeId, ThemeDef> = {
  ossuary: { id: 'ossuary', name: 'The Ossuary', line: 'Somebody sorted them by size. Somebody still does.', brick: ['#6a6478', '#746c80', '#5e586c'], dark: '#2b2735', floor: ['#5b566a', '#635d72', '#524e60'], glow: '#4dffd2', light: 0x46ffd4 },
  cistern: { id: 'cistern', name: 'The Drowned Cellars', line: 'Every cellar in Vael had a door like this one.', brick: ['#4c6674', '#55707c', '#435a68'], dark: '#1b2a33', floor: ['#3f5561', '#486069', '#384c58'], glow: '#6fc8ff', light: 0x6fc8ff },
  forge: { id: 'forge', name: 'The Cold Forge', line: 'The fires are out. The hammering is not.', brick: ['#6b4f48', '#775850', '#5c443f'], dark: '#2a1c1b', floor: ['#574440', '#604b45', '#4b3a37'], glow: '#ff9a4a', light: 0xff9a4a },
  roots: { id: 'roots', name: 'The Root Galleries', line: 'The Heartwood is a long way from here. Its roots are not.', brick: ['#66614c', '#706a52', '#585342'], dark: '#25241b', floor: ['#56503f', '#5f5946', '#4b4637'], glow: '#c4e07a', light: 0xdce2a0 },
};
export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

/* ---------- Rooms and doors ---------- */
export type RoomKind = 'threshold' | 'fight' | 'elite' | 'rest' | 'shrine' | 'boss';
export type RewardId = 'blessing' | 'gold' | 'rune' | 'relic' | 'cinders' | 'supplies';
/** What has to happen before the doors open. */
export type FightMode = 'slay' | 'waves' | 'marked' | 'hold';
export const REWARDS: Record<RewardId, { name: string; color: string; text: string }> = {
  blessing: { name: 'A blessing', color: '#ffe38a', text: 'Choose a power that lasts until you leave.' },
  gold: { name: 'Gold', color: '#ffc23a', text: 'Coins for your haul.' },
  rune: { name: 'A rune', color: '#7fb8ff', text: 'A rune for your haul.' },
  relic: { name: 'A relic', color: '#c77dff', text: 'A piece of gear for your haul.' },
  cinders: { name: 'Cinders', color: '#ff8a4a', text: 'Spend them at the stair on lasting help.' },
  supplies: { name: 'Supplies', color: '#ff6a7a', text: 'Two more potions you may drink down here, and some healing.' },
};
export const MODES: Record<FightMode, { name: string; text: string }> = {
  slay: { name: 'Leave none standing', text: 'Defeat everything in the room.' },
  waves: { name: 'More are coming', text: 'Defeat them, and then the ones behind them.' },
  marked: { name: 'The one with the light', text: 'Defeat the marked enemy. The rest fall with it.' },
  hold: { name: 'Until the bell', text: 'Stay alive. They stop when the bell rings.' },
};
export const HOLD_SECONDS = 32;
/** A raised shield covers this much to either side of where its bearer looks. */
export const GUARD_ANGLE = 1.15;

/* ---------- Bargains: a danger for the rest of the run, and what it pays ---------- */
export interface BargainDef { id: BargainId; name: string; risk: string; pay: string; says: string }
export type BargainId = 'volatile' | 'glass' | 'swift' | 'thick' | 'hunted' | 'choir' | 'phalanx' | 'restless' | 'dry' | 'rise' | 'crowded' | 'toll';
const bargain = (id: BargainId, name: string, risk: string, pay: string, says: string): BargainDef => ({ id, name, risk, pay, says });
export const BARGAINS: Record<BargainId, BargainDef> = {
  volatile: bargain('volatile', 'Full of Fire', 'Enemies burst a moment after they die.', 'You find twice the runes.', 'They were always going to go out like that.'),
  glass: bargain('glass', 'Glass Oath', 'You take 35% more damage.', 'You deal 30% more damage.', 'Thin things cut best.'),
  swift: bargain('swift', 'The Clock Runs Fast', 'Enemies move and strike 25% faster.', 'You find 75% more cinders.', 'You were in a hurry. So are they, now.'),
  thick: bargain('thick', 'Old Bones', 'Enemies have 40% more health.', 'You find twice the gold.', 'Nothing down here dies easily. It has had practice.'),
  hunted: bargain('hunted', 'Something Is Listening', 'A Listener waits in every fight.', 'Every third fight leaves a relic.', 'It already knows your favourite word.'),
  choir: bargain('choir', 'Sing Them Awake', 'A Grave Singer waits in every fight.', 'Two more blessings to choose from.', 'You will know the tune. Try not to hum it.'),
  phalanx: bargain('phalanx', 'Closed Ranks', 'A Barrow Warden waits in every fight.', 'Hard rooms pay their reward three times.', 'Knock. They will not open.'),
  restless: bargain('restless', 'Restless Floor', 'Stand still for two seconds and the ground breaks under you.', 'Every boss leaves an extra rune and relic.', 'It only wants to know where you are.'),
  dry: bargain('dry', 'Dry Wells', 'Clearing a room no longer heals you, and resting heals half.', 'You deal 20% more damage and find 50% more gold.', 'Thirst sharpens. Ask anybody down here.'),
  rise: bargain('rise', 'They Rise Again', 'One enemy in three gets up once more.', 'You find twice the cinders.', 'Dead is only what they do between fights.'),
  crowded: bargain('crowded', 'Full House', 'Two more enemies in every fight.', 'You gain 75% more experience.', 'Do sit. There is always room.'),
  toll: bargain('toll', 'The Toll', 'Every door costs 7% of your health.', 'Blessings of the edge and the skin count double.', 'It has to be paid by somebody.'),
};
export const BARGAIN_IDS = Object.keys(BARGAINS) as BargainId[];

/* ---------- Blessings: powers that last until the run ends ---------- */
export type BlessingId = 'edge' | 'skin' | 'thirst' | 'corner' | 'opener' | 'company' | 'rimestep' | 'forked' | 'lanternward' | 'behind' | 'habit' | 'cruel' | 'well' | 'candle' | 'echo' | 'magpie' | 'swiftness' | 'marrow';
export interface BlessingDef { id: BlessingId; name: string; text: string; color: string; /** How often it can be taken. */ max: number }
const bless = (id: BlessingId, name: string, text: string, color: string, max = 2): BlessingDef => ({ id, name, text, color, max });
export const BLESSINGS: Record<BlessingId, BlessingDef> = {
  edge: bless('edge', "The Smith's Edge", 'You deal 15% more damage.', '#ffb27a', 4),
  skin: bless('skin', "The Mason's Skin", 'You take 10% less damage.', '#c8c2d8', 4),
  thirst: bless('thirst', "The Upir's Cup", 'Every kill heals you for 4% of your health.', '#ff5a6a'),
  corner: bless('corner', "The Cornered Dog", 'Below 40% health you deal 40% more damage.', '#ff8a6a'),
  opener: bless('opener', "The Thief's Hello", 'You deal 70% more damage to unhurt enemies.', '#ffd76a'),
  company: bless('company', "The Drinker's Company", 'You deal 7% more damage for each enemy near you, up to five.', '#e0a070'),
  rimestep: bless('rimestep', "The Skater's Step", 'Your dodge leaves a burst of frost that hurts and slows.', '#8fd8ff'),
  forked: bless('forked', "The Storm's Second Thought", 'Critical hits leap to another enemy for half.', '#c0b4ff'),
  lanternward: bless('lanternward', "The Keeper's Lantern", 'You enter every room with a shield worth 20% of your health.', '#ffe9a8'),
  behind: bless('behind', "The Poacher's Path", 'You deal 45% more damage from behind.', '#9be07a'),
  habit: bless('habit', "The Fool's Wisdom", 'An ability deals 30% more damage if the one before it was different.', '#f0a8e8'),
  cruel: bless('cruel', "The Gaoler's Patience", 'You deal 30% more damage to stunned, slowed or rooted enemies.', '#a8b8ff'),
  well: bless('well', "The Well-Digger's Luck", 'Every kill gives back 10% of your mana.', '#6fb8ff', 1),
  candle: bless('candle', 'The Second Candle', 'Once, instead of falling, you rise with 40% health.', '#fff0c0', 1),
  echo: bless('echo', "The Bell-Ringer's Echo", 'Enemies you kill burst and hurt the others.', '#7dffd8'),
  magpie: bless('magpie', "The Magpie's Eye", 'You find 40% more gold and cinders.', '#ffc23a'),
  swiftness: bless('swiftness', "The Messenger's Boots", 'You run 12% faster.', '#c8ffa0'),
  marrow: bless('marrow', "The Cook's Broth", 'Clearing a room heals you for another 8% of your health.', '#ffa8a0'),
};
export const BLESSING_IDS = Object.keys(BLESSINGS) as BlessingId[];

/* ---------- Lasting help, bought with cinders. It only counts down in the Deep. ---------- */
export type MarkId = 'wick' | 'whet' | 'flask' | 'rope' | 'friend' | 'eye' | 'nose';
export interface MarkDef { id: MarkId; name: string; text: string; cost: number[] }
export const MARKS: Record<MarkId, MarkDef> = {
  wick: { id: 'wick', name: 'A Longer Wick', text: 'You take 5% less damage in the Deep.', cost: [15, 35, 70] },
  whet: { id: 'whet', name: 'Whetted in the Dark', text: 'You deal 6% more damage in the Deep.', cost: [15, 35, 70] },
  flask: { id: 'flask', name: 'Another Flask', text: 'You may drink one more potion on every run.', cost: [20, 45] },
  rope: { id: 'rope', name: 'A Rope', text: 'You keep 10% more of your haul when you fall.', cost: [20, 40, 60] },
  friend: { id: 'friend', name: 'A Voice Beside You', text: 'Every run begins with a blessing.', cost: [40] },
  eye: { id: 'eye', name: 'Another Hand of Cards', text: 'One more blessing to choose from each time.', cost: [35] },
  nose: { id: 'nose', name: 'A Nose for Doors', text: 'There is always a third door.', cost: [50] },
};
export const MARK_IDS = Object.keys(MARKS) as MarkId[];

/* ---------- Who is down there ---------- */
/** How much of a fight's budget each enemy takes. */
export const FOE_COST: Partial<Record<EnemyType, number>> = { wolf: 1, bandit: 1.2, skeleton: 1.3, archer: 1.3, warden: 2.4, singer: 1.9, listener: 2.6 };
export const PACKS: EnemyType[][] = [['skeleton', 'archer', 'singer'], ['wolf', 'wolf', 'listener'], ['bandit', 'archer', 'warden'], ['skeleton', 'warden', 'singer'], ['bandit', 'bandit', 'singer', 'listener'], ['skeleton', 'wolf', 'archer', 'listener']];
export type DelveBoss = 'bellkeeper' | 'teeth' | 'mason' | 'captain';
export const DELVE_BOSSES: DelveBoss[] = ['bellkeeper', 'teeth', 'mason', 'captain'];
/** Gear that a relic can be, beside the four trophies. */
export const RELICS = ['cellar_boots', 'sorters_gloves', 'cinder_mantle', 'rootbound_leggings', 'borrowed_candle', 'quiet_band'];
/** What each boss always leaves the first time. */
export const TROPHIES: Record<DelveBoss, string> = { bellkeeper: 'drowned_clapper', teeth: 'milk_tooth', mason: 'blind_plumb', captain: 'last_latch' };

/* ---------- Saved, and seen by the player ---------- */
export interface DelveSave { /** Most rooms cleared in one run. */ best: number; runs: number; bosses: DelveBoss[]; cinders: number; marks: Partial<Record<MarkId, number>> }
export const newDelve = (): DelveSave => ({ best: 0, runs: 0, bosses: [], cinders: 0, marks: {} });
export interface Haul { gold: number; runes: number; cinders: number; items: ItemStack[] }
export interface Door { kind: RoomKind | 'out'; reward: RewardId | null }
export type Offer = { of: 'blessing'; ids: BlessingId[] } | { of: 'bargain'; ids: BargainId[] };
export interface RunView {
  slot: number; /** Seed and number of the room, from which its shape follows. */ seed: number; n: number; floor: number; kind: RoomKind; theme: ThemeId; reward: RewardId | null;
  mode: FightMode | null; fighting: boolean; left: number; /** When the bell rings, in a room to hold. */ until: number;
  doors: Door[]; /** True while something waits at the middle of the room. */ altar: 'offer' | 'fire' | null; offer: Offer | null;
  cleared: number; haul: Haul; bargains: BargainId[]; blessings: [BlessingId, number][]; sips: number; keep: number;
}
export interface RunEnd { how: 'out' | 'fall' | 'quit'; cleared: number; floor: number; record: boolean; gold: number; cinders: number; runes: string[]; items: ItemStack[]; /** Paid for what could not be carried or was already known. */ extra: number }

export const doorLabel = (d: Door) => (d.kind === 'out' ? 'Climb out with your haul' : d.kind === 'threshold' ? 'Go deeper' : d.kind === 'boss' ? 'Something large' : d.kind === 'rest' ? 'A quiet fire' : d.kind === 'shrine' ? 'A bargain' : `${d.kind === 'elite' ? 'Hard fight · twice: ' : ''}${REWARDS[d.reward!].name}`);
export const doorColor = (d: Door) => (d.kind === 'out' ? '#dff0ff' : d.kind === 'threshold' ? '#b48cff' : d.kind === 'boss' ? '#ff4a3a' : d.kind === 'rest' ? '#ffb27a' : d.kind === 'shrine' ? '#ff6fd0' : REWARDS[d.reward!].color);
export const markCost = (id: MarkId, have: number) => MARKS[id].cost[have] ?? null;
/** Repairs what a save says about the Deep. */
export function sanitizeDelve(raw: unknown): DelveSave {
  const d = newDelve(); if (!raw || typeof raw !== 'object') return d; const r = raw as Partial<DelveSave>, whole = (v: unknown, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.floor(Math.min(hi, Math.max(0, v))) : 0);
  d.best = whole(r.best, 9999); d.runs = whole(r.runs, 1e6); d.cinders = whole(r.cinders, 1e6); if (Array.isArray(r.bosses)) d.bosses = DELVE_BOSSES.filter((b) => r.bosses!.includes(b));
  for (const id of MARK_IDS) { const n = whole(r.marks?.[id], MARKS[id].cost.length); if (n) d.marks[id] = n; }
  return d;
}
