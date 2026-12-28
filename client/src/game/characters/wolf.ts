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

export function buildDummy(): Rig {
  const b = new GeoBuilder(), o = { bone: 0 };
  b.cyl(0.1, 0.13, 1.2, '#5b3d28', [0, 0.6, 0], undefined, o, 6); b.box(0.8, 0.12, 0.8, '#4a3029', [0, 0.05, 0], [0, 0.78, 0], o); b.cyl(0.3, 0.26, 0.75, '#d2ab5e', [0, 1.2, 0], undefined, { ...o, jitter: 0.15 }, 8); b.cyl(0.09, 0.09, 1.3, '#d2ab5e', [0, 1.42, 0], [0, 0, Math.PI / 2], { ...o, jitter: 0.15 }, 6);
  b.ball(0.22, '#dcb970', [0, 1.8, 0], undefined, { ...o, jitter: 0.15 }); for (const y of [1, 1.42]) b.ring(0.3, 0.035, '#7a4a30', [0, y, 0], [Math.PI / 2, 0, 0], o, 9); b.ring(0.15, 0.03, '#c2483f', [0, 1.22, 0.29], undefined, o); b.ball(0.05, '#c2483f', [0, 1.22, 0.3], undefined, o, 0);
  return new Rig([{ name: 'post', parent: null, at: [0, 0, 0] }], b);
}
