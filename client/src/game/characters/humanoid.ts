import * as THREE from 'three';
import { ITEMS, type Appearance, type ClassId, type NpcDef, type RaceId, type SlotId } from '@echoes/shared';
import { GeoBuilder } from '../render/GeoBuilder';
import { joints, type Paint } from '../render/models';
import { Rig, type BoneDef } from './Rig';

/** The order matches the bone numbers stored in the models. Keep in step with HUMAN in scripts/bake-models.mjs. */
const PARENTS: Record<string, string | null> = { hips: null, spine: 'hips', head: 'spine', armL: 'spine', foreL: 'armL', armR: 'spine', foreR: 'armR', legL: 'hips', shinL: 'legL', legR: 'hips', shinR: 'legR', weapon: 'foreR', shield: 'foreL', cape: 'spine', tail: 'hips' };
const skeleton = (rig: 'medium' | 'large'): BoneDef[] => joints(rig).map(({ name, at }) => ({ name, at, parent: PARENTS[name] }));
export const HUMAN_BONES = skeleton('medium'), GIANT_BONES = skeleton('large');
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
  /** A whole undead body, which brings its own head, cape and headgear. */
  undead?: 'warrior' | 'rogue' | 'golem' | 'king'; robe?: boolean; plate?: boolean; hood?: string; helm?: { color: string; accent: string; kind: 'raven' | 'open' | 'horned' | 'bone' };
  shoulders?: { color: string; accent: string; fur?: boolean }; cape?: string; mask?: string; eyes?: string; beard?: boolean; apron?: string;
  weapon: WeaponKind; weaponColor: string; weaponAccent: string; weaponGlow?: number; offhand?: { kind: 'shield' | 'tome'; color: string; accent: string };
  /** Paler fur around a Vargr's mouth. */
  muzzle?: string; bareArms?: boolean; quiver?: { color: string; accent: string }; horn?: { color: string; accent: string };
}

const bones = (l: Look) => (l.undead === 'golem' ? GIANT_BONES : HUMAN_BONES);
/** Mixes two colours. */
const blend = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;

function weapon(b: GeoBuilder, l: Look) {
  const [x, y, z] = bones(l)[B.weapon].at, o = { bone: B.weapon }, c = l.weaponColor, a = l.weaponAccent, g = l.weaponGlow ?? 0, edge: Paint[string] = g ? [c, 0.35 * g] : c;
  // Weapons point forward (+z) from the hand while the arm hangs down.
  b.push(x, y, z, 0, 1, Math.PI / 2 - 0.25);
  if (l.weapon === 'sword' && !g) b.model('sword', { c31: c }, [0, 0, 0], [0, 0, 0], 0.95, o);
  else if (l.weapon === 'sword' || l.weapon === 'greatsword') b.model('greatsword', { c31: edge, c41: a, c22: [a, 1.2] }, [0, 0, 0], [0, 0, 0], l.weapon === 'sword' ? 0.8 : 1.05, o);
  else if (l.weapon === 'staff') b.model('staff', { c42: c, c22: [a, 1.3], c21: g ? a : undefined }, [0, 0, 0], [0, 0, 0], 1.1, o);
  else if (l.weapon === 'bow') b.model('bow', { c61: c, c12: g ? [a, 0.8] : a }, [0, 0, 0], [-Math.PI / 2, 0, -Math.PI / 2], 1, o);
  else if (l.weapon === 'axe') b.model('axe', { c31: c }, [0, 0, 0], [0, Math.PI, 0], 0.95, o);
  else if (l.weapon === 'greataxe') b.model('greataxe', { c31: edge, c22: a }, [0, 0, 0], [0, 0, 0], 1.1, o);
  else if (l.weapon === 'hammer') b.model('hammer', { c61: c }, [0, 0, 0], [0, 0, 0], 0.7, o);
  else if (l.weapon === 'spear') b.model('spear', { c61: c, c03: a }, [0, 0, 0], [0, 0, 0], 0.95, o);
  b.pop();
}

const HEADS = ['head.short', 'head.long', 'head.swept', 'head.bald'];
/** Puts a character together from ready-made bodies, heads and gear, in the colours of its look. */
export function humanoidGeometry(l: Look): GeoBuilder {
  const b = new GeoBuilder(), skin = l.skin, gloves = l.gloves === 'skin' ? skin : l.gloves, o = (n: string) => ({ bone: B[n], smooth: true });
  if (l.undead) {
    b.model(`undead.${l.undead}`, { skin, armor: l.torso, torso: l.torso, cape: l.cape, hair: l.hair, eyes: [l.eyes ?? '#6fffe0', 1.6] });
    if (l.helm) b.model('helm.horned', { helm: l.helm.color, accent: l.helm.accent });
  } else {
    const vargr = l.race === 'vargr', body = l.plate ? 'body.plate' : l.robe ? 'body.robe' : l.bareArms ? 'body.bare' : l.apron ? 'body.work' : l.mask || l.quiver ? 'body.leather' : 'body.tunic';
    b.model(body, { skin, torso: l.torso, cloth: l.torso, trim: l.apron ?? l.trim, legs: l.legs, boots: l.boots, gloves, bracer: l.gloves === 'skin' ? undefined : gloves, cape: l.cape ?? l.trim, accent: l.trim });
    const [hx, hy, hz] = HUMAN_BONES[B.head].at, eyes: Paint[string] = l.eyes ? [l.eyes, 1.6] : undefined;
    if (vargr) {
      // The wolf's neck sits at (0, 1.01, 0.72) in its own model
      b.push(hx, hy + 0.06, hz - 0.1, 0, 1.18, 0.12).model('head.wolf', { skin, muzzle: l.muzzle }, [0, -1.01, -0.72]);
      for (const x of [-1, 1]) b.add(new THREE.SphereGeometry(0.024, 8, 6), l.eyes ?? '#ffc94a', [x * 0.075, 0.16, 0.41], undefined, { ...o('head'), glow: 1.6 }); b.pop();
      // Mane down the neck
      if (!l.hood && !l.helm && l.hairStyle !== 3) for (let i = 0, n = l.hairStyle === 1 ? 6 : 4; i < n; i++) b.add(new THREE.ConeGeometry(0.12 - i * 0.008, l.hairStyle === 2 ? 0.42 : 0.3, 7), l.hair, [0, hy + 0.34 - i * 0.11, -0.05 - i * 0.045], [l.hairStyle === 2 ? -0.8 - i * 0.25 : -1.2 - i * 0.3, 0, 0], o('head'));
      b.model('tail.wolf', { skin, hair: l.hair }, [0, -0.36, 0.28], [0, 0, 0], 1, { bone: B.tail });
    } else {
      const paint: Paint = { skin, hair: l.hair, eyes, hood: l.hood, mask: l.mask };
      b.model(l.hood ? (l.mask ? 'head.masked' : 'head.hooded') : l.beard ? 'head.beard' : HEADS[l.hairStyle], paint);
      if (l.race === 'upir') for (const x of [-1, 1]) { b.add(new THREE.ConeGeometry(0.055, 0.26, 7).scale(1, 1, 0.5), skin, [x * 0.33, hy + 0.32, -0.03], [-0.35, 0, -x * 0.75], o('head')); b.add(new THREE.ConeGeometry(0.013, 0.05, 5), '#ffffff', [x * 0.045, hy + 0.075, 0.275], [Math.PI, 0, 0], o('head')); }
    }
    if (vargr && l.hood) b.model('hood', { hood: l.hood }, [0, 0.03, -0.09]);
    if (l.helm) b.model(l.helm.kind === 'bone' ? 'helm.horned' : l.helm.kind === 'open' || vargr ? 'helm.open' : 'helm.knight', { helm: l.helm.color, accent: l.helm.accent, horn: l.helm.kind === 'bone' ? l.helm.color : undefined }, vargr ? [0, 0.04, -0.1] : undefined);
    if (l.helm?.kind === 'raven') for (const x of [-1, 1]) for (let i = 0; i < 4; i++) b.add(new THREE.ConeGeometry(0.05, 0.42 - i * 0.06, 6).scale(0.4, 1, 1), i % 2 ? l.helm.accent : l.helm.color, [x * 0.36, hy + 0.46 - i * 0.06, -0.1 - i * 0.06], [-0.55 - i * 0.24, 0, -x * 0.35], o('head'));
    if (l.cape) b.model('cape', { cape: l.cape });
  }
  if (l.shoulders) {
    const c = l.shoulders, [ax, ay, az] = bones(l)[B.armL].at;
    for (const [side, s] of [['L', 1], ['R', -1]] as const) {
      const h = o('arm' + side), x = s * (ax + 0.05);
      for (const [k, r] of [[0, 0.165], [1, 0.16]]) { b.add(new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, 1.7).scale(1, 0.8, 1.1), k ? c.color : c.accent, [x + s * k * 0.015, ay + k * 0.055, az], [0, 0, -s * 0.5], h); }
      if (c.fur) for (let i = 0; i < 6; i++) b.add(new THREE.ConeGeometry(0.05, 0.17, 6), i % 2 ? c.color : c.accent, [x + s * 0.06, ay + 0.04, -0.15 + i * 0.06], [(i - 2.5) * 0.25, 0, -s * 2.2], h);
    }
  }
  if (l.quiver) b.model('quiver', { main: l.quiver.color, accent: l.quiver.accent });
  if (l.horn) { const s = o('hips'), [, y] = HUMAN_BONES[B.hips].at; for (const [r0, r1, dx, dy, dz, rx, rz, col] of [[0.03, 0.055, 0.3, 0.06, 0.06, 0.5, 0.5, l.horn.color], [0.055, 0.085, 0.34, -0.07, 0.13, -0.4, 0.2, l.horn.color], [0.092, 0.092, 0.36, -0.15, 0.1, -0.4, 0.2, l.horn.accent]] as const) b.add(new THREE.CylinderGeometry(r0, r1, col === l.horn.accent ? 0.035 : 0.16, 9), col, [dx, y + dy, dz], [rx, 0, rz], s); }
  if (l.weapon !== 'none') weapon(b, l);
  if (l.offhand) {
    const [x, y, z] = bones(l)[B.shield].at, s = { bone: B.shield }, { kind, color, accent } = l.offhand;
    if (kind === 'tome') b.model('tome', { c12: color, c51: accent, c31: [accent, 0.8] }, [x + 0.06, y, z + 0.06], [0, Math.PI / 2, 0], 0.85, s);
    else if (l.undead) b.model('roundshield', { c51: color, c31: accent }, [x + 0.09, y + 0.12, z], [0, Math.PI / 2, 0], 1, s);
    else b.model('shield', { c22: color, c02: blend(color, '#ffffff', 0.35), c31: accent }, [x + 0.09, y + 0.12, z], [0, Math.PI / 2, 0], 1.05, s);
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
  skeleton: { ...base, undead: 'warrior', skin: '#e2dac0', cape: '#6a2f4a', torso: '#7a8298', trim: '#6f5a3a', eyes: '#6fffe0', helm: { color: '#6f7487', accent: '#9a7440', kind: 'horned' }, weapon: 'sword', weaponColor: '#8f97a3', weaponAccent: '#8a6236', offhand: { kind: 'shield', color: '#5b4a5e', accent: '#8d8f9c' } },
  archer: { ...base, undead: 'rogue', skin: '#d2dcc2', torso: '#59705f', trim: '#6a4a30', eyes: '#c4ff6a', cape: '#2f5a50', weapon: 'bow', weaponColor: '#7a5436', weaponAccent: '#cbb' },
  bandit: { ...base, skin: '#a98a7c', torso: '#6b2f2b', trim: '#2f2529', legs: '#3b3138', boots: '#2b2226', gloves: '#3a2a26', hood: '#7e2c28', mask: '#2a2228', eyes: '#ff5a3a', shoulders: { color: '#4a3b3d', accent: '#b3452f', fur: true }, weapon: 'axe', weaponColor: '#a8adb8', weaponAccent: '#a83' },
  guardian: { ...base, undead: 'golem', skin: '#cfd6d2', hair: '#222', torso: '#565d78', trim: '#b08a48', plate: true, legs: '#3c4156', boots: '#4a5068', gloves: '#565d78', eyes: '#4dffd2', cape: '#234a50', weapon: 'greatsword', weaponColor: '#7fe8d6', weaponAccent: '#c79a45', weaponGlow: 1 },
  king: { ...base, undead: 'king', skin: '#b9b0cc', hair: '#d8d0e8', torso: '#3d2f5c', trim: '#d8b25a', plate: true, legs: '#2f2648', boots: '#46386a', gloves: '#54447c', eyes: '#d49bff', shoulders: { color: '#54447c', accent: '#e0b85a' }, cape: '#6a1f3c', weapon: 'greatsword', weaponColor: '#c08bff', weaponAccent: '#e0b85a', weaponGlow: 1 },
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
export const buildHumanoid = (l: Look) => new Rig(bones(l), humanoidGeometry(l), 0.94);
