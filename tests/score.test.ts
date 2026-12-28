import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Score } from '../client/src/game/audio/score';
import type { EnemySnap } from '@echoes/shared';

const FOREST = { x: 60, z: 5 }, VILLAGE = { x: 0, z: 45 }, GRAVES = { x: -6, z: -60 };
const foe = (type: EnemySnap['type'], at: { x: number; z: number }) => ({ ...at, snap: { type, hp: 10, target: 'me' } as unknown as EnemySnap });
/** Which piece plays after some seconds in the same place. */
const after = (s: Score, time: number, at: { x: number; z: number }, o: { inside?: boolean; night?: boolean; fighting?: boolean; foes?: ReturnType<typeof foe>[] } = {}) => { let t = ''; for (let i = 0; i < time * 10; i++) t = s.pick(0.1, at, !!o.inside, !!o.night, !!o.fighting, o.foes ?? []); return t; };

test('each place has its own piece, and the forest changes at night', () => {
  assert.equal(after(new Score(), 1, VILLAGE), 'village'); assert.equal(after(new Score(), 1, VILLAGE, { night: true }), 'village');
  assert.equal(after(new Score(), 1, FOREST), 'wilds'); assert.equal(after(new Score(), 1, FOREST, { night: true }), 'dark');
  assert.equal(after(new Score(), 1, GRAVES), 'dark'); assert.equal(after(new Score(), 1, GRAVES, { inside: true }), 'crypt');
});
test('a short scuffle changes nothing, and battle music outlasts the battle a little', () => {
  const s = new Score(), foes = [foe('wolf', FOREST)]; after(s, 1, FOREST);
  assert.equal(after(s, 1, FOREST, { fighting: true, foes }), 'wilds'); assert.equal(after(s, 2, FOREST), 'wilds');
  assert.equal(after(s, 3, FOREST, { fighting: true, foes }), 'fight'); assert.equal(after(s, 4, FOREST), 'fight'); assert.equal(after(s, 3, FOREST), 'wilds');
});
test('a boss that is after somebody brings its own piece at once', () => {
  const s = new Score(), at = GRAVES; after(s, 5, at, { inside: true, fighting: true, foes: [foe('skeleton', at)] });
  assert.equal(after(s, 0.5, at, { inside: true, fighting: true, foes: [foe('guardian', at)] }), 'boss');
  const calm = foe('guardian', at); calm.snap.target = null; assert.equal(after(new Score(), 3, at, { inside: true, fighting: true, foes: [calm] }), 'fight');
});
