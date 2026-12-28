import boss from '../../assets/music/boss.mp3';
import crypt from '../../assets/music/crypt.mp3';
import dark from '../../assets/music/dark.mp3';
import fight from '../../assets/music/fight.mp3';
import title from '../../assets/music/title.mp3';
import village from '../../assets/music/village.mp3';
import wilds from '../../assets/music/wilds.mp3';
import { decode, fetchSound } from './files';
import type { Track } from './score';

const FILES: Record<Track, string> = { title, village, wilds, dark, crypt, fight, boss };
/** Seconds until the next pass starts, while the echo of the last one still fades. In step with scripts/compose-music.py: bars x beats x 60 / tempo. */
export const LOOPS: Record<Track, number> = { title: (28 * 4 * 60) / 76, village: (48 * 3 * 60) / 104, wilds: (28 * 4 * 60) / 88, dark: (28 * 4 * 60) / 70, crypt: (18 * 4 * 60) / 56, fight: (32 * 4 * 60) / 146, boss: (28 * 4 * 60) / 126 };
/** Battles always begin at the first beat. Everything else goes on where it was left. */
const FRESH = new Set<Track>(['title', 'fight', 'boss']);
/** A piece takes about 30 MB once unpacked, so only a few stay in memory. */
const KEEP = 3;

/** One piece on its way in, playing, or fading out. `zero` is when its first beat was or would have been. */
interface Deck { track: Track; gain: GainNode; zero: number; next: number; passes: Set<AudioBufferSourceNode> }

/** Plays one piece at a time, over and over, and lets them melt into each other. */
export class Jukebox {
  private out: GainNode; private deck: Deck | null = null; private want: Track | null = null; private pieces = new Map<Track, Promise<AudioBuffer>>(); private left = new Map<Track, number>(); private timer: ReturnType<typeof setInterval>;
  constructor(private ctx: AudioContext, to: AudioNode) { this.out = ctx.createGain(); this.out.connect(to); this.timer = setInterval(() => this.turn(), 700); }
  set volume(v: number) { this.out.gain.setTargetAtTime(v * 0.9, this.ctx.currentTime, 0.05); }

  play(track: Track) { if (track === this.want) return; this.want = track; this.load(track); }
  private load(track: Track) {
    void this.piece(track).then((b) => { if (this.want === track && this.deck?.track !== track) this.start(track, b); }).catch(() => this.missed(track));
  }
  /** A piece that did not arrive is asked for again a little later, for as long as it is wanted. */
  private missed(track: Track) { this.pieces.delete(track); this.retryAt = this.ctx.currentTime + 6; }
  private retryAt = 0;
  private piece(track: Track) {
    const p = this.pieces.get(track) ?? fetchSound(FILES[track]).then(decode); this.pieces.delete(track); this.pieces.set(track, p);
    for (const k of this.pieces.keys()) { if (this.pieces.size <= KEEP) break; if (k !== track && k !== this.deck?.track) this.pieces.delete(k); } return p;
  }
  private start(track: Track, b: AudioBuffer) {
    const c = this.ctx, t = c.currentTime + 0.05, battle = track === 'fight' || track === 'boss', from = FRESH.has(track) ? 0 : this.left.get(track) ?? 0; this.fade(battle ? 0.35 : 1.1);
    const gain = c.createGain(); gain.gain.value = 0; gain.gain.setTargetAtTime(1, t, battle ? 0.08 : from ? 1 : 0.4); gain.connect(this.out); this.deck = { track, gain, zero: t - from, next: t - from, passes: new Set() }; this.pass(b, from); this.turn();
  }
  private pass(b: AudioBuffer, from = 0) {
    const d = this.deck!, s = this.ctx.createBufferSource(); s.buffer = b; s.connect(d.gain); s.start(d.next + from, from); d.passes.add(s); s.onended = () => d.passes.delete(s); d.zero = d.next; d.next += LOOPS[d.track];
  }
  /** Lines up the next pass a few seconds ahead, because hidden pages get few chances to run. */
  private turn() {
    const w = this.want; if (w && this.deck?.track !== w && !this.pieces.has(w) && this.ctx.currentTime > this.retryAt) this.load(w);
    const d = this.deck; if (d && d.next < this.ctx.currentTime + 3) void this.piece(d.track).then((b) => { if (this.deck === d && d.next < this.ctx.currentTime + 3) { if (d.next < this.ctx.currentTime) d.next = this.ctx.currentTime + 0.05; this.pass(b); } }).catch(() => this.missed(d.track));
  }
  private fade(time: number) {
    const d = this.deck; if (!d) return; this.deck = null; const t = this.ctx.currentTime, long = LOOPS[d.track]; this.left.set(d.track, (((t - d.zero) % long) + long) % long);
    d.gain.gain.cancelScheduledValues(t); d.gain.gain.setTargetAtTime(0, t, time); for (const s of d.passes) { try { s.stop(t + time * 6); } catch { /* it has already ended */ } } setTimeout(() => d.gain.disconnect(), time * 6000 + 200);
  }
  stop() { clearInterval(this.timer); this.want = null; this.fade(0.3); }
}
