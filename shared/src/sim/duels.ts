import { CHAMPIONS, type ChampionId, type EnemyType } from '../data/enemies';
import { foeWaits, QUESTS, SPOT_QUEST } from '../data/quests';
import { DUELS, type SpotId } from '../data/spots';
import { clamp } from '../math';
import { resolveCircle } from '../world/collision';
import type { EnemyAI } from './EnemyAI';
import type { GameSim } from './GameSim';
import type { Enemy, Hazard, Player } from './types';

/** The four who wait at the end of the newer class stories. Each fights in a way that the class itself has just been taught to answer. */
const LINES: Partial<Record<ChampionId, { half: string; last: string }>> = {
  follower: { half: 'Is she behind you? Somebody is always behind you.', last: 'Thirty years. I only ever wanted to see her face.' },
  steward: { half: 'You have been served. Now there is the matter of the bill.', last: 'The house... regrets... the inconvenience.' },
  watcher: { half: 'It lifts its head and listens for the others. Nobody answers. Nobody has answered for thirty years.', last: 'It puts its head down on your boots, and lets out a breath that it took a very long time ago.' },
  unwritten: { half: 'NINE HANDS WROTE IT. ASK THEM HOW MANY THERE WERE.', last: 'You read it. You read all the way to the end.' },
};
const say = (sim: GameSim, e: Enemy, text: string) => { for (const id of new Set([...e.threat.keys(), ...e.tagged])) sim.emit({ e: 'boss', name: CHAMPIONS[e.champion!].name, text, x: e.x, z: e.z }, id); };

/** Touching the last place of the story calls whoever waits there, and calls them again after a defeat. */
export function callDuel(sim: GameSim, p: Player, id: SpotId) {
  const d = DUELS[id]; if (!d || !foeWaits(p.save, id) || [...sim.enemies.values()].some((e) => e.champion === d.who && e.state !== 'dead')) return;
  const o = QUESTS[SPOT_QUEST[id]].objectives.find((v) => v.type === 'champion')!, a = Math.atan2(p.x - o.at!.x, p.z - o.at!.z) + Math.PI, e = sim.visit(d.type as EnemyType, o.at!.x, o.at!.z, clamp(p.save.level, 7, 12), d.who);
  sim.ai.place(e, o.at!.x + Math.sin(a) * 5, o.at!.z + Math.cos(a) * 5); e.homeX = e.x; e.homeZ = e.z; e.nextAttack = sim.time + 2; sim.emit({ e: 'impact', x: e.x, z: e.z, r: 2.5, school: 'shadow' }); sim.ai.provoke(e, p.save.id); say(sim, e, d.calls);
}
export function duelOver(sim: GameSim, e: Enemy) { const l = e.champion && LINES[e.champion]; if (!l) return; say(sim, e, l.last); sim.dismiss(e.group!); }
/** The Steward drinks whatever he takes. */
export function duelHurt(sim: GameSim, e: Enemy, amount: number) { if (e.champion !== 'steward' || amount <= 0 || e.state === 'dead') return; const n = Math.min(e.maxHp - e.hp, Math.round(e.maxHp * 0.025)); if (n > 0) { e.hp += n; sim.emit({ e: 'mended', target: e.id, amount: n }); } }

/** Returns false for everybody who is not one of the four. */
export function duelAttack(ai: EnemyAI, sim: GameSim, e: Enemy, p: Player, yaw: number): boolean {
  const lines = e.champion && LINES[e.champion]; if (!lines) return false;
  const def = sim.def(e), t = sim.time, turn = e.attackCount % 4; let wind = def.windup, rest = def.interval, kind: 'melee' | 'slam' | 'heavy' | 'cast' = 'heavy';
  const put = (h: Pick<Hazard, 'shape' | 'r'> & Partial<Hazard>, k: number, delay = wind) => ai.hazard(e, { x: e.x, z: e.z, yaw, arc: 0, school: 'shadow', visible: true, ...h, damage: e.damage * k }, delay);
  /** A cut right across the player, from one side to the other. */
  const across = (a: number, delay: number, r = 9, side = 0) => put({ shape: 'line', x: p.x - Math.sin(a) * r + Math.cos(a) * side, z: p.z - Math.cos(a) * r - Math.sin(a) * side, r: r * 2, arc: 0.95, yaw: a }, 1.4, delay);
  const quick = () => { kind = 'melee'; put({ shape: 'cone', r: def.range + 0.9, arc: 0.9, school: 'physical', visible: false }, 1); };
  /** Runs or jumps along a line until something solid is in the way. */
  const charge = (a: number, most: number) => { let len = 2; while (len < most && !resolveCircle(e.x + Math.sin(a) * len, e.y, e.z + Math.cos(a) * len, def.radius).hit) len += 0.5; e.leap = { x: e.x + Math.sin(a) * len, z: e.z + Math.cos(a) * len }; return len; };
  if (e.phase === 0 && e.hp < e.maxHp * 0.5) { e.phase = 1; say(sim, e, lines.half); }
  const late = e.phase > 0;
  switch (e.champion) {
    case 'follower':
      // Never where you are looking: it goes through you, comes out behind, and cuts again at once.
      if (turn === 2 || (late && turn === 3)) { wind = 1; put({ shape: 'circle', x: p.x, z: p.z, r: 3 }, 1.6); charge(yaw, Math.hypot(p.x - e.x, p.z - e.z) + 2.4); rest = 0.45; }
      else if (turn === 0) { wind = 1; kind = 'cast'; const n = late ? 5 : 3; for (let i = 0; i < n; i++) across(yaw + 0.6 + (i / n) * Math.PI, wind + i * 0.42); rest += n * 0.3; } else quick();
      break;
    case 'steward':
      // Sit down, and then get up. In the second half he asks the other way round as well.
      if (turn === 2) { wind = 1.25; kind = 'slam'; const near = { shape: 'circle' as const, r: 4, school: 'blood' as const }, far = { shape: 'circle' as const, r: 11, inner: 4, school: 'blood' as const }, up = late && e.attackCount % 8 === 6; put(up ? near : far, 1.6); put(up ? far : near, 1.6, wind + 1.05); rest += 1.1; }
      else if (turn === 0) { wind = 1.1; kind = 'cast'; const n = late ? 5 : 3; for (let i = 0; i < n; i++) { const a = yaw + i * 2.4, d = i ? 3 : 0; put({ shape: 'circle', x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, r: 2.5, school: 'blood' }, 1.4, wind + i * 0.5); } rest += n * 0.25; } else quick();
      break;
    case 'watcher':
      // It runs right through whoever stands there, turns, and comes back.
      if (turn === 2 || turn === 3) { wind = turn === 2 ? 1 : 0.85; const len = charge(yaw, 13); put({ shape: 'line', r: len + 1.2, arc: 1.5, school: 'nature' }, 1.6); rest = turn === 2 || late ? 0.5 : rest; }
      else if (turn === 0) { wind = 1.2; kind = 'slam'; const n = late ? 3 : 2; for (let i = 0; i < n; i++) put({ shape: 'circle', r: (i + 1) * 4, inner: i * 4, school: 'nature' }, 1.5, wind + i * 0.7); rest += n * 0.5; } else quick();
      break;
    default:
      // Crosses out the place where you stand, and then reads down the page, line by line.
      if (turn === 2) { wind = 1.15; for (const [i, a] of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4].entries()) if (i < 2 || late) across(yaw + a, wind + (i < 2 ? 0 : 0.8)); rest += late ? 0.8 : 0; }
      else if (turn === 0) { wind = 1.25; kind = 'cast'; for (let i = -2; i <= 2; i++) across(yaw + Math.PI / 2, wind + (i % 2 ? 0.95 : 0), 10, i * 2.2); rest += 1; } else quick();
      if (late && !e.summoned) { e.summoned = 1; for (const s of [-1, 1]) sim.summon('skeleton', e.x + s * 3, e.z, Math.max(1, e.level - 3), p.save.id, e.group!); }
  }
  e.yaw = yaw; e.state = 'windup'; e.stateUntil = t + wind; e.nextAttack = t + wind + rest * (0.9 + sim.rng() * 0.2); sim.emit({ e: 'swing', source: e.id, kind });
  return true;
}
