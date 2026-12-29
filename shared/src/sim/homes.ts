import { firstQuest, homeSpawns, homeStart, type LocalId } from '../data/homes';
import { QUESTS } from '../data/quests';
import { floorAt, HOMELANDS, homeOf, homeX, isFar, onRoad, type LandId } from '../world/homeland';
import { resolveCircle } from '../world/collision';
import { heightAt } from '../world/terrain';
import type { GameSim } from './GameSim';
import type { CharacterSave, Player } from './types';

/** Seconds a homeland stays awake after the last player has left it. */
const LINGER = 45;
/** What common enemies elsewhere carry, and these do not. */
const FOREIGN = new Set(['ashfang_badge', 'bone_dust', 'crypt_ring']);
export const carries = (e: { local?: LocalId }, item: string) => !e.local || !FOREIGN.has(item);

/** Lets a new character begin among their own people instead of at the gate of Hollowmere. */
export function atHome(save: CharacterSave): CharacterSave {
  const s = homeStart(save.race), id = firstQuest(save.race);
  save.pos = { x: s.x, y: heightAt(s.x, s.z), z: s.z, yaw: s.yaw }; save.quests = { [id]: { status: 'active', progress: QUESTS[id].objectives.map(() => 0) } }; save.places = [];
  return save;
}

/** The first steps into Eldoria. Whoever has had the lessons at home does not get them twice. */
export function arrive(sim: GameSim, p: Player) {
  if (p.save.quests.q1) return; const home = firstQuest(p.save.race), had = p.save.quests[home];
  p.save.quests.q1 = { status: 'active', progress: QUESTS.q1.objectives.map((o, i) => Math.min(o.count, had?.progress[i] ?? 0)) };
  // Lessons that were left in the middle go on in Hollowmere. Their elder still offers them to whoever comes back.
  if (had?.status === 'active') delete p.save.quests[home];
  p.dirty = true; sim.emit({ e: 'quest', kind: 'accepted', id: 'q1', text: QUESTS.q1.name }, p.save.id);
}

/** Puts back on the road whoever has fallen from it. Returns true if it did. */
export function caught(sim: GameSim, p: Player): boolean {
  const race = homeOf(p.x); if (!race || p.y > floorAt(HOMELANDS[race], p.x - homeX(race), p.z)) return false;
  const q = onRoad(race, p.x - homeX(race), p.z); sim.teleport(p, homeX(race) + q.x, q.z); p.combatUntil = 0;
  sim.notice(p, race === 'reach' ? 'The river hands you back. It has never liked the taste of people.' : race === 'ashborn' ? 'The wound puts you out again. It was quite polite about it.' : 'The clouds put you back. They always do.', true); return true;
}

/** Fills a homeland when somebody is there, and clears it when they have been gone for a while. */
export class Homes {
  private here = new Map<LandId, { ids: number[]; until: number }>();
  constructor(private sim: GameSim) {}
  step() {
    const { sim } = this;
    for (const p of sim.players.values()) { const race = homeOf(p.x); if (!race) continue; const h = this.here.get(race); if (h) h.until = sim.time + LINGER; else this.here.set(race, { ids: homeSpawns(race).map((s) => { const e = sim.settle(s); if (isFar(race)) { const r = resolveCircle(e.x, e.y, e.z, 1.1); e.x = e.homeX = r.x; e.z = e.homeZ = r.z; e.y = heightAt(r.x, r.z); } return e.id; }), until: sim.time + LINGER }); }
    for (const [race, h] of [...this.here]) { if (sim.time < h.until) continue; for (const id of h.ids) { const e = sim.enemies.get(id); if (e) { sim.ai.cancel(e); sim.enemies.delete(id); } } this.here.delete(race); }
  }
}
