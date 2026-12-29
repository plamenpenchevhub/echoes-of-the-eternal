import * as THREE from 'three';
import { clamp, lerp, smoothstep, TAU } from '@echoes/shared';
import { type Clip, Moment, PEOPLE, read, TRACKS, WOLF } from './motion';
import type { Grip, Pose, Rig } from './Rig';

export type ActionKind = 'melee' | 'bash' | 'cast' | 'raise' | 'bow' | 'heavy' | 'slam' | 'hurt' | 'twin' | 'low' | 'fling' | 'draw' | 'heart' | 'burst' | 'sweep' | 'plant' | 'lift';
export interface AnimState {
  /** Horizontal speed in m/s and heading relative to where the body faces. */
  speed: number; heading: number; airborne: boolean; vy: number;
  action: { kind: ActionKind; t: number; wind: number; hit: number; /** Which variation of the move to show. */ n: number } | null;
  casting: boolean; stunned: boolean; /** Head thrown back, calling the others. */ howl?: boolean; combat: boolean; dead: number; dodge: number; /** Seconds spent in a whirlwind, or 0. */ spin: number; phase: number; time: number; idleStyle?: 'npc' | 'smith'; /** Someone is close enough to talk to. */ near?: boolean;
  /** Counts the moves played, so that blows do not all look the same. */
  count: number; /** What the animation remembers from one frame to the next. */ body?: Memory;
}
export const newAnim = (): AnimState => ({ speed: 0, heading: 0, airborne: false, vy: 0, action: null, casting: false, stunned: false, combat: false, dead: -1, dodge: 0, spin: 0, phase: 0, time: Math.random() * 10, count: 0 });
export function play(a: AnimState, kind: ActionKind, wind: number, hit = 0.28) { a.action = { kind, t: 0, wind, hit, n: a.count++ }; }
export const DODGE_TIME = 0.42;

/* ---------- Moves ---------- */
/** One way to show an action, in seconds of the clip: the end of the backswing, the blow, and where the body is at ease again. */
interface Move { clip: string; top: number; hit: number; end: number; /** Speed after the blow. */ rate?: number }
const M = (clip: string, top: number, hit: number, end: number, rate = 1.15): Move => ({ clip, top, hit, end, rate });
const SLICE = M('slice', 0.27, 0.43, 0.95), CUT = M('cut', 0.17, 0.3, 0.95), CHOP = M('chop', 0.5, 0.63, 1.05), STAB = M('stab', 0.27, 0.43, 1), SLICE2 = M('slice2', 0.27, 0.43, 1.05), CHOP2 = M('chop2', 0.65, 0.83, 1.5), STAB2 = M('stab2', 0.27, 0.43, 1.05);
const TWIN = M('twin', 0.45, 0.62, 1.1), TWINCHOP = M('twinChop', 0.37, 0.52, 1.2), PUNCH = M('punch', 0.3, 0.45, 1.05), ZAP = M('zap', 0, 0.13, 0.85), THROW = M('throw', 0.57, 0.72, 1.25), RAISE = M('raise', 0.05, 0.3, 1.2), RELEASE = M('loose', 0, 0.07, 0.75);
const MOVES: Record<ActionKind, (g: Grip) => Move[]> = {
  melee: (g) => (g === 'two' || g === 'staff' ? [SLICE2, STAB2] : g === 'twin' ? [SLICE, TWIN] : g === 'none' ? [PUNCH] : [SLICE, CUT, CHOP]),
  heavy: (g) => (g === 'two' || g === 'staff' ? [CHOP2] : [CHOP]), slam: () => [CHOP2], bash: () => [M('bash', 0.27, 0.43, 0.95)],
  cast: () => [ZAP], raise: () => [RAISE], bow: () => [RELEASE], twin: () => [TWIN, TWINCHOP], low: (g) => (g === 'two' ? [STAB2] : [CUT, STAB]), fling: () => [THROW], sweep: () => [SLICE2],
  draw: () => [ZAP], heart: () => [RAISE], burst: () => [RAISE], plant: () => [CHOP2], lift: () => [M('summon', 2.75, 3.0, 4.1)], hurt: () => [M('hitA', 0, 0.07, 0.5), M('hitB', 0, 0.07, 0.6)],
};
/** Where in its clip a move is, `t` seconds after it began, and how long it lasts. Long wind-ups are held at the top, so that an enemy's blow can be read. */
function timing(m: Move, wind: number, t: number) {
  const lead = Math.max(wind, 0.15), snap = Math.min(0.17, lead), rate = m.rate ?? 1;
  const at = t < lead - snap ? m.top * smoothstep(0, (lead - snap) * 0.75, t) : t < lead ? lerp(m.top, m.hit, (t - lead + snap) / snap) : m.hit + (t - lead) * rate;
  return { at, last: lead + (m.end - m.hit) / rate };
}

/* ---------- Working space ---------- */
const N = TRACKS.people.length, T = Object.fromEntries(TRACKS.people.map((n, i) => [n, i])) as Record<string, number>, LEGS = ['legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'].map((n) => T[n]), UPPER = ['head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'].map((n) => T[n]);
/** What one body remembers: which state it is in, and the pose it is leaving. */
interface Memory { key: string; from: Moment; fade: number; long: number; base: Moment; act: Moment; left: Moment; leaving: number; n: number; weight: number; step: number; air: number; land: number; talk: number; flow: number; hold: number; aim: number; sway: number; yaw: number; lean: number }
const memory = (count: number): Memory => ({ key: '', from: new Moment(count), fade: 0, long: 0, base: new Moment(count), act: new Moment(count), left: new Moment(count), leaving: 0, n: -1, weight: 0, step: 0, air: 0, land: 0, talk: 0, flow: 0, hold: 0, aim: 0, sway: 0, yaw: NaN, lean: 0 });
const pose = new Moment(N), other = new Moment(N), q = [0, 1, 2, 3, 4, 5].map(() => new THREE.Quaternion()), e = new THREE.Euler(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const get = (m: Moment, i: number, out: THREE.Quaternion) => out.fromArray(m.turns, i * 4), put = (m: Moment, i: number, x: THREE.Quaternion) => x.toArray(m.turns, i * 4);
/** Turns a track further, about the axes of the bone it hangs on. */
const add = (m: Moment, i: number, x: number, y: number, z: number) => put(m, i, get(m, i, q[5]).premultiply(q[4].setFromEuler(e.set(x, y, z))));
const ease = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt));

/** Moves some bones towards a pose worked out by hand. */
function blendTo(m: Moment, p: Pose, k: number) { if (k > 0.01) for (const n in p) { const i = T[n]; put(m, i, get(m, i, q[0]).slerp(q[1].setFromEuler(e.set(...p[n])), k)); } }
/** Arms in a jump, and a shield held in front of the hip instead of the face. */
const AIR: Pose = { armL: [-0.5, 0, 0.5], armR: [-0.35, 0, -0.55], foreL: [-0.8, 0, 0], foreR: [-0.6, 0, 0] }, GUARD: Pose = { armL: [-0.35, 0, 0.3], foreL: [-0.95, 0, 0], handL: [0, 0, 0] };

/** Small habits of villagers: folded arms, a hand on the hip, a thoughtful look, and open hands while they talk to someone. */
function habits(m: Moment, a: AnimState, talk: number) {
  const t = a.time, turn = Math.floor(t / 7), u = (t / 7) % 1, k = smoothstep(0.04, 0.14, u) * (1 - smoothstep(0.82, 0.94, u)) * (1 - talk), kind = (turn * 7 + 3) % 5, w = Math.sin(t * 0.55), g = Math.sin(t * 2.3), h = Math.sin(t * 1.7 + 1);
  const set = (p: Pose, f: number) => blendTo(m, p, f);
  if (kind === 0) set({ armL: [-0.75, 0, -0.32], foreL: [-1.55, 0, 0], armR: [-0.85, 0, 0.32], foreR: [-1.5, 0, 0] }, k);
  else if (kind === 1) set({ armL: [-0.1, 0, 0.68], foreL: [-1.4, 0, 0] }, k);
  else if (kind === 2) { set({ armL: [-0.6, 0, -0.17], foreL: [-2.2, 0, 0] }, k); add(m, T.head, 0.16 * k, 0.15 * k, 0.08 * k); }
  else if (kind === 3) add(m, T.head, -0.18 * k, w * 0.5 * k, 0);
  set({ armR: [-0.45 - g * 0.16, 0, -0.22], foreR: [-1.05 - g * 0.25, 0, 0], armL: [-0.2 - h * 0.12, 0, 0.18], foreL: [-0.7 - h * 0.3, 0, 0] }, talk); add(m, T.head, Math.sin(t * 2.1) * 0.06 * talk, Math.sin(t * 0.45) * 0.22 * (1 - talk), h * 0.05 * talk);
}

/** Walking, jogging and sprinting run in step with each other. The legs turn towards where the body goes, and backwards they run in reverse. */
function travel(rig: Rig, a: AnimState, dt: number, scale: number, out: Moment) {
  const s = a.speed, size = (rig.hips / 0.95) * scale, own = s / size, slow = PEOPLE.walk, limp = rig.undead ? 0.4 : 0, fast = smoothstep(1.6, 3.6, own), dash = smoothstep(5.9, 7.1, own);
  const turn = Math.atan2(Math.sin(a.heading), Math.cos(a.heading)), back = Math.abs(turn) > 1.75, side = clamp(back ? turn - Math.sign(turn) * Math.PI : turn, -1.2, 1.2);
  const stride = lerp(lerp(slow.stride * (1.1 + limp * 0.75), PEOPLE.jog.stride, fast), PEOPLE.sprint.stride, dash) * (back ? 0.8 : 1), m = a.body!; a.phase = (a.phase + ((dt * own) / stride) * (back ? -1 : 1) + 1) % 1;
  const at = (c: Clip) => a.phase * c.length; read(slow, at(slow), out); add(out, T.spine, -0.1, 0, 0); if (limp) out.mix(read(PEOPLE.shuffle, at(PEOPLE.shuffle), other), limp); if (fast > 0) out.mix(read(PEOPLE.jog, at(PEOPLE.jog), other), fast); if (dash > 0) out.mix(read(PEOPLE.sprint, at(PEOPLE.sprint), other), dash);
  // Hips and legs face the way they run, the chest keeps looking ahead
  m.sway = ease(m.sway, side, 12, dt); if (Math.abs(m.sway) > 0.01) { get(out, T.hips, q[0]); q[1].setFromAxisAngle(Y, m.sway * 0.85); put(out, T.hips, q[0].premultiply(q[1])); get(out, T.spine, q[2]); q[1].copy(q[0]).invert().multiply(q[3].setFromAxisAngle(Y, -m.sway * 0.7)).multiply(q[0]); put(out, T.spine, q[2].premultiply(q[1])); }
  if (back) { add(out, T.spine, -0.3 * fast, 0, 0); add(out, T.head, 0.12 * fast, 0, 0); }
}

const READY: Record<Grip, string> = { none: 'ready1', one: 'ready1', twin: 'ready1', two: 'ready2', staff: 'ready2', bow: 'readyBow' };
/** The pose of the whole body before any blow or spell. */
function stance(rig: Rig, a: AnimState, dt: number, scale: number, m: Memory, out: Moment): [key: string, blend: number] {
  const t = a.time;
  if (a.dead >= 0) { a.dead += dt; read(rig.undead ? PEOPLE.fallApart : PEOPLE.die, a.dead * (rig.undead ? 1.2 : 1.5), out); return ['dead', 0.12]; }
  if (a.dodge > 0) { a.dodge = Math.max(0, a.dodge - dt); roll(1 - a.dodge / DODGE_TIME, out); return ['dodge', 0.05]; }
  if (a.spin > 0) { read(PEOPLE.whirl, a.spin * 1.35, out); return ['spin', 0.12]; }
  if (a.airborne) { m.air += dt; m.land = 0.32; read(PEOPLE.leap, 0.37 + m.air, out); const k = smoothstep(0.12, 0.3, m.air); if (k > 0) out.mix(read(PEOPLE.fall, t, other), k); blendTo(out, AIR, 0.6); add(out, T.spine, 0.12, 0, 0); return ['air', 0.08]; }
  m.air = 0;
  if (a.stunned) { read(PEOPLE.idle, t, out); add(out, T.spine, 0.32, Math.sin(t * 2.5) * 0.12, Math.cos(t * 2.5) * 0.08); add(out, T.head, 0.35, Math.sin(t * 5) * 0.3, 0.2 * Math.cos(t * 5)); return ['stun', 0.15]; }
  if (a.idleStyle === 'smith' && !a.near) { read(PEOPLE.hammer, t, out); return ['smith', 0.3]; }
  if (a.speed > 0.25) { travel(rig, a, dt, scale, out); m.land = Math.max(0, m.land - dt); return ['move', 0.14]; }
  a.phase = 0; m.sway = 0;
  if (m.land > 0) { m.land = Math.max(0, m.land - dt); read(PEOPLE.land, 0.07 + (0.32 - m.land) * 1.4, out); return ['land', 0.05]; }
  if (a.combat && !a.idleStyle) { read(PEOPLE[READY[rig.grip]], t * 0.8, out); if (rig.bones.shield && rig.shielded) blendTo(out, GUARD, 0.75); return ['ready', 0.18]; }
  read(rig.undead ? PEOPLE.lurk : PEOPLE.idle, t, out);
  if (a.idleStyle) { m.talk = ease(m.talk, a.near ? 1 : 0, 6, dt); habits(out, a, m.talk); }
  return ['idle', 0.22];
}
/** A roll over the shoulder: down, round in a tight ball, and up on the feet again. */
function roll(u: number, out: Moment) {
  const tuck = smoothstep(0, 0.22, u) * (1 - smoothstep(0.7, 1, u)), spin = smoothstep(0.05, 0.92, u) * TAU, set = (n: string, x: number, y = 0, z = 0) => put(out, T[n], q[0].setFromEuler(e.set(x, y, z)));
  set('hips', spin, 0, 0.25 * tuck); set('spine', 0.25 + 0.75 * tuck, 0.2 * tuck, 0); set('head', 0.55 * tuck); for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, first = s === 'L' ? 1 : 0.85; set('leg' + s, -0.35 - 1.75 * tuck * first, 0, 0.06 * k); set('shin' + s, 0.5 + 1.75 * tuck); set('foot' + s, 0.3 * tuck); set('arm' + s, -0.3 - 0.95 * tuck, 0, 0.18 * k); set('fore' + s, -0.6 - 0.9 * tuck, 0, 0); set('hand' + s, 0); }
  out.lift.set(0, -0.08 - 0.42 * tuck, 0);
}

/** Works out the pose of a person and puts the body into it. Moves blend into each other: legs keep running while the arms strike. */
export function animateHumanoid(rig: Rig, a: AnimState, dt: number, scale = 1) {
  const m = (a.body ??= memory(N)), last = m.key; a.time += dt;
  const [key, blend] = stance(rig, a, dt, scale, m, pose);
  if (key !== last) { if (last) { m.from.copy(m.base); m.fade = m.long = blend; } m.key = key; }
  if (m.fade > 0) { m.fade = Math.max(0, m.fade - dt); pose.mix(m.from, smoothstep(0, 1, m.fade / m.long)); } m.base.copy(pose);

  // Blows and spells lie on top. The whole body strikes when it stands, and only the upper half when it runs.
  const act = a.action, free = a.dead < 0 && a.dodge <= 0 && a.spin <= 0 && !a.stunned; let want = 0, rate = 9;
  if (act && free) {
    const list = MOVES[act.kind](rig.grip), move = list[act.n % list.length], fresh = m.n !== act.n; if (fresh) { m.n = act.n; if (m.weight > 0.05) { m.left.copy(m.act); m.leaving = 1; } }
    act.t += dt; let { at, last: end } = timing(move, act.wind, act.t); // eslint-disable-line prefer-const
    if (act.kind === 'bow' && act.wind > 0.3 && act.t < act.wind) read(PEOPLE.draw, Math.min(1.3, (act.t / act.wind) * 1.5), other); else read(PEOPLE[move.clip], at, other); m.act.copy(other);
    if (m.leaving > 0) { m.leaving = Math.max(0, m.leaving - dt / 0.09); m.act.mix(m.left, m.leaving); }
    want = act.t < end - 0.16 ? (act.kind === 'hurt' ? 0.75 : 1) : 0; rate = want ? 22 : 11; if (act.t > end) a.action = null;
  } else { if (!free) { a.action = null; rate = 25; } if (a.casting && free) { read(PEOPLE.chant, a.time, m.act); add(m.act, T.armL, -0.35 + Math.sin(a.time * 5) * 0.12, 0, Math.cos(a.time * 5) * 0.12); want = 1; rate = 10; } }
  m.weight = ease(m.weight, want, rate, dt); if (m.weight < 0.01) m.weight = 0;
  if (m.weight > 0) {
    const w = m.weight, legs = w * (a.airborne ? 0 : 1 - smoothstep(0.3, 1.8, a.speed)) * (act?.kind === 'hurt' ? 0.5 : 1);
    // The chest turns as the move wants it, whatever the hips are doing
    get(pose, T.hips, q[0]); get(pose, T.spine, q[1]).premultiply(q[0]); get(m.act, T.hips, q[2]); get(m.act, T.spine, q[3]).premultiply(q[2]); q[1].slerp(q[3], w); q[0].slerp(q[2], legs); put(pose, T.hips, q[0]); put(pose, T.spine, q[1].premultiply(q[0].invert()));
    for (const i of LEGS) pose.mixOne(m.act, i, legs); pose.lift.lerp(m.act.lift, legs); for (const i of UPPER) pose.mixOne(m.act, i, w);
  }

  // Lean into turns
  const yaw = rig.root.rotation.y; if (dt > 0) { const turned = Number.isNaN(m.yaw) ? 0 : Math.atan2(Math.sin(yaw - m.yaw), Math.cos(yaw - m.yaw)) / dt; m.lean = ease(m.lean, a.dodge > 0 || a.dead >= 0 ? 0 : clamp(turned * a.speed * 0.006, -0.2, 0.2), 8, dt); m.yaw = yaw; } if (Math.abs(m.lean) > 0.003) add(pose, T.hips, 0, 0, -m.lean);
  rig.pose(TRACKS.people, pose.turns, pose.lift); trail(rig, a, m, dt);
  // The second hand holds on to long weapons, except while it runs or works a spell
  if (rig.grip === 'two' || rig.grip === 'staff') { const both = free && (act ? BOTH.has(MOVES[act.kind](rig.grip)[act.n % MOVES[act.kind](rig.grip).length].clip) : !a.casting && key === 'ready' && m.weight < 0.4) || a.spin > 0; m.hold = ease(m.hold, both ? 1 : 0, 14, dt); if (m.hold > 0.02) hold(rig, m.hold); }
}
const BOTH = new Set(['slice2', 'chop2', 'stab2']);
const P = Array.from({ length: 6 }, () => new THREE.Vector3());
/** Reaches for the shaft below the right hand with the left one, by bending shoulder and elbow. The elbow points down and out. */
function hold(rig: Rig, k: number) {
  const { armL, foreL, shield, weapon } = rig.bones, [S, E, W, G, d, x] = P; rig.root.updateWorldMatrix(false, false); weapon.updateWorldMatrix(true, false); shield.updateWorldMatrix(true, false);
  S.setFromMatrixPosition(armL.matrixWorld); E.setFromMatrixPosition(foreL.matrixWorld); W.setFromMatrixPosition(shield.matrixWorld); G.set(0, -0.08, -0.32).applyMatrix4(weapon.matrixWorld).lerp(W, 1 - k);
  const a = S.distanceTo(E), b = E.distanceTo(W), reach = Math.min(S.distanceTo(G), (a + b) * 0.985), turnWorld = (bone: THREE.Bone, from: THREE.Vector3, to: THREE.Vector3) => { q[0].setFromUnitVectors(from.normalize(), to.normalize()); bone.parent!.getWorldQuaternion(q[1]); q[2].copy(q[1]).invert().multiply(q[0]).multiply(q[1]); bone.quaternion.premultiply(q[2]); bone.updateWorldMatrix(false, true); };
  // Elbow first: where it has to be for both halves to reach
  d.subVectors(G, S).normalize(); const along = (a * a - b * b + reach * reach) / (2 * reach), out = Math.sqrt(Math.max(0, a * a - along * along)); x.set(0.45, -1, 0.1).transformDirection(rig.root.matrixWorld); x.addScaledVector(d, -x.dot(d)).normalize().multiplyScalar(out).addScaledVector(d, along);
  turnWorld(armL, E.sub(S), x); E.setFromMatrixPosition(foreL.matrixWorld); W.setFromMatrixPosition(shield.matrixWorld); turnWorld(foreL, W.sub(E), G.sub(E));
}
/** Capes hang down and stream behind, whatever the back is doing. Tails swing with the steps. */
function trail(rig: Rig, a: AnimState, m: Memory, dt: number) {
  const t = a.time, { cape, tail, weapon } = rig.bones, flow = a.dodge > 0 ? 0.9 : a.spin > 0 ? 1 : a.airborne ? 0.55 - clamp(a.vy / 8, -1, 1) * 0.45 : Math.min(1, a.speed / 7.3) * 0.75; m.flow = ease(m.flow, flow, 7, dt);
  if (cape) { get(pose, T.hips, q[0]).multiply(get(pose, T.spine, q[1])); v.set(0, 0, 1).applyQuaternion(q[0]); const bow = Math.atan2(-v.y, Math.hypot(v.x, v.z)) * (v.z < 0 && a.dead < 0 && a.dodge > 0 ? 0 : 1); cape.rotation.set(clamp(m.flow - bow * 0.9 + Math.sin(t * (1.3 + m.flow * 6)) * (0.03 + m.flow * 0.04), 0.03, 1.3), 0, Math.sin(a.phase * TAU) * 0.06 * m.flow); }
  if (tail) tail.rotation.set(Math.sin(t * 1.7) * 0.06 + m.flow * 0.7, Math.sin(t * 2.3) * 0.16 + Math.sin(a.phase * TAU) * 0.16 * m.flow, 0);
  // A bow is carried along the leg and turned upright to aim
  if (weapon) { m.aim = ease(m.aim, rig.grip === 'bow' && (m.key === 'ready' || (m.weight > 0.2 && a.action?.kind !== 'hurt')) ? 1 : 0, 14, dt); weapon.rotation.set(0.25, (m.aim * Math.PI) / 2, 0, 'YXZ'); }
}

/* ---------- Wolves ---------- */
const WN = TRACKS.wolf.length, wpose = new Moment(WN), wother = new Moment(WN), WT = Object.fromEntries(TRACKS.wolf.map((n, i) => [n, i])) as Record<string, number>;
export function animateWolf(rig: Rig, a: AnimState, dt: number, scale = 1) {
  if (a.body && a.body.base.count !== WN) a.body = undefined; const m = (a.body ??= memory(WN)), t = (a.time += dt), size = scale * 1.35; let key = 'idle', blend = 0.2;
  if (a.dead >= 0) { a.dead += dt; read(WOLF.die, a.dead * 1.3, wpose); key = 'dead'; blend = 0.08; }
  else if (a.airborne) { m.air += dt; read(WOLF.leap, 0.25 + m.air * 0.6, wpose); key = 'air'; blend = 0.1; }
  else if (a.speed > 0.25) { m.air = 0; const run = smoothstep(1.8, 3.6, a.speed / size), stride = lerp(WOLF.walk.stride, WOLF.gallop.stride, run); a.phase = (a.phase + (dt * a.speed) / size / stride) % 1; read(WOLF.walk, a.phase * WOLF.walk.length, wpose); if (run > 0) wpose.mix(read(WOLF.gallop, a.phase * WOLF.gallop.length, wother), run); key = 'move'; }
  else { m.air = 0; read(a.combat ? WOLF.sniff : WOLF.idle, t, wpose); if (a.combat) key = 'ready'; }
  if (a.howl) add(wpose, WT.neck, -0.95, Math.sin(t * 9) * 0.05, 0); else if (a.stunned) { add(wpose, WT.neck, 0.4, Math.sin(t * 5) * 0.3, 0); }
  if (key !== m.key) { if (m.key) { m.from.copy(m.base); m.fade = m.long = blend; } m.key = key; } if (m.fade > 0) { m.fade = Math.max(0, m.fade - dt); wpose.mix(m.from, smoothstep(0, 1, m.fade / m.long)); } m.base.copy(wpose);
  const act = a.action; let want = 0;
  if (act && a.dead < 0) {
    if (m.n !== act.n) { m.n = act.n; if (m.weight > 0.05) { m.left.copy(m.act); m.leaving = 1; } } act.t += dt; const hurt = act.kind === 'hurt', { at, last } = timing(hurt ? { clip: 'hit', top: 0, hit: 0.1, end: 0.5 } : { clip: 'bite', top: 0.35, hit: 0.55, end: 1.1, rate: 1.2 }, act.wind, act.t);
    read(hurt ? WOLF.hit : WOLF.bite, at, m.act); if (m.leaving > 0) { m.leaving = Math.max(0, m.leaving - dt / 0.09); m.act.mix(m.left, m.leaving); } want = act.t < last - 0.15 ? 1 : 0; if (act.t > last) a.action = null;
  } else if (act) a.action = null;
  m.weight = ease(m.weight, want, want ? 22 : 10, dt); if (m.weight < 0.01) m.weight = 0;
  if (m.weight > 0) { const move = smoothstep(0.3, 2, a.speed); for (let i = 0; i < WN; i++) wpose.mixOne(m.act, i, m.weight * (i >= WT.fl ? 1 - move : 1) * (act?.kind === 'hurt' ? 0.55 : 1)); wpose.lift.lerp(m.act.lift, m.weight * (1 - move * 0.6)); if (act && act.kind !== 'hurt') { const lead = Math.max(act.wind, 0.15); wpose.lift.z += 0.4 * smoothstep(lead - 0.12, lead, act.t) * (1 - smoothstep(lead + 0.12, lead + 0.45, act.t)); } }
  rig.pose(TRACKS.wolf, wpose.turns, wpose.lift); const jaw = rig.bones.jaw; if (jaw) jaw.rotation.set((act && act.kind !== 'hurt' ? 0.6 * m.weight : 0) + Math.min(1, a.speed / 6) * 0.25 + (Math.sin(t * 7) * 0.5 + 0.5) * 0.1, 0, 0);
}
export function animateDummy(rig: Rig, a: AnimState, dt: number) { a.time += dt; if (a.action) { a.action.t += dt; const u = a.action.t; rig.bones.post.rotation.set(Math.sin(u * 22) * 0.22 * Math.exp(-u * 5), 0, Math.cos(u * 17) * 0.08 * Math.exp(-u * 5)); if (u > 1) a.action = null; } }
