import type { AbilityId, School } from '../data/abilities';
import { angleDiff, dist2 } from '../math';
import { resolveCircle } from '../world/collision';
import { heightAt } from '../world/terrain';
import { burst, damageEnemy } from './combat';
import { onlyWithMe } from './finds';
import { socketed } from './path';
import type { Ally, Enemy, Player } from './types';
import type { GameSim } from './GameSim';

/** How far from its owner an ally looks for a fight, how far it may stray, and how fast it runs. */
const NOTICE = 16, STRAY = 30, SPEED = { wolf: 9.4, wraith: 8.2 }, REACH = 1.5;
export const alliesOf = (sim: GameSim, p: Player, ability?: AbilityId) => sim.allies.filter((a) => a.owner === p.save.id && (!ability || a.ability === ability));

/** Calls someone to fight for the player. They stand up in a ring around them. */
export function summonAlly(sim: GameSim, p: Player, kind: Ally['kind'], a: { ability: AbilityId; school: School; amount: number; every: number; seconds: number; size?: number }, turn = 0) {
  const at = resolveCircle(p.x + Math.sin(p.yaw + turn) * 2, p.y, p.z + Math.cos(p.yaw + turn) * 2, 0.4);
  const ally: Ally = { id: sim.nextAlly++, kind, owner: p.save.id, ability: a.ability, school: a.school, x: at.x, y: heightAt(at.x, at.z), z: at.z, yaw: p.yaw, turn, amount: a.amount, every: a.every, next: sim.time + 0.4 + sim.rng() * 0.3, until: sim.time + a.seconds, strikes: 0, size: a.size ?? 1 };
  sim.allies.push(ally); return ally;
}
/** They go. Some have one last thing to do. */
export function dismissAlly(sim: GameSim, a: Ally) {
  sim.allies = sim.allies.filter((o) => o !== a); const p = sim.players.get(a.owner);
  if (p && !p.dead && a.ability === 'wraithcall' && socketed(p, 'last_errand')) { sim.emit({ e: 'impact', x: a.x, z: a.z, r: 4.5, school: a.school }); burst(sim, p, a, 4.5, a.amount * 1.8, a.school); }
}

/** What they fight: the owner's target, or whoever is after the owner. */
function prey(sim: GameSim, p: Player, a: Ally): Enemy | null {
  const own = p.target === null ? undefined : sim.enemies.get(p.target), fair = (e: Enemy) => e.state !== 'dead' && e.state !== 'return' && Math.abs(e.y - p.y) < 6 && dist2(e.x, e.z, p.x, p.z) < STRAY - 6;
  if (own && fair(own) && (p.autoAttack || own.threat.has(p.save.id))) return own;
  let best: Enemy | null = null, near = NOTICE;
  for (const e of sim.enemies.values()) if (e.target === p.save.id && fair(e)) { const d = dist2(e.x, e.z, a.x, a.z); if (d < near) { near = d; best = e; } }
  return best;
}
export function stepAllies(sim: GameSim, dt: number) {
  for (const a of [...sim.allies]) {
    const p = sim.players.get(a.owner); if (!p || p.dead || sim.time >= a.until) { dismissAlly(sim, a); continue; }
    const e = prey(sim, p, a), home = p.yaw + Math.PI + a.turn * 0.5 + 0.6, to = e ?? { x: p.x + Math.sin(home) * 2.4, z: p.z + Math.cos(home) * 2.4 }, gap = e ? sim.def(e).radius + REACH : 0.6, d = dist2(a.x, a.z, to.x, to.z);
    if (dist2(a.x, a.z, p.x, p.z) > STRAY || Math.abs(a.y - p.y) > 8) { a.x = p.x; a.z = p.z; a.y = p.y; continue; }
    if (d > gap) {
      const go = Math.min(d - gap * 0.9, SPEED[a.kind] * dt * (e || d > 6 ? 1 : 0.7)), yaw = Math.atan2(to.x - a.x, to.z - a.z), at = resolveCircle(a.x + Math.sin(yaw) * go, a.y, a.z + Math.cos(yaw) * go, 0.4);
      a.x = at.x; a.z = at.z; a.y = heightAt(a.x, a.z); a.yaw += angleDiff(a.yaw, yaw) * Math.min(1, dt * 12);
    }
    if (!e || dist2(a.x, a.z, e.x, e.z) > sim.def(e).radius + REACH + 0.5) continue;
    a.yaw = Math.atan2(e.x - a.x, e.z - a.z); if (sim.time < a.next || (a.ability === 'spirit_companion' && onlyWithMe(p))) continue;
    a.next = sim.time + a.every; bite(sim, p, a, e);
  }
}
/** One bite, or one touch. */
export function bite(sim: GameSim, p: Player, a: Ally, e: Enemy, k = 1) {
  a.strikes++; damageEnemy(sim, p, e, a.amount * k * (0.92 + sim.rng() * 0.16), false, a.school, 'proc');
  if (a.kind === 'wraith' && socketed(p, 'cold_company')) sim.ai.slow(e, 0.35, 2); if (a.kind === 'wolf' && socketed(p, 'licked_wounds')) sim.mend(p, p.stats.maxHp * 0.015);
}
