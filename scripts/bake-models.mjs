/**
 * Turns the free glTF models into client/src/assets/models.json. The result is committed, so you only need this to add or change models.
 *
 *   npm install --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 meshoptimizer@1 pngjs@7
 *   node scripts/bake-models.mjs <folder with the packs>
 *
 * The folder holds the unpacked npm packages `nice2dev` (@nice2dev/assets-3d-games 1.1.0, folder files/) and `netforge`
 * (@netforge/asset-library-files 0.2.0, folder library/lowpoly/), and `halloween` (KayKit-Halloween-Bits-1.0, folder Assets/gltf/).
 * Sources, authors and licences are listed in ASSET_LICENSES.md.
 *
 * Every model is stored twice: `full`, and `lite` for the Lowest preset. A corner is a position, a direction, a bone, a paint number and a brightness.
 * Paint numbers point to named regions (skin, torso, roof...), so the game can recolour a model without textures.
 */
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { PNG } from 'pngjs';
import * as THREE from 'three';

const ROOT = process.argv[2], OUT = path.join(import.meta.dirname, '../client/src/assets/models.json');
await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const V = (a) => new THREE.Vector3(...a), lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/* ---------- Skeletons ---------- */
/** Order of the game's own bones. Keep in step with HUMAN_BONES and WOLF_BONES. */
const HUMAN = ['hips', 'spine', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'legR', 'shinR', 'weapon', 'shield', 'cape', 'tail'];
const WOLF = ['body', 'neck', 'head', 'jaw', 'tail', 'fl', 'fr', 'bl', 'br', 'fl2', 'fr2', 'bl2', 'br2'];
const HUMAN_MAP = { root: 'hips', hips: 'hips', spine: 'spine', chest: 'spine', head: 'head' };
for (const [s, S] of [['l', 'L'], ['r', 'R']]) Object.assign(HUMAN_MAP, { [`upperarm.${s}`]: `arm${S}`, [`lowerarm.${s}`]: `fore${S}`, [`wrist.${s}`]: `fore${S}`, [`hand.${s}`]: `fore${S}`, [`handslot.${s}`]: `fore${S}`, [`upperleg.${s}`]: `leg${S}`, [`lowerleg.${s}`]: `shin${S}`, [`foot.${s}`]: `shin${S}`, [`toes.${s}`]: `shin${S}` });
const PARENT = { spine: 'hips', head: 'spine', armL: 'spine', armR: 'spine', foreL: 'armL', foreR: 'armR', legL: 'hips', legR: 'hips', shinL: 'legL', shinR: 'legR' };
const JOINT = { hips: 'hips', spine: 'spine', head: 'head', armL: 'upperarm.l', foreL: 'lowerarm.l', armR: 'upperarm.r', foreR: 'lowerarm.r', legL: 'upperleg.l', shinL: 'lowerleg.l', legR: 'upperleg.r', shinR: 'lowerleg.r' };
/** The packs have toy-like proportions. These stretch the limbs and shrink the head, so the heroes look grown up. `arm` is how far the arms swing down from the T-pose. */
const SHAPES = {
  medium: { arm: 1.3, leg: [1.12, 1.95, 1.12], torso: [1.12, 1.3, 1.1], limb: [1.12, 1.5, 1.12], head: 0.78, size: 1 },
  large: { arm: 1.2, leg: [1, 1.25, 1], torso: [1, 1.05, 1], limb: [1, 1.12, 1], head: 1.05, size: 0.58 },
};
function rigTransforms(joints, shape) {
  const g = {}, at = (n) => joints[n].clone();
  for (const b of ['hips', 'spine', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'legR', 'shinR']) {
    const p = PARENT[b], from = at(JOINT[b]), side = b.endsWith('L') ? 1 : -1, arm = /^(arm|fore)/.test(b), leg = /^(leg|shin)/.test(b);
    const R = new THREE.Matrix4().makeRotationZ(arm ? -side * shape.arm : 0), s = b === 'head' ? [shape.head, shape.head, shape.head] : arm ? shape.limb : leg ? shape.leg : shape.torso;
    const L = new THREE.Matrix4().makeScale(...s).multiply(R), to = p ? from.clone().sub(g[p].from).applyMatrix4(g[p].L).add(g[p].to) : from.clone();
    g[b] = { from, to, L, N: new THREE.Matrix3().getNormalMatrix(L) };
  }
  // Put the soles back on the ground, then apply the overall size.
  const lift = g.shinL.from.y * shape.leg[1] - g.shinL.to.y, size = new THREE.Matrix4().makeScale(shape.size, shape.size, shape.size); for (const t of Object.values(g)) { t.to.y += lift; t.to.multiplyScalar(shape.size); t.L.premultiply(size); }
  return g;
}

/* ---------- Reading ---------- */
const docs = new Map();
async function read(file) {
  if (docs.has(file)) return docs.get(file);
  const doc = await io.read(path.join(ROOT, file)), out = { verts: [], tris: [], joints: {} };
  for (const n of doc.getRoot().listNodes()) {
    const mesh = n.getMesh(); if (!mesh) continue; const skin = n.getSkin(), world = new THREE.Matrix4().fromArray(n.getWorldMatrix());
    const js = skin?.listJoints() ?? [], ibm = skin?.getInverseBindMatrices(), jw = js.map((j, i) => new THREE.Matrix4().fromArray(j.getWorldMatrix()).multiply(new THREE.Matrix4().fromArray(ibm.getElement(i, []))));
    for (const j of js) out.joints[j.getName()] = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(j.getWorldMatrix()));
    for (const p of mesh.listPrimitives()) {
      const base = out.verts.length, P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'), mat = p.getMaterial(), tex = mat?.getBaseColorTexture(), img = tex && PNG.sync.read(Buffer.from(tex.getImage())), glow = (mat?.getEmissiveFactor() ?? [0]).some((v) => v > 0);
      for (let i = 0; i < P.getCount(); i++) {
        const pos = V(P.getElement(i, [])), nor = N ? V(N.getElement(i, [])) : new THREE.Vector3(0, 1, 0); let w = null;
        if (J) {
          const ji = J.getElement(i, []), wi = W.getElement(i, []), sum = wi.reduce((a, b) => a + b, 0), a = new THREE.Vector3(), b = new THREE.Vector3(); w = [];
          for (let k = 0; k < 4; k++) if (wi[k] > 0) { a.addScaledVector(pos.clone().applyMatrix4(jw[ji[k]]), wi[k] / sum); b.addScaledVector(nor.clone().transformDirection(jw[ji[k]]), wi[k] / sum); w.push([js[ji[k]].getName(), wi[k] / sum]); }
          pos.copy(a); nor.copy(b).normalize();
        } else { pos.applyMatrix4(world); nor.transformDirection(world); for (let a = n.getParentNode(); a && !w; a = a.getParentNode()) if (HUMAN_MAP[a.getName()]) w = [[a.getName(), 1]]; }
        let rgb = mat.getBaseColorFactor().slice(0, 3), cell = `m:${mat.getName()}`;
        if (img) { const [u, v] = U.getElement(i, []), uu = u - Math.floor(u), vv = v - Math.floor(v), q = (Math.min(img.height - 1, Math.floor(vv * img.height)) * img.width + Math.min(img.width - 1, Math.floor(uu * img.width))) * 4; rgb = [0, 1, 2].map((k) => lin(img.data[q + k] / 255)); cell = `${Math.floor(uu * 8)},${Math.floor(vv * 4)}`; }
        out.verts.push({ pos, nor, w, rgb, cell, glow, mesh: n.getName() });
      }
      const I = p.getIndices(), n3 = I ? I.getCount() : P.getCount(); for (let i = 0; i < n3; i++) out.tris.push(base + (I ? I.getScalar(i) : i));
    }
  }
  docs.set(file, out); return out;
}

/* ---------- Slimming ---------- */
const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
/** Joins corners that share a key and averages the rest. */
function weld(verts, tris, key) {
  const of = new Map(), out = [], at = verts.map((v) => { const k = key(v); let n = of.get(k); if (n === undefined) { n = out.length; of.set(k, n); out.push({ ...v, pos: v.pos.clone(), nor: new THREE.Vector3(), shade: 0, n: 0 }); } out[n].nor.add(v.nor); out[n].shade += v.shade; out[n].n++; return n; });
  for (const v of out) { v.nor.normalize(); v.shade /= v.n; }
  const t = []; for (let i = 0; i < tris.length; i += 3) { const [a, b, c] = [at[tris[i]], at[tris[i + 1]], at[tris[i + 2]]]; if (a !== b && b !== c && a !== c) t.push(a, b, c); }
  return { verts: out, tris: t };
}
/** Drops corners until at most `goal` are left. */
function simplify({ verts, tris }, goal, smooth, prune) {
  const pos = new Float32Array(verts.flatMap((v) => v.pos.toArray())), attr = new Float32Array(verts.flatMap((v) => [v.nor.x, v.nor.y, v.nor.z, v.shade, v.bone * 4, v.pal * 4])), full = new Uint32Array(tris), used = (i) => new Set(i).size;
  let best = full, k = 1; const nw = smooth ? 0.25 : 0.05;
  while (used(best) > goal && k > 0.02) { k *= 0.9; [best] = MeshoptSimplifier.simplifyWithAttributes(full, pos, 3, attr, 6, [nw, nw, nw, 0.15, 0.3, 0.3], null, Math.floor((full.length * k) / 3) * 3, 1, prune ? ['Prune'] : []); }
  const map = new Map(), out = []; const idx = [...best].map((i) => { let n = map.get(i); if (n === undefined) { n = out.length; map.set(i, n); out.push(verts[i]); } return n; });
  return { verts: out, tris: idx };
}
const q = (v, s) => Math.round(v * s), pk = (v) => `${q(v.pos.x, 2000)},${q(v.pos.y, 2000)},${q(v.pos.z, 2000)}|${v.pal}|${v.bone}`, nk = (v) => `|${q(v.nor.x, 6)},${q(v.nor.y, 6)},${q(v.nor.z, 6)}`;

/* ---------- Writing ---------- */
const bytes = [], models = {}; let size = 0, report = [];
const write = (arr) => { while (size % 4) { bytes.push(Buffer.alloc(1)); size++; } const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), at = size; bytes.push(b); size += b.length; return at; };
function store(mesh, flat, lo, step) {
  const n = mesh.verts.length, p = new Int16Array(n * 3), o = new Int8Array(n * 6);
  mesh.verts.forEach((v, i) => { v.pos.toArray().forEach((c, k) => (p[i * 3 + k] = Math.round((c - lo[k]) / step) - 32767)); o.set([...(flat ? [0, 0, 0] : v.nor.toArray().map((c) => Math.round(c * 127))), v.bone, v.pal, Math.max(-128, Math.min(127, Math.round(v.shade * 64) - 128))], i * 6); });
  return [n, mesh.tris.length, write(p), write(o), write(new Uint16Array(mesh.tris))];
}
/** Finds the loose pieces of a mesh. Returns, for every corner, the bounds and region of its piece. */
function pieces(verts, tris) {
  const ids = new Map(), up = [], at = (v) => { const k = pk(v); if (!ids.has(k)) { ids.set(k, up.length); up.push(up.length); } return ids.get(k); }, top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const own = verts.map(at), out = new Map(); for (let i = 0; i < tris.length; i += 3) for (const k of [1, 2]) up[top(own[tris[i + k]])] = top(own[tris[i]]);
  return verts.map((v, i) => { const r = top(own[i]); if (!out.has(r)) out.set(r, { box: new THREE.Box3(), region: v.key.split('|')[0] }); const p = out.get(r); p.box.expandByPoint(v.pos); return p; });
}
/**
 * `region(v)` names the paint of a corner, or returns undefined to keep its own colour.
 * `pick(part)` keeps only some of the loose pieces, given the size and place of each after reshaping.
 * `flat` keeps hard edges on the lite version, for buildings. Everything else is smoothed.
 */
async function bake(name, file, { full, lite, region = () => undefined, keep = () => true, pick, rig, place, bone = 0, flat = false, soft = false }) {
  const src = await read(file), shape = rig && SHAPES[rig], g = shape && rigTransforms(src.joints, shape), pal = new Map(), means = new Map(), verts = [], remap = new Map();
  src.verts.forEach((v, i) => {
    const main = v.w && [...v.w].sort((a, b) => b[1] - a[1])[0][0]; const c = { ...v, joint: main, hb: v.w ? (rig === 'wolf' ? WOLF_MAP(main, v) : HUMAN_MAP[main]) : undefined }; if (!keep(c)) return;
    c.pos = v.pos.clone(); c.nor = v.nor.clone();
    if (g) { const p = new THREE.Vector3(), n = new THREE.Vector3(); for (const [j, w] of v.w) { const t = g[HUMAN_MAP[j]]; p.addScaledVector(v.pos.clone().sub(t.from).applyMatrix4(t.L).add(t.to), w); n.addScaledVector(v.nor.clone().applyMatrix3(t.N).normalize(), w); } c.pos.copy(p); c.nor.copy(n).normalize(); if (/Cape/.test(v.mesh)) c.hb = 'cape'; }
    if (place) { c.pos.applyMatrix4(place); c.nor.transformDirection(place); }
    c.bone = c.hb && !bone ? (rig === 'wolf' ? WOLF : HUMAN).indexOf(c.hb) : bone;
    const r = region(c), key = `${r}|${v.cell}|${v.glow}`; if (!pal.has(key)) { pal.set(key, pal.size); means.set(key, [0, 0, 0, 0, r, v.glow]); } const m = means.get(key); v.rgb.forEach((x, k) => (m[k] += x)); m[3]++;
    c.key = key; c.pal = pal.get(key); remap.set(i, verts.length); verts.push(c);
  });
  const list = [...means.values()].map((m) => [m[4] ?? '', ...m.slice(0, 3).map((x) => +(x / m[3]).toFixed(4)), m[5] ? 1 : 0]);
  for (const v of verts) v.shade = Math.min(3.9, lum(v.rgb) / (lum(list[v.pal].slice(1, 4)) || 1));
  const tris = []; for (let i = 0; i < src.tris.length; i += 3) { const t = [0, 1, 2].map((k) => remap.get(src.tris[i + k])); if (t.every((x) => x !== undefined)) tris.push(...t); }
  if (pick) { const ok = pieces(verts, tris).map(pick), all = tris.splice(0); for (let i = 0; i < all.length; i += 3) if (ok[all[i]]) tris.push(all[i], all[i + 1], all[i + 2]); }
  const hi = simplify(weld(verts, tris, (v) => pk(v) + (soft ? '' : nk(v))), full, true, false), lo = simplify(weld(verts, tris, pk), lite, !flat, true);
  const all = [...hi.verts, ...lo.verts], min = [0, 1, 2].map((k) => Math.min(...all.map((v) => v.pos.getComponent(k)))), max = [0, 1, 2].map((k) => Math.max(...all.map((v) => v.pos.getComponent(k)))), step = Math.max(...max.map((m, k) => m - min[k])) / 65534;
  models[name] = { min: min.map((v) => +v.toFixed(5)), step, size: max.map((m, k) => +(m - min[k]).toFixed(3)), pal: list, full: store(hi, false, min, step), lite: store(lo, flat, min, step) };
  report.push(`${name.padEnd(18)} full ${String(hi.verts.length).padStart(5)} lite ${String(lo.verts.length).padStart(4)}  ${models[name].size.join(' x ')}`);
}

/* ---------- Characters ---------- */
const N = 'nice2dev', A = `${N}/kaykit-adventurers`, S = `${N}/kaykit-skeletons`, H = `${N}/kaykit-hexagon`, D = `${N}/kaykit-dungeon`, F = `${N}/kaykit-forest`, G = `${N}/kaykit-weapons`, X = 'halloween';
const limb = (v) => (/^fore/.test(v.hb) ? 'gloves' : /^shin/.test(v.hb) ? 'boots' : /^leg/.test(v.hb) ? 'legs' : null);
const isHead = (v) => v.hb === 'head';
/** Maps the pack's colour cells to paint regions. `own` lists cells that keep their own colour. */
const outfit = (cells) => (v) => { const r = cells[v.cell]; if (r === 'keep') return undefined; if (r === 'torso' || r === 'trim') { const l = limb(v); return l && r !== 'trim' ? (l === 'gloves' ? 'bracer' : l) : r; } return r; };
const body = (v) => !isHead(v) && /_Body$/.test(v.mesh);
const BODY = { full: 2600, lite: 620, rig: 'medium', keep: body }, HEAD = { full: 1200, lite: 300, rig: 'medium', keep: (v) => isHead(v) && /_Body$/.test(v.mesh) }, HAT = { full: 600, lite: 200, rig: 'medium' }, CAPE = { full: 60, lite: 34, rig: 'medium', region: () => 'cape' };
await bake('body.plate', `${A}/knight.glb`, { ...BODY, region: outfit({ '0,1': 'accent', '1,1': 'accent', '2,1': 'trim', '3,0': 'torso', '4,0': 'legs', '6,0': 'belt', '7,0': 'torso', '7,1': 'legs' }) });
await bake('body.robe', `${A}/mage.glb`, { ...BODY, region: outfit({ '0,1': 'cloth', '3,0': 'trim', '4,0': 'trim', '3,2': 'boots', '5,0': 'belt', '7,1': 'cloth', '7,2': 'gloves', '2,2': 'keep', '0,2': 'keep' }) });
await bake('body.tunic', `${A}/ranger.glb`, { ...BODY, region: (v) => (v.cell === '0,0' ? (v.joint.startsWith('hand') ? 'gloves' : 'skin') : v.cell === '0,1' ? 'cape' : v.cell === '3,2' ? 'boots' : v.cell === '7,1' ? 'legs' : v.cell === '7,2' || v.cell === '1,1' ? 'bracer' : v.cell === '5,0' || v.cell === '6,0' ? 'torso' : v.cell === '7,0' ? 'belt' : 'trim') });
await bake('body.leather', `${A}/rogue.glb`, { ...BODY, region: (v) => (v.cell === '0,0' ? 'gloves' : v.cell === '0,1' ? 'torso' : v.cell === '1,1' ? (v.hb.startsWith('fore') ? 'torso' : 'cape') : v.cell === '3,2' ? 'boots' : v.cell === '7,1' ? 'legs' : v.cell === '7,2' || (v.cell === '5,0' && v.hb.startsWith('arm')) ? 'bracer' : v.cell === '3,0' ? 'trim' : 'belt') });
await bake('body.bare', `${A}/barbarian.glb`, { ...BODY, region: (v) => (v.cell === '0,0' ? (/spine|hips/.test(v.hb) ? 'chest' : 'skin') : v.cell === '7,2' ? 'gloves' : /3,2|6,1/.test(v.cell) && v.hb.startsWith('shin') ? 'boots' : v.cell === '7,1' ? 'legs' : v.cell === '5,1' || (v.cell === '6,0' && v.hb.startsWith('fore')) ? 'bracer' : v.cell === '7,0' || v.cell === '6,1' ? 'torso' : v.cell === '3,0' || v.cell === '3,1' ? 'trim' : v.cell === '6,0' ? 'belt' : undefined) });
await bake('body.work', `${A}/engineer.glb`, { ...BODY, region: (v) => (/^shin/.test(v.hb) ? 'boots' : /^leg/.test(v.hb) ? 'legs' : v.cell === '0,2' ? 'cape' : v.cell === '7,2' ? 'gloves' : v.cell === '5,1' ? 'bracer' : v.cell === '7,0' ? 'torso' : v.cell === '7,1' || v.cell === '1,2' ? 'legs' : v.cell === '0,1' ? 'trim' : 'belt') });
const face = (v) => (v.cell === '0,0' ? 'skin' : v.cell === '1,0' ? 'hair' : v.cell === '2,0' ? 'eyes' : undefined);
for (const [n, f] of [['short', 'knight'], ['bald', 'barbarian'], ['beard', 'engineer']]) await bake(`head.${n}`, `${A}/${f}.glb`, { ...HEAD, region: face });
// Faces without hair, and hair that fits on either face. Brows are hair-coloured too, but small.
const tall = ({ box }) => box.max.y - box.min.y > 0.1, isHair = (p) => p.region === 'hair' && tall(p);
await bake('face.f', `${A}/mage.glb`, { ...HEAD, region: face, pick: (p) => !isHair(p) });
await bake('dome', `${A}/mage.glb`, { ...HEAD, region: face, pick: (p) => p.region === 'skin' && (p.box.max.z < 0.25 || p.box.max.x > 0.2) });
await bake('face.m', `${A}/knight.glb`, { ...HEAD, region: face, pick: (p) => p.box.max.y < 1.7 && p.box.max.z > 0.1 });
await bake('hair.long', `${A}/mage.glb`, { ...HEAD, region: face, pick: isHair });
await bake('hair.swept', `${A}/rogue.glb`, { ...HEAD, region: face, pick: isHair });
await bake('earrings', `${A}/rogue.glb`, { ...HEAD, lite: 40, region: (v) => face(v) ?? 'ring', pick: (p) => p.region === 'ring' });
await bake('head.masked', `${A}/rogue-hooded.glb`, { ...HEAD, keep: (v) => isHead(v), region: (v) => face(v) ?? (v.cell === '1,1' ? 'hood' : 'mask') });
await bake('hood', `${A}/rogue-hooded.glb`, { ...HAT, keep: (v) => isHead(v) && v.cell === '1,1', region: () => 'hood' });
await bake('helm.knight', `${A}/knight.glb`, { ...HAT, keep: (v) => /Helmet/.test(v.mesh), region: (v) => (v.cell === '7,0' ? 'accent' : 'helm') });
await bake('helm.open', `${A}/knight.glb`, { ...HAT, keep: (v) => /Helmet$/.test(v.mesh), region: (v) => (v.cell === '7,0' ? 'accent' : 'helm') });
await bake('helm.horned', `${S}/skeleton-warrior.glb`, { ...HAT, keep: (v) => /Helmet/.test(v.mesh), region: (v) => (v.cell === '1,1' ? 'horn' : v.cell === '2,2' ? 'accent' : v.cell === '6,2' ? 'accent' : 'helm') });
await bake('cape', `${A}/knight.glb`, { ...CAPE, keep: (v) => /Cape/.test(v.mesh) });
await bake('quiver', `${A}/ranger.glb`, { ...HAT, lite: 70, keep: (v) => /Quiver/.test(v.mesh), region: (v) => (v.cell === '0,1' ? 'accent' : 'main') });
const bones = (v) => (/Eyes|_Head/.test(v.mesh) && v.cell.startsWith('m:') ? 'eyes' : undefined);
await bake('undead.warrior', `${S}/skeleton-warrior.glb`, { full: 3400, lite: 950, rig: 'medium', keep: (v) => !/Helmet/.test(v.mesh), region: (v) => bones(v) ?? (v.cell === '1,1' ? 'skin' : v.cell === '2,2' ? 'cape' : v.cell === '3,0' ? 'armor' : undefined) });
await bake('undead.rogue', `${S}/skeleton-rogue.glb`, { full: 3400, lite: 950, rig: 'medium', region: (v) => (v.mesh.endsWith('Cape') ? 'cape' : bones(v) ?? (v.cell === '1,1' ? 'skin' : v.cell === '2,2' ? 'cape' : v.cell === '3,0' ? 'armor' : undefined)) });
await bake('undead.golem', `${S}/skeleton-golem.glb`, { full: 5200, lite: 1500, rig: 'large', region: (v) => bones(v) ?? (v.cell === '1,1' ? 'skin' : v.cell === '2,2' ? 'cape' : v.cell === '3,0' || v.cell === '3,1' ? 'armor' : undefined) });
await bake('undead.king', `${S}/necromancer.glb`, { full: 5200, lite: 1500, rig: 'medium', region: (v) => bones(v) ?? (v.cell === '2,2' ? 'torso' : v.cell === '0,0' || v.cell === '4,3' ? 'skin' : v.cell === '1,0' ? 'hair' : v.cell === '3,1' || v.cell === '3,0' ? 'armor' : undefined) });

/* ---------- Wolf ---------- */
function WOLF_MAP(j, v) {
  const s = j.endsWith('.L') ? 'l' : 'r'; if (/^Tail/.test(j)) return 'tail'; if (/^Neck/.test(j)) return j === 'Neck1' ? 'body' : 'neck'; if (/^(Head|Ear)/.test(j)) return 'head';
  if (/FrontLowerLeg|FF\.|IKFront/.test(j)) return `f${s}2`; if (/FrontUpperLeg/.test(j)) return `f${s}`; if (/BackLowerLeg|BackUpperLeg|FFB|IKBack/.test(j)) return `b${s}2`; if (/^BackLeg/.test(j)) return `b${s}`; return 'body';
}
const WS = 0.52, wolfPlace = new THREE.Matrix4().makeScale(WS, WS, WS), wolfRegion = (v) => (/Light/.test(v.cell) ? 'pale' : /Main/.test(v.cell) ? 'fur' : undefined);
await bake('wolf', 'netforge/wolf.glb', { full: 2600, lite: 620, soft: true, rig: 'wolf', place: wolfPlace, region: wolfRegion });
await bake('head.wolf', 'netforge/wolf.glb', { full: 1400, lite: 320, soft: true, rig: 'wolf', bone: 2, place: wolfPlace, keep: (v) => v.hb === 'head' || /^Neck[23]/.test(v.joint), region: (v) => (/Light/.test(v.cell) ? 'muzzle' : /Main/.test(v.cell) ? 'skin' : undefined) });

await bake('tail.wolf', 'netforge/wolf.glb', { full: 300, lite: 70, soft: true, rig: 'wolf', bone: 14, place: wolfPlace, keep: (v) => v.hb === 'tail', region: (v) => (/Light/.test(v.cell) ? 'hair' : 'skin') });

/* ---------- Weapons ---------- */
const W = { full: 700, lite: 170 };
for (const [n, f] of [['sword', 'sword-1handed'], ['greatsword', 'sword-2handed-color'], ['staff', 'staff-b'], ['greataxe', 'axe-2handed'], ['bow', 'bow-with-string'], ['axe', 'axe-1handed'], ['hammer', 'hammer-a'], ['spear', 'spear-a'], ['shield', 'shield-badge-color'], ['roundshield', 'shield-round'], ['tome', 'spellbook-closed']])
  await bake(n, `${G}/${f}.glb`, { ...W, region: (v) => `c${v.cell.replace(',', '')}` });

/* ---------- World ---------- */
const HB = { full: 5200, lite: 520, flat: true }, part = ({ rgb: [r, g, b] }) => (b > r * 1.6 && b > 0.08 ? 'roof' : Math.max(r, g, b) < Math.min(r, g, b) * 1.7 ? (g > 0.42 ? 'plaster' : 'stone') : r > g * 1.7 && r < 0.5 ? 'wood' : r > g && r < 0.35 ? 'timber' : undefined), leaf = (v) => (v.rgb[1] > v.rgb[0] * 1.15 && v.rgb[1] > v.rgb[2] * 1.3 ? 'leaf' : 'bark');
for (const [n, f, lite] of [['house.a', 'building-home-a', 420], ['house.b', 'building-home-b', 560], ['smithy', 'building-blacksmith', 720], ['chapel', 'building-church', 640], ['well', 'building-well', 220], ['tower', 'building-tower-a', 520], ['wall', 'wall-straight', 90], ['cart', 'cart', 260], ['haybale', 'haybale', 60], ['tent', 'building-tent', 420]]) await bake(n, `${H}/${f}.glb`, { ...HB, lite, region: (v) => (String(v.cell) === '6,1' ? 'window' : part(v)) });
for (const [n, f, full, lite] of [['tree.oak', 'tree-1-b', 480, 130], ['tree.oak2', 'tree-1-c', 700, 170], ['tree.birch', 'tree-7-b', 520, 140], ['bush', 'bush-1-d', 120, 44], ['bush2', 'bush-1-f', 260, 70]]) await bake(n, `${F}/${f}.glb`, { full, lite, region: leaf });
await bake('tree.pine', `${X}/tree_pine_orange_large.gltf`, { full: 490, lite: 130, region: (v) => (v.cell[0] === '0' ? 'leaf' : 'bark') });
await bake('tree.dead', `${F}/tree-bare-1-b.glb`, { full: 300, lite: 70, region: () => 'bark' });
await bake('tree.dead2', `${F}/tree-bare-2-c.glb`, { full: 420, lite: 90, region: () => 'bark' });
for (const n of ['a', 'd', 'k']) await bake(`rock.${n}`, `${F}/rock-3-${n}.glb`, { full: 220, lite: 40, region: () => 'stone' });
await bake('grass', `${F}/grass-2-c-singlesided.glb`, { full: 90, lite: 48, region: () => 'leaf' });
const HX = { full: 1700, lite: 120, flat: true };
for (const [n, f, lite] of [['crypt', 'crypt', 420], ['grave.stone', 'gravestone', 70], ['grave.cross', 'gravemarker_A', 32], ['grave.a', 'grave_A', 90], ['grave.b', 'grave_B', 80], ['arch', 'arch', 200], ['shrine', 'shrine_candles', 130], ['pillar', 'pillar', 70], ['lamp', 'post_lantern', 120], ['coffin', 'coffin', 110], ['skull', 'skull', 70], ['ribcage', 'ribcage', 160], ['bone', 'bone_A', 36], ['candles', 'candle_triple', 60]]) await bake(n, `${X}/${f}.gltf`, { ...HX, lite, region: (v) => (v.rgb[0] > 0.5 && v.rgb[2] < 0.35 && f === 'post_lantern' ? 'flame' : n === 'crypt' && v.rgb[0] > v.rgb[1] * 3 ? 'roof' : part(v)) });
const lid = (v) => /lid/i.test(v.mesh);
await bake('chest', `${D}/chest-large.glb`, { full: 700, lite: 110, flat: true, keep: (v) => !lid(v) }); await bake('chest.lid', `${D}/chest-large.glb`, { full: 800, lite: 110, flat: true, keep: lid });
for (const [n, f, lite] of [['barrel', 'barrel-large', 90], ['crates', 'crates-stacked', 220], ['banner', 'banner-red', 50], ['keg', 'keg', 130]]) await bake(n, `${D}/${f}.glb`, { full: 2400, lite, flat: true, region: (v) => (n === 'banner' && v.rgb[0] > v.rgb[1] * 2.5 ? 'cloth' : undefined) });

/* ---------- Skeleton positions ---------- */
const round = (v) => v.toArray().map((x) => +x.toFixed(4)), rigs = {};
for (const [name, file] of [['medium', `${A}/knight.glb`], ['large', `${S}/skeleton-golem.glb`]]) {
  const { joints } = await read(file), g = rigTransforms(joints, SHAPES[name]), slot = (s, b) => joints[`handslot.${s}`].clone().sub(g[b].from).applyMatrix4(g[b].L).add(g[b].to);
  rigs[name] = Object.fromEntries(HUMAN.map((b) => [b, round(b === 'weapon' ? slot('r', 'foreR') : b === 'shield' ? slot('l', 'foreL') : b === 'cape' ? g.spine.to.clone().add(new THREE.Vector3(0, joints.chest.y * 0.55, -0.16)) : b === 'tail' ? g.hips.to.clone().add(new THREE.Vector3(0, 0.05, -0.16)) : g[b].to)]));
  report.push(`${name} ${JSON.stringify(rigs[name])} `);
}
{ const { joints: j } = await read('netforge/wolf.glb'), at = { body: 'Torso', neck: 'Neck2', head: 'Head', jaw: 'Head', tail: 'Tail1', fl: 'FrontUpperLeg.L', fr: 'FrontUpperLeg.R', bl: 'BackLeg.L', br: 'BackLeg.R', fl2: 'FrontLowerLeg.L', fr2: 'FrontLowerLeg.R', bl2: 'BackUpperLeg.L', br2: 'BackUpperLeg.R' }; rigs.wolf = Object.fromEntries(WOLF.map((b) => [b, round(j[at[b]].clone().multiplyScalar(WS))])); report.push(JSON.stringify(rigs.wolf)); }

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ rigs, models, data: Buffer.concat(bytes).toString('base64') }));
console.log(report.join('\n')); console.log(`${Object.keys(models).length} models, ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
