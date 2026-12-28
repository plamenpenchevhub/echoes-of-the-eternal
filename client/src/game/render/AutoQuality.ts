import type { Quality } from './quality';

/** From prettiest to fastest. */
export interface Step { q: Quality; scale: number; /** Part of the preset's view distance to draw. */ reach?: number }
export const STEPS: Step[] = [
  { q: 'high', scale: 1 }, { q: 'medium', scale: 1 }, { q: 'medium', scale: 0.82 }, { q: 'medium', scale: 0.68 },
  { q: 'low', scale: 0.85 }, { q: 'low', scale: 0.7 }, { q: 'low', scale: 0.56 },
  { q: 'lowest', scale: 1 }, { q: 'lowest', scale: 0.85, reach: 0.8 }, { q: 'lowest', scale: 0.7, reach: 0.62 }, { q: 'lowest', scale: 0.5, reach: 0.48 },
];
/** First step of the preset made for old graphics hardware. */
export const LOWEST = STEPS.findIndex((s) => s.q === 'lowest');
const WINDOW = 0.75, CLIMB = 8;
/** Slower than this is worth giving up some sharpness for. A steady 45 is smooth enough, so the picture stays as it is. */
export const TOO_SLOW = 42;

/**
 * Watches the frame rate and moves along STEPS to keep play smooth.
 * It drops quickly and climbs slowly. A step that proved too slow is tried again only after a long smooth stretch, longer each time.
 */
export class AutoQuality {
  private time = 0; private frames = 0; private slow = 0; private fast = 0; private ceiling = 0; private settle = 1; private before = 0; private patience = 45; private stuck = 0;
  constructor(public step: number, private apply: (s: Step) => void, /** Called once if even the last step is far too slow. */ private hopeless: () => void = () => {}) {}

  /** First step from a measured frame time at medium quality. */
  static guess(ms: number, software: boolean) { return software ? 9 : ms < 4 ? 0 : ms < 13 ? 1 : ms < 18 ? 2 : ms < 24 ? 3 : ms < 40 ? 4 : ms < 70 ? 5 : 7; }

  private go(step: number, fps: number) { this.step = step; this.before = fps; this.settle = 0.8; this.slow = this.fast = 0; this.apply(STEPS[step]); }

  /**
   * Call once per drawn frame with the real time since the last one. `calm` is false in a fight:
   * moving up a preset makes the browser prepare new shaders, and that short stall should never cost a dodge.
   */
  tick(dt: number, calm = true) {
    if (dt > 0.6) { this.time = this.frames = 0; return; } // a hidden tab or a loading pause says nothing about speed
    if (this.settle > 0) { this.settle -= dt; this.time = this.frames = 0; return; }
    this.time += dt; this.frames++; if (this.time < WINDOW) return;
    const fps = this.frames / this.time; this.time = this.frames = 0;
    if (this.step === STEPS.length - 1 && fps < 20 && ++this.stuck === 4) this.hopeless();
    // Some browsers cap at 30 to save power. If the last drop gained nothing and frames arrive at that pace, go back and leave it.
    if (this.before && fps > 28.5 && fps < 31.5 && Math.abs(fps - this.before) < 1.2 && this.step > 0) { const back = this.step - 1; this.ceiling = Math.max(this.ceiling, back); this.before = 0; this.go(back, 0); this.slow = -1e9; return; }
    if (fps < TOO_SLOW) { this.fast = 0; if (++this.slow >= (fps < 25 ? 1 : 2) && this.step < STEPS.length - 1) { if (this.step < this.ceiling) this.patience *= 2; this.ceiling = this.step + 1; this.go(Math.min(STEPS.length - 1, fps < 10 ? Math.max(this.step + 2, LOWEST) : this.step + (fps < 18 ? 2 : 1)), fps); } }
    else { this.slow = Math.min(this.slow, 0); if (fps > 57 && this.step > 0) { this.fast += WINDOW; const same = STEPS[this.step - 1].q === STEPS[this.step].q; if (this.fast >= (this.step > this.ceiling && same ? CLIMB : this.patience) && (same || calm)) this.go(this.step - 1, 0); } else this.fast = 0; }
  }
}
