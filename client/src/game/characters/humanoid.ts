import * as THREE from 'three';
import { ITEMS, type Appearance, type ClassId, type NpcDef, type RaceId, type SlotId } from '@echoes/shared';
import { GeoBuilder } from '../render/GeoBuilder';
import { Rig, type BoneDef } from './Rig';

export const HUMAN_BONES: BoneDef[] = [
  { name: 'hips', parent: null, at: [0, 0.94, 0] }, { name: 'spine', parent: 'hips', at: [0, 1.06, 0] }, { name: 'head', parent: 'spine', at: [0, 1.58, 0.01] },
  { name: 'armL', parent: 'spine', at: [0.31, 1.46, 0] }, { name: 'foreL', parent: 'armL', at: [0.36, 1.17, 0] }, { name: 'armR', parent: 'spine', at: [-0.31, 1.46, 0] }, { name: 'foreR', parent: 'armR', at: [-0.36, 1.17, 0] },
  { name: 'legL', parent: 'hips', at: [0.13, 0.9, 0] }, { name: 'shinL', parent: 'legL', at: [0.14, 0.48, 0.01] }, { name: 'legR', parent: 'hips', at: [-0.13, 0.9, 0] }, { name: 'shinR', parent: 'legR', at: [-0.14, 0.48, 0.01] },
  { name: 'weapon', parent: 'foreR', at: [-0.385, 0.87, 0.04] }, { name: 'shield', parent: 'foreL', at: [0.385, 0.93, 0.04] }, { name: 'cape', parent: 'spine', at: [0, 1.48, -0.16] }, { name: 'tail', parent: 'hips', at: [0, 0.98, -0.14] },
];
const B = Object.fromEntries(HUMAN_BONES.map((d, i) => [d.name, i])) as Record<string, number>;

/** What the creation screen offers each race. A saved look stores positions in these lists. */
export const RACE_LOOKS: Record<RaceId, { skinName: string; skins: string[]; hairName: string; hairs: string[]; styles: string[] }> = {
  human: { skinName: 'Skin', skins: ['#f0c8a4', '#dca47c', '#b97b52', '#8a5636', '#5f3b28'], hairName: 'Hair colour', hairs: ['#3a2417', '#8a4a22', '#d9a94f', '#1d1b24', '#b7b9c4', '#a8352c', '#5b3f86'], styles: ['Short', 'Long', 'Swept', 'Shaved'] },
  vargr: { skinName: 'Fur', skins: ['#7d7f8c', '#5a4a40', '#a8794c', '#34333f', '#d4d2d6'], hairName: 'Mane', hairs: ['#3c3d4a', '#2c211c', '#6e4424', '#17161e', '#f0eee8', '#8a3a24', '#46607a'], styles: ['Short', 'Long', 'Swept', 'None'] },
  upir: { skinName: 'Skin', skins: ['#e6e0ea', '#c9c4d8', '#b3b9cc', '#d8c6c0', '#8f88a4'], hairName: 'Hair colour', hairs: ['#15131c', '#ece8f0', '#5a1420', '#3b2a5c', '#7a7488', '#2a4a50', '#a8803c'], styles: ['Short', 'Long', 'Swept', 'Shaved'] },
};

export type WeaponKind = 'sword' | 'staff' | 'greatsword' | 'bow' | 'axe' | 'greataxe' | 'hammer' | 'spear' | 'none';
export interface Look {
  race?: RaceId;
  skin: string; hair: string; hairStyle: number;
  torso: string; trim: string; legs: string; boots: string; gloves: string;
  build?: 'human' | 'bone' | 'giant'; robe?: boolean; plate?: boolean; hood?: string; helm?: { color: string; accent: string; kind: 'raven' | 'open' | 'horned' | 'bone' | 'crown' };
  shoulders?: { color: string; accent: string; fur?: boolean }; cape?: string; mask?: string; eyes?: string; beard?: boolean; apron?: string;
  weapon: WeaponKind; weaponColor: string; weaponAccent: string; weaponGlow?: number; offhand?: { kind: 'shield' | 'tome'; color: string; accent: string };
  /** Paler fur around a Vargr's mouth. */
  muzzle?: string; bareArms?: boolean; quiver?: { color: string; accent: string }; horn?: { color: string; accent: string };
}

function weapon(b: GeoBuilder, l: Look) {
  const [x, y, z] = HUMAN_BONES[B.weapon].at, o = { bone: B.weapon }, c = l.weaponColor, a = l.weaponAccent, g = l.weaponGlow ?? 0;
  // Weapons point forward (+z) from the hand while the arm hangs down.
  b.push(x, y, z, 0, 1, Math.PI / 2 - 0.25);
  if (l.weapon === 'sword' || l.weapon === 'greatsword') {
    const s = l.weapon === 'greatsword' ? 1.5 : 1;
    b.cyl(0.03 * s, 0.035 * s, 0.26 * s, '#3b2a22', [0, 0, 0], undefined, o, 5); b.ball(0.055 * s, a, [0, -0.16 * s, 0], undefined, o, 0);
    b.box(0.34 * s, 0.06 * s, 0.09 * s, a, [0, 0.14 * s, 0], undefined, o); for (const k of [-1, 1]) b.cone(0.05 * s, 0.12 * s, a, [k * 0.19 * s, 0.17 * s, 0], [0, 0, -k * 0.6], o, 4);
    b.taper(0.13 * s, 0.035, 0.09 * s, 0.03, 0.82 * s, c, [0, 0.57 * s, 0], undefined, { ...o, shade: 0.8 }); b.box(0.035 * s, 0.7 * s, 0.045, g ? c : '#ffffff', [0, 0.52 * s, 0], undefined, { ...o, glow: g * 1.2 }); b.add(new THREE.ConeGeometry(0.066 * s, 0.2 * s, 4).scale(1, 1, 0.3), c, [0, 1.08 * s, 0], undefined, o);
  } else if (l.weapon === 'staff') {
    b.cyl(0.028, 0.036, 1.75, c, [0, 0.12, 0], undefined, { ...o, shade: 0.8 }, 5); for (const k of [-1, 1]) { b.cyl(0.02, 0.03, 0.26, c, [k * 0.08, 1.08, 0], [0, 0, -k * 0.6], o, 4); b.cyl(0.012, 0.02, 0.22, c, [k * 0.12, 1.27, 0], [0, 0, k * 0.4], o, 4); }
    b.add(new THREE.OctahedronGeometry(0.095).scale(0.8, 1.5, 0.8), a, [0, 1.26, 0], undefined, { ...o, glow: 1.5 }); b.ring(0.05, 0.014, a, [0, 0.72, 0], [Math.PI / 2, 0, 0], { ...o, glow: 0.8 }, 6);
  } else if (l.weapon === 'bow') {
    for (const k of [-1, 1]) { b.cyl(0.018, 0.03, 0.5, c, [0, k * 0.22, 0.06], [k * 0.35, 0, 0], o, 5); b.cyl(0.01, 0.018, 0.34, c, [0, k * 0.58, 0.06], [-k * 0.55, 0, 0], o, 5); } b.cyl(0.006, 0.006, 1.4, '#e8e0cc', [0, 0, -0.06], undefined, o, 3);
  } else if (l.weapon === 'axe') {
    b.cyl(0.026, 0.032, 0.95, '#5b3d28', [0, 0.26, 0], undefined, o, 5); b.taper(0.34, 0.05, 0.12, 0.06, 0.3, c, [0.14, 0.62, 0], [0, 0, -Math.PI / 2], { ...o, shade: 1 }); b.cone(0.05, 0.18, c, [-0.1, 0.62, 0], [0, 0, Math.PI / 2], o, 4);
  } else if (l.weapon === 'greataxe') {
    b.cyl(0.03, 0.036, 1.3, '#4a3226', [0, 0.32, 0], undefined, o, 5); b.ball(0.055, a, [0, -0.34, 0], undefined, o, 0); b.box(0.12, 0.3, 0.1, a, [0, 0.8, 0], undefined, o);
    for (const k of [-1, 1]) { b.taper(0.5, 0.03, 0.18, 0.07, 0.3, c, [k * 0.2, 0.8, 0], [0, 0, k * Math.PI / 2], { ...o, shade: 1 }); if (g) b.box(0.03, 0.42, 0.045, c, [k * 0.35, 0.8, 0], undefined, { ...o, glow: g }); } b.cone(0.045, 0.2, c, [0, 1.06, 0], undefined, o, 4);
  } else if (l.weapon === 'hammer') { b.cyl(0.026, 0.03, 0.62, '#5b3d28', [0, 0.14, 0], undefined, o, 5); b.box(0.32, 0.16, 0.16, c, [0, 0.45, 0], undefined, o); }
  else if (l.weapon === 'spear') { b.cyl(0.022, 0.026, 2.1, '#6a4a30', [0, 0.25, 0], undefined, o, 5); b.add(new THREE.ConeGeometry(0.075, 0.36, 4).scale(1, 1, 0.4), c, [0, 1.46, 0], undefined, o); b.box(0.2, 0.04, 0.04, a, [0, 1.27, 0], undefined, o); }
  b.pop();
}

/** Builds the whole character out of tapered boxes, with broad shoulders, big hands and big boots. */
export function humanoidGeometry(look: Look): GeoBuilder {
  const l = look.gloves === 'skin' ? { ...look, gloves: look.skin } : look;
  const b = new GeoBuilder(), bone = l.build === 'bone', skin = l.skin, o = (n: string) => ({ bone: B[n] });
  // Hips and torso
  if (bone) {
    b.taper(0.26, 0.15, 0.34, 0.18, 0.14, skin, [0, 0.94, 0], undefined, o('hips')); b.cyl(0.045, 0.05, 0.42, skin, [0, 1.16, -0.03], undefined, o('spine'), 5);
    for (let i = 0; i < 4; i++) { b.add(new THREE.TorusGeometry(0.19 - i * 0.018, 0.024, 4, 9).scale(1, 0.72, 1), skin, [0, 1.42 - i * 0.085, 0], [Math.PI / 2, 0, 0], o('spine')); }
    b.box(0.07, 0.32, 0.03, skin, [0, 1.3, 0.14], undefined, o('spine')); b.box(0.56, 0.05, 0.07, skin, [0, 1.47, 0], undefined, o('spine'));
    b.box(0.34, 0.09, 0.24, l.trim, [0, 0.98, 0], undefined, o('hips')); for (const z of [0.12, -0.12]) b.taper(0.24, 0.02, 0.3, 0.03, 0.36, l.torso, [0, 0.78, z], [z > 0 ? -0.08 : 0.08, 0, 0], { ...o('hips'), jitter: 0.2 });
  } else {
    b.taper(0.36, 0.26, 0.4, 0.28, 0.2, l.legs, [0, 0.93, 0], undefined, o('hips')); b.box(0.44, 0.08, 0.31, l.trim, [0, 1.02, 0], undefined, o('hips')); b.box(0.1, 0.1, 0.04, '#d9b35a', [0, 1.02, 0.165], undefined, o('hips'));
    b.taper(0.4, 0.27, 0.56, 0.34, 0.46, l.torso, [0, 1.27, 0], undefined, { ...o('spine'), shade: 0.78 }); b.cyl(0.085, 0.11, 0.12, skin, [0, 1.53, 0], undefined, o('spine'), 6);
    if (l.plate) { b.taper(0.42, 0.12, 0.5, 0.14, 0.3, l.torso, [0, 1.34, 0.14], [0.05, 0, 0], { ...o('spine'), shade: 0.95 }); b.box(0.06, 0.34, 0.05, l.trim, [0, 1.3, 0.215], undefined, o('spine')); b.box(0.5, 0.05, 0.36, l.trim, [0, 1.49, 0], undefined, o('spine')); for (const x of [-0.13, 0, 0.13]) b.taper(0.13, 0.04, 0.15, 0.05, 0.24, l.torso, [x, 0.86, 0.15], [-0.12, 0, 0], o('hips')); }
    else if (!l.robe) { b.box(0.08, 0.4, 0.02, l.trim, [0.1, 1.28, 0.165], [0, 0, 0.35], o('spine')); b.taper(0.46, 0.33, 0.4, 0.3, 0.18, l.torso, [0, 0.86, 0], undefined, { ...o('hips'), shade: 0.65 }); }
    if (l.robe) { b.taper(0.62, 0.5, 0.4, 0.3, 0.74, l.torso, [0, 0.62, 0], undefined, { ...o('hips'), shade: 0.6 }); b.taper(0.16, 0.05, 0.13, 0.03, 1, l.trim, [0, 0.76, 0.215], [-0.09, 0, 0], o('hips')); b.taper(0.64, 0.52, 0.62, 0.5, 0.07, l.trim, [0, 0.28, 0], undefined, o('hips')); b.taper(0.13, 0.03, 0.16, 0.03, 0.42, l.trim, [0, 1.28, 0.165], undefined, o('spine')); }
    if (l.apron) { b.taper(0.4, 0.04, 0.34, 0.04, 0.72, l.apron, [0, 0.96, 0.18], [-0.05, 0, 0], o('hips')); }
  }
  // Limbs
  const vargr = l.race === 'vargr', sleeve = l.bareArms ? skin : l.robe || l.plate ? l.torso : bone ? skin : l.torso;
  for (const [side, s] of [['L', 1], ['R', -1]] as const) {
    const w = bone ? 0.42 : 1, x = s * 0.33;
    b.taper(0.15 * w, 0.16 * w, 0.19 * w, 0.2 * w, 0.32, sleeve, [x, 1.32, 0], [0, 0, s * 0.12], { bone: B['arm' + side] });
    b.taper((l.robe ? 0.22 : 0.15) * w, (l.robe ? 0.24 : 0.16) * w, 0.14 * w, 0.15 * w, 0.27, l.robe ? l.torso : bone ? skin : l.gloves, [s * 0.375, 1.05, 0.01], [0, 0, s * 0.05], { bone: B['fore' + side] });
    if (!bone && !l.robe) b.box(0.19, 0.07, 0.2, l.trim, [s * 0.37, 1.13, 0], undefined, { bone: B['fore' + side] });
    b.box(0.13 * (bone ? 0.75 : 1), 0.15, 0.15 * (bone ? 0.75 : 1), bone ? skin : l.gloves, [s * 0.385, 0.87, 0.03], undefined, { bone: B['fore' + side] });
    b.taper(0.16 * w, 0.17 * w, 0.2 * w, 0.22 * w, 0.44, bone ? skin : l.legs, [s * 0.135, 0.7, 0], undefined, { bone: B['leg' + side] });
    b.taper(0.17 * w, 0.19 * w, 0.17 * w, 0.18 * w, 0.4, bone ? skin : l.boots, [s * 0.14, 0.29, 0], undefined, { bone: B['shin' + side] }); if (!bone) b.box(0.21, 0.08, 0.23, l.trim, [s * 0.14, 0.47, 0.01], undefined, { bone: B['shin' + side] });
    b.taper(0.19 * (bone ? 0.7 : 1), 0.34, 0.15 * (bone ? 0.7 : 1), 0.22, 0.13, bone ? skin : l.boots, [s * 0.14, 0.065, 0.06], undefined, { bone: B['shin' + side] });
    if (vargr) { for (const k of [-0.045, 0.045]) { b.cone(0.022, 0.09, '#2a2420', [s * 0.385 + k, 0.77, 0.06], [Math.PI, 0, 0], { bone: B['fore' + side] }, 3); b.cone(0.026, 0.1, '#2a2420', [s * 0.14 + k, 0.04, 0.24], [Math.PI / 2, 0, 0], { bone: B['shin' + side] }, 3); } b.cone(0.09, 0.24, l.hair, [s * 0.38, 1.12, -0.09], [-2.5, 0, 0], { bone: B['fore' + side] }, 4); }
    if (l.shoulders) { const c = l.shoulders; b.add(new THREE.IcosahedronGeometry(0.2, 1).scale(1.05, 0.72, 1.1), c.color, [s * 0.37, 1.5, 0], [0, 0, -s * 0.35], { bone: B['arm' + side], jitter: c.fur ? 0.25 : 0.06 }); b.add(new THREE.TorusGeometry(0.17, 0.026, 4, 10), c.accent, [s * 0.4, 1.45, 0], [Math.PI / 2, 0, -s * 0.35], { bone: B['arm' + side] }); if (c.fur) for (let i = 0; i < 5; i++) b.cone(0.06, 0.2, i % 2 ? c.color : c.accent, [s * (0.42 + i * 0.012), 1.42, -0.14 + i * 0.07], [0, 0, s * 2.6], { bone: B['arm' + side] }, 4); else b.cone(0.06, 0.2, c.accent, [s * 0.42, 1.66, 0], [0, 0, -s * 0.5], { bone: B['arm' + side] }, 4); }
  }
  // Head
  const h = o('head');
  b.push(0, 1.58, 0.01);
  if (bone) { b.ball(0.17, skin, [0, 0.17, -0.01], [0.95, 1, 1.08], h); b.taper(0.15, 0.13, 0.19, 0.15, 0.12, skin, [0, 0.04, 0.07], undefined, h); for (const x of [-0.065, 0.065]) { b.box(0.075, 0.07, 0.03, '#14101a', [x, 0.16, 0.152], undefined, h); b.ball(0.024, l.eyes ?? '#6fffe0', [x, 0.16, 0.168], undefined, { ...h, glow: 2.2 }, 0); } b.box(0.12, 0.012, 0.02, '#14101a', [0, 0.045, 0.142], undefined, h); }
  else if (vargr) {
    // Wolf's head: a broad skull, a long muzzle and tall ears
    b.taper(0.25, 0.25, 0.29, 0.27, 0.27, skin, [0, 0.16, -0.01], undefined, { ...h, shade: 0.8 }); b.taper(0.15, 0.24, 0.13, 0.24, 0.12, l.muzzle ?? skin, [0, 0.1, 0.22], [0.08, 0, 0], h); b.box(0.07, 0.055, 0.05, '#17131a', [0, 0.145, 0.34], undefined, h); b.taper(0.1, 0.2, 0.11, 0.2, 0.045, l.hair, [0, 0.02, 0.19], [0.14, 0, 0], h);
    for (const x of [-1, 1]) { b.box(0.05, 0.032, 0.03, l.eyes ?? '#ffc94a', [x * 0.075, 0.2, 0.128], [0, 0, x * 0.28], { ...h, glow: 1.6 }); b.box(0.08, 0.024, 0.04, l.hair, [x * 0.075, 0.236, 0.128], [0, 0, x * 0.28], h); b.cone(0.075, 0.24, skin, [x * 0.115, 0.4, -0.03], [-0.12, 0, -x * 0.2], h, 4); b.cone(0.04, 0.15, l.hair, [x * 0.113, 0.38, 0.0], [-0.12, 0, -x * 0.2], h, 3); b.cone(0.014, 0.055, '#f4ecd8', [x * 0.045, 0.035, 0.31], [Math.PI, 0, 0], h, 3); b.cone(0.1, 0.27, l.hair, [x * 0.15, 0.02, -0.02], [2.7, 0, x * 0.35], h, 4); }
    if (!l.hood && !l.helm && l.hairStyle !== 3) {
      const c = l.hair, long = l.hairStyle === 1; for (let i = 0; i < 4; i++) b.cone(0.1, l.hairStyle === 2 ? 0.34 : 0.25, c, [0, 0.34 - i * 0.09, -0.06 - i * 0.045], [l.hairStyle === 2 ? -0.7 - i * 0.3 : -1.1 - i * 0.35, 0, 0], h, 4);
      if (long) for (const x of [-0.09, 0.09]) b.taper(0.1, 0.06, 0.16, 0.12, 0.42, c, [x, -0.02, -0.17], [0.1, 0, 0], h);
    }
  } else {
    b.taper(0.2, 0.21, 0.27, 0.26, 0.28, skin, [0, 0.15, 0], undefined, { ...h, shade: 0.86 }); b.box(0.05, 0.075, 0.05, skin, [0, 0.13, 0.145], undefined, h);
    for (const x of [-0.065, 0.065]) { b.box(0.052, 0.034, 0.02, l.eyes ?? '#fbf6ea', [x, 0.175, 0.128], undefined, { ...h, glow: l.eyes ? 2 : 0, shade: 1 }); if (!l.eyes) b.box(0.024, 0.034, 0.02, '#233047', [x, 0.175, 0.133], undefined, h); b.box(0.075, 0.018, 0.03, l.hair, [x, 0.215, 0.13], [0, 0, x > 0 ? 0.12 : -0.12], h); if (l.race === 'upir') { b.cone(0.05, 0.22, skin, [x * 2.45, 0.21, -0.03], [-0.35, 0, x > 0 ? -0.65 : 0.65], h, 4); b.cone(0.011, 0.045, '#ffffff', [x * 0.42, 0.045, 0.13], [Math.PI, 0, 0], h, 3); } else b.box(0.04, 0.07, 0.05, skin, [x * 2.15, 0.15, 0], undefined, h); }
    b.box(0.08, 0.015, 0.02, '#8a4a3c', [0, 0.07, 0.122], undefined, h);
    if (l.mask) b.taper(0.235, 0.24, 0.27, 0.27, 0.13, l.mask, [0, 0.07, 0.01], undefined, h);
    if (l.beard) { b.taper(0.1, 0.06, 0.23, 0.13, 0.26, l.hair, [0, -0.01, 0.1], [0.1, 0, 0], h); }
    if (!l.hood && !l.helm) {
      const c = l.hair; if (l.hairStyle !== 3) b.add(new THREE.IcosahedronGeometry(0.175, 1).scale(0.94, 0.72, 1), c, [0, 0.27, -0.025], undefined, h);
      if (l.hairStyle === 0) { b.box(0.27, 0.13, 0.08, c, [0, 0.2, -0.125], undefined, h); for (const x of [-0.08, 0, 0.08]) b.cone(0.05, 0.12, c, [x, 0.32, 0.12], [1.3, 0, x * 3], h, 4); }
      if (l.hairStyle === 1) { b.taper(0.24, 0.07, 0.29, 0.1, 0.44, c, [0, 0.08, -0.14], [0.06, 0, 0], h); for (const x of [-1, 1]) b.taper(0.05, 0.1, 0.06, 0.15, 0.3, c, [x * 0.145, 0.13, -0.03], undefined, h); }
      if (l.hairStyle === 2) { for (let i = 0; i < 4; i++) b.cone(0.075, 0.26, c, [-0.06 + i * 0.045, 0.34, 0.06 - i * 0.07], [-0.9, 0.4, 0.2], h, 4); b.box(0.27, 0.12, 0.09, c, [0, 0.2, -0.12], undefined, h); }
    }
  }
  if (!bone && l.hood) { b.add(new THREE.ConeGeometry(0.25, 0.44, 7, 1, true), l.hood, [0, 0.33, -0.05], [-0.28, 0, 0], h); b.taper(0.31, 0.12, 0.33, 0.14, 0.34, l.hood, [0, 0.12, -0.13], undefined, h); for (const x of [-1, 1]) b.taper(0.05, 0.26, 0.04, 0.22, 0.32, l.hood, [x * 0.158, 0.15, -0.01], [0, 0, x * 0.04], h); b.taper(0.44, 0.36, 0.3, 0.28, 0.12, l.hood, [0, -0.06, -0.01], undefined, h); }
  if (l.helm) {
    const { color: c, accent: a, kind } = l.helm; b.taper(0.33, 0.35, 0.25, 0.27, 0.22, c, [0, 0.28, -0.01], undefined, h); b.taper(0.33, 0.1, 0.33, 0.1, 0.24, c, [0, 0.13, -0.14], undefined, h); for (const x of [-1, 1]) b.taper(0.04, 0.24, 0.05, 0.28, 0.24, c, [x * 0.155, 0.12, 0], undefined, h); b.box(0.05, 0.22, 0.05, a, [0, 0.22, 0.17], undefined, h); b.box(0.35, 0.045, 0.37, a, [0, 0.21, -0.01], undefined, h);
    if (kind === 'raven') for (const x of [-1, 1]) for (let i = 0; i < 4; i++) b.taper(0.03, 0.09, 0.015, 0.03, 0.34 - i * 0.05, i % 2 ? a : c, [x * 0.19, 0.36 - i * 0.045, -0.05 - i * 0.06], [-0.55 - i * 0.24, 0, -x * 0.35], h);
    if (kind === 'bone') { for (const x of [-1, 1]) for (let i = 0; i < 3; i++) b.cyl(0.03 - i * 0.008, 0.042 - i * 0.008, 0.15, c, [x * (0.19 + i * 0.05), 0.3 + i * 0.1, 0.04 + i * 0.03], [0.25, 0, -x * (0.9 - i * 0.4)], h, 4); }
    if (kind === 'crown') { b.cyl(0.21, 0.19, 0.09, a, [0, 0.38, -0.01], undefined, h, 9); for (let i = 0; i < 9; i++) { const t = (i / 9) * Math.PI * 2; b.cone(0.034, i % 3 ? 0.2 : 0.34, i % 3 ? a : '#c8a8ff', [Math.sin(t) * 0.2, i % 3 ? 0.5 : 0.57, Math.cos(t) * 0.2 - 0.01], [Math.cos(t) * 0.22, 0, -Math.sin(t) * 0.22], i % 3 ? h : { ...h, glow: 1.1 }, 4); } }
    if (kind === 'horned') { for (const x of [-1, 1]) for (let i = 0; i < 4; i++) b.cyl(0.05 - i * 0.012, 0.064 - i * 0.012, 0.2, '#d8cfb8', [x * (0.2 + i * 0.1 - i * i * 0.012), 0.33 + i * 0.11, 0], [0, 0, -x * (1.05 - i * 0.33)], h, 5); for (let i = 0; i < 5; i++) b.cone(0.028, 0.14, a, [-0.12 + i * 0.06, 0.44, 0.06], undefined, h, 4); }
  }
  b.pop();
  if (l.cape) { if (vargr) b.taper(0.62, 0.05, 0.46, 0.06, 0.62, l.cape, [0, 1.2, -0.2], [0.05, 0, 0], { ...o('cape'), shade: 0.5 }); else b.taper(0.66, 0.05, 0.44, 0.06, 1.06, l.cape, [0, 0.98, -0.2], [0.05, 0, 0], { ...o('cape'), shade: 0.5 }); }
  if (vargr) { const t = o('tail'); b.taper(0.2, 0.18, 0.1, 0.1, 0.42, skin, [0, 0.8, -0.28], [0.6, 0, 0], t); b.taper(0.07, 0.07, 0.19, 0.17, 0.3, l.hair, [0, 0.5, -0.46], [0.5, 0, 0], t); }
  if (l.race === 'upir') for (const x of [-1, 1]) b.taper(0.2, 0.035, 0.27, 0.035, 0.27, l.trim, [x * 0.13, 1.63, -0.11], [-0.22, -x * 0.5, 0], o('spine'));
  if (l.quiver) { const q = l.quiver, s = o('spine'); b.push(0.1, 1.3, -0.28, 0, 1, 0, -0.45); b.cyl(0.09, 0.07, 0.5, q.color, [0, 0, 0], undefined, s, 6); b.cyl(0.1, 0.1, 0.05, q.accent, [0, 0.22, 0], undefined, s, 6); for (const [x, z] of [[-0.035, 0.02], [0.035, 0.03], [0, -0.04]]) { b.cyl(0.008, 0.008, 0.2, '#d8c9a0', [x, 0.32, z], undefined, s, 3); b.box(0.05, 0.11, 0.012, q.accent, [x, 0.39, z], undefined, s); } b.pop(); }
  if (l.horn) { const s = o('hips'); b.cyl(0.03, 0.055, 0.16, l.horn.color, [0.27, 0.92, 0.06], [0.5, 0, 0.5], s, 5); b.cyl(0.055, 0.085, 0.16, l.horn.color, [0.31, 0.79, 0.13], [-0.4, 0, 0.2], s, 6); b.cyl(0.092, 0.092, 0.035, l.horn.accent, [0.33, 0.71, 0.1], [-0.4, 0, 0.2], s, 6); }
  if (l.build === 'giant') { b.add(new THREE.OctahedronGeometry(0.1), l.eyes ?? '#4dffd2', [0, 1.34, 0.23], undefined, { ...o('spine'), glow: 2.4 }); for (const [x, y] of [[-0.12, 1.22], [0.13, 1.2], [0, 1.13]]) b.box(0.03, 0.12, 0.03, l.eyes ?? '#4dffd2', [x, y, 0.2], [0, 0, x * 5], { ...o('spine'), glow: 1.8 }); }
  if (l.weapon !== 'none') weapon(b, l);
  if (l.offhand) {
    const [x, y, z] = HUMAN_BONES[B.shield].at, s = o('shield'), { kind, color, accent } = l.offhand;
    if (kind === 'shield') { b.push(x + 0.13, y + 0.08, z, Math.PI / 2); const sh = new THREE.Shape(); sh.moveTo(-0.3, 0.32); sh.quadraticCurveTo(0, 0.44, 0.3, 0.32); sh.quadraticCurveTo(0.34, -0.12, 0, -0.5); sh.quadraticCurveTo(-0.34, -0.12, -0.3, 0.32); b.add(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false, curveSegments: 5 }).scale(1.12, 1.12, 1), accent, [0, 0, -0.02], undefined, s); b.add(new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false, curveSegments: 5 }), color, [0, 0, 0.0], undefined, s); b.ball(0.09, accent, [0, 0.02, 0.07], [1, 1, 0.6], s); for (let i = 0; i < 8; i++) b.box(0.03, 0.12, 0.02, accent, [Math.sin(i * 0.785) * 0.17, 0.02 + Math.cos(i * 0.785) * 0.17, 0.065], [0, 0, -i * 0.785], s); b.pop(); }
    else { b.box(0.1, 0.3, 0.24, color, [x + 0.07, y, z + 0.02], undefined, s); b.box(0.07, 0.27, 0.22, '#efe4c6', [x + 0.07, y, z + 0.035], undefined, s); b.add(new THREE.OctahedronGeometry(0.05), accent, [x + 0.13, y, z], undefined, { ...s, glow: 1.4 }); }
  }
  return b;
}

const item = (e: Partial<Record<SlotId, string>>, s: SlotId) => (e[s] ? ITEMS[e[s]!] : undefined);
type Outfit = Pick<Look, 'torso' | 'trim' | 'cape' | 'shoulders' | 'robe' | 'bareArms'>;
const OUTFITS: Record<ClassId, Outfit> = {
  templar: { torso: '#46628f', trim: '#c9a24d', cape: '#8a2f3c', shoulders: { color: '#8d97a8', accent: '#c9a24d' } },
  arcanist: { torso: '#4a3a7a', trim: '#b48ae0', cape: '#2f2a5c', robe: true },
  ranger: { torso: '#4a6a45', trim: '#b98b4a', cape: '#2f5140' },
  reaver: { torso: '#7a3530', trim: '#3a2a2c', shoulders: { color: '#5d5460', accent: '#b9b2a8', fur: true }, bareArms: true },
};
const WEAPONS: Partial<Record<string, WeaponKind>> = { sword: 'sword', staff: 'staff', bow: 'bow', axe: 'greataxe' };
/** Turns race, class, appearance and worn equipment into a visible outfit. */
export function playerLook(cls: ClassId, a: Appearance, e: Partial<Record<SlotId, string>>, race: RaceId = 'human'): Look {
  const w = OUTFITS[cls], r = RACE_LOOKS[race], chest = item(e, 'chest'), main = item(e, 'mainhand'), off = item(e, 'offhand'), head = item(e, 'head'), sh = item(e, 'shoulders'), colors = off && { color: off.color, accent: off.accent }, skin = r.skins[a.skin % r.skins.length];
  return {
    race, skin, hair: r.hairs[a.hair % r.hairs.length], hairStyle: a.hairStyle % 4, eyes: race === 'upir' ? '#d81224' : undefined, muzzle: race === 'vargr' ? `#${new THREE.Color(skin).lerp(new THREE.Color('#efe9e2'), 0.4).getHexString()}` : undefined,
    torso: chest?.color ?? w.torso, trim: chest?.accent ?? w.trim, robe: w.robe && chest?.icon !== 'chest', plate: chest?.id === 'iron_chestplate' || chest?.id === 'sunforged_plate', bareArms: w.bareArms && !chest,
    legs: item(e, 'legs')?.color ?? '#4a4038', boots: item(e, 'feet')?.color ?? (race === 'vargr' ? skin : '#46362c'), gloves: item(e, 'hands')?.color ?? 'skin',
    shoulders: sh ? { color: sh.color, accent: sh.accent, fur: true } : w.shoulders,
    hood: head?.icon === 'hood' ? head.color : undefined, helm: head?.icon === 'helm' ? { color: head.color, accent: head.accent, kind: head.id === 'bonebrow_helm' ? 'bone' : 'raven' } : undefined, cape: w.cape,
    weapon: (main && WEAPONS[main.icon]) ?? 'none', weaponColor: main?.color ?? '#fff', weaponAccent: main?.accent ?? '#fff', weaponGlow: main && (main.rarity === 'rare' || main.rarity === 'epic') ? 1 : 0,
    offhand: colors && (off!.icon === 'tome' || off!.icon === 'shield') ? { kind: off!.icon as 'tome' | 'shield', ...colors } : undefined,
    quiver: off?.icon === 'quiver' ? colors : cls === 'ranger' ? { color: '#6a4a30', accent: '#d8c9a0' } : undefined, horn: off?.icon === 'horn' ? colors : undefined,
  };
}

const base: Look = { skin: '#d9a07a', hair: '#2a1d18', hairStyle: 0, torso: '#555', trim: '#999', legs: '#4a4038', boots: '#3a2d26', gloves: '#5b4030', weapon: 'none', weaponColor: '#aab', weaponAccent: '#a83' };
export const ENEMY_LOOKS: Record<'skeleton' | 'archer' | 'bandit' | 'guardian' | 'king', Look> = {
  skeleton: { ...base, build: 'bone', skin: '#d6cdb2', torso: '#5d3a4c', trim: '#6f5a3a', eyes: '#6fffe0', helm: { color: '#6f7487', accent: '#9a7440', kind: 'open' }, shoulders: { color: '#6f7487', accent: '#9a7440' }, weapon: 'sword', weaponColor: '#8f97a3', weaponAccent: '#8a6236', offhand: { kind: 'shield', color: '#5b4a5e', accent: '#8d8f9c' } },
  archer: { ...base, build: 'bone', skin: '#c3cdb4', torso: '#2f5148', trim: '#6a4a30', eyes: '#c4ff6a', hood: undefined, cape: '#2c4a44', shoulders: { color: '#3b5a4c', accent: '#80653c' }, weapon: 'bow', weaponColor: '#7a5436', weaponAccent: '#cbb' },
  bandit: { ...base, skin: '#a98a7c', torso: '#6b2f2b', trim: '#2f2529', legs: '#3b3138', boots: '#2b2226', gloves: '#3a2a26', hood: '#7e2c28', mask: '#2a2228', eyes: '#ff5a3a', shoulders: { color: '#4a3b3d', accent: '#b3452f', fur: true }, weapon: 'axe', weaponColor: '#a8adb8', weaponAccent: '#a83' },
  guardian: { ...base, build: 'giant', skin: '#4b5166', hair: '#222', torso: '#565d78', trim: '#b08a48', plate: true, legs: '#3c4156', boots: '#4a5068', gloves: '#565d78', eyes: '#4dffd2', mask: '#2a2c3c', helm: { color: '#4c526b', accent: '#c79a45', kind: 'horned' }, shoulders: { color: '#565d78', accent: '#c79a45' }, cape: '#234a50', weapon: 'greatsword', weaponColor: '#7fe8d6', weaponAccent: '#c79a45', weaponGlow: 1 },
  king: { ...base, build: 'giant', skin: '#8f86a8', hair: '#d8d0e8', torso: '#3d2f5c', trim: '#d8b25a', plate: true, legs: '#2f2648', boots: '#46386a', gloves: '#54447c', eyes: '#d49bff', beard: true, helm: { color: '#54447c', accent: '#e0b85a', kind: 'crown' }, shoulders: { color: '#54447c', accent: '#e0b85a' }, cape: '#6a1f3c', weapon: 'greatsword', weaponColor: '#c08bff', weaponAccent: '#e0b85a', weaponGlow: 1 },
};
export function npcLook(n: NpcDef): Look {
  const { look: k } = n, robe = k.kind === 'elder' || k.kind === 'sister' || n.id === 'anwen' || n.id === 'dobrava';
  return {
    ...base, skin: k.skin, hair: k.hair, hairStyle: k.kind === 'smith' ? 3 : robe ? 1 : 0, torso: k.robe, trim: k.trim, robe, gloves: 'skin',
    beard: k.kind === 'smith' || n.id === 'milo', apron: k.kind === 'smith' ? '#6a4530' : k.kind === 'keeper' ? '#efe3c8' : undefined, hood: k.kind === 'sister' ? '#4f6fb8' : undefined, plate: k.kind === 'guard',
    helm: k.kind === 'guard' ? { color: '#9aa3b2', accent: '#c9a24d', kind: 'open' } : undefined, shoulders: k.kind === 'guard' ? { color: '#9aa3b2', accent: '#c9a24d' } : k.kind === 'elder' ? { color: '#d9b35a', accent: '#8a5fa0' } : undefined, cape: k.kind === 'elder' ? '#3c2150' : k.kind === 'guard' ? '#2b4766' : undefined,
    weapon: k.staff ? 'staff' : k.kind === 'smith' ? 'hammer' : k.kind === 'guard' ? 'spear' : 'none', weaponColor: k.staff ? '#6a4a34' : '#9aa3b2', weaponAccent: k.staff ? '#ffcf6a' : '#c9a24d',
  };
}
export const buildHumanoid = (l: Look) => new Rig(HUMAN_BONES, humanoidGeometry(l));
