import { clamp, smoothstep, TAU } from '@echoes/shared';
import type { Pose, Rig } from './Rig';

export type ActionKind = 'melee' | 'bash' | 'cast' | 'raise' | 'bow' | 'heavy' | 'slam' | 'hurt' | 'twin' | 'low' | 'fling' | 'draw' | 'heart' | 'burst' | 'sweep' | 'plant' | 'lift';
export interface AnimState {
  /** Horizontal speed in m/s and heading relative to where the body faces. */
  speed: number; heading: number; airborne: boolean; vy: number;
  action: { kind: ActionKind; t: number; wind: number; hit: number } | null;
  casting: boolean; stunned: boolean; combat: boolean; dead: number; dodge: number; /** Seconds spent in a whirlwind, or 0. */ spin: number; phase: number; time: number; idleStyle?: 'npc' | 'smith'; /** Someone is close enough to talk to. */ near?: boolean;
}
export const newAnim = (): AnimState => ({ speed: 0, heading: 0, airborne: false, vy: 0, action: null, casting: false, stunned: false, combat: false, dead: -1, dodge: 0, spin: 0, phase: 0, time: Math.random() * 10 });
export function play(a: AnimState, kind: ActionKind, wind: number, hit = 0.28) { a.action = { kind, t: 0, wind, hit }; }

/** Small habits of villagers: folded arms, a hand on the hip, a thoughtful look, a shift of weight, and open hands while they talk to someone. */
function idle(p: Pose, a: AnimState) {
  const t = a.time, turn = Math.floor(t / 7), u = (t / 7) % 1, k = smoothstep(0.04, 0.14, u) * (1 - smoothstep(0.82, 0.94, u)), kind = (turn * 7 + 3) % 5, w = Math.sin(t * 0.55);
  p.hips = [0, 0, w * 0.035]; p.spine = [p.spine![0], w * 0.06, -w * 0.05]; p.legL![2] += w * 0.03; p.legR![2] += w * 0.03;
  if (a.near) { const g = Math.sin(t * 2.3), h = Math.sin(t * 1.7 + 1); p.armR = [-0.45 - g * 0.16, 0, -0.22]; p.foreR = [-1.05 - g * 0.25, 0, 0]; p.armL = [-0.2 - h * 0.12, 0, 0.18]; p.foreL = [-0.7 - h * 0.3, 0, 0]; p.head = [Math.sin(t * 2.1) * 0.06, 0, h * 0.05]; return; }
  if (kind === 0) { p.armL = [-0.75 * k, 0, 0.13 - 0.45 * k]; p.foreL = [-0.2 - 1.35 * k, 0, 0]; p.armR = [-0.85 * k, 0, -0.13 + 0.45 * k]; p.foreR = [-0.2 - 1.3 * k, 0, 0]; }
  else if (kind === 1) { p.armL = [-0.1, 0, 0.13 + 0.55 * k]; p.foreL = [-0.2 - 1.2 * k, 0, 0]; p.spine![2] += 0.05 * k; }
  else if (kind === 2) { p.armL = [-0.6 * k, 0, 0.13 - 0.3 * k]; p.foreL = [-0.2 - 2 * k, 0, 0]; p.head = [0.16 * k, 0.15 * k, 0.08 * k]; }
  else if (kind === 3) p.head = [-0.18 * k, w * 0.5 * k, 0];
}

/** Procedural humanoid animation. Builds a target pose each frame and lets the rig ease into it. */
export function animateHumanoid(rig: Rig, a: AnimState, dt: number, scale = 1) {
  a.time += dt;
  if (a.action && (a.action.t += dt) > a.action.wind + a.action.hit + 0.1) a.action = null;
  const p: Pose = {}, t = a.time, breath = Math.sin(t * 1.9) * 0.025;
  let y = 0, z = 0, rate = 16;
  if (a.dead >= 0) {
    a.dead += dt; const k = clamp(a.dead / 0.7, 0, 1);
    rig.apply({ hips: [-1.5 * k, 0, 0.15 * k], spine: [-0.12, 0.2, 0], head: [-0.2, 0.5 * k, 0], armL: [-0.5 * k, 0, 1.2 * k], armR: [-0.2, 0, -1.3 * k], foreL: [-0.4, 0, 0], legL: [0.1, 0, 0.18], legR: [-0.25 * k, 0, -0.15], shinR: [0.6 * k, 0, 0] }, 9, dt, [0, -0.45 * k, 0]);
    return;
  }
  const run = smoothstep(0.3, 5, a.speed), sprint = smoothstep(5.5, 7.4, a.speed);
  a.phase = (a.phase + (dt * (a.speed / scale) * 1.42) / (1 + sprint * 0.25)) % TAU;
  const s = Math.sin(a.phase), c = Math.cos(a.phase), back = Math.cos(a.heading) < -0.4 ? -1 : 1, amp = run * (0.72 + sprint * 0.25);
  if (a.speed > 0.2 && !a.airborne) {
    y = Math.abs(c) * 0.055 * run - 0.03 * run;
    p.hips = [0.06 * run + 0.13 * sprint, s * 0.12 * run, 0]; p.spine = [0.07 * run + 0.1 * sprint, -s * 0.22 * run, 0]; p.head = [-0.12 * run - 0.12 * sprint, s * 0.1 * run, 0];
    p.legL = [-s * amp * back, 0, 0]; p.legR = [s * amp * back, 0, 0]; p.shinL = [Math.max(0, c * back) * 1.25 * run + 0.12, 0, 0]; p.shinR = [Math.max(0, -c * back) * 1.25 * run + 0.12, 0, 0];
    p.armL = [s * amp * 0.75, 0, 0.14]; p.armR = [-s * amp * 0.75, 0, -0.14]; p.foreL = [-0.55 * run - 0.4 * sprint, 0, 0]; p.foreR = [-0.55 * run - 0.4 * sprint, 0, 0];
    p.cape = [0.35 * run + 0.35 * sprint + Math.sin(t * 7) * 0.05, 0, s * 0.05];
  } else {
    const st = a.combat ? 1 : 0; y = breath * 0.35 - st * 0.045;
    p.spine = [breath + st * 0.1, st * 0.25, 0]; p.head = [-breath - st * 0.05, st * -0.2 + (a.idleStyle ? Math.sin(t * 0.45) * 0.3 : 0), 0];
    p.armL = [st * -0.45, 0, 0.13 + breath]; p.armR = [st * -0.35, 0, -0.13 - breath]; p.foreL = [-0.2 - st * 0.75, 0, 0]; p.foreR = [-0.2 - st * 0.55, 0, 0];
    p.legL = [st * -0.3, 0, 0.05 + st * 0.05]; p.legR = [st * 0.25, 0, -0.05 - st * 0.05]; p.shinL = [st * 0.3, 0, 0]; p.shinR = [st * 0.25, 0, 0]; p.cape = [0.04 + Math.sin(t * 1.3) * 0.03, 0, 0];
    if (a.idleStyle === 'npc') idle(p, a);
    if (a.idleStyle === 'smith') { const k = (t * 0.9) % 1, u = k < 0.6 ? smoothstep(0, 0.6, k) : 1 - smoothstep(0.6, 0.72, k); p.armR = [-0.5 - u * 1.5, 0, -0.1]; p.foreR = [-0.9 + u * 0.2, 0, 0]; p.spine = [0.2 - u * 0.18, 0.15, 0]; }
  }
  p.weapon = [a.speed > 0.2 ? 0.2 * run : 0.1 - (a.combat ? 0.35 : 0), a.combat && a.speed <= 0.2 ? -0.85 : 0, 0];
  if (a.airborne) { const up = clamp(a.vy / 8, -1, 1); p.legL = [-0.75 - up * 0.2, 0, 0.05]; p.shinL = [1.1, 0, 0]; p.legR = [0.15 - up * 0.25, 0, -0.05]; p.shinR = [0.6, 0, 0]; p.armL = [-0.5, 0, 0.75]; p.armR = [-0.5, 0, -0.75]; p.foreL = p.foreR = [-0.6, 0, 0]; p.spine = [0.12, 0, 0]; p.cape = [0.7 - up * 0.5, 0, 0]; }
  if (a.casting) { const w = Math.sin(t * 9) * 0.06; p.armL = [-1.55 + w, 0, 0.35]; p.armR = [-1.35 - w, 0, -0.3]; p.foreL = [-0.5, 0, 0]; p.foreR = [-0.6, 0, 0]; p.spine = [-0.08, 0, 0]; p.head = [0.05, 0, 0]; }
  p.tail = [Math.sin(t * 1.7) * 0.06 + run * 0.55, Math.sin(t * 2.3) * 0.16 + Math.sin(a.phase) * 0.12 * run, 0];
  const act = a.action;
  if (act) {
    p.weapon = [0, 0, 0];
    // k winds up from 0 to 1, h follows through from 0 to 1
    const k = act.wind > 0 ? smoothstep(0, act.wind * 0.8, act.t) : 1, h = smoothstep(act.wind, act.wind + act.hit * 0.45, act.t); rate = h > 0 ? 34 : 18;
    if (act.kind === 'melee') { p.armR = [-2 * k + 1.75 * h - 0.45 * h, 0, -0.7 * k + 1.2 * h]; p.foreR = [-1.1 * k + 0.95 * h, 0, 0]; p.spine = [0.12 * h, -0.65 * k + 1.25 * h, 0]; p.armL = [-0.4 - 0.3 * h, 0, 0.3]; p.foreL = [-1, 0, 0]; }
    else if (act.kind === 'heavy') { p.armR = [-2.9 * k + 2.3 * h, 0, -0.2]; p.armL = [-2.6 * k + 2 * h, 0, 0.25]; p.foreR = [-0.7 * k + 0.4 * h, 0, 0]; p.foreL = [-0.8 * k + 0.4 * h, 0, 0]; p.spine = [-0.35 * k + 0.95 * h, 0, 0]; p.head = [0.2 * k - 0.4 * h, 0, 0]; y -= 0.12 * h; }
    else if (act.kind === 'slam') { p.armR = [-3 * k + 2.6 * h, 0, -0.15]; p.armL = [-3 * k + 2.6 * h, 0, 0.15]; p.foreR = p.foreL = [-0.4 * k, 0, 0]; p.spine = [-0.5 * k + 1.35 * h, 0, 0]; p.legL = [-0.4, 0, 0.1]; p.shinL = [0.6, 0, 0]; y -= 0.24 * h - 0.05 * k; }
    else if (act.kind === 'bash') { p.armL = [-1.5 * k + 0.1 * h, 0, 0.5 * k - 0.6 * h]; p.foreL = [-1.6 * k + 1.3 * h, 0, 0]; p.spine = [0.25 * h, 0.55 * k - 1.1 * h, 0]; z = 0.16 * h; }
    else if (act.kind === 'cast') { p.armR = [-1.1 * k - 0.45 * h, 0, -0.35 * k + 0.35 * h]; p.foreR = [-1.2 * k + 1.1 * h, 0, 0]; p.spine = [-0.1 * k + 0.2 * h, -0.3 * k + 0.45 * h, 0]; p.armL = [-0.9 * k, 0, 0.5]; p.foreL = [-0.5, 0, 0]; }
    else if (act.kind === 'raise') { p.armR = [-2.7 * k, 0, -0.45]; p.armL = [-2.7 * k, 0, 0.45]; p.foreR = p.foreL = [-0.25, 0, 0]; p.spine = [-0.2 * k + 0.25 * h, 0, 0]; p.head = [-0.3 * k, 0, 0]; }
    else if (act.kind === 'bow') { p.spine = [0, 1.15 * k, 0]; p.head = [0, -1.05 * k, 0]; p.armR = [-0.35, 0, -1.4 * k]; p.foreR = [0, 0, 0]; p.armL = [-1.5 * k, 0, -0.35]; p.foreL = [-1.5 * k + 0.9 * h, 0, 0]; }
    // Two knives, one after the other
    else if (act.kind === 'twin') { const g = smoothstep(act.wind + act.hit * 0.3, act.wind + act.hit * 0.75, act.t); p.armR = [-1.6 * k + 1.1 * h, 0, -0.9 * k + 1.5 * h]; p.foreR = [-1.3 * k + 1.1 * h, 0, 0]; p.armL = [-1.7 + 1.2 * g, 0, 0.95 - 1.5 * g]; p.foreL = [-1.3 + 1.1 * g, 0, 0]; p.spine = [0.3, -0.5 * k + 1.1 * h - 1.2 * g, 0]; p.legL = [-0.5, 0, 0.1]; p.shinL = [0.6, 0, 0]; y -= 0.1 * h; z = 0.14 * h; }
    else if (act.kind === 'low') { p.armR = [-0.9 * k + 0.2 * h, 0, -1.2 * k + 1.7 * h]; p.foreR = [-0.6 * k + 0.5 * h, 0, 0]; p.armL = [-0.5, 0, 0.6]; p.spine = [0.55, -0.7 * k + 1.4 * h, 0]; p.head = [-0.4, 0, 0]; p.legL = [-0.85, 0, 0.12]; p.shinL = [1.1, 0, 0]; p.legR = [0.35, 0, -0.1]; p.shinR = [0.6, 0, 0]; y -= 0.24; }
    else if (act.kind === 'fling') { p.armR = [-2.3 * k + 1.1 * h, 0, -0.5 * k + 0.9 * h]; p.foreR = [-1.5 * k + 1.45 * h, 0, 0]; p.armL = [-1.1 * h, 0, 0.4]; p.spine = [0.15 * h, -0.8 * k + 1.3 * h, 0]; }
    // Hands that take hold of something far away and pull
    else if (act.kind === 'draw') { p.armR = [-1.5 * k + 0.5 * h, 0, -0.1 - 0.2 * h]; p.armL = [-1.5 * k + 0.5 * h, 0, 0.1 + 0.2 * h]; p.foreR = p.foreL = [-1.5 * h, 0, 0]; p.spine = [0.2 * k - 0.4 * h, 0, 0]; }
    else if (act.kind === 'heart') { p.armR = [-0.9 * k - 0.1 * h, 0, 0.3 * k - 0.9 * h]; p.armL = [-0.9 * k - 0.1 * h, 0, -0.3 * k + 0.9 * h]; p.foreR = p.foreL = [-1.9 * k + 1.5 * h, 0, 0]; p.head = [0.35 * k - 0.6 * h, 0, 0]; p.spine = [0.25 * k - 0.4 * h, 0, 0]; }
    else if (act.kind === 'burst') { p.armR = [-0.7 * k, 0, 0.35 * k - 1.9 * h]; p.armL = [-0.7 * k, 0, -0.35 * k + 1.9 * h]; p.foreR = p.foreL = [-1.6 * k + 1.5 * h, 0, 0]; p.spine = [0.5 * k - 0.8 * h, 0, 0]; p.head = [0.3 * k - 0.7 * h, 0, 0]; y -= 0.16 * k - 0.2 * h; }
    // Both hands on a long shaft
    else if (act.kind === 'sweep') { p.armR = [-1.1, 0, -1.1 * k + 1.7 * h]; p.armL = [-1.1, 0, -0.5 * k + 1.3 * h]; p.foreR = [-0.3, 0, 0]; p.foreL = [-0.7, 0, 0]; p.spine = [0.18, -1 * k + 2 * h, 0]; p.legL = [-0.35, 0, 0.2]; p.legR = [0.3, 0, -0.2]; p.shinR = [0.35, 0, 0]; y -= 0.08; }
    else if (act.kind === 'plant') { p.armR = [-2.4 * k + 1.7 * h, 0, -0.2]; p.foreR = [-0.9 * k + 0.4 * h, 0, 0]; p.armL = [-0.3 - 1.1 * h, 0, 0.5]; p.foreL = [-0.4, 0, 0]; p.spine = [-0.2 * k + 0.55 * h, 0, 0]; p.legL = [-0.95 * h, 0, 0.08]; p.shinL = [1.2 * h, 0, 0]; p.legR = [0.2 * h, 0, 0]; p.shinR = [1.1 * h, 0, 0]; y -= 0.3 * h; }
    else if (act.kind === 'lift') { p.armR = [-0.3 * k - 1.6 * h, 0, -0.5 - 0.4 * h]; p.armL = [-0.3 * k - 1.6 * h, 0, 0.5 + 0.4 * h]; p.foreR = p.foreL = [-0.9 * k + 0.5 * h, 0, 0]; p.spine = [0.35 * k - 0.5 * h, 0, 0]; p.head = [0.3 * k - 0.6 * h, 0, 0]; }
    else if (act.kind === 'hurt') { const u = 1 - h; p.spine = [-0.25 * u, 0.3 * u, 0]; p.head = [-0.3 * u, 0, 0]; }
  }
  if (a.spin > 0) { p.weapon = [0, 0, 0]; p.armR = [-1.45, 0, -0.75]; p.armL = [-1.2, 0, 0.9]; p.foreR = p.foreL = [-0.1, 0, 0]; p.spine = [0.18, 0, 0]; p.cape = [1, 0, 0]; rate = 24; }
  if (a.dodge > 0) { a.dodge = Math.max(0, a.dodge - dt); const u = 1 - a.dodge / 0.42; rig.bones.hips.rotation.x = u * TAU * 0.98; rate = 26; p.hips = [u >= 0.97 ? 0 : u * TAU, 0, 0]; p.legL = p.legR = [-1.5, 0, 0]; p.shinL = p.shinR = [1.9, 0, 0]; p.armL = [-1, 0, 0.2]; p.armR = [-1, 0, -0.2]; p.spine = [0.8, 0, 0]; y = -0.38 * Math.sin(u * Math.PI); if (a.dodge === 0) rig.bones.hips.rotation.x = 0; }
  if (a.stunned) { p.head = [0.45, Math.sin(t * 5) * 0.35, 0.2 * Math.cos(t * 5)]; p.spine = [0.4, Math.sin(t * 2.5) * 0.12, 0]; p.armL = [-0.1, 0, 0.2]; p.armR = [-0.1, 0, -0.2]; p.legL = p.legR = [-0.25, 0, 0]; p.shinL = p.shinR = [0.5, 0, 0]; y = -0.07; }
  rig.apply(p, rate, dt, [0, y, z]);
}

export function animateWolf(rig: Rig, a: AnimState, dt: number) {
  a.time += dt; const t = a.time;
  if (a.action && (a.action.t += dt) > a.action.wind + a.action.hit + 0.1) a.action = null;
  if (a.dead >= 0) { a.dead += dt; const k = clamp(a.dead / 0.45, 0, 1); rig.apply({ body: [0, 0, 1.5 * k], neck: [0.3, 0, 0], head: [0.3, 0.3, 0], fl: [0.5, 0, 0], bl: [-0.4, 0, 0], tail: [0.4, 0, 0] }, 12, dt, [0, -0.52 * k, 0]); return; }
  const run = smoothstep(2.4, 6, a.speed), walk = smoothstep(0.2, 1.2, a.speed), p: Pose = {}; let y = Math.sin(t * 2) * 0.012, z = 0;
  a.phase = (a.phase + dt * a.speed * (run > 0.5 ? 1.75 : 2.7)) % TAU; const s = Math.sin(a.phase), c = Math.cos(a.phase);
  p.neck = [Math.sin(t * 0.8) * 0.06, Math.sin(t * 0.5) * 0.2 * (1 - walk), 0]; p.tail = [Math.sin(t * 2) * 0.05 - run * 0.55, Math.sin(t * 3) * 0.12, 0]; p.jaw = [run * 0.3 + (Math.sin(t * 7) * 0.5 + 0.5) * 0.12, 0, 0];
  if (run > 0.5) { const f = s * 0.95, b = Math.sin(a.phase + 2.3) * 0.95; Object.assign(p, { fl: [f, 0, 0], fr: [Math.sin(a.phase - 0.5) * 0.95, 0, 0], bl: [b, 0, 0], br: [Math.sin(a.phase + 1.8) * 0.95, 0, 0], fl2: [Math.max(0, c) * 1.2, 0, 0], fr2: [Math.max(0, c) * 1.2, 0, 0], bl2: [-Math.max(0, -c) * 0.9, 0, 0], br2: [-Math.max(0, -c) * 0.9, 0, 0], body: [s * 0.13, 0, 0] }); p.neck![0] += 0.25 - s * 0.12; y = Math.abs(c) * 0.12; }
  else { const m = 0.5 * walk; Object.assign(p, { fl: [s * m, 0, 0], br: [s * m, 0, 0], fr: [-s * m, 0, 0], bl: [-s * m, 0, 0], fl2: [Math.max(0, c) * m, 0, 0], fr2: [Math.max(0, -c) * m, 0, 0], bl2: [-Math.max(0, -c) * m, 0, 0], br2: [-Math.max(0, c) * m, 0, 0] }); }
  if (a.combat && a.speed < 0.5) { p.neck = [0.4, 0, 0]; p.body = [0.08, 0, 0]; y -= 0.06; }
  const act = a.action;
  if (act) { const k = smoothstep(0, Math.max(0.01, act.wind) * 0.8, act.t), h = smoothstep(act.wind, act.wind + act.hit * 0.4, act.t) * (1 - smoothstep(act.wind + act.hit * 0.6, act.wind + act.hit, act.t)); if (act.kind === 'hurt') p.neck = [-0.3 * (1 - h), 0.3, 0]; else { p.body = [0.22 * k - 0.6 * h, 0, 0]; y += -0.14 * k + 0.42 * h; z = -0.2 * k + 0.8 * h; p.neck = [-0.35 * k + 0.6 * h, 0, 0]; p.jaw = [0.75 * k, 0, 0]; p.fl = p.fr = [0.3 * k - 1.2 * h, 0, 0]; } }
  if (a.stunned) { p.neck = [0.6, Math.sin(t * 5) * 0.3, 0]; y -= 0.12; }
  rig.apply(p, act ? 24 : 16, dt, [0, y, z]);
}
export function animateDummy(rig: Rig, a: AnimState, dt: number) { a.time += dt; if (a.action) { a.action.t += dt; const u = a.action.t; rig.bones.post.rotation.set(Math.sin(u * 22) * 0.22 * Math.exp(-u * 5), 0, Math.cos(u * 17) * 0.08 * Math.exp(-u * 5)); if (u > 1) a.action = null; } }
