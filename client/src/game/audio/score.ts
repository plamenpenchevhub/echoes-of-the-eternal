import { dist2, DUELISTS, ENEMIES, HOMELANDS, homeOf, homeX, skinOf, inDelve, placeAt, type EnemySnap, type PlaceId } from '@echoes/shared';

export type Track = 'title' | 'village' | 'wilds' | 'dark' | 'crypt' | 'fight' | 'boss';
/** Places where the sad, slow piece plays by day too. */
const GLOOMY = new Set<PlaceId>(['graveyard', 'mire', 'choir', 'boneyard']);
/** Seconds the reason for a new piece has to last, so that a single wolf or one step over a border changes nothing. */
const WAIT: Record<Track, number> = { title: 0, village: 2.5, wilds: 4, dark: 4, crypt: 1.5, fight: 1.6, boss: 0.2 };
/** Seconds the drums go on after a fight, because the next one is often close. */
const AFTER = 5;

/** Decides which piece belongs to what is happening. */
export class Score {
  private now: Track | null = null; private next: Track | null = null; private t = 0;
  pick(dt: number, pos: { x: number; z: number }, inside: boolean, night: boolean, fighting: boolean, enemies: Iterable<{ x: number; z: number; snap: EnemySnap }>): Track {
    const want = this.want(pos, inside, night, fighting, enemies); this.now ??= want; if (want === this.now) { this.next = null; return this.now; }
    if (want !== this.next) { this.next = want; this.t = 0; } this.t += dt;
    const battle = this.now === 'fight' || this.now === 'boss'; if (this.t >= (battle && want !== 'boss' ? AFTER : WAIT[want])) { this.now = want; this.next = null; } return this.now;
  }
  private want(pos: { x: number; z: number }, inside: boolean, night: boolean, fighting: boolean, enemies: Iterable<{ x: number; z: number; snap: EnemySnap }>): Track {
    if (fighting) { for (const e of enemies) if ((ENEMIES[e.snap.type].boss || (e.snap.champion && DUELISTS.has(e.snap.champion))) && e.snap.hp > 0 && e.snap.target !== null && dist2(e.x, e.z, pos.x, pos.z) < 45) return 'boss'; return 'fight'; }
    if (inside || inDelve(pos.x)) return 'crypt'; const home = homeOf(pos.x); if (home) return dist2(pos.x, pos.z, homeX(home), HOMELANDS[home].square.z) < 24 ? 'village' : night || skinOf(home) === 'upir' || home === 'ashborn' ? 'dark' : 'wilds'; const place = placeAt(pos.x, pos.z)?.id; return place === 'village' ? 'village' : night || (place && GLOOMY.has(place)) ? 'dark' : 'wilds';
  }
}
