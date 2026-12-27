import type { PowerId } from './powers';

/** What an echo is learned from: ordinary enemies, champions and bosses. */
export type EchoSource = 'wolf' | 'bandit' | 'skeleton' | 'archer' | 'greymaw' | 'varrik' | 'choirmaster' | 'guardian' | 'king';
export type PassiveId = 'pack_sense' | 'cutpurse' | 'rattling_guard' | 'dead_aim' | 'moonhide' | 'never_let_go' | 'refrain' | 'old_oath' | 'hollow_crown';
export interface EchoDef {
  source: EchoSource; name: string; rare: boolean; color: string;
  /** Kills for ranks I, II and III. */
  need: [number, number, number];
  power: PowerId;
  passive: { id: PassiveId; name: string; /** `{n}` is replaced by the value for the rank. */ text: string; at: [number, number, number] };
}
const E = (source: EchoSource, name: string, color: string, rare: boolean, power: PowerId, id: PassiveId, passive: string, at: [number, number, number], text: string): EchoDef => ({ source, name, color, rare, need: rare ? [1, 3, 6] : [5, 20, 50], power, passive: { id, name: passive, text, at } });
export const ECHOES: Record<EchoSource, EchoDef> = {
  wolf: E('wolf', 'Forest Wolf', '#aab4cc', false, 'wolfs_leap', 'pack_sense', 'Pack Sense', [6, 9, 12], 'You run {n}% faster.'),
  bandit: E('bandit', 'Corrupted Bandit', '#e08a5a', false, 'black_vein_flask', 'cutpurse', 'Cutpurse', [12, 18, 24], 'You deal {n}% more damage to slowed, rooted or stunned enemies.'),
  skeleton: E('skeleton', 'Skeleton Warrior', '#e6dfc4', false, 'bone_ward', 'rattling_guard', 'Rattling Guard', [6, 9, 12], 'You take {n}% less damage.'),
  archer: E('archer', 'Undead Archer', '#9fe0b0', false, 'grave_volley', 'dead_aim', 'Dead Aim', [25, 38, 50], 'Your basic attacks deal {n}% more damage.'),
  greymaw: E('greymaw', 'Old Greymaw', '#d9dcf2', true, 'greymaws_howl', 'moonhide', 'Moonhide', [10, 14, 18], 'Your maximum health is {n}% higher.'),
  varrik: E('varrik', 'Captain Varrik', '#ff9a7a', true, 'ground_breaker', 'never_let_go', 'Never Let Go', [15, 22, 30], 'Your abilities cost {n}% less mana.'),
  choirmaster: E('choirmaster', 'The Choirmaster', '#b8a8ff', true, 'dirge', 'refrain', 'Refrain', [12, 18, 24], 'Your abilities have a {n}% chance to strike again for half their damage.'),
  guardian: E('guardian', 'Crypt Guardian', '#3dffc4', true, 'soulfire', 'old_oath', 'Old Oath', [20, 28, 36], 'Once every 45 seconds, falling below 35% health gives you a shield worth {n}% of your health.'),
  king: E('king', 'The Hollow King', '#c08bff', true, 'rift', 'hollow_crown', 'Hollow Crown', [3, 4, 5], 'Each kill gives you {n}% more damage for 20 seconds, up to 5 times.'),
};
export const ECHO_SOURCES = Object.keys(ECHOES) as EchoSource[];
/** Levels that open each place for an echo. */
export const POWER_SLOT_LEVELS = [2, 5] as const;
export const PASSIVE_SLOT_LEVELS = [2, 5, 8] as const;
export const echoRank = (s: EchoSource, kills: number) => ECHOES[s].need.filter((n) => kills >= n).length as 0 | 1 | 2 | 3;
/** How much stronger an echo's power is at each rank. */
export const ECHO_POWER = [0, 1, 1.25, 1.5] as const;
export const passiveText = (s: EchoSource, rank: number) => ECHOES[s].passive.text.replace('{n}', String(ECHOES[s].passive.at[Math.max(1, rank) - 1]));
