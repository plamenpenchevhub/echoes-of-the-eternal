import { MEMORIES, MEMORY_GIFTS, MEMORY_XP, PLACE_XP, placeAt, WAYSTONE_BY_ID, WAYSTONES, farStoneId, type StoneId } from '../data/places';
import { homeStone } from '../data/homes';
import { FAR } from '../data/lands';
import { homeOf, isFar } from '../world/homeland';
import { arrive } from './homes';
import { LEVEL_CAP, xpToNext } from '../data/progression';
import { dist2 } from '../math';
import { heightAt } from '../world/terrain';
import type { GameSim } from './GameSim';
import { findRune } from './path';
import { advance } from './quests';
import type { Player } from './types';

const share = (p: Player, k: number) => (p.save.level < LEVEL_CAP ? Math.round(xpToNext(p.save.level) * k) : 0);

/** Notices a first arrival. Called whenever a player has moved. */
export function discover(sim: GameSim, p: Player) {
  // The crypt lies under a hill of its own and is not one of these places.
  const place = p.dead ? null : placeAt(p.x, p.z); if (!place || p.save.places.includes(place.id)) return;
  p.save.places.push(place.id); p.dirty = true;
  sim.emit({ e: 'place', id: place.id }, p.save.id);
  sim.grantXp(p, share(p, PLACE_XP));
  advance(sim, p, (o) => o.type === 'visit' && o.place === place.id);
}

export function seeMemory(sim: GameSim, p: Player, id: string) {
  const m = MEMORIES.find((v) => v.id === id); if (!m) return;
  if (dist2(p.x, p.z, m.x, m.z) > 5 || Math.abs(p.y - heightAt(m.x, m.z) - (m.up ?? 0)) > 3) return sim.notice(p, m.up ? 'It is above you.' : 'Too far away.');
  if (!p.save.memories.includes(id)) {
    p.save.memories.push(id); p.dirty = true; sim.grantXp(p, share(p, MEMORY_XP));
    if ((MEMORY_GIFTS as readonly number[]).includes(p.save.memories.length)) findRune(sim, p);
  }
  sim.emit({ e: 'memory', id }, p.save.id);
}

export function touchStone(sim: GameSim, p: Player, id: string) {
  if (id === 'home' || farStoneId(id)) { const home = homeOf(p.x), s = home && homeStone(home); if (!s) return; if (dist2(p.x, p.z, s.x, s.z) > 5) return sim.notice(p, 'Too far away.'); return sim.emit({ e: 'stone', id, first: false }, p.save.id); }
  const w = WAYSTONES.find((v) => v.id === id); if (!w) return;
  if (dist2(p.x, p.z, w.x, w.z) > 5) return sim.notice(p, 'Too far away.');
  const first = !p.save.stones.includes(w.id); if (first) { p.save.stones.push(w.id); p.dirty = true; }
  sim.emit({ e: 'stone', id: w.id, first }, p.save.id);
}

/** The waystone a player stands at, if there is one. */
export function stoneAt(x: number, z: number): StoneId | null {
  const race = homeOf(x); if (race) { const s = homeStone(race); return dist2(x, z, s.x, s.z) < 7 ? (isFar(race) ? race : 'home') : null; }
  return WAYSTONES.find((v) => dist2(x, z, v.x, v.z) < 7)?.id ?? null;
}
/** Carries a player from the waystone they stand at to another one they know. The one at home needs no waking. */
export function travel(sim: GameSim, p: Player, to: StoneId) {
  const w = farStoneId(to) ? homeStone(to) : to === 'home' ? homeStone(p.save.race) : typeof to === 'string' && Object.hasOwn(WAYSTONE_BY_ID, to) && p.save.stones.includes(to) ? WAYSTONE_BY_ID[to]! : null, from = stoneAt(p.x, p.z);
  if (!w) return;
  if (!from) return sim.notice(p, 'Stand at a waystone to travel.');
  if (from === to) return;
  if (farStoneId(to) && p.save.level < FAR[to].level) return sim.notice(p, `The stone stays cold. It wants somebody of level ${FAR[to].level}.`);
  if (sim.time < p.combatUntil || p.ward) return sim.notice(p, 'The stone will not carry you while you fight.');
  p.casting = null; p.target = null; p.autoAttack = false; p.dirty = true;
  sim.teleport(p, w.x, w.z + 2.2);
  sim.emit({ e: 'respawn', target: p.save.id });
  if (to !== 'home') arrive(sim, p); discover(sim, p);
}
