import * as THREE from 'three';
import { LOCALS, type LocalId, ITEMS, type Appearance, type ClassId, type NpcDef, type RaceId, type SlotId } from '@echoes/shared';
import { GeoBuilder } from '../render/GeoBuilder';
import { beastPainting, heroPainting, joints, reshape, type Paint } from '../render/models';
import { heroic } from './heroic';
import { WOLF_EYE, wolfHead } from './wolfHead';
import { type Body, type BoneDef, type Grip, Rig } from './Rig';

/** The order matches the bone numbers stored in the models. Keep in step with BONES in scripts/bake-heroes.mjs. */
const PARENTS: Record<string, string | null> = { hips: null, spine: 'hips', head: 'spine', armL: 'spine', foreL: 'armL', armR: 'spine', foreR: 'armR', legL: 'hips', shinL: 'legL', legR: 'hips', shinR: 'legR', weapon: 'handR', shield: 'handL', cape: 'spine', tail: 'hips', handL: 'foreL', handR: 'foreR', footL: 'shinL', footR: 'shinR' };
/** The stored bodies have no wrists or ankles, so those joints are added at the end. */
const skeleton = (rig: 'man' | 'woman'): BoneDef[] => {
  const own = joints(rig), at = Object.fromEntries(own.map((j) => [j.name, j.at])), add = (['L', 'R'] as const).map((s) => { const f = at['fore' + s], g = at[s === 'L' ? 'shield' : 'weapon']; return { name: 'hand' + s, at: f.map((v, i) => v + (g[i] - v) * 0.72) as [number, number, number] }; });
  for (const s of ['L', 'R']) add.push({ name: 'foot' + s, at: [at['shin' + s][0], 0.1, at['shin' + s][2] - 0.01] }); return [...own, ...add].map(({ name, at: p }) => ({ name, at: p, parent: PARENTS[name] }));
};
const MAN = skeleton('man'), WOMAN = skeleton('woman');
const B = Object.fromEntries(MAN.map((d, i) => [d.name, i])) as Record<string, number>;

/** What the creation screen offers each race. A saved look stores positions in these lists. */
export const RACE_LOOKS: Record<RaceId, { skinName: string; skins: string[]; hairName: string; hairs: string[]; styles: string[]; womensStyles: string[] }> = {
  human: { skinName: 'Skin', skins: ['#f0c8a4', '#dca47c', '#b97b52', '#8a5636', '#5f3b28'], hairName: 'Hair colour', hairs: ['#3a2417', '#8a4a22', '#d9a94f', '#1d1b24', '#b7b9c4', '#a8352c', '#5b3f86'], styles: ['Short', 'Long', 'Swept', 'Bald', 'Short, beard', 'Long, beard', 'Swept, beard', 'Bald, beard'], womensStyles: ['Bob', 'Long', 'Bun', 'Shaved', 'Braids'] },
  vargr: { skinName: 'Fur', skins: ['#7d7f8c', '#5a4a40', '#a8794c', '#34333f', '#d4d2d6'], hairName: 'Mane', hairs: ['#3c3d4a', '#2c211c', '#6e4424', '#17161e', '#f0eee8', '#8a3a24', '#46607a'], styles: ['Short', 'Long', 'Swept', 'None'], womensStyles: ['Short', 'Long', 'Swept', 'None', 'Braids'] },
  elf: { skinName: 'Skin', skins: ['#f3dcc4', '#e2c3a2', '#c79a78', '#cfd2dc', '#8f6a56'], hairName: 'Hair colour', hairs: ['#efe6c8', '#c9ccd6', '#d9a24a', '#5a2f1c', '#1f2430', '#6f8f6a', '#8a3f5a'], styles: ['Short', 'Long', 'Swept', 'Shaved'], womensStyles: ['Bob', 'Long', 'Bun', 'Shaved', 'Braids'] },
  nephilim: { skinName: 'Skin', skins: ['#f6e2cc', '#e0b890', '#b98a5e', '#8a6046', '#d8d6ea'], hairName: 'Hair colour', hairs: ['#f6f0dc', '#e8c46a', '#b9c6e8', '#4a3426', '#22222c', '#c8794a', '#d8b0c8'], styles: ['Short', 'Long', 'Swept', 'Bald', 'Short, beard', 'Long, beard', 'Swept, beard', 'Bald, beard'], womensStyles: ['Bob', 'Long', 'Bun', 'Shaved', 'Braids'] },
  ashborn: { skinName: 'Skin', skins: ['#a8483a', '#7a3a44', '#5a5262', '#c47a5a', '#3f3a48'], hairName: 'Hair colour', hairs: ['#1a1418', '#ece4dc', '#c8421f', '#5a4a52', '#3a1a24', '#d8893a', '#4a5a78'], styles: ['Short', 'Long', 'Swept', 'Bald', 'Short, beard', 'Long, beard', 'Swept, beard', 'Bald, beard'], womensStyles: ['Bob', 'Long', 'Bun', 'Shaved', 'Braids'] },
  upir: { skinName: 'Skin', skins: ['#e6e0ea', '#c9c4d8', '#b3b9cc', '#d8c6c0', '#8f88a4'], hairName: 'Hair colour', hairs: ['#15131c', '#ece8f0', '#5a1420', '#3b2a5c', '#7a7488', '#2a4a50', '#a8803c'], styles: ['Short', 'Long', 'Swept', 'Bald', 'Short, beard', 'Long, beard', 'Swept, beard', 'Bald, beard'], womensStyles: ['Bob', 'Long', 'Bun', 'Shaved', 'Braids'] },
};

export type WeaponKind = 'sword' | 'staff' | 'greatsword' | 'bow' | 'axe' | 'greataxe' | 'hammer' | 'spear' | 'dagger' | 'scythe' | 'none';
/** What a character is dressed in. `scout` is hooded leather, `bare` leaves the arms free, `cloth` is what villagers wear. */
export type Outfit = 'plate' | 'robe' | 'scout' | 'bare' | 'cloth';
export interface Look {
  race?: RaceId; female?: boolean; outfit: Outfit;
  skin: string; hair: string; hairStyle: number;
  torso: string; trim: string; legs: string; boots: string; gloves: string;
  /** Colour of armour plates. */
  metal?: string;
  /** The risen: gaunt, with a bare skull. */
  undead?: boolean; hood?: string; helm?: { color: string; accent: string; kind: 'raven' | 'open' | 'horned' | 'bone' | 'crown' };
  shoulders?: { color: string; accent: string; fur?: boolean }; cape?: string; mask?: string; eyes?: string; beard?: boolean; apron?: string;
  weapon: WeaponKind; weaponColor: string; weaponAccent: string; weaponGlow?: number; offhand?: { kind: 'shield' | 'tome' | 'dagger' | 'lantern' | 'charm'; color: string; accent: string };
  /** Paler fur around a Vargr's mouth. */
  muzzle?: string; quiver?: { color: string; accent: string }; horn?: { color: string; accent: string };
}

const bonesOf = (l: Look) => (l.female ? WOMAN : MAN);
/** Mixes two colours. */
const blend = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;

function weapon(b: GeoBuilder, l: Look) {
  const [x, y, z] = bonesOf(l)[B.weapon].at, o = { bone: B.weapon }, c = l.weaponColor, a = l.weaponAccent, g = l.weaponGlow ?? 0;
  // Weapons point forward (+z) from the hand while the arm hangs down.
  b.push(x, y, z, 0, 1.14, Math.PI / 2 - 0.25);
  const metal: Paint = { edge: g ? [blend(c, '#ffffff', 0.25), 0.45 * g] : [blend(c, '#ffffff', 0.25), -1], blade: g ? [c, 0.2 * g] : [c, -1], guard: [a, -1], grip: '#4a3022', wood: '#7a5234', string: '#d8d2c4' };
  if (l.weapon === 'sword') b.model('w.claymore', metal, [0, 0, 0], [0, 0, 0], [0.72, 0.74, 0.72], o);
  else if (l.weapon === 'greatsword') b.model('w.claymore', metal, [0, 0, 0], [0, 0, 0], [1.15, 1.06, 1], o);
  else if (l.weapon === 'staff') b.model('staff', { c42: c, c22: [a, 1.3], c21: g ? a : undefined }, [0, 0, 0], [0, 0, 0], [0.8, 1.08, 0.8], o);
  else if (l.weapon === 'bow') b.model('w.longbow', { ...metal, guard: g ? [a, 0.5] : c, wood: '#5a3a26' }, [0, 0, 0], [-Math.PI / 2, 0, -Math.PI / 2], 1, o);
  else if (l.weapon === 'axe') b.model('w.handaxe', metal, [0, 0, 0], [0, 0, 0], 0.9, o);
  else if (l.weapon === 'greataxe') b.model('w.battleaxe', metal, [0, 0, 0], [0, 0, 0], 1, o);
  else if (l.weapon === 'hammer') b.model('w.warhammer', metal, [0, 0, 0], [0, 0, 0], 0.8, o);
  else if (l.weapon === 'spear') b.model('spear', { c61: c, c03: a }, [0, 0, 0], [0, 0, 0], [0.8, 0.95, 0.8], o);
  else if (l.weapon === 'dagger') knife(b, metal, [0, 0, 0], o);
  else if (l.weapon === 'scythe') { b.cyl(0.018, 0.022, 1.75, a, [0, 0.32, 0], undefined, o, 8); b.ball(0.035, blend(a, '#ffffff', 0.3), [0, 1.2, 0], [1, 1, 1], o, 1); const s = new THREE.Shape(); s.moveTo(0, 0.06); s.quadraticCurveTo(0.45, 0.14, 0.72, -0.34); s.quadraticCurveTo(0.36, -0.02, 0, -0.06); b.add(new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.007).rotateY(-Math.PI / 2), c, [0, 1.14, 0], undefined, { ...o, glow: g ? 0.5 * g : -1, shade: 0.8 }); }
  b.pop();
}
/** A short sword is a knife if the hand does not know better. */
const knife = (b: GeoBuilder, metal: Paint, at: [number, number, number], o: { bone: number }) => b.model('w.claymore', metal, at, [0, 0, 0], [0.62, 0.35, 0.62], o);

/* ---------- Bent copies ---------- */
const S = THREE.MathUtils.smoothstep;
/** Long, pointed ears that sweep up and back. */
const longEars = (p: THREE.Vector3) => { const x = Math.abs(p.x), k = Math.max(0, x - EAR.x) / 0.02; if (k > 0 && p.y > EAR.y - 0.05 && p.y < EAR.y + 0.06 && p.z < 0.03) { const up = S(p.y, EAR.y - 0.03, EAR.y + 0.035) * Math.min(1.4, k); p.y += up * 0.055; p.z -= up * 0.05; p.x += Math.sign(p.x) * up * 0.035; } };
/** An elf's are longer, thinner, and point out more than up. */
const highEars = (p: THREE.Vector3) => { const x = Math.abs(p.x), k = Math.max(0, x - EAR.x) / 0.02; if (k > 0 && p.y > EAR.y - 0.05 && p.y < EAR.y + 0.06 && p.z < 0.03) { const up = S(p.y, EAR.y - 0.035, EAR.y + 0.03) * Math.min(1.5, k); p.y += up * 0.05; p.z -= up * 0.075; p.x += Math.sign(p.x) * up * 0.062; } };
const EAR = { x: 0.072, y: 1.665 };
/** Shoulder-length hair grown down the back. */
const mane = (p: THREE.Vector3) => { const low = Math.max(0, 1.62 - p.y), back = S(-p.z, 0, 0.07); p.y -= low * 1.6 * back; p.z -= low * 0.12 * back; p.x *= 1 - low * 0.9 * back; };

/** The risen are little more than skin and bone. */
const gaunt = (defs: BoneDef[]) => (p: THREE.Vector3, bone: number) => {
  const name = defs[bone].name, next = ({ armL: 'foreL', foreL: 'shield', armR: 'foreR', foreR: 'weapon', legL: 'shinL', legR: 'shinR' } as Record<string, string>)[name];
  if (/^shin/.test(name)) { if (p.y > 0.14) { const k = 0.62 + 0.38 * S(-p.y, -0.3, -0.12); p.x = defs[bone].at[0] + (p.x - defs[bone].at[0]) * k; p.z = -0.05 + (p.z + 0.05) * k; } }
  else if (next) { const a = defs[bone].at, b = defs[B[next]].at, t = (p.y - a[1]) / (b[1] - a[1]), k = t > 0.95 ? 0.9 : t < 0.05 ? 0.78 : 0.6; for (const i of [0, 2] as const) { const m = a[i] + (b[i] - a[i]) * Math.min(1, Math.max(0, t)); p.setComponent(i, m + (p.getComponent(i) - m) * k); } }
  else if (name !== 'head') { const waist = Math.exp(-(((p.y - 1.1) / 0.11) ** 2)); const chest = Math.exp(-(((p.y - 1.33) / 0.13) ** 2)); p.x *= 0.94 - waist * 0.22 - chest * 0.1; p.z = -0.04 + (p.z + 0.04) * (0.88 - waist * 0.32 - chest * 0.22); }
};
/** Two braids that hang in front of the shoulders. */
function braids(b: GeoBuilder, l: Look, x: number, y: number, z: number) {
  const o = { bone: B.head, smooth: true };
  for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) b.add(new THREE.SphereGeometry(0.026 - i * 0.0009, 9, 7).scale(1, 0.85, 0.9), l.hair, [s * (x + Math.sin(i * 0.28) * 0.018 + (i % 2) * 0.007), y - i * 0.021, z + Math.min(i, 5) * 0.011], undefined, o); b.add(new THREE.CylinderGeometry(0.017, 0.017, 0.018, 9), l.trim, [s * (x + 0.006), y - 0.25, z + 0.055], undefined, o); b.add(new THREE.ConeGeometry(0.018, 0.055, 8), l.hair, [s * (x + 0.006), y - 0.285, z + 0.055], [Math.PI, 0, 0], o); }
}
/** Hair was made for one head. This moves it to the other: a man's head is a little larger and higher. */
function hair(b: GeoBuilder, name: string, paint: Paint, own: 'man' | 'woman', wears: 'man' | 'woman') {
  if (own === wears) { b.model(name, paint); return; }
  const from = own === 'man' ? MAN[B.head].at : WOMAN[B.head].at, to = wears === 'man' ? MAN[B.head].at : WOMAN[B.head].at, s = own === 'man' ? 0.97 : 1.035; b.model(name, paint, [0, to[1] - from[1] * s, to[2] - from[2] * s], [0, 0, 0], s);
}
function head(b: GeoBuilder, l: Look, paint: Paint) {
  const w = !!l.female, me = w ? 'woman' : 'man', style = l.hairStyle, face = `${w ? 'f' : 'm'}.head`;
  b.model(l.race === 'upir' ? reshape(face, `${face}.upir`, longEars) : l.race === 'elf' ? reshape(face, `${face}.elf`, highEars) : face, paint);
  if (l.mask) b.model(`${w ? 'f' : 'm'}.mask`, paint);
  if (!w && (l.beard || style > 3) && !l.mask) b.model('hair.beard', paint);
  if (l.hood) { b.model(`${w ? 'f' : 'm'}.hood`, paint); return; }
  if (l.helm && l.helm.kind !== 'crown') return;
  if (w) { if (style === 1) hair(b, reshape('hair.long', 'hair.mane', mane), paint, 'woman', me); else if (style === 2 || style === 4) hair(b, 'hair.buns', paint, 'woman', me); else if (style === 3) b.model('hair.buzz.f', paint); else b.model('hair.long', paint); if (style === 4) braids(b, l, 0.085, 1.56, 0.035); }
  else if (style % 4 === 1) hair(b, 'hair.long', paint, 'woman', me); else if (style % 4 === 2) b.model('hair.short', paint); else if (style % 4 === 0) b.model('hair.buzz', paint);
}

/** Large, layered shoulder armour. */
function pauldrons(b: GeoBuilder, l: Look) {
  const c = l.shoulders!, [ax, ay, az] = bonesOf(l)[B.armL].at, k = (l.female ? 0.86 : 1) * (l.race === 'vargr' ? 0.96 : 1.14);
  for (const [side, s] of [['L', 1], ['R', -1]] as const) {
    const o = { bone: B['arm' + side], also: B.spine, smooth: true, tex: 'metal' as const, glow: -1 }; b.push(s * (ax + 0.036), ay + 0.002, az, 0, k, 0, -s * 0.32);
    // Three plates like roof tiles, the top one largest, each with a rolled rim
    for (const [i, [r, y, x]] of ([[0.128, -0.075, 0.034], [0.137, -0.03, 0.024], [0.15, 0.022, 0]] as const).entries()) {
      b.add(new THREE.SphereGeometry(r, 22, 9, 0, Math.PI * 2, 0, 1.5).scale(1, 0.72, 1.08), c.color, [s * x, y, 0], undefined, { ...o, shade: 0.6 });
      if (i % 2 === 0) b.add(new THREE.SphereGeometry(r * 0.97, 14, 6, 0, Math.PI * 2, 0, 1.5).scale(-1, 0.7, 1.06), blend(c.color, '#0c0a10', 0.72), [s * x, y, 0], undefined, { bone: o.bone, also: o.also, smooth: true }); // lining, seen when an arm goes up
      b.add(new THREE.TorusGeometry(r, 0.0085, 6, 28).rotateX(Math.PI / 2).scale(1, 1, 1.08), c.accent, [s * x, y + 0.006, 0], undefined, { ...o, shade: 0.8 }); void i;
    }
    if (c.fur) for (const z of [-0.075, 0, 0.075]) b.add(new THREE.ConeGeometry(0.02, 0.13 - Math.abs(z) * 0.5, 8), c.accent, [s * 0.055, 0.15 - Math.abs(z) * 0.25, z], [z * 4, 0, -s * 0.45], o);
    else { b.add(new THREE.TorusGeometry(0.05, 0.009, 6, 20).rotateX(Math.PI / 2), c.accent, [s * 0.02, 0.122, 0], [0, 0, -s * 0.15], o); b.add(new THREE.SphereGeometry(0.036, 12, 8).scale(1, 0.6, 1), c.accent, [s * 0.02, 0.128, 0], [0, 0, -s * 0.15], o); }
    b.pop();
  }
}

/** The ready-made helmets were built for a much larger head. */
function helmet(b: GeoBuilder, l: Look, wolf: boolean) {
  const h = l.helm!, [, y, z] = bonesOf(l)[B.head].at, o = { bone: B.head, smooth: true, tex: 'metal' as const, glow: -1 }, cy = y + 0.135, cz = z + 0.035;
  if (h.kind === 'crown') { b.add(new THREE.CylinderGeometry(0.112, 0.102, 0.045, 24, 1, true).scale(0.86, 1, 1.04), h.color, [0, cy + 0.075, cz - 0.01], undefined, o); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; b.add(new THREE.ConeGeometry(0.02, i % 3 === 0 ? 0.17 : 0.11, 6).scale(1, 1, 0.5), i % 3 === 0 ? h.accent : h.color, [Math.sin(a) * 0.098, cy + 0.14 + (i % 3 === 0 ? 0.02 : 0), cz - 0.01 + Math.cos(a) * 0.117], [Math.cos(a) * 0.2, a, -Math.sin(a) * 0.2], o); } return; }
  const s = wolf ? 0.5 : 0.41, m = h.kind === 'bone' || h.kind === 'horned' ? 'helm.horned' : h.kind === 'open' || wolf ? 'helm.open' : 'helm.knight'; b.model(m, { helm: [h.color, -1], accent: [h.accent, -1], horn: h.kind === 'bone' ? h.color : undefined }, [0, cy - 1.63 * s + (wolf ? 0.02 : 0), cz + (wolf ? -0.05 : 0)], [0, 0, 0], [s * 0.92, s * 1.04, s], { bone: B.head, tex: 'metal' });
  if (h.kind === 'raven') for (const x of [-1, 1]) for (let i = 0; i < 5; i++) b.add(new THREE.ConeGeometry(0.026, 0.26 - i * 0.034, 6).scale(0.35, 1, 1), i % 2 ? h.accent : h.color, [x * (0.118 + i * 0.004), cy + 0.13 - i * 0.03, cz - 0.05 - i * 0.026], [-0.55 - i * 0.24, 0, -x * 0.3], o);
}

/** What Celestial and Abyssal blood leaves on a face: a broken ring of light, or horns with embers under them. */
function marks(b: GeoBuilder, l: Look) {
  const [, y, z] = bonesOf(l)[B.head].at, o = { bone: B.head, smooth: true };
  if (l.race === 'nephilim') {
    // Three pieces, because nothing that fell from that high stays whole
    for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(0.135, 0.0075, 6, 16, 1.75).rotateX(Math.PI / 2).rotateY(i * TAU3).rotateX(-0.22), '#ffe9a8', [0, y + 0.33, z - 0.03], undefined, { ...o, glow: 1.9 });
    if (!l.cape) return; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(new THREE.ConeGeometry(0.022, 0.16 - i * 0.03, 5).scale(1, 1, 0.35), '#fff6dc', [s * (0.06 + i * 0.035), bonesOf(l)[B.armL].at[1] + 0.02 - i * 0.03, bonesOf(l)[B.spine].at[2] - 0.13], [-0.5, 0, -s * (0.7 + i * 0.3)], { bone: B.spine, smooth: true, glow: 0.5 }); return;
  }
  if (l.helm && l.helm.kind !== 'crown') return;
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const u = i / 5; b.add(new THREE.CylinderGeometry(0.021 - u * 0.016, 0.024 - u * 0.015, 0.05, 8), blend('#2a2028', '#8a5a48', u), [s * (0.052 + Math.sin(u * 2.2) * 0.055), y + 0.215 + u * 0.085, z + 0.05 - u * u * 0.13], [-0.35 - u * 1.1, 0, -s * (0.75 - u * 0.9)], o); }
  // Embers under the skin, along the cheekbones and the collar
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) b.ball(0.0065, '#ff7a2e', [s * (0.045 + i * 0.012), y + 0.088 + i * 0.012, z + 0.113 - i * 0.014], [1.6, 0.6, 0.6], { bone: B.head, glow: 1.8 }, 0); }
}
const TAU3 = (Math.PI * 2) / 3;

/** Puts a character together from ready-made bodies, heads and gear, in the colours of its look. */
export function humanoidGeometry(l: Look): GeoBuilder {
  const b = new GeoBuilder(), defs = (b.bones = bonesOf(l)), k = l.female ? 'f' : 'm', { skin, outfit } = l, bareHands = l.gloves === 'skin', hands = bareHands ? skin : l.gloves, vargr = l.race === 'vargr', steel = l.metal ?? '#7d8594', leather = '#5b4030', at = (n: string) => defs[B[n]].at, o = (n: string) => ({ bone: B[n], smooth: true });
  const paint: Paint = { skin, under: l.female ? l.torso : l.legs, brows: vargr ? skin : l.hair, hair: blend(l.hair, '#000000', 0.22), eyes: l.eyes ? [l.eyes, 1.1] : '#ffffff', hood: l.hood, mask: l.mask, torso: l.torso, trim: l.trim, sleeves: outfit === 'plate' ? blend(l.torso, '#2a2c34', 0.45) : blend(l.torso, '#141018', 0.35), legs: l.legs, boots: l.boots, hands, belt: leather, bracer: bareHands ? leather : hands, metal: ['#a4aab4', -0.8], plate: [steel, -1], panel: blend(l.trim, l.torso, 0.8), lining: blend(l.torso, '#0c0a10', 0.7), cape: l.cape };
  const thin = !!l.undead && outfit === 'bare', wear = (...names: string[]) => { for (const n of names) b.model(thin ? reshape(`${k}.${n}`, `${k}.${n}.gaunt`, gaunt(defs)) : `${k}.${n}`, paint); };
  if (outfit === 'plate') { paint.trim = [l.trim, -1]; wear('padding', 'hands', 'cuirass', 'greaves', 'vambraces', 'tassets'); b.model(`${k}.sabatons`, { ...paint, boots: [blend(steel, '#15151c', 0.4), -0.8] }); }
  else if (outfit === 'robe') { b.model(`${k}.peasant.body`, { ...paint, trim: blend(l.trim, l.torso, 0.45) }); wear('ranger.arms', 'peasant.feet', 'skirt', 'cuffs'); }
  else if (outfit === 'scout') { b.model(`${k}.ranger.body`, { ...paint, trim: blend(l.trim, '#1c120c', 0.35) }); wear('ranger.legs', 'ranger.arms', 'ranger.feet', 'bracers', 'belts'); if (!l.shoulders) wear('pauldron'); }
  else if (outfit === 'bare') { if (thin) b.model(reshape('m.upper', 'm.upper.gaunt', gaunt(defs)), { ...paint, skin: blend(skin, '#2b1f18', 0.62) }); else wear('upper'); wear( 'peasant.legs', 'belts', 'bracers', 'ranger.feet'); b.model(`${k}.kilt`, { trim: l.trim, plate: l.torso }); if (l.female) wear('bustier'); }
  else { wear('peasant.body', 'peasant.arms', 'peasant.legs', 'peasant.feet'); if (l.apron) { b.model(`${k}.bustier`, { torso: l.apron, trim: blend(l.apron, '#000000', 0.3) }); b.model(`${k}.kilt`, { plate: l.apron, trim: blend(l.apron, '#000000', 0.3) }); } }

  const [, hy, hz] = at('head');
  if (vargr) {
    wear('neck'); const s = l.female ? 0.9 : 1;
    b.push(0, hy - 0.005, hz, 0, s).model(wolfHead(), { skin, muzzle: l.muzzle, half: l.muzzle && blend(skin, l.muzzle, 0.5), nose: '#1d1a20', ear: blend(skin, '#c98a80', 0.55) }, [0, 0, 0], [0, 0, 0], 1, { bone: B.head });
    for (const x of [-1, 1]) {
      b.add(new THREE.SphereGeometry(0.0155, 14, 10), '#120e10', [x * WOLF_EYE.x, WOLF_EYE.y, WOLF_EYE.z - 0.003], undefined, o('head')); b.add(new THREE.SphereGeometry(0.0125, 14, 10), l.eyes ?? '#f09a1c', [x * (WOLF_EYE.x + 0.001), WOLF_EYE.y, WOLF_EYE.z + 0.002], undefined, { ...o('head'), glow: 0.3 }); b.add(new THREE.SphereGeometry(0.0058, 10, 8), '#0c0808', [x * (WOLF_EYE.x + 0.003), WOLF_EYE.y - 0.001, WOLF_EYE.z + 0.0105], undefined, o('head'));
      // Heavy lids that slant down towards the nose
      b.add(new THREE.SphereGeometry(0.0185, 14, 7, 0, Math.PI * 2, 0, 1.12), blend(skin, '#100c12', 0.62), [x * WOLF_EYE.x, WOLF_EYE.y + 0.001, WOLF_EYE.z - 0.001], [0.4, 0, x * 0.34], o('head')); b.add(new THREE.SphereGeometry(0.0178, 14, 6, 0, Math.PI * 2, 0, 1.05), blend(skin, '#100c12', 0.7), [x * WOLF_EYE.x, WOLF_EYE.y - 0.001, WOLF_EYE.z - 0.002], [Math.PI - 0.3, 0, -x * 0.3], o('head'));
      b.add(new THREE.ConeGeometry(0.0052, 0.024, 8), '#efe6d2', [x * 0.0215, 0.07, 0.212], [Math.PI, 0, 0], o('head')); b.add(new THREE.ConeGeometry(0.0045, 0.018, 8), '#efe6d2', [x * 0.0165, 0.083, 0.194], undefined, o('head'));
    }
    b.pop();
    // A ruff of fur hides where the neck ends, and a mane runs from the brow down the back
    const tuft = (r: number, h: number) => new THREE.LatheGeometry([[0, -0.5], [0.55, -0.42], [0.95, -0.24], [0.9, -0.02], [0.5, 0.28], [0, 0.55]].map(([x, y]) => new THREE.Vector2(x * r, y * h)), 9).scale(1, 1, 0.45);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 15; i++) { const a = ((i + (r % 2) * 0.5) / 15) * Math.PI * 2, d = 0.074 + r * 0.013, lean = 2.95 - r * 0.13; b.add(tuft(0.03, 0.12), blend(skin, r % 2 ? (l.muzzle ?? skin) : '#1c1a22', r % 2 ? 0.45 : 0.16), [Math.sin(a) * d, hy + 0.045 - r * 0.034, hz - 0.012 + Math.cos(a) * d], [lean, a, 0], { ...o(r > 1 ? 'spine' : 'head'), tex: 'fur' }); }
    if (!l.hood && !l.helm && l.hairStyle % 4 !== 3) for (let i = 0, n = l.hairStyle === 1 ? 13 : 9; i < n; i++) for (const x of [-1.5, -0.5, 0.5, 1.5]) { const u = i / 9, long = l.hairStyle === 2 ? 0.17 : 0.125; b.add(tuft(0.024, long * (1 - Math.abs(x) * 0.12)), i % 2 ? l.hair : blend(l.hair, '#ffffff', 0.1), [x * (0.017 + u * 0.008), hy + s * (0.218 - u * u * 0.2), hz + 0.035 - Math.min(1, u * 1.15) * 0.135], [(l.hairStyle === 2 ? -0.75 : -1.15) - u * 1.1, 0, -x * 0.16], { ...o('head'), tex: 'fur' }); }
    if (l.female && l.hairStyle === 4 && !l.hood && !l.helm) braids(b, l, 0.088, hy + 0.045, hz + 0.045);
    b.model('tail.wolf', { skin, hair: l.hair }, [at('tail')[0], at('tail')[1] - 0.72, at('tail')[2] + 0.44], [0, 0, 0], 0.72, { bone: B.tail, tex: 'fur' });
  } else if (l.undead) {
    wear('neck'); const cy = hy + 0.02; b.model('skull', { plaster: skin, '': blend(skin, '#1a120c', 0.45) }, [0, cy, hz + 0.035], [0, 0, 0], [0.19, 0.25, 0.23], { bone: B.head });
    for (const x of [-1, 1]) b.add(new THREE.SphereGeometry(0.0125, 10, 8), l.eyes ?? '#6fffe0', [x * 0.041, cy + 0.098, hz + 0.118], undefined, { ...o('head'), glow: 1.1 });
    if (l.hood) wear('hood'); else if (l.helm?.kind === 'crown') hair(b, reshape('hair.long', 'hair.mane', mane), paint, 'woman', 'man');
    if (thin) b.model('ribcage', { plaster: skin, '': blend(skin, '#3a2a1c', 0.25) }, [0, at('armL')[1] - 0.06, at('spine')[2] - 0.02], [0, 0, 0], [0.43, 0.43, 0.4], { bone: B.spine });
  } else head(b, l, paint);
  if (vargr && l.hood) b.model(`${k}.hood`, { hood: l.hood }, [0, -0.16, -0.03], [0, 0, 0], 1.1);
  if (l.helm) helmet(b, l, vargr);
  if (l.cape) wear('cape');
  if (l.shoulders) pauldrons(b, l);
  if (l.quiver) b.model('quiver', { main: l.quiver.color, accent: l.quiver.accent }, [0.02, at('spine')[1] - 0.62, at('spine')[2] - 0.02], [0, 0, 0], [0.72, 0.8, 0.75], { bone: B.spine });
  if (l.horn) { const [, y, z] = at('hips'); for (const [r0, r1, dx, dy, dz, rx, rz, col] of [[0.018, 0.034, 0.215, 0.05, 0.04, 0.5, 0.5, l.horn.color], [0.034, 0.05, 0.24, -0.03, 0.085, -0.4, 0.2, l.horn.color], [0.055, 0.055, 0.252, -0.08, 0.066, -0.4, 0.2, l.horn.accent]] as const) b.add(new THREE.CylinderGeometry(r0, r1, col === l.horn.accent ? 0.022 : 0.1, 12), col, [dx, y + dy, z + dz], [rx, 0, rz], o('hips')); }
  if (l.race === 'nephilim' || l.race === 'ashborn') marks(b, l);
  if (l.weapon !== 'none') weapon(b, l);
  if (l.offhand) {
    const [x, y, z] = at('shield'), s = { bone: B.shield }, { kind, color, accent } = l.offhand;
    if (kind === 'dagger') { b.push(x, y, z, 0, 1, Math.PI / 2 - 0.25); knife(b, { edge: [blend(color, '#ffffff', 0.25), -1], blade: [color, -1], guard: [accent, -1], grip: '#3a2a26' }, [0, 0, 0], s); b.pop(); }
    else if (kind === 'lantern') { b.cyl(0.008, 0.008, 0.16, '#2a2a30', [x, y - 0.08, z + 0.02], undefined, s, 6); b.cyl(0.05, 0.05, 0.025, color, [x, y - 0.17, z + 0.02], undefined, s, 8); b.cone(0.05, 0.05, color, [x, y - 0.13, z + 0.02], undefined, s, 8); b.ball(0.042, accent, [x, y - 0.235, z + 0.02], [1, 1.25, 1], { ...s, glow: 2 }, 1); b.cyl(0.052, 0.052, 0.025, color, [x, y - 0.3, z + 0.02], undefined, s, 8); for (let i = 0; i < 4; i++) b.cyl(0.006, 0.006, 0.13, color, [x + Math.sin(i * 1.57) * 0.046, y - 0.235, z + 0.02 + Math.cos(i * 1.57) * 0.046], undefined, s, 5); }
    else if (kind === 'charm') { b.cyl(0.006, 0.006, 0.14, '#5a4030', [x, y - 0.07, z + 0.02], undefined, s, 5); b.ball(0.055, color, [x, y - 0.19, z + 0.02], [1, 1.15, 0.7], s, 1); b.ball(0.022, accent, [x, y - 0.19, z + 0.055], [1, 1, 0.6], { ...s, glow: 1.6 }, 1); for (const i of [-1, 1]) b.cone(0.016, 0.12, accent, [x + i * 0.035, y - 0.28, z + 0.02], [Math.PI, 0, i * 0.25], s, 5); }
    else if (kind === 'tome') b.model('tome', { c12: color, c51: accent, c31: [accent, 0.8] }, [x + 0.03, y - 0.03, z + 0.05], [0, Math.PI / 2, 0], 0.62, s);
    else b.model(l.undead ? 'w.targe' : 'w.heater', { wood: color, blade: [accent, -1], edge: [blend(accent, '#ffffff', 0.2), -1], grip: '#4a3022' }, [x + 0.045, y + 0.08, z + 0.04], [0, 0.85, 0], [1.06, 1.06, 0.72], s);
  }
  Object.assign(b, heroic(defs, l)); return b;
}

const item = (e: Partial<Record<SlotId, string>>, s: SlotId) => (e[s] ? ITEMS[e[s]!] : undefined);
const OUTFITS: Record<ClassId, Pick<Look, 'outfit' | 'torso' | 'trim' | 'cape' | 'shoulders'>> = {
  templar: { outfit: 'plate', torso: '#46628f', trim: '#c9a24d', cape: '#8a2f3c', shoulders: { color: '#7d8696', accent: '#c9a24d' } },
  arcanist: { outfit: 'robe', torso: '#4a3a7a', trim: '#b48ae0', cape: '#2f2a5c' },
  nightblade: { outfit: 'scout', torso: '#2f2b40', trim: '#6a5a9a', cape: '#1f1b2e' },
  bloodweaver: { outfit: 'robe', torso: '#5a1826', trim: '#c9a24d', cape: '#2a0c16' },
  warden: { outfit: 'scout', torso: '#4a5a34', trim: '#a88a54', cape: '#33472e', shoulders: { color: '#5a4a34', accent: '#c8b890', fur: true } },
  soulbinder: { outfit: 'robe', torso: '#2f4a50', trim: '#8fe3d0', cape: '#1c2c34' },
  ranger: { outfit: 'scout', torso: '#4a6a45', trim: '#b98b4a', cape: '#2f5140' },
  reaver: { outfit: 'bare', torso: '#7a3530', trim: '#3a2a2c', shoulders: { color: '#5d5460', accent: '#b9b2a8', fur: true } },
};
const WEAPONS: Partial<Record<string, WeaponKind>> = { sword: 'sword', staff: 'staff', bow: 'bow', axe: 'greataxe', dagger: 'dagger', spear: 'spear', scythe: 'scythe' };
/** Everything that is carried in the left hand. The rest hangs from a belt or a back. */
const HELD = new Set(['tome', 'shield', 'dagger', 'lantern', 'charm']);
/** Turns race, class, appearance and worn equipment into a visible outfit. */
export function playerLook(cls: ClassId, a: Appearance, e: Partial<Record<SlotId, string>>, race: RaceId = 'human'): Look {
  const w = OUTFITS[cls], r = RACE_LOOKS[race], chest = item(e, 'chest'), main = item(e, 'mainhand'), off = item(e, 'offhand'), head = item(e, 'head'), sh = item(e, 'shoulders'), colors = off && { color: off.color, accent: off.accent }, skin = r.skins[a.skin % r.skins.length];
  /** Armour made for a related calling is dyed in the colours of whoever wears it. */
  const own = (i: { color: string; cls?: ClassId } | undefined, c: string) => (i && i.cls && i.cls !== cls ? blend(i.color, c, 0.75) : i?.color);
  return {
    race, female: !!a.female, skin, hair: r.hairs[a.hair % r.hairs.length], hairStyle: a.hairStyle % (a.female ? r.womensStyles : r.styles).length, eyes: race === 'upir' ? '#d81224' : race === 'nephilim' ? '#ffe28a' : race === 'ashborn' ? '#ff8a2e' : undefined, muzzle: race === 'vargr' ? `#${new THREE.Color(skin).lerp(new THREE.Color('#efe9e2'), 0.4).getHexString()}` : undefined,
    torso: own(chest, w.torso) ?? w.torso, trim: chest?.accent ? own({ ...chest, color: chest.accent }, w.trim)! : w.trim, outfit: chest?.id === 'iron_chestplate' || chest?.id === 'sunforged_plate' || chest?.id === 'tomorrows_wound' ? 'plate' : w.outfit, metal: cls === 'templar' && chest ? chest.color : undefined,
    legs: item(e, 'legs')?.color ?? '#4a4038', boots: item(e, 'feet')?.color ?? '#46362c', gloves: item(e, 'hands')?.color ?? 'skin',
    shoulders: sh ? { color: sh.color, accent: sh.accent, fur: true } : w.shoulders,
    hood: head?.icon === 'hood' ? own(head, w.cape ?? w.torso) : undefined, helm: head?.icon === 'helm' ? { color: head.color, accent: head.accent, kind: head.id === 'bonebrow_helm' ? 'bone' : 'raven' } : undefined, cape: w.cape,
    weapon: (main && WEAPONS[main.icon]) ?? 'none', weaponColor: main?.color ?? '#fff', weaponAccent: main?.accent ?? '#fff', weaponGlow: main && (main.rarity === 'rare' || main.rarity === 'epic' || main.rarity === 'find') ? 1 : 0,
    offhand: colors && HELD.has(off!.icon) ? { kind: off!.icon as 'tome', ...colors } : cls === 'nightblade' && main ? { kind: 'dagger', color: main.color, accent: main.accent } : undefined,
    quiver: off?.icon === 'quiver' ? colors : cls === 'ranger' ? { color: '#6a4a30', accent: '#d8c9a0' } : undefined, horn: off?.icon === 'horn' ? colors : undefined,
  };
}

const base: Look = { outfit: 'cloth', skin: '#d9a07a', hair: '#2a1d18', hairStyle: 0, torso: '#555', trim: '#999', legs: '#4a4038', boots: '#3a2d26', gloves: '#5b4030', weapon: 'none', weaponColor: '#aab', weaponAccent: '#a83' };
export const ENEMY_LOOKS: Record<'skeleton' | 'archer' | 'bandit' | 'guardian' | 'king' | 'warden' | 'singer' | 'listener' | 'bellkeeper' | 'mason' | 'captain' | 'librarian' | 'carrow', Look> = {
  skeleton: { ...base, undead: true, outfit: 'bare', skin: '#cfc6a8', hairStyle: 3, cape: '#6a2f4a', torso: '#5a4650', trim: '#6f5a3a', legs: '#4a4038', eyes: '#6fffe0', helm: { color: '#6f7487', accent: '#9a7440', kind: 'horned' }, weapon: 'sword', weaponColor: '#8f97a3', weaponAccent: '#8a6236', offhand: { kind: 'shield', color: '#5b4a5e', accent: '#8d8f9c' } },
  archer: { ...base, undead: true, outfit: 'scout', skin: '#c3cdae', hairStyle: 3, torso: '#59705f', trim: '#6a4a30', legs: '#38463e', eyes: '#c4ff6a', hood: '#2f5a50', cape: '#2f5a50', weapon: 'bow', weaponColor: '#7a5436', weaponAccent: '#cbb' },
  bandit: { ...base, outfit: 'scout', skin: '#a98a7c', torso: '#6b2f2b', trim: '#4a3538', legs: '#3b3138', boots: '#3b2e2c', gloves: '#3a2a26', hood: '#7e2c28', mask: '#2a2228', eyes: '#ff5a3a', shoulders: { color: '#4a3b3d', accent: '#b3452f', fur: true }, weapon: 'axe', weaponColor: '#a8adb8', weaponAccent: '#a83' },
  guardian: { ...base, undead: true, outfit: 'plate', skin: '#cfd6d2', hairStyle: 3, torso: '#3c4a5e', trim: '#b08a48', metal: '#6a7390', legs: '#3c4156', boots: '#4a5068', gloves: '#565d78', eyes: '#4dffd2', helm: { color: '#6a7390', accent: '#b08a48', kind: 'horned' }, shoulders: { color: '#6a7390', accent: '#b08a48' }, cape: '#234a50', weapon: 'greatsword', weaponColor: '#7fe8d6', weaponAccent: '#c79a45', weaponGlow: 1 },
  king: { ...base, undead: true, outfit: 'plate', skin: '#b9b0cc', hair: '#d8d0e8', hairStyle: 1, torso: '#3d2f5c', trim: '#d8b25a', metal: '#5a4a86', legs: '#2f2648', boots: '#46386a', gloves: '#54447c', eyes: '#d49bff', helm: { color: '#d8b25a', accent: '#d49bff', kind: 'crown' }, shoulders: { color: '#54447c', accent: '#e0b85a', fur: true }, cape: '#6a1f3c', weapon: 'greatsword', weaponColor: '#c08bff', weaponAccent: '#e0b85a', weaponGlow: 1 },
  warden: { ...base, undead: true, outfit: 'plate', skin: '#c9c4b0', hairStyle: 3, torso: '#3d4652', trim: '#8a7450', metal: '#7b8494', legs: '#343a44', boots: '#525a66', gloves: '#525a66', eyes: '#9fc8ff', helm: { color: '#7b8494', accent: '#8a7450', kind: 'open' }, shoulders: { color: '#7b8494', accent: '#8a7450' }, weapon: 'spear', weaponColor: '#a4acb8', weaponAccent: '#6a4a34', offhand: { kind: 'shield', color: '#46586e', accent: '#c0c8d4' } },
  singer: { ...base, undead: true, female: true, outfit: 'robe', skin: '#d8d2c8', hair: '#e8e4f0', hairStyle: 1, torso: '#b9b4c8', trim: '#6f8fd0', legs: '#8a86a0', boots: '#6a667c', gloves: 'skin', eyes: '#a8d8ff', hood: '#d6d2e4', weapon: 'staff', weaponColor: '#8a86a0', weaponAccent: '#8fd0ff', weaponGlow: 1.2 },
  listener: { ...base, undead: true, outfit: 'scout', skin: '#a89cc0', hairStyle: 3, torso: '#3a2f52', trim: '#7a5cb0', legs: '#2a2340', boots: '#2a2340', gloves: '#3a2f52', eyes: '#d49bff', helm: { color: '#d8cfe0', accent: '#7a5cb0', kind: 'bone' }, mask: '#1c1628', cape: '#2c2146', weapon: 'sword', weaponColor: '#b9a0e8', weaponAccent: '#5a3f8a', weaponGlow: 0.5 },
  bellkeeper: { ...base, outfit: 'robe', skin: '#9fb0b8', hair: '#c8d4d8', hairStyle: 0, beard: true, torso: '#2f4652', trim: '#c89a4a', legs: '#24343e', boots: '#24343e', gloves: '#3a4a52', eyes: '#8fe8ff', hood: '#28404c', shoulders: { color: '#b08a48', accent: '#7a5a2c' }, weapon: 'hammer', weaponColor: '#c89a4a', weaponAccent: '#7a5a2c' },
  mason: { ...base, outfit: 'cloth', skin: '#a89c94', hair: '#8a8078', hairStyle: 3, beard: true, torso: '#6a5c50', trim: '#8a7a68', legs: '#4a4038', boots: '#3a322c', gloves: '#5a4c40', mask: '#d8cdb8', apron: '#7a5a40', shoulders: { color: '#8c8890', accent: '#6a6670' }, weapon: 'greataxe', weaponColor: '#9a969e', weaponAccent: '#6a4a34' },
  librarian: { ...base, race: 'elf', female: true, outfit: 'robe', skin: '#d8dcc8', hair: '#f4f0e0', hairStyle: 1, torso: '#3f5f54', trim: '#e8d8a0', legs: '#34504a', boots: '#34504a', gloves: 'skin', eyes: '#ffe9a0', cape: '#5a4a34', shoulders: { color: '#6a5a40', accent: '#e8d8a0' }, weapon: 'staff', weaponColor: '#6e5a46', weaponAccent: '#ffe08a', weaponGlow: 1.4, offhand: { kind: 'tome', color: '#7a3034', accent: '#f0e4c0' } },
  carrow: { ...base, race: 'upir', outfit: 'robe', skin: '#eceaf4', hair: '#f4f2fa', hairStyle: 1, beard: true, torso: '#1e1626', trim: '#d8b25a', legs: '#1a1220', boots: '#1a1220', gloves: '#f0ece4', eyes: '#ff1e30', helm: { color: '#d8b25a', accent: '#ff3a4a', kind: 'crown' }, shoulders: { color: '#4a1424', accent: '#d8b25a', fur: true }, cape: '#7a1024', weapon: 'sword', weaponColor: '#e0d8e8', weaponAccent: '#d8b25a', weaponGlow: 0.4 },
  captain: { ...base, outfit: 'plate', skin: '#c0a898', hair: '#4a3a34', hairStyle: 0, beard: true, torso: '#5a2028', trim: '#d8b25a', metal: '#8a8f9c', legs: '#34242c', boots: '#5a5f6c', gloves: '#5a5f6c', eyes: '#ffb070', helm: { color: '#8a8f9c', accent: '#d8b25a', kind: 'raven' }, shoulders: { color: '#8a8f9c', accent: '#d8b25a' }, cape: '#7a1f2c', weapon: 'sword', weaponColor: '#c8ccd8', weaponAccent: '#d8b25a', offhand: { kind: 'shield', color: '#7a1f2c', accent: '#d8b25a' } },
};
/** What the people of the homelands have to fight wears its own clothes. Beasts only change colour. */
const L: Partial<Record<LocalId, Partial<Look>>> = {
  reach_b: { skin: '#9ab07a', torso: '#4a5f3a', trim: '#c8b878', legs: '#3f4a34', cape: '#6a6a34', eyes: '#d8ff8a', helm: { color: '#7a8a60', accent: '#d8c890', kind: 'open' }, weapon: 'sword', offhand: { kind: 'shield', color: '#6a6a3c', accent: '#d8c890' } },
  reach_d: { undead: false, race: 'elf', outfit: 'robe', skin: '#c8cdb8', hair: '#d8d0b0', hairStyle: 1, torso: '#6a5a44', trim: '#e8dcb0', legs: '#4a4034', hood: '#7a5a34', cape: '#7a5a34', eyes: '#fff0a0', weaponColor: '#7d6852', weaponAccent: '#e8e0c0' },
  reach_chief: { undead: true, outfit: 'robe', skin: '#c8c4a8', torso: '#3a2f4c', trim: '#d8c8ff', legs: '#2f2740', hood: '#4a3a5c', cape: '#2f5a48', eyes: '#d8a8ff', helm: undefined, mask: '#e8e0c8', shoulders: { color: '#4f6a44', accent: '#d8c8ff' }, weapon: 'spear', weaponColor: '#f0ece0', weaponAccent: '#4a3a6a', weaponGlow: 0.5, offhand: undefined },
  marches_b: { race: undefined, outfit: 'cloth', skin: '#c8b8b0', torso: '#4c4450', trim: '#8a3040', legs: '#322c38', hood: undefined, mask: undefined, hair: '#4a3a34', hairStyle: 0, eyes: '#ff4a5a', shoulders: undefined, weapon: 'axe', offhand: { kind: 'lantern', color: '#2e2b36', accent: '#ffb45e' } },
  marches_c: { undead: false, race: 'upir', outfit: 'plate', skin: '#d8d4e0', hair: '#1c1824', hairStyle: 2, torso: '#3a1a28', trim: '#d8b25a', metal: '#4a4456', legs: '#241c2c', cape: '#5a1426', eyes: '#ff2434', helm: { color: '#4a4456', accent: '#d8b25a', kind: 'raven' }, shoulders: { color: '#4a4456', accent: '#d8b25a' }, weapon: 'sword', weaponColor: '#c8c0d0', weaponAccent: '#d8b25a', offhand: { kind: 'shield', color: '#5a1426', accent: '#d8b25a' } },
  marches_d: { skin: '#b8bcae', torso: '#3c3a4a', trim: '#8a7a50', legs: '#2c2a38', hood: '#2a2836', cape: '#2a2836', eyes: '#ffc05a', weaponColor: '#4a4456', weaponAccent: '#ffb45e' },
  marches_chief: { race: undefined, outfit: 'plate', skin: '#e0b898', torso: '#7a5a2a', trim: '#e8c46a', metal: '#a89a80', legs: '#4a3a30', hood: undefined, mask: undefined, hair: '#c8883a', hairStyle: 2, eyes: undefined, shoulders: { color: '#a89a80', accent: '#e8c46a', fur: true }, helm: { color: '#e8c46a', accent: '#c8323c', kind: 'crown' }, cape: '#2a5a48', weapon: 'greatsword', weaponColor: '#d8d8e0', weaponAccent: '#e8c46a', offhand: undefined },
  run_b: { race: 'vargr', outfit: 'bare', skin: '#6a6468', muzzle: '#a8a4a4', hair: '#3a363c', hairStyle: 1, torso: '#4a4448', trim: '#a8482e', legs: '#38343a', hood: undefined, mask: undefined, eyes: '#ffd24a', shoulders: { color: '#5a5258', accent: '#c8c0b8', fur: true }, weapon: 'axe' },
  run_d: { undead: true, outfit: 'scout', skin: '#b8c8d4', torso: '#3f5548', trim: '#a88a54', legs: '#34443c', cape: '#4a6a58', eyes: '#a8e4ff', helm: { color: '#8a9aa8', accent: '#a88a54', kind: 'open' }, weapon: 'spear', weaponColor: '#a8c0d0', weaponAccent: '#6a4a34', offhand: { kind: 'shield', color: '#3f5548', accent: '#a8c0d0' } },
  run_chief: { race: 'vargr', outfit: 'bare', skin: '#b8a890', muzzle: '#e8dcc8', hair: '#8a4a2a', hairStyle: 1, torso: '#5a3a2c', trim: '#ffb04a', legs: '#4a342a', hood: undefined, mask: undefined, eyes: '#ff8a2a', shoulders: { color: '#7a5a44', accent: '#f0e4d0', fur: true }, cape: '#8a3a24', weapon: 'greataxe', weaponColor: '#a8b8c8', weaponAccent: '#5a3a2c' },
  human_a: { torso: '#4a4438', trim: '#8a7448', hood: '#3a3830', mask: '#2a2822', eyes: undefined, skin: '#c8a084', shoulders: undefined, weapon: 'dagger', offhand: { kind: 'lantern', color: '#3b3340', accent: '#ffc65c' } }, human_chief: { outfit: 'cloth', torso: '#3a3440', trim: '#b08a48', hood: undefined, mask: undefined, hair: '#a8a29a', hairStyle: 1, beard: true, cape: '#2a2630', skin: '#d8b49a', eyes: undefined, weapon: 'spear', weaponColor: '#5a5460', weaponAccent: '#5a4030', offhand: undefined },
  elf_b: { skin: '#8fa870', torso: '#4a5f3a', trim: '#a8b878', legs: '#3f4a34', cape: '#48683f', eyes: '#c8ff8a', helm: { color: '#6f8460', accent: '#c8c090', kind: 'open' }, weapon: 'sword', offhand: { kind: 'shield', color: '#4f6a44', accent: '#a8b878' } }, elf_chief: { outfit: 'plate', skin: '#a8c08a', torso: '#3f5a48', trim: '#d8d0a0', metal: '#7a9470', legs: '#34483a', cape: '#2f5a48', eyes: '#d8ff9a', helm: { color: '#8aa47a', accent: '#e0d8a8', kind: 'horned' }, shoulders: { color: '#7a9470', accent: '#e0d8a8' }, weapon: 'greatsword', weaponColor: '#c8ffb0', weaponAccent: '#d8d0a0', weaponGlow: 1, offhand: undefined },
  upir_b: { race: 'upir', outfit: 'cloth', torso: '#26222e', trim: '#c8a04a', legs: '#1e1a26', hood: undefined, mask: undefined, hair: '#15131c', hairStyle: 2, skin: '#d8d0e0', eyes: '#d81224', shoulders: undefined, cape: '#4a1626', weapon: 'dagger', offhand: { kind: 'tome', color: '#5a2030', accent: '#e8dcc0' } }, upir_chief: { race: 'upir', outfit: 'robe', torso: '#1c1824', trim: '#d8b25a', legs: '#1c1824', hood: undefined, mask: undefined, hair: '#ece8f0', hairStyle: 1, skin: '#e6e0ea', eyes: '#ff2434', shoulders: { color: '#2a2434', accent: '#d8b25a' }, cape: '#5a1420', weapon: 'sword', weaponColor: '#e8dcc0', weaponAccent: '#d8b25a', offhand: { kind: 'tome', color: '#5a2030', accent: '#e8dcc0' } },
  vargr_b: { race: 'vargr', outfit: 'bare', skin: '#8f949c', muzzle: '#c8ccd2', hair: '#e4ecf4', hairStyle: 1, torso: '#5a5450', trim: '#8a8278', legs: '#4a4440', hood: undefined, mask: undefined, eyes: '#8fd8ff', shoulders: { color: '#6a645e', accent: '#d8d4cc', fur: true }, weapon: 'axe' }, vargr_chief: { race: 'vargr', outfit: 'bare', skin: '#e4e8ee', muzzle: '#ffffff', hair: '#b8d0e4', hairStyle: 1, torso: '#3a4a5e', trim: '#8fb8d8', legs: '#34404e', hood: undefined, mask: undefined, eyes: '#5fc8ff', shoulders: { color: '#8a94a4', accent: '#e4ecf4', fur: true }, cape: '#4a5a6e', weapon: 'greataxe', weaponColor: '#b8e0f8', weaponAccent: '#5a6a7a', weaponGlow: 1 },
  nephilim_a: { undead: false, outfit: 'plate', skin: '#1c1a26', hair: '#1c1a26', torso: '#d8d0c0', trim: '#e8c46a', metal: '#ece6da', legs: '#b8b0a4', boots: '#ece6da', gloves: '#ece6da', cape: '#8fa8c8', eyes: '#ffe28a', helm: { color: '#ece6da', accent: '#e8c46a', kind: 'raven' }, shoulders: { color: '#ece6da', accent: '#e8c46a' }, weapon: 'spear', weaponColor: '#ffe8a0', weaponAccent: '#e8c46a', offhand: { kind: 'shield', color: '#ece6da', accent: '#e8c46a' } },
  nephilim_b: { undead: false, outfit: 'robe', skin: '#f0ece0', torso: '#e4dcd0', trim: '#e8c46a', legs: '#c8c0b4', hood: '#f0ebe0', cape: '#c8d4e8', mask: '#e8c46a', eyes: '#fff0b0', weaponColor: '#ece6da', weaponAccent: '#ffe28a', weaponGlow: 1 }, nephilim_chief: { undead: false, outfit: 'plate', skin: '#1c1a26', hair: '#1c1a26', torso: '#e8dcc0', trim: '#e8c46a', metal: '#f0d890', legs: '#c8b890', boots: '#e8c46a', gloves: '#e8c46a', cape: '#6f88b8', eyes: '#fff4c0', helm: { color: '#e8c46a', accent: '#fff4c0', kind: 'crown' }, shoulders: { color: '#e8c46a', accent: '#fff4c0' }, weapon: 'hammer', weaponColor: '#fff0b8', weaponAccent: '#e8c46a', weaponGlow: 1, offhand: undefined },
  ashborn_b: { outfit: 'robe', torso: '#241c24', trim: '#a8322a', legs: '#241c24', hood: '#1c161c', mask: '#d8cdb8', eyes: '#ff5a2a', skin: '#8a7f88', shoulders: undefined, cape: undefined, weapon: 'dagger', offhand: { kind: 'tome', color: '#a8322a', accent: '#e8dcc0' } }, ashborn_chief: { outfit: 'robe', torso: '#1c141c', trim: '#ff7a3a', legs: '#1c141c', hood: '#2a1418', mask: '#e8d8b8', eyes: '#ffb04a', skin: '#8a7f88', shoulders: { color: '#3a1c20', accent: '#ff7a3a' }, cape: '#5a1c1c', weapon: 'scythe', weaponColor: '#ff9a5a', weaponAccent: '#3a2020', weaponGlow: 1, offhand: undefined },
};
export const localLook = (id: LocalId): Look | null => (L[id] ? { ...ENEMY_LOOKS[LOCALS[id].type as keyof typeof ENEMY_LOOKS], ...L[id] } : null);
export function npcLook(n: NpcDef): Look {
  const { look: k } = n, robe = k.kind === 'elder' || k.kind === 'sister';
  return {
    ...base, race: k.race, eyes: k.race === 'upir' ? '#d81224' : k.race === 'nephilim' ? '#ffe28a' : k.race === 'ashborn' ? '#ff8a2e' : undefined, muzzle: k.race === 'vargr' ? blend(k.skin, '#efe9e2', 0.4) : undefined, outfit: k.kind === 'guard' ? 'plate' : robe ? 'robe' : 'cloth', female: k.female, skin: k.skin, hair: k.hair, hairStyle: k.kind === 'smith' ? 3 : k.kind === 'keeper' ? 2 : n.id === 'anwen' ? 4 : robe ? 1 : 0, torso: k.robe, trim: k.trim, gloves: 'skin',
    beard: k.kind === 'smith' || n.id === 'milo', apron: k.kind === 'smith' ? '#6a4530' : k.kind === 'keeper' ? '#efe3c8' : undefined, hood: k.kind === 'sister' ? '#4f6fb8' : undefined,
    helm: k.kind === 'guard' ? { color: '#9aa3b2', accent: '#c9a24d', kind: 'open' } : undefined, shoulders: k.kind === 'guard' ? { color: '#9aa3b2', accent: '#c9a24d' } : undefined, cape: k.kind === 'elder' ? '#3c2150' : k.kind === 'guard' ? '#2b4766' : undefined,
    weapon: k.staff ? 'staff' : k.kind === 'smith' ? 'hammer' : k.kind === 'guard' ? 'spear' : 'none', weaponColor: k.staff ? '#6a4a34' : '#9aa3b2', weaponAccent: k.staff ? '#ffcf6a' : '#c9a24d',
  };
}
/** How somebody holds what they carry, which decides how they stand and strike. */
export const gripOf = (l: Look): Grip => (l.weapon === 'bow' ? 'bow' : l.weapon === 'staff' ? 'staff' : l.weapon === 'greataxe' || l.weapon === 'greatsword' || l.weapon === 'scythe' || (l.weapon === 'spear' && !l.offhand) ? 'two' : l.offhand?.kind === 'dagger' ? 'twin' : l.weapon === 'none' ? 'none' : 'one');
export const buildHumanoid = (l: Look, shared?: Body) => { const r = new Rig(heroic(bonesOf(l), l).bones, shared ?? humanoidGeometry(l), 0.94); return dressed(r, l); };
/** Tells the body what it wears now, for the poses, and which painting covers it. */
export function dressed(r: Rig, l: Look) { r.grip = gripOf(l); r.undead = !!l.undead; r.shielded = l.offhand?.kind === 'shield'; r.painting = l.race === 'vargr' ? beastPainting : heroPainting; return r; }
