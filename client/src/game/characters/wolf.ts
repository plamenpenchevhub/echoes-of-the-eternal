import * as THREE from 'three';
import { GeoBuilder } from '../render/GeoBuilder';
import { joints } from '../render/models';
import { type Body, Rig, type BoneDef } from './Rig';

const PARENTS: Record<string, string | null> = { body: null, neck: 'body', head: 'neck', jaw: 'head', tail: 'body', fl: 'body', fr: 'body', bl: 'body', br: 'body', fl2: 'fl', fr2: 'fr', bl2: 'bl', br2: 'br' };
/** The order matches the bone numbers stored in the wolf model. */
export const WOLF_BONES: BoneDef[] = joints('wolf').map(({ name, at }) => ({ name, at, parent: PARENTS[name] }));

export function wolfGeometry() {
  const b = new GeoBuilder().model('wolf', { fur: '#5d6379', pale: '#a9abba' });
  for (const x of [-1, 1]) b.add(new THREE.SphereGeometry(0.022, 7, 5), '#9dff7a', [x * 0.075, 1.17, 1.13], undefined, { bone: 2, glow: 2, smooth: true });
  return b;
}
export const buildWolf = (shared?: Body) => new Rig(WOLF_BONES, shared ?? wolfGeometry(), 0.78);

/** A stag has the bones of the wolf, with a longer neck. */
const STAG_BONES: BoneDef[] = WOLF_BONES.map((o) => (o.name === 'neck' ? { ...o, at: [0, 1.12, 0.6] } : o.name === 'head' ? { ...o, at: [0, 1.56, 0.9] } : o.name === 'jaw' ? { ...o, at: [0, 1.53, 0.98] } : o));
export function stagGeometry() {
  const b = new GeoBuilder(), fur = '#8a7c6c', dark = '#5e5248', pale = '#cfc6b4', horn = '#ddd4bc', at = (n: string) => { const i = STAG_BONES.findIndex((o) => o.name === n); return { o: { bone: i, smooth: true }, p: STAG_BONES[i].at }; };
  b.bones = STAG_BONES; const { o: body } = at('body'), { o: neck } = at('neck'), { o: head } = at('head'), { o: jaw } = at('jaw'), { o: tail } = at('tail');
  b.ball(0.3, fur, [0, 1.02, 0.4], [0.92, 1.08, 1.25], body, 3); b.ball(0.3, fur, [0, 1, -0.02], [0.84, 0.92, 1.5], body, 3); b.ball(0.29, fur, [0, 1.04, -0.36], [0.94, 1.02, 1.1], body, 3); b.ball(0.22, pale, [0, 0.84, 0.12], [0.8, 0.6, 1.9], body, 2); b.ball(0.15, pale, [0, 1.06, -0.62], [0.9, 1.2, 0.5], body, 2); b.cone(0.07, 0.24, dark, [0, 1.02, -0.72], [2.5, 0, 0], tail, 6);
  b.cyl(0.15, 0.25, 0.66, fur, [0, 1.33, 0.73], [0.52, 0, 0], neck, 12); b.ball(0.22, dark, [0, 1.16, 0.76], [0.75, 1.25, 0.8], neck, 2);
  b.ball(0.15, fur, [0, 1.62, 0.94], [0.88, 0.95, 1.15], head, 3); b.cyl(0.075, 0.115, 0.3, fur, [0, 1.56, 1.14], [1.75, 0, 0], head, 10); b.ball(0.075, '#2a2224', [0, 1.54, 1.29], [0.95, 0.85, 0.8], head, 2); b.box(0.09, 0.04, 0.2, dark, [0, 1.49, 1.13], [0.15, 0, 0], jaw);
  for (const x of [-1, 1]) {
    b.cone(0.06, 0.24, dark, [x * 0.2, 1.7, 0.86], [-0.3, 0, -x * 1.25], head, 7); b.ball(0.026, '#d8ffd8', [x * 0.115, 1.64, 1.04], undefined, { ...head, glow: 1.6 }, 1);
    // Antlers, in five pieces each
    const up = (a: [number, number, number], c: [number, number, number], r0: number, r1: number) => { const d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), 'YXZ'); b.cyl(r1, r0, l * 1.06, horn, [(a[0] + c[0]) / 2 * x, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [e.x, e.y * x, e.z * x], head, 6); };
    up([0.07, 1.74, 0.88], [0.26, 2.02, 0.72], 0.036, 0.03); up([0.26, 2.02, 0.72], [0.46, 2.36, 0.74], 0.03, 0.024); up([0.46, 2.36, 0.74], [0.42, 2.72, 0.9], 0.024, 0.008); up([0.12, 1.82, 0.84], [0.18, 1.98, 1.12], 0.024, 0.007); up([0.28, 2.06, 0.72], [0.36, 2.26, 1], 0.024, 0.007); up([0.4, 2.26, 0.73], [0.66, 2.5, 0.68], 0.022, 0.007); up([0.45, 2.4, 0.75], [0.6, 2.72, 0.7], 0.02, 0.007);
    for (const [hip, knee, z0, z1, thick] of [[x < 0 ? 'fr' : 'fl', x < 0 ? 'fr2' : 'fl2', 0.47, 0.43, 1], [x < 0 ? 'br' : 'bl', x < 0 ? 'br2' : 'bl2', -0.34, -0.24, 1.25]] as const) { const u = at(hip).o, k = at(knee), y = k.p[1]; b.cyl(0.1 * thick, 0.05 * thick, 0.98 - y + 0.06, fur, [x * 0.16, (0.98 + y) / 2, (z0 + z1) / 2], [(z0 - z1) * 1.2, 0, 0], u, 9); b.cyl(0.045 * thick, 0.032, y - 0.06, dark, [x * 0.165, y / 2 + 0.05, z1], undefined, k.o, 8); b.cyl(0.04, 0.056, 0.09, '#1e1a1c', [x * 0.165, 0.045, z1 + 0.015], undefined, k.o, 8); }
  }
  return b;
}
export const buildStag = (shared?: Body) => new Rig(STAG_BONES, shared ?? stagGeometry(), 0.7);
/** The Shape: a wolf, for want of a better word, with snow on its back and far-off lights for eyes. */
export function shapeGeometry() {
  const b = new GeoBuilder().model('wolf', { fur: '#46587e', pale: '#8fa8cc' }); for (const x of [-1, 1]) b.add(new THREE.SphereGeometry(0.032, 9, 7), '#dff4ff', [x * 0.075, 1.17, 1.13], undefined, { bone: 2, glow: 2.6, smooth: true });
  for (let i = 0; i < 9; i++) b.ball(0.085 + (i % 3) * 0.03, '#eaf2fc', [((i * 7) % 5 - 2) * 0.045, 1.14 - Math.abs(i - 3) * 0.012, 0.5 - i * 0.125], [1.3, 0.42, 1.25], { bone: i < 1 ? 1 : 0, smooth: true }, 2);
  for (let i = 0; i < 6; i++) b.cone(0.035, 0.3 + (i % 3) * 0.1, '#b8dcf4', [(i % 2 ? 1 : -1) * 0.07, 1.2, 0.42 - i * 0.14], [-0.6, 0, (i % 2 ? -1 : 1) * 0.35], { bone: 0, glow: 0.35, smooth: false }, 5); return b;
}

export function buildDummy(): Rig {
  const b = new GeoBuilder(), o = { bone: 0 };
  b.cyl(0.1, 0.13, 1.2, '#5b3d28', [0, 0.6, 0], undefined, o, 6); b.box(0.8, 0.12, 0.8, '#4a3029', [0, 0.05, 0], [0, 0.78, 0], o); b.cyl(0.3, 0.26, 0.75, '#d2ab5e', [0, 1.2, 0], undefined, { ...o, jitter: 0.15 }, 8); b.cyl(0.09, 0.09, 1.3, '#d2ab5e', [0, 1.42, 0], [0, 0, Math.PI / 2], { ...o, jitter: 0.15 }, 6);
  b.ball(0.22, '#dcb970', [0, 1.8, 0], undefined, { ...o, jitter: 0.15 }); for (const y of [1, 1.42]) b.ring(0.3, 0.035, '#7a4a30', [0, y, 0], [Math.PI / 2, 0, 0], o, 9); b.ring(0.15, 0.03, '#c2483f', [0, 1.22, 0.29], undefined, o); b.ball(0.05, '#c2483f', [0, 1.22, 0.3], undefined, o, 0);
  return new Rig([{ name: 'post', parent: null, at: [0, 0, 0] }], b);
}
