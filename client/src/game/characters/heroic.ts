import * as THREE from 'three';
import type { RaceId } from '@echoes/shared';
import type { Warp } from '../render/GeoBuilder';
import type { BoneDef } from './Rig';

/**
 * Joints and shape of a body. People keep the realistic bodies as they were made. A Vargr is bent into a beast: wide shoulders,
 * a thick neck, heavy forearms, large hands and feet. All it wears goes through the same bend, so clothes and armour keep fitting.
 */
interface Build { /** Shoulders and chest. */ chest: number; arm: number; fore: number; hand: number; thigh: number; shin: number; foot: number; head: number; neck: number }
const MAN: Build = { chest: 1.284, arm: 1.404, fore: 1.523, hand: 1.528, thigh: 1.13, shin: 1.2, foot: 1.361, head: 1.173, neck: 1.44 };
const WOMAN: Build = { chest: 1.124, arm: 1.188, fore: 1.299, hand: 1.345, thigh: 1.08, shin: 1.12, foot: 1.231, head: 1.173, neck: 1.224 };

const S = THREE.MathUtils.smoothstep, mix = THREE.MathUtils.lerp, bump = (d: number, r: number) => Math.exp(-(d * d) / (r * r));

export function heroic(defs: BoneDef[], who: { female?: boolean; race?: RaceId }): { bones: BoneDef[]; warp: Warp } {
  const beast = who.race === 'vargr', k = who.female ? WOMAN : MAN;
  const at = Object.fromEntries(defs.map((d) => [d.name, new THREE.Vector3(...d.at)])) as Record<string, THREE.Vector3>, to: Record<string, THREE.Vector3> = {}, waist = at.spine.y, top = at.armL.y;

  const trunk = (p: THREE.Vector3) => { const up = S(p.y, waist - 0.02, top - 0.06), neck = S(p.y, at.head.y - 0.09, at.head.y - 0.03) * (1 - S(Math.abs(p.x), 0.07, 0.12)), wide = mix(mix(1.02, k.chest, up), k.neck, neck), deep = mix(mix(1.03, 1 + (k.chest - 1) * 0.8, up), k.neck, neck); p.x *= wide; p.z = at.spine.z + (p.z - at.spine.z) * deep; };
  const cloak = (p: THREE.Vector3) => { const up = S(p.y, 0.3, top); p.x *= mix(1.16, k.chest, up); p.z = at.spine.z + (p.z - at.spine.z) * mix(1.04, 1 + (k.chest - 1) * 0.8, up) - 0.008; };
  /** Thickens a limb around the line from one joint to the next. */
  const limb = (from: string, end: string, thick: (t: number) => number) => { const a = at[from], d = at[end].clone().sub(a), len = d.lengthSq(), m = new THREE.Vector3(); return (p: THREE.Vector3) => { const t = m.copy(p).sub(a).dot(d) / len, s = thick(t); m.copy(d).multiplyScalar(t); p.sub(a).sub(m).multiplyScalar(s).add(m).add(to[from]); }; };
  const grow = (joint: string, s: number) => (p: THREE.Vector3) => { p.sub(at[joint]).multiplyScalar(s).add(to[joint]); };

  const joint = (n: string, by: (p: THREE.Vector3) => void) => { to[n] = at[n].clone(); by(to[n]); };
  for (const n of ['hips', 'spine', 'head', 'armL', 'armR', 'tail']) joint(n, trunk); joint('cape', cloak);
  const does: Record<string, (p: THREE.Vector3) => void> = { hips: trunk, spine: trunk, tail: grow('tail', 1.1), cape: cloak, head: (p) => { const s = mix(k.neck, k.head, S(p.y, at.head.y - 0.07, at.head.y + 0.02)); p.x *= s; p.z = at.head.z + (p.z - at.head.z) * s; p.y = to.head.y + (p.y - at.head.y) * k.head; } };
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
  const list = defs.map((d) => does[d.name]), split = (p: THREE.Vector3, bone: number): [number, number] | null => { const e = ends[bone]; return e ? [e[0], e[1](p)] : null; };
  return { bones: beast ? defs.map((d) => ({ ...d, at: to[d.name].toArray() as [number, number, number] })) : defs, warp: { bend: beast ? (p, bone) => list[bone](p) : undefined, split } };
}
const dlDot = (p: THREE.Vector3, a: THREE.Vector3, d: THREE.Vector3) => ((p.x - a.x) * d.x + (p.y - a.y) * d.y + (p.z - a.z) * d.z) / d.lengthSq();
