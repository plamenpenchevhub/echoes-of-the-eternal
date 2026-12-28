import * as THREE from 'three';
import raw from '../../assets/moves.json?raw';

/** Hand-made moves from KayKit and Quaternius, carried over to our bodies by scripts/bake-animations.mjs. */
type Kind = 'people' | 'wolf';
type Stored = [at: number, frames: number, loop: number, stride: number];
const file = JSON.parse(raw) as { fps: number; tracks: Record<Kind, string[]>; clips: Record<Kind, Record<string, Stored>>; data: string };
const text = atob(file.data), bytes = new Uint8Array(text.length); for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i); file.data = '';
const data = new Int16Array(bytes.buffer);

export const TRACKS = file.tracks;
/** One moment of a move: a turn for every track, and how far the hips are from their place at rest. */
export class Moment {
  readonly turns: Float32Array; readonly lift = new THREE.Vector3();
  constructor(readonly count: number) { this.turns = new Float32Array(count * 4); for (let i = 3; i < this.turns.length; i += 4) this.turns[i] = 1; }
  copy(o: Moment) { this.turns.set(o.turns); this.lift.copy(o.lift); return this; }
  /** Moves this moment towards another one. */
  mix(o: Moment, k: number) { if (k <= 0) return this; for (let i = 0; i < this.count; i++) this.mixOne(o, i, k); this.lift.lerp(o.lift, k); return this; }
  mixOne(o: Moment, i: number, k: number) { near(this.turns, i * 4, o.turns, i * 4, k); }
}
/** Blends two turns the short way round. */
function near(a: Float32Array, i: number, b: Float32Array, j: number, k: number) {
  const s = a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2] + a[i + 3] * b[j + 3] < 0 ? -k : k; let sum = 0;
  for (let n = 0; n < 4; n++) { const v = a[i + n] * (1 - k) + b[j + n] * s; a[i + n] = v; sum += v * v; } const f = 1 / Math.sqrt(sum || 1); for (let n = 0; n < 4; n++) a[i + n] *= f;
}

export interface Clip { at: number; frames: number; loop: boolean; /** Metres that one round of steps covers at the size the poses were made for. */ stride: number; /** Seconds. */ length: number; count: number }
const load = (kind: Kind) => Object.fromEntries(Object.entries(file.clips[kind]).map(([k, [at, frames, loop, stride]]) => [k, { at: at / 2, frames, loop: !!loop, stride, length: (loop ? frames : frames - 1) / file.fps, count: file.tracks[kind].length }])) as Record<string, Clip>;
export const PEOPLE = load('people'), WOLF = load('wolf');

/** Reads a move at `t` seconds. Loops start over, the rest hold their last frame. */
export function read(c: Clip, t: number, out: Moment) {
  let f = t * file.fps; if (c.loop) f = ((f % c.frames) + c.frames) % c.frames; else f = Math.min(c.frames - 1, Math.max(0, f));
  const i = Math.min(c.frames - 1, Math.floor(f)), j = c.loop ? (i + 1) % c.frames : Math.min(c.frames - 1, i + 1), k = f - i, w = c.count * 4 + 3, a = c.at + i * w, b = c.at + j * w, q = out.turns;
  for (let n = 0; n < c.count * 4; n += 4) {
    let dot = 0; for (let m = 0; m < 4; m++) dot += data[a + n + m] * data[b + n + m]; const s = dot < 0 ? -k : k; let sum = 0;
    for (let m = 0; m < 4; m++) { const v = data[a + n + m] * (1 - k) + data[b + n + m] * s; q[n + m] = v; sum += v * v; } const g = 1 / Math.sqrt(sum || 1); for (let m = 0; m < 4; m++) q[n + m] *= g;
  }
  const h = c.count * 4; out.lift.set(data[a + h] + (data[b + h] - data[a + h]) * k, data[a + h + 1] + (data[b + h + 1] - data[a + h + 1]) * k, data[a + h + 2] + (data[b + h + 2] - data[a + h + 2]) * k).multiplyScalar(1e-4); return out;
}
