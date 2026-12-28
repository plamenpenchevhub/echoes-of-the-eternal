import { ECHO_POWER } from '../data/echoes';
import type { School } from '../data/abilities';
import { angleDiff, dist2 } from '../math';
import { damageEnemy, enemiesWithin, launchRaw, powerHit, targetProblem } from './combat';
import { dash, GCD, layBlast, layGround, root, stun, EARLY } from './casting';
import { begin, dark, earnFavour, healOver, miracleK, on, shield } from './path';
import { echoRankOf, powerSlots } from './pathSave';
import type { Enemy, Player } from './types';
import type { GameSim } from './GameSim';

/** Uses one of the four extra buttons: an echo, a miracle or a curse. */
export function usePower(sim: GameSim, p: Player, slot: number, target: number | null) {
  const d = powerSlots(p.save)[slot], t = sim.time; if (!d || p.casting || t < p.gcdUntil - EARLY) return;
  if (d.id === 'beast_form' && on(sim, p, 'beast')) { delete p.until.beast; p.dirty = true; return; }
  if ((p.cooldowns[d.id]?.t1 ?? 0) - EARLY > t) return;
  if (p.save.mp < d.mana) return sim.notice(p, 'Not enough mana.');
  const e = d.target === 'enemy' && target !== null ? sim.enemies.get(target) : undefined;
  if (d.target === 'enemy') { const problem = targetProblem(sim, p, e, d.range); if (problem) return sim.notice(p, problem); p.target = target; p.yaw = Math.atan2(e!.x - p.x, e!.z - p.z); p.autoAttack = true; }
  const echo = slot < 2 ? p.save.path.powers[slot] : null, god = slot === 2 ? p.save.path.oaths[0] : null, k = echo ? ECHO_POWER[echoRankOf(p.save, echo)] : god ? miracleK(p, god) : 1, hit = powerHit(p, d.coef) * k;
  const around = (r: number) => [...enemiesWithin(sim, p.x, p.y, p.z, r)].filter((o) => o.state !== 'return'), foes = (r: number) => around(r).filter((o) => o.type !== 'dummy').sort((a, b) => dist2(p.x, p.z, a.x, a.z) - dist2(p.x, p.z, b.x, b.z));
  const empty = (r: number) => { if (around(r).length) return false; sim.notice(p, 'There is no enemy close enough.'); return true; };
  const field = (at: { x: number; y: number; z: number }, r: number, seconds: number, every: number, school: School, o: { slow?: number; leech?: number; follow?: boolean }, look: 'field' | 'cloud') => layGround(sim, p, { id: d.id, follow: !!o.follow, shape: 'circle', x: at.x, y: at.y, z: at.z, r, yaw: 0, seconds, every, amount: hit, school, crits: false, slow: o.slow ?? 0, pull: 0, leech: o.leech ?? 0 }, look);
  const each = (list: Enemy[], f: (o: Enemy) => void) => { for (const o of list) f(o); };
  if ((d.id === 'grave_volley' && empty(22)) || (d.id === 'soulfire' && empty(20)) || (d.id === 'greymaws_howl' && empty(10)) || (d.id === 'avalanche' && empty(10)) || (d.id === 'axe_of_perun' && empty(12))) return;
  p.save.mp -= d.mana; p.gcdUntil = t + GCD; p.cooldowns[d.id] = { t0: t, t1: t + d.cooldown }; p.dirty = true;
  sim.emit({ e: 'power', source: p.save.id, id: d.id, target, x: p.x, z: p.z });
  switch (d.id) {
    case 'wolfs_leap': dash(sim, p, e!); damageEnemy(sim, p, e!, hit, 'roll', d.school, 'ability'); break;
    case 'black_vein_flask': field(e!, 4, 6, 1, 'nature', { slow: 0.3 }, 'cloud'); break;
    case 'bone_ward': shield(sim, p, (p.stats.maxHp * 0.16 + p.stats.power * 0.6) * k, 8); break;
    case 'grave_volley': each(around(22).sort((a, b) => dist2(p.x, p.z, a.x, a.z) - dist2(p.x, p.z, b.x, b.z)).slice(0, 5), (o) => launchRaw(sim, p, o, 'bone', 30, hit, 'shadow')); break;
    case 'greymaws_howl': each(around(10), (o) => { o.hexUntil = t + 8 * k; o.hexBy = p.save.id; if (o.type !== 'dummy') { stun(sim, p, o, 0.6); sim.ai.provoke(o, p.save.id); } }); break;
    case 'ground_breaker': layBlast(sim, p, { id: d.id, x: e!.x, z: e!.z, r: 4.5, amount: hit, school: d.school, stun: 1.2 }, 0.55); break;
    case 'dirge': begin(sim, p, 'dirge', 3); p.stacks.dirgeK = { n: k, until: t + 3.2 }; break;
    case 'soulfire': each((foes(20).length ? foes(20) : around(20)).slice(0, 4), (o) => layBlast(sim, p, { id: d.id, x: o.x, z: o.z, r: 2.8, amount: hit, school: d.school, stun: 0 }, 0.9)); break;
    case 'rift': { const yaw = p.yaw, struck = new Set<Enemy>(); for (let i = 0; i < 7; i++) sim.emit({ e: 'impact', x: p.x + Math.sin(yaw) * (2 + i * 3), z: p.z + Math.cos(yaw) * (2 + i * 3), r: 2, school: 'arcane' }); for (const o of around(22)) { const a = dist2(p.x, p.z, o.x, o.z), turn = angleDiff(yaw, Math.atan2(o.x - p.x, o.z - p.z)); if (Math.cos(turn) > 0 && Math.abs(Math.sin(turn) * a) < 2 + sim.def(o).radius) struck.add(o); } each([...struck], (o) => damageEnemy(sim, p, o, hit, 'roll', 'arcane', 'ability')); break; }

    case 'open_gate': begin(sim, p, 'gate', 7); field(p, 7, 7, 0.7, 'shadow', { leech: 0.5 }, 'field'); break;
    case 'avalanche': sim.emit({ e: 'impact', x: p.x, z: p.z, r: 10, school: 'frost' }); each(around(10), (o) => { damageEnemy(sim, p, o, hit, 'roll', 'frost', 'ability'); root(sim, p, o, 3); }); break;
    case 'three_torches': begin(sim, p, 'torches', 10); break;
    case 'war_cry': begin(sim, p, 'warcry', 9 * k); break;
    case 'murder_of_crows': sim.afflict(p, e!, 'crows', 'shadow', hit, 8, { spread: 'one' }); sim.ai.provoke(e!, p.save.id); p.combatUntil = t + 5; break;
    case 'living_wood': begin(sim, p, 'wood', 8); healOver(sim, p, 'wood', p.stats.maxHp * 0.4 * k, 8); field(p, 5, 8, 0.8, 'nature', { slow: 0.4, follow: true }, 'field'); break;
    case 'axe_of_perun': each(around(12), (o) => { sim.emit({ e: 'arc', from: [o.x, o.y + 14, o.z], to: [o.x, o.y + 0.4, o.z], school: 'storm' }); damageEnemy(sim, p, o, hit, 'roll', 'storm', 'ability'); stun(sim, p, o, 1.2); }); break;
    case 'shed_skin': begin(sim, p, 'veil', 4); begin(sim, p, 'skin', 9); p.autoAttack = false; break;

    case 'mist_form': begin(sim, p, 'mist', 2.5); field(p, 4.5, 2.5, 0.5, 'blood', { leech: 0.6, follow: true }, 'field'); break;
    case 'beast_form': begin(sim, p, 'beast', dark(sim, p) ? 27 : 18); p.autoAttack = p.target !== null; p.nextSwing = Math.min(p.nextSwing, t + 0.3); break;
  }
  if (slot < 3 && t < p.combatUntil) earnFavour(sim, p, 'hecate', 5);
  if (god) earnFavour(sim, p, god, 1);
}
