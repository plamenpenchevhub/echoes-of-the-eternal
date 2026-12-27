import { GeoBuilder } from '../render/GeoBuilder';
import { Rig, type BoneDef } from './Rig';

export const WOLF_BONES: BoneDef[] = [
  { name: 'body', parent: null, at: [0, 0.78, 0] }, { name: 'neck', parent: 'body', at: [0, 0.95, 0.5] }, { name: 'head', parent: 'neck', at: [0, 1.18, 0.78] }, { name: 'jaw', parent: 'head', at: [0, 1.12, 0.86] }, { name: 'tail', parent: 'body', at: [0, 0.92, -0.62] },
  { name: 'fl', parent: 'body', at: [0.19, 0.78, 0.4] }, { name: 'fr', parent: 'body', at: [-0.19, 0.78, 0.4] }, { name: 'bl', parent: 'body', at: [0.18, 0.78, -0.45] }, { name: 'br', parent: 'body', at: [-0.18, 0.78, -0.45] },
  { name: 'fl2', parent: 'fl', at: [0.19, 0.4, 0.42] }, { name: 'fr2', parent: 'fr', at: [-0.19, 0.4, 0.42] }, { name: 'bl2', parent: 'bl', at: [0.18, 0.4, -0.52] }, { name: 'br2', parent: 'br', at: [-0.18, 0.4, -0.52] },
];
const I = Object.fromEntries(WOLF_BONES.map((d, i) => [d.name, i]));

export function buildWolf(): Rig {
  const b = new GeoBuilder(), fur = '#7b8094', dark = '#4c5068', pale = '#b4b5c2', o = (n: string) => ({ bone: I[n], shade: 0.6 });
  b.taper(0.4, 0.62, 0.52, 0.6, 0.52, fur, [0, 0.86, 0.32], undefined, o('body')); b.taper(0.3, 0.75, 0.38, 0.72, 0.42, fur, [0, 0.84, -0.3], undefined, o('body'));
  // Hackles along the spine
  for (let i = 0; i < 7; i++) b.cone(0.11, 0.34, dark, [0, 1.15 - i * 0.018, 0.5 - i * 0.17], [-0.95, 0, 0], o('body'), 4);
  b.taper(0.3, 0.34, 0.36, 0.44, 0.44, fur, [0, 1.06, 0.6], [0.85, 0, 0], o('neck')); for (const x of [-1, 1]) b.cone(0.12, 0.36, pale, [x * 0.16, 0.92, 0.62], [2.4, 0, x * 0.2], o('neck'), 4);
  b.taper(0.28, 0.3, 0.24, 0.24, 0.25, fur, [0, 1.24, 0.86], undefined, o('head')); b.taper(0.15, 0.34, 0.12, 0.3, 0.13, pale, [0, 1.19, 1.12], undefined, o('head')); b.box(0.08, 0.06, 0.05, '#15131c', [0, 1.24, 1.29], undefined, o('head'));
  for (const x of [-1, 1]) { b.cone(0.075, 0.25, dark, [x * 0.1, 1.46, 0.79], [-0.2, 0, -x * 0.18], o('head'), 4); b.box(0.05, 0.032, 0.03, '#9dff7a', [x * 0.095, 1.28, 0.995], [0, 0, x * 0.3], { bone: I.head, glow: 2 }); b.cone(0.016, 0.07, '#f2ead6', [x * 0.045, 1.1, 1.24], [Math.PI, 0, 0], o('head'), 3); }
  b.taper(0.1, 0.27, 0.12, 0.28, 0.06, dark, [0, 1.09, 1.08], undefined, o('jaw'));
  b.taper(0.09, 0.09, 0.2, 0.2, 0.62, fur, [0, 0.74, -0.84], [0.75, 0, 0], o('tail')); b.cone(0.1, 0.26, dark, [0, 0.46, -1.08], [2.5 + Math.PI / 2, 0, 0], o('tail'), 5);
  for (const [n, x, z] of [['fl', 0.19, 0.4], ['fr', -0.19, 0.4], ['bl', 0.18, -0.45], ['br', -0.18, -0.45]] as const) {
    const back = n[0] === 'b'; b.taper(0.12, 0.14, 0.2, back ? 0.34 : 0.24, 0.44, fur, [x, 0.6, z], [back ? 0.12 : -0.04, 0, 0], o(n)); b.taper(0.09, 0.09, 0.12, 0.13, 0.38, dark, [x, 0.22, z + (back ? -0.05 : 0.02)], undefined, o(n + '2')); b.box(0.13, 0.07, 0.2, dark, [x, 0.04, z + (back ? -0.01 : 0.06)], undefined, o(n + '2'));
  }
  return new Rig(WOLF_BONES, b);
}

export function buildDummy(): Rig {
  const b = new GeoBuilder(), o = { bone: 0 };
  b.cyl(0.1, 0.13, 1.2, '#5b3d28', [0, 0.6, 0], undefined, o, 6); b.box(0.8, 0.12, 0.8, '#4a3029', [0, 0.05, 0], [0, 0.78, 0], o); b.cyl(0.3, 0.26, 0.75, '#d2ab5e', [0, 1.2, 0], undefined, { ...o, jitter: 0.15 }, 8); b.cyl(0.09, 0.09, 1.3, '#d2ab5e', [0, 1.42, 0], [0, 0, Math.PI / 2], { ...o, jitter: 0.15 }, 6);
  b.ball(0.22, '#dcb970', [0, 1.8, 0], undefined, { ...o, jitter: 0.15 }); for (const y of [1, 1.42]) b.ring(0.3, 0.035, '#7a4a30', [0, y, 0], [Math.PI / 2, 0, 0], o, 9); b.ring(0.15, 0.03, '#c2483f', [0, 1.22, 0.29], undefined, o); b.ball(0.05, '#c2483f', [0, 1.22, 0.3], undefined, o, 0);
  return new Rig([{ name: 'post', parent: null, at: [0, 0, 0] }], b);
}
