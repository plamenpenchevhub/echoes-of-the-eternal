import * as THREE from 'three';
import type { RaceId } from '@echoes/shared';
import type { Warp } from '../render/GeoBuilder';
import type { BoneDef } from './Rig';

/**
 * Turns the realistic bodies into heroes: wide shoulders, heavy forearms, large hands, feet and heads.
 * Everything a character wears goes through the same bend, so clothes, armour, hair and helmets keep fitting.
 */
interface Build { /** Shoulders and chest. */ chest: number; arm: number; fore: number; hand: number; thigh: number; shin: number; foot: number; head: number; neck: number }
const MAN: Build = { chest: 1.2, arm: 1.3, fore: 1.36, hand: 1.34, thigh: 1.13, shin: 1.2, foot: 1.26, head: 1.15, neck: 1.2 };
const WOMAN: Build = { chest: 1.05, arm: 1.1, fore: 1.16, hand: 1.18, thigh: 1.08, shin: 1.12, foot: 1.14, head: 1.15, neck: 1.02 };
/** What each people adds to that, as a share of the difference. */
const PEOPLE: Partial<Record<RaceId, Partial<Build>>> = { elf: { chest: 0.97, arm: 0.92, fore: 0.94, neck: 0.95 }, upir: { chest: 0.98, arm: 0.95, hand: 1.04 }, vargr: { chest: 1.07, arm: 1.08, fore: 1.12, hand: 1.14, head: 1.02, neck: 1.2, foot: 1.08 }, nephilim: { chest: 1.03 }, ashborn: { chest: 1.05, arm: 1.05, fore: 1.04, neck: 1.08 } };

/** A face: how much wider or longer each feature is. Zero leaves it alone. */
interface Face { jaw: number; chin: number; brow: number; eye: number; nose: number; cheek: number; /** Outer corners of the eyes up. */ slant: number; long: number; mouth: number }
const FACE: Record<'man' | 'woman', Face> = { man: { jaw: 0.16, chin: 0.009, brow: 0.009, eye: 0.24, nose: 0.24, cheek: 0.004, slant: 0, long: 0, mouth: 0.12 }, woman: { jaw: -0.03, chin: 0.003, brow: 0.001, eye: 0.2, nose: -0.06, cheek: 0.004, slant: 0.04, long: 0, mouth: 0.1 } };
const FACES: Partial<Record<RaceId, Partial<Face>>> = { elf: { jaw: -0.12, chin: 0.005, brow: -0.001, eye: 0.06, nose: -0.14, cheek: 0.005, slant: 0.2, long: 0.1 }, upir: { jaw: -0.06, chin: 0.007, brow: 0.005, cheek: 0.007, slant: 0.16, long: 0.05 }, nephilim: { eye: 0.06, cheek: 0.002, long: 0.03 }, ashborn: { jaw: 0.1, chin: 0.006, brow: 0.007, nose: 0.08, cheek: 0.004, slant: 0.12 } };

const S = THREE.MathUtils.smoothstep, mix = THREE.MathUtils.lerp, bump = (d: number, r: number) => Math.exp(-(d * d) / (r * r));
/** `y` of the eyes, nose tip and mouth above the head joint. */
const SPOTS = { man: { eye: [0.0345, 0.139, 0.066], nose: [0.095, 0.143], mouth: 0.062 }, woman: { eye: [0.0345, 0.14, 0.06], nose: [0.1, 0.138], mouth: 0.077 } } as const;

export function heroic(defs: BoneDef[], who: { female?: boolean; race?: RaceId; undead?: boolean }): { bones: BoneDef[]; warp: Warp } {
  const sex = who.female ? 'woman' : 'man', own = (who.race && PEOPLE[who.race]) || {}, k = { ...(who.female ? WOMAN : MAN) }, f = { ...FACE[sex] }, more = (who.race && FACES[who.race]) || {}, plain = !!who.undead || who.race === 'vargr';
  for (const n of Object.keys(own) as (keyof Build)[]) k[n] *= own[n]!; for (const n of Object.keys(more) as (keyof Face)[]) f[n] += more[n]!;
  const at = Object.fromEntries(defs.map((d) => [d.name, new THREE.Vector3(...d.at)])) as Record<string, THREE.Vector3>, to: Record<string, THREE.Vector3> = {}, spot = SPOTS[sex], waist = at.spine.y, top = at.armL.y;

  const trunk = (p: THREE.Vector3) => { const up = S(p.y, waist - 0.02, top - 0.06), neck = S(p.y, at.head.y - 0.09, at.head.y - 0.03) * (1 - S(Math.abs(p.x), 0.07, 0.12)), wide = mix(mix(1.02, k.chest, up), k.neck, neck), deep = mix(mix(1.03, 1 + (k.chest - 1) * 0.8, up), k.neck, neck); p.x *= wide; p.z = at.spine.z + (p.z - at.spine.z) * deep; };
  const cloak = (p: THREE.Vector3) => { const up = S(p.y, 0.3, top); p.x *= mix(1.16, k.chest, up); p.z = at.spine.z + (p.z - at.spine.z) * mix(1.04, 1 + (k.chest - 1) * 0.8, up) - 0.008; };
  /** Thickens a limb around the line from one joint to the next. */
  const limb = (from: string, end: string, thick: (t: number) => number) => { const a = at[from], d = at[end].clone().sub(a), len = d.lengthSq(), m = new THREE.Vector3(); return (p: THREE.Vector3) => { const t = m.copy(p).sub(a).dot(d) / len, s = thick(t); m.copy(d).multiplyScalar(t); p.sub(a).sub(m).multiplyScalar(s).add(m).add(to[from]); }; };
  const grow = (joint: string, s: number) => (p: THREE.Vector3) => { p.sub(at[joint]).multiplyScalar(s).add(to[joint]); };

  const face = (p: THREE.Vector3) => {
    const y0 = at.head.y, side = Math.sign(p.x) || 1; let x = Math.abs(p.x), y = p.y - y0, z = p.z; const front = S(z, -0.02, 0.05), ex = spot.eye[0], ey = spot.eye[1];
    // Jaw and chin
    const low = 1 - S(y, spot.mouth + 0.005, ey - 0.012), jaw = low * S(y, -0.02, 0.015); x *= 1 + f.jaw * jaw * S(z, -0.05, 0.02); const chin = bump(y - (spot.mouth - 0.035), 0.022) * bump(x, 0.04) * front; z += f.chin * chin; y -= f.chin * 0.7 * chin;
    // Eyes grow around their middle, and their outer corners rise
    const dx = x - ex, dy = y - ey, near = (1 - S(Math.hypot(dx, dy * 1.15), 0.02, 0.05)) * front * S(x, 0.001, 0.024); x = ex + dx * (1 + f.eye * near); y = ey + dy * (1 + f.eye * 1.08 * near) + dx * f.slant * near;
    z += f.brow * bump(y - (ey + 0.026), 0.014) * (1 - S(x, 0.05, 0.075)) * front;
    // Nose, cheekbones, mouth
    const nose = bump(y - spot.nose[0], 0.026) * bump(x, 0.026) * S(z, 0.075, 0.1); x *= 1 + f.nose * nose; z += f.nose * 0.03 * nose; const cheek = bump(y - (ey - 0.032), 0.02) * bump(x - 0.056, 0.026) * front; x += f.cheek * cheek; z += f.cheek * 0.8 * cheek; x *= 1 + f.mouth * bump(y - spot.mouth, 0.014) * (1 - S(x, 0.03, 0.05)) * front;
    // A long face stretches between the eyes and the chin
    y -= f.long * 0.35 * Math.max(0, ey - y) * S(y, -0.03, 0.02); p.set(side * x, y0 + y, z);
  };
  const joint = (n: string, by: (p: THREE.Vector3) => void) => { to[n] = at[n].clone(); by(to[n]); };
  for (const n of ['hips', 'spine', 'head', 'armL', 'armR', 'tail']) joint(n, trunk); joint('cape', cloak);
  const does: Record<string, (p: THREE.Vector3) => void> = { hips: trunk, spine: trunk, tail: grow('tail', 1.1), cape: cloak, head: (p) => { if (!plain) face(p); const s = mix(k.neck, k.head, S(p.y, at.head.y - 0.07, at.head.y + 0.02)); p.x *= s; p.z = at.head.z + (p.z - at.head.z) * s; p.y = to.head.y + (p.y - at.head.y) * k.head; } };
  for (const s of ['L', 'R']) {
    const arm = 'arm' + s, fore = 'fore' + s, leg = 'leg' + s, shin = 'shin' + s, grip = s === 'L' ? 'shield' : 'weapon', X = Math.sign(at[leg].x);
    does[arm] = limb(arm, fore, (t) => mix(k.arm, mix(k.arm, k.fore, 0.5), S(t, 0.2, 1))); joint(fore, does[arm]);
    // The hand sits a little past the middle of the way to the grip, and grows in every direction
    const wrist = 0.72, out = limb(fore, grip, (t) => mix(k.fore, k.hand, S(t, 0, wrist))), d = at[grip].clone().sub(at[fore]).multiplyScalar(k.hand - 1), dl = at[grip].clone().sub(at[fore]); does[fore] = (p) => { const t = Math.max(0, dlDot(p, at[fore], dl) - wrist); out(p); p.addScaledVector(d, t); }; joint(grip, does[fore]);
    does[grip] = grow(grip, 1); to[leg] = at[leg].clone(); to[leg].x += X * 0.012; to[shin] = at[shin].clone(); to[shin].x += X * 0.02;
    does[leg] = (p) => { const t = 1 - S(p.y, at[shin].y, at[leg].y - 0.08), s = mix(1 + (k.thigh - 1) * 0.6, k.thigh, t); p.x = mix(to[leg].x, to[shin].x, t) + (p.x - mix(at[leg].x, at[shin].x, t)) * s; p.z = at[leg].z + (p.z - at[leg].z) * s; };
    does[shin] = (p) => { const t = 1 - S(p.y, 0.1, 0.4), s = mix(mix(k.thigh, k.shin, S(at[shin].y - p.y, 0, 0.12)), k.foot, t); p.x = to[shin].x + (p.x - at[shin].x) * s; p.z = at[shin].z + (p.z - at[shin].z) * s; if (p.y > 0.02 && p.y < 0.2) p.y += (k.foot - 1) * 0.12 * bump(p.y - 0.08, 0.05); };
  }
  // Hands and feet move like the end of the limb they belong to
  const index = Object.fromEntries(defs.map((d, i) => [d.name, i])), ends: ([to: number, share: (p: THREE.Vector3) => number] | undefined)[] = [];
  for (const s of ['L', 'R']) {
    const fore = 'fore' + s, shin = 'shin' + s, d = at[s === 'L' ? 'shield' : 'weapon'].clone().sub(at[fore]); does['hand' + s] = does[fore]; does['foot' + s] = does[shin]; joint('hand' + s, does[fore]); joint('foot' + s, does[shin]);
    ends[index[fore]] = [index['hand' + s], (p) => S(dlDot(p, at[fore], d), 0.62, 0.82)]; ends[index[shin]] = [index['foot' + s], (p) => 1 - S(p.y, 0.07, 0.14)];
  }
  const list = defs.map((d) => does[d.name]);
  return { bones: defs.map((d) => ({ ...d, at: to[d.name].toArray() as [number, number, number] })), warp: Object.assign((p: THREE.Vector3, bone: number) => list[bone](p), { detailed: plain ? -1 : defs.findIndex((d) => d.name === 'head'), split: (p: THREE.Vector3, bone: number): [number, number] | null => { const e = ends[bone]; return e ? [e[0], e[1](p)] : null; } }) };
}
const dlDot = (p: THREE.Vector3, a: THREE.Vector3, d: THREE.Vector3) => ((p.x - a.x) * d.x + (p.y - a.y) * d.y + (p.z - a.z) * d.z) / d.lengthSq();
