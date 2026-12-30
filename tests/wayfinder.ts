import { heightAt, resolveCircle } from '../shared/src/index';

/** Finds a way round walls on the open map, one metre at a time. What is free is only worked out once. */
const HALF = 200, W = HALF * 2 + 1, known = new Int8Array(W * W);
const cell = (v: number) => Math.min(W - 1, Math.max(0, Math.round(v) + HALF));
function free(i: number) { if (!known[i]) { const x = (i % W) - HALF, z = Math.floor(i / W) - HALF; known[i] = resolveCircle(x, heightAt(x, z), z, 0.55).hit ? -1 : 1; } return known[i] > 0; }
/** Whether somebody can simply step across. */
function open(x: number, z: number, i: number) { const tx = (i % W) - HALF, tz = Math.floor(i / W) - HALF, n = Math.ceil(Math.hypot(tx - x, tz - z) / 0.15); for (let k = 1; k <= n; k++) { const px = x + ((tx - x) * k) / n, pz = z + ((tz - z) * k) / n; if (resolveCircle(px, heightAt(px, pz), pz, 0.4).hit) return false; } return true; }
function nearestFree(x: number, z: number, step = false) { const cx = cell(x), cz = cell(z); for (let r = 0; r < 6; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.max(Math.abs(a), Math.abs(b)) === r) { const i = (cz + b) * W + cx + a; if (free(i) && (!step || open(x, z, i))) return i; } return null; }

export function wayTo(fx: number, fz: number, x: number, z: number): { x: number; z: number }[] {
  const from = nearestFree(fx, fz, true) ?? nearestFree(fx, fz), to = nearestFree(x, z); if (from === null || to === null) return [];
  // Searched from the goal, so that the steps can be read off forwards.
  const next = new Int32Array(W * W).fill(-1), queue = [to]; next[to] = to;
  for (let q = 0; q < queue.length && next[from] < 0; q++) {
    const i = queue[q]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const n = i + a + b * W; if (n < 0 || n >= W * W || next[n] >= 0 || !free(n) || (a && b && (!free(i + a) || !free(i + b * W)))) continue; next[n] = i; queue.push(n);
    }
  }
  if (next[from] < 0) return []; const out = []; for (let i = from; i !== to; i = next[i]) out.push(i); out.push(to);
  return out.map((i) => ({ x: (i % W) - HALF, z: Math.floor(i / W) - HALF }));
}
