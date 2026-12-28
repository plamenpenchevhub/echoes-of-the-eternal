/**
 * Turns free, hand-made animations into client/src/assets/moves.json. The result is committed, so you only need this to add or change a move.
 *
 *   npm install --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 meshoptimizer@1
 *   node scripts/bake-animations.mjs <folder>
 *
 * The folder holds `rig-medium-*.glb` (KayKit Character Animations), `moves.glb` (Quaternius Universal Animation Library) and `wolf.glb` (Quaternius).
 * Where to get them, authors and licences are listed in ASSET_LICENSES.md.
 *
 * What happens to them: the turn of every joint away from its own rest pose is carried over to the game's rest pose, thirty times a second.
 * Hips are lifted or lowered so that the feet meet the ground on our longer legs. Steps start with the left foot in front, and their length is measured, so feet do not slide.
 */
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';

const ROOT = process.argv[2], OUT = path.join(import.meta.dirname, '../client/src/assets'), FPS = 30;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), turn = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z, 'YZX'));

/* ---------- Reading ---------- */
const files = new Map();
async function open(file) {
  if (files.has(file)) return files.get(file); const root = (await io.read(path.join(ROOT, file))).getRoot(), nodes = root.listNodes(), parent = new Map(nodes.map((n) => [n, n.getParentNode()])), order = [];
  const visit = (n) => { if (order.includes(n)) return; if (parent.get(n)) visit(parent.get(n)); order.push(n); }; nodes.forEach(visit);
  /** World place and turn of every joint at time `t` of a clip, or at rest. */
  const pose = (clip, t) => {
    const own = new Map(nodes.map((n) => [n, { t: V(...n.getTranslation()), r: Q().fromArray(n.getRotation()), s: V(...n.getScale()) }]));
    if (clip) for (const c of clip.listChannels()) {
      const n = c.getTargetNode(), kind = c.getTargetPath(), s = c.getSampler(), times = s.getInput(), v = s.getOutput(), last = times.getCount() - 1, cubic = s.getInterpolation() === 'CUBICSPLINE'; if (!n || kind === 'weights') continue;
      let i = 0; while (i < last - 1 && times.getScalar(i + 1) <= t) i++; const a = times.getScalar(i), b = last ? times.getScalar(i + 1) : a, k = s.getInterpolation() === 'STEP' ? 0 : b > a ? Math.min(1, Math.max(0, (t - a) / (b - a))) : 0, at = (j) => v.getElement(cubic ? j * 3 + 1 : j, []), x = at(i), y = last ? at(i + 1) : x;
      if (kind === 'rotation') own.get(n).r.fromArray(x).normalize().slerp(Q().fromArray(y).normalize(), k); else if (kind === 'translation') own.get(n).t.fromArray(x).lerp(V(...y), k);
    }
    const world = new Map(), out = {}; for (const n of order) { const o = own.get(n), up = parent.get(n) && world.get(parent.get(n)), m = new THREE.Matrix4().compose(o.t, o.r, o.s), w = up ? { m: up.m.clone().multiply(m), r: up.r.clone().multiply(o.r) } : { m, r: o.r.clone() }; world.set(n, w); out[n.getName()] ??= { at: V(0, 0, 0).setFromMatrixPosition(w.m), r: w.r }; }
    return out;
  };
  const clips = Object.fromEntries(root.listAnimations().map((a) => [a.getName(), { a, length: Math.max(...a.listSamplers().map((s) => s.getInput().getMax([])[0])) }])), f = { pose, clips, rest: pose(null, 0) }; files.set(file, f); return f;
}

/* ---------- Our own body ---------- */
/** The tracks, in the order they are stored. Keep in step with TRACKS in motion.ts. */
const TRACKS = ['hips', 'spine', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
const PARENT = { hips: null, spine: 'hips', head: 'spine', armL: 'spine', foreL: 'armL', handL: 'foreL', armR: 'spine', foreR: 'armR', handR: 'foreR', legL: 'hips', shinL: 'legL', footL: 'shinL', legR: 'hips', shinR: 'legR', footR: 'shinR' };
const man = JSON.parse(fs.readFileSync(path.join(OUT, 'heroes.json'))).rigs.man, AT = Object.fromEntries(Object.entries(man).map(([k, v]) => [k, V(...v)])), HIP = AT.legL.y;
for (const s of ['L', 'R']) { const grip = AT[s === 'L' ? 'shield' : 'weapon']; AT['hand' + s] = AT['fore' + s].clone().lerp(grip, 0.72); AT['foot' + s] = V(AT['shin' + s].x, 0.1, AT['shin' + s].z - 0.01); }
/** From our rest pose, arms down, back to arms stretched out. The reverse of `turn` in bake-heroes.mjs. */
const SPREAD = {}; for (const [side, s] of [['L', 1], ['R', -1]]) { const arm = turn(0, 0, -s * 1.3), fore = arm.clone().multiply(turn(0, -s * 0.16, 0)); SPREAD['arm' + side] = arm.invert(); SPREAD['fore' + side] = SPREAD['hand' + side] = fore.invert(); }

const KAY = { hips: 'hips', spine: 'chest', head: 'head', arm: 'upperarm', fore: 'lowerarm', hand: 'hand', leg: 'upperleg', shin: 'lowerleg', foot: 'foot', name: (b, s) => (s ? `${b}.${s.toLowerCase()}` : b) };
const UAL = { hips: 'DEF-hips', spine: 'DEF-spine.003', head: 'DEF-head', arm: 'DEF-upper_arm', fore: 'DEF-forearm', hand: 'DEF-hand', leg: 'DEF-thigh', shin: 'DEF-shin', foot: 'DEF-foot', name: (b, s) => (s ? `${b}.${s}` : b) };
const joint = (map, track) => { const m = track.match(/^(.+?)([LR])?$/); return map.name(map[m[1]], m[2]); };

/** Places of our joints for a set of world turns. */
function place(world, hips) { const at = {}; for (const b of TRACKS) { const p = PARENT[b]; at[b] = p ? AT[b].clone().sub(AT[p]).applyQuaternion(world[p]).add(at[p]) : AT[b].clone().add(hips); } return at; }
const SOLE = [V(0, -0.1, -0.06), V(0, -0.1, 0.15)], sole = (at, r) => Math.min(...SOLE.map((p) => p.clone().applyQuaternion(r).add(at).y));

async function human(file, name, { from = 0, to, loop = false, step = false, mirror = false } = {}) {
  const f = await open(file), clip = f.clips[name]; if (!clip) throw new Error(`${file} has no ${name}`); const map = file === 'moves.glb' ? UAL : KAY, rest = map === KAY ? (await open('rig-medium-general.glb')).pose((await open('rig-medium-general.glb')).clips['T-Pose'].a, 0) : f.rest;
  const J = Object.fromEntries(TRACKS.map((b) => [b, joint(map, b)])), legs = rest[J.legL].at.y, scale = HIP / legs, end = Math.min(to ?? clip.length, clip.length), n = Math.max(1, Math.round((end - from) * FPS)) + (loop ? 0 : 1), frames = [], toe = (p, s) => p[map === KAY ? `toes.${s.toLowerCase()}` : `DEF-toe.${s}`].at.y;
  const floor = Math.min(toe(rest, 'L'), toe(rest, 'R'));
  for (let i = 0; i < n; i++) {
    const p = f.pose(clip.a, from + (loop ? (i / n) * (end - from) : i / FPS)), world = {}; for (const b of TRACKS) world[b] = p[J[b]].r.clone().multiply(rest[J[b]].r.clone().invert()).multiply(SPREAD[b] ?? Q());
    const middle = (x) => x[J.legL].at.clone().add(x[J.legR].at).multiplyScalar(0.5), drop = V(0, AT.legL.y - AT.hips.y, AT.legL.z - AT.hips.z), hips = middle(p).sub(middle(rest)).multiplyScalar(scale).add(drop).sub(drop.clone().applyQuaternion(world.hips)); let at = place(world, hips);
    // Our legs bend differently, so the lowest foot goes where the lowest foot was
    const was = Math.max(0, Math.min(toe(p, 'L'), toe(p, 'R'), p[J.footL].at.y - rest[J.footL].at.y + floor, p[J.footR].at.y - rest[J.footR].at.y + floor) - floor) * scale; if (!/Death|Lie/.test(name)) { hips.y += was - Math.min(sole(at.footL, world.footL), sole(at.footR, world.footR)); at = place(world, hips); }
    frames.push({ world, hips, at });
  }
  let stride = 0, first = 0;
  if (step) {
    // Start with the left foot in front, and measure how fast a planted foot travels back
    first = frames.reduce((m, x, i) => (x.at.footL.z - x.at.hips.z > frames[m].at.footL.z - frames[m].at.hips.z ? i : m), 0); const pace = [];
    for (const s of ['L', 'R']) { const low = Math.min(...frames.map((x) => sole(x.at['foot' + s], x.world['foot' + s]))); frames.forEach((x, i) => { const y = frames[(i + 1) % n]; if (sole(x.at['foot' + s], x.world['foot' + s]) < low + 0.03 && sole(y.at['foot' + s], y.world['foot' + s]) < low + 0.03) pace.push(x.at['foot' + s].z - y.at['foot' + s].z); }); }
    stride = Math.abs(pace.sort((a, b) => a - b)[Math.floor(pace.length / 2)]) * n;
  }
  const local = frames.map((_, i) => { const x = frames[(i + first) % n]; return { hips: x.hips, turns: TRACKS.map((b) => (PARENT[b] ? x.world[PARENT[b]].clone().invert().multiply(x.world[b]) : x.world[b].clone())) }; });
  // Ours hold the bow in the right hand
  if (mirror) for (const x of local) { const t = x.turns.map((r) => Q().set(r.x, -r.y, -r.z, r.w)); x.turns = TRACKS.map((b) => t[TRACKS.indexOf(b.endsWith('L') ? b.slice(0, -1) + 'R' : b.endsWith('R') ? b.slice(0, -1) + 'L' : b)]); x.hips.x *= -1; }
  // When a blade in the right hand, and the left hand, move fastest
  const tip = (x, s) => V(0, 0, s === 'R' ? 0.8 : 0.2).applyQuaternion(x.world['hand' + s]).add(x.at['hand' + s]), fast = ['R', 'L'].map((s) => { const v = frames.map((x, i) => (i ? tip(x, s).distanceTo(tip(frames[i - 1], s)) * FPS : 0)), m = v.indexOf(Math.max(...v)); return `${s} ${(m / FPS).toFixed(2)}s ${v[m].toFixed(0)}m/s`; });
  return { local, loop, stride, note: `${n} frames ${fast.join(', ')}${step ? `, step ${stride.toFixed(2)} m, natural speed ${(stride / (n / FPS)).toFixed(2)} m/s` : ''}` };
}

/* ---------- The wolf ---------- */
const WOLF = ['body', 'neck', 'head', 'jaw', 'tail', 'fl', 'fr', 'bl', 'br', 'fl2', 'fr2', 'bl2', 'br2'], WS = 0.52;
const WPARENT = { body: null, neck: 'body', head: 'neck', jaw: 'head', tail: 'body', fl: 'body', fr: 'body', bl: 'body', br: 'body', fl2: 'fl', fr2: 'fr', bl2: 'bl', br2: 'br' };
/** Joints to follow. Two of them mean the line between them, which suits legs that have fewer bones here than there. */
const WJ = { body: ['Torso'], neck: ['Neck2'], head: ['Head'], jaw: ['Head'], tail: ['Tail2', 'Tail5'], fl: ['FrontUpperLeg.L', 'FrontLowerLeg.L'], fr: ['FrontUpperLeg.R', 'FrontLowerLeg.R'], bl: ['BackLeg.L', 'BackUpperLeg.L'], br: ['BackLeg.R', 'BackUpperLeg.R'], fl2: ['FrontLowerLeg.L', 'IKFrontLeg.L'], fr2: ['FrontLowerLeg.R', 'IKFrontLeg.R'], bl2: ['BackUpperLeg.L', 'IKBackLeg.L'], br2: ['BackUpperLeg.R', 'IKBackLeg.R'] };
const WAT = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(OUT, 'models.json'))).rigs.wolf).map(([k, v]) => [k, V(...v)]));
async function wolf(name, { from = 0, to, loop = false, step = false } = {}) {
  const f = await open('wolf.glb'), clip = f.clips[name] ?? f.clips[`AnimalArmature|${name}`], end = to ?? clip.length, n = Math.round((end - from) * FPS) + (loop ? 0 : 1), frames = [];
  for (let i = 0; i < n; i++) {
    const p = f.pose(clip.a, from + (loop ? (i / n) * (end - from) : i / FPS)), world = {};
    for (const b of WOLF) { const [j, k] = WJ[b]; if (k) world[b] = Q().setFromUnitVectors(f.rest[k].at.clone().sub(f.rest[j].at).normalize(), p[k].at.clone().sub(p[j].at).normalize()); else world[b] = p[j].r.clone().multiply(f.rest[j].r.clone().invert()); }
    const hips = p[WJ.body[0]].at.clone().sub(f.rest[WJ.body[0]].at).multiplyScalar(WS), feet = ['fl2', 'fr2', 'bl2', 'br2'], paws = () => { const at = {}; for (const b of WOLF) at[b] = WPARENT[b] ? WAT[b].clone().sub(WAT[WPARENT[b]]).applyQuaternion(world[WPARENT[b]]).add(at[WPARENT[b]]) : WAT[b].clone().add(hips); return feet.map((b) => f.rest[WJ[b][1]].at.clone().multiplyScalar(WS).sub(WAT[b]).applyQuaternion(world[b]).add(at[b])); };
    if (name !== 'Death') hips.y += Math.min(...feet.map((b) => p[WJ[b][1]].at.y)) * WS - Math.min(...paws().map((q) => q.y)); else { hips.y = Math.max(-0.6, hips.y); hips.x *= 0.2; hips.z *= 0.2; } const at = paws(); frames.push({ world, hips, paw: [at[0], at[2]] });
  }
  let stride = 0, first = 0; if (step) { first = frames.reduce((m, x, i) => (x.paw[0].z > frames[m].paw[0].z ? i : m), 0); let sum = 0, c = 0; for (const s of [0, 1]) { const low = Math.min(...frames.map((x) => x.paw[s].y)); frames.forEach((x, i) => { const y = frames[(i + 1) % n]; if (x.paw[s].y < low + 0.03 && y.paw[s].y < low + 0.03) { sum += x.paw[s].z - y.paw[s].z; c++; } }); } stride = Math.abs(sum / c) * n; }
  return { local: frames.map((_, i) => { const x = frames[(i + first) % n]; return { hips: x.hips, turns: WOLF.map((b) => (WPARENT[b] ? x.world[WPARENT[b]].clone().invert().multiply(x.world[b]) : x.world[b].clone())) }; }), loop, stride, note: `${n} frames${step ? `, step ${stride.toFixed(2)} m, natural speed ${(stride / (n / FPS)).toFixed(2)} m/s` : ''}` };
}

/* ---------- The list ---------- */
const U = 'moves.glb', K = (n) => `rig-medium-${n}.glb`, L = { loop: true }, W = { loop: true, step: true };
const PEOPLE = {
  idle: [K('general'), 'Idle_A', L], walk: [U, 'Walk_Loop', W], jog: [K('movement-basic'), 'Running_A', W], sprint: [K('movement-basic'), 'Running_B', W], shuffle: [K('special'), 'Skeletons_Walking', W], lurk: [K('special'), 'Skeletons_Idle', L],
  leap: [K('movement-basic'), 'Jump_Start'], fall: [K('movement-basic'), 'Jump_Idle', L], land: [K('movement-basic'), 'Jump_Land'],
  ready1: [K('combat-melee'), 'Melee_Unarmed_Idle', L], ready2: [K('combat-melee'), 'Melee_2H_Idle', L], readyBow: [K('combat-ranged'), 'Ranged_Bow_Idle', { loop: true, mirror: true }],
  slice: [K('combat-melee'), 'Melee_1H_Attack_Slice_Diagonal'], cut: [K('combat-melee'), 'Melee_1H_Attack_Slice_Horizontal'], chop: [K('combat-melee'), 'Melee_1H_Attack_Chop'], stab: [K('combat-melee'), 'Melee_1H_Attack_Stab'],
  slice2: [K('combat-melee'), 'Melee_2H_Attack_Slice'], chop2: [K('combat-melee'), 'Melee_2H_Attack_Chop'], stab2: [K('combat-melee'), 'Melee_2H_Attack_Stab'], whirl: [K('combat-melee'), 'Melee_2H_Attack_Spinning', L],
  twin: [K('combat-melee'), 'Melee_Dualwield_Attack_Slice'], twinChop: [K('combat-melee'), 'Melee_Dualwield_Attack_Chop'], bash: [K('combat-melee'), 'Melee_Block_Attack'], punch: [K('combat-melee'), 'Melee_Unarmed_Attack_Punch_A'],
  draw: [K('combat-ranged'), 'Ranged_Bow_Draw', { mirror: true }], loose: [K('combat-ranged'), 'Ranged_Bow_Release', { mirror: true }], zap: [K('combat-ranged'), 'Ranged_Magic_Shoot'], raise: [K('combat-ranged'), 'Ranged_Magic_Raise'], chant: [K('combat-ranged'), 'Ranged_Magic_Spellcasting', L], summon: [K('combat-ranged'), 'Ranged_Magic_Summon'],
  throw: [K('general'), 'Throw'], hitA: [K('general'), 'Hit_A'], hitB: [K('general'), 'Hit_B'], die: [U, 'Death01'], fallApart: [K('special'), 'Skeletons_Death'], hammer: [K('tools'), 'Hammering', L],
};
const BEAST = { idle: ['Idle', L], sniff: ['Idle_2_HeadLow', L], walk: ['Walk', W], gallop: ['Gallop', W], bite: ['Attack'], die: ['Death'], hit: ['Idle_HitReact_Left'], leap: ['Gallop_Jump'] };

const bytes = [], out = { people: {}, wolf: {} }; let size = 0;
const store = (kind, key, m) => {
  const b = m.local[0].turns.length, q = new Int16Array(m.local.length * (b * 4 + 3)); let i = 0, last = null;
  for (const f of m.local) { for (const [k, r] of f.turns.entries()) { if (last && last[k].dot(r) < 0) r.set(-r.x, -r.y, -r.z, -r.w); for (const v of r.toArray()) q[i++] = Math.round(v * 32767); } for (const v of f.hips.toArray()) q[i++] = Math.round(Math.max(-3, Math.min(3, v)) * 10000); last = f.turns; }
  out[kind][key] = [size, m.local.length, m.loop ? 1 : 0, +m.stride.toFixed(3)]; bytes.push(Buffer.from(q.buffer)); size += q.byteLength; console.log(kind, key.padEnd(10), m.note);
};
for (const [key, [file, name, o]] of Object.entries(PEOPLE)) store('people', key, await human(file, name, o));
for (const [key, [name, o]] of Object.entries(BEAST)) store('wolf', key, await wolf(name, o));
fs.writeFileSync(path.join(OUT, 'moves.json'), JSON.stringify({ fps: FPS, tracks: { people: TRACKS, wolf: WOLF }, clips: out, data: Buffer.concat(bytes).toString('base64') }));
console.log(Math.round(size / 1024), 'KB');
