import test from 'node:test';
import assert from 'node:assert/strict';
import { AutoQuality, STEPS, TOO_SLOW } from '../client/src/game/render/AutoQuality';

/** Plays `seconds` on a pretend graphics card whose frame time depends on the step. Returns the steps visited. */
function play(start: number, seconds: number, ms: (step: number) => number) {
  const visited = [start], a = new AutoQuality(start, () => visited.push(a.step)); for (let t = 0; t < seconds;) { const dt = Math.max(1 / 60, ms(a.step) / 1000); a.tick(dt); t += dt; } return { a, visited };
}
const pixels = (s: number) => STEPS[s].scale ** 2 * { high: 3, medium: 1.6, low: 0.7, lowest: 0.4 }[STEPS[s].q];

test('a slow graphics card reaches a smooth frame rate within twelve seconds and stays put', () => {
  const cost = (s: number) => 4 + 60 * pixels(s), { a } = play(1, 12, cost); assert.ok(1000 / cost(a.step) >= TOO_SLOW, `step ${a.step}`);
  const later = play(a.step, 120, cost); assert.ok(later.visited.length <= 5, `kept changing: ${later.visited}`);
});
test('a fast graphics card keeps full detail', () => { assert.deepEqual(play(0, 60, () => 5).visited, [0]); });
test('sharpness returns after a temporary slowdown', () => { let slow = true, n = 0; const { visited } = play(1, 150, () => { if (++n > 120) slow = false; return slow ? 30 : 8; }); assert.ok(visited.length > 2); assert.ok(visited.at(-1)! < Math.max(...visited), String(visited)); });
test('a browser capped at 30 frames is not mistaken for a slow one', () => { const { a, visited } = play(1, 60, () => 33.3); assert.equal(a.step, 1, String(visited)); });
test('a steady 45 frames per second keeps the picture as it is', () => { assert.deepEqual(play(1, 60, () => 1000 / 45).visited, [1]); });
test('a better preset comes back once the slowdown is over, but never in a fight', () => {
  const later = (calm: boolean) => { const a = new AutoQuality(3, () => {}); for (let t = 0; t < 4; t += 0.035) a.tick(0.035, calm); const low = STEPS[a.step].q; for (let t = 0; t < 400; t += 1 / 60) a.tick(1 / 60, calm); return [low, STEPS[a.step].q]; };
  assert.deepEqual(later(true), ['low', 'high']); assert.deepEqual(later(false), ['low', 'low']);
});
test('a hidden tab does not lower the quality', () => { const v: number[] = [], a = new AutoQuality(1, () => v.push(a.step)); for (let i = 0; i < 30; i++) a.tick(1); assert.deepEqual(v, []); });
test('a graphics card at a few frames per second goes straight to the lowest preset, and asks for help only if that fails too', () => {
  const run = (ms: (q: string) => number) => { let asked = 0; const a = new AutoQuality(4, () => {}, () => asked++); for (let t = 0; t < 40;) { const dt = ms(STEPS[a.step].q) / 1000; a.tick(dt); t += dt; } return { q: STEPS[a.step].q, asked }; };
  assert.deepEqual(run((q) => (q === 'lowest' ? 18 : 330)), { q: 'lowest', asked: 0 }); assert.deepEqual(run(() => 330), { q: 'lowest', asked: 1 });
});
