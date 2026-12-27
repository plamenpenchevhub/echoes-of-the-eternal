/** One way of drawing the game, applied for about a second while frames are timed. */
export interface Variant { name: string; on: () => void; off: () => void }
export interface Timing { fps: number; frame: number; logic: number; draw: number; wait: number }

const SETTLE = 0.4, SPAN = 1, MIN_FRAMES = 4, MAX_SPAN = 4;

/**
 * Draws the game in several ways, one after another, and records how long real frames take in each.
 * Whatever makes the frame rate jump when it is left out is what the graphics driver struggles with.
 */
export class GraphicsTest {
  private i = -1; private t = 0; private n = 0; private logic = 0; private draw = 0; private skip = 0; private rows: { name: string; r: Timing }[] = [];
  constructor(private variants: Variant[], private header: () => string[], private finish: () => number, private progress: (done: number, total: number, name: string) => void, private done: (report: string) => void) { this.next(); }

  private next() {
    this.variants[this.i]?.off(); this.i++; this.t = this.n = this.logic = this.draw = 0; this.skip = 2; const v = this.variants[this.i];
    if (!v) { this.done(this.report()); return; }
    v.on(); this.progress(this.i, this.variants.length, v.name);
  }
  /** Call once per frame: seconds since the last one, and milliseconds spent on game code and on giving draw orders. */
  frame(dt: number, logic: number, draw: number) {
    if (this.i >= this.variants.length) return;
    if (this.skip > 0) { this.t += dt; if (--this.skip === 0 && this.t < SETTLE) this.skip = 1; if (this.skip === 0) this.t = 0; return; }
    this.t += dt; this.n++; this.logic += logic; this.draw += draw;
    if ((this.t < SPAN || this.n < MIN_FRAMES) && this.t < MAX_SPAN) return;
    this.rows.push({ name: this.variants[this.i].name, r: { fps: this.n / this.t, frame: (this.t / this.n) * 1000, logic: this.logic / this.n, draw: this.draw / this.n, wait: this.finish() } }); this.next();
  }
  /** Puts everything back if the player leaves before the end. */
  cancel() { this.variants[this.i]?.off(); this.i = this.variants.length; }
  private report() {
    const w = Math.max(...this.rows.map((r) => r.name.length)), f = (v: number, n: number) => v.toFixed(1).padStart(n);
    return [...this.header(), '', `${'What was drawn'.padEnd(w)}    fps  frame  logic   draw   wait (ms)`, ...this.rows.map(({ name, r }) => `${name.padEnd(w)} ${f(r.fps, 6)} ${f(r.frame, 6)} ${f(r.logic, 6)} ${f(r.draw, 6)} ${f(r.wait, 6)}`)].join('\n');
  }
}
