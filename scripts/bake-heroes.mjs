/**
 * Turns the free Quaternius people and outfits into client/src/assets/heroes.json and heroes.webp. The result is committed, so you only need this to change them.
 *
 *   npm install --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 meshoptimizer@1 sharp@0.35
 *   node scripts/bake-heroes.mjs <folder with the packs>
 *
 * The folder holds `moorfall`, a copy of github.com/Dallolz/moorfall-assets. Sources, authors and licences are listed in ASSET_LICENSES.md.
 *
 * What happens to them:
 * - The T-pose becomes the game's rest pose: arms down, fingers curled round a grip. The 65 joints are folded into the game's 15 bones, with up to four per corner.
 * - All paintings go into one picture. Each colour group in it (skin, light cloth, leather...) is divided by its own average, so only the brush strokes stay and the game can dye every part.
 * - Armour plates are peeled off the body itself, so they fit both builds. Robes are turned on a lathe and hung on the legs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';

const ROOT = path.join(process.argv[2], 'moorfall'), OUT = path.join(import.meta.dirname, '../client/src/assets');
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), srgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x) => Math.min(1, Math.max(0, x)), step01 = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Keep in step with PARENTS in humanoid.ts. */
const BONES = ['hips', 'spine', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'legR', 'shinR', 'weapon', 'shield', 'cape', 'tail'], BI = Object.fromEntries(BONES.map((b, i) => [b, i]));

/* ---------- The picture ---------- */
/** Left column: plain white, metal, fur, eyes, hair. Then body and outfit paintings, 1024 each. */
const AW = 2560, AH = 2048, atlas = new Float32Array(AW * AH * 3).fill(0.57);
/** Colour groups of each painting: average colours in linear light. */
const GROUPS = {
  skinM: { skin: [0.6, 0.27, 0.13], under: [0.035, 0.038, 0.045] }, skinF: { skin: [0.6, 0.27, 0.13], under: [0.035, 0.038, 0.045] },
  ranger: { green: [0.05, 0.14, 0.02], dark: [0.003, 0.022, 0.012], brown: [0.13, 0.045, 0.02], metal: [0.38, 0.42, 0.43] },
  peasant: { cream: [0.5, 0.44, 0.3], dark: [0.035, 0.022, 0.012], tan: [0.24, 0.12, 0.03], brown: [0.09, 0.04, 0.018], metal: [0.45, 0.5, 0.52] },
  hair1: { hair: [0.52, 0.55, 0.6] }, hair2: { hair: [0.52, 0.55, 0.6] }, eyes: { eyes: [1, 1, 1] },
};
const SLOT = { eyes: [0, 512, 512], hair1: [0, 1024, 512], hair2: [0, 1536, 512], skinM: [512, 0, 1024], skinF: [1536, 0, 1024], ranger: [512, 1024, 1024], peasant: [1536, 1024, 1024], metal: [0, 256, 256], fur: [256, 256, 256], cloth: [256, 0, 256] };
const pics = {};
/** Splits a colour over the groups: near ones count most. */
function share(kind, c) {
  const g = GROUPS[kind], L = (c[0] + c[1] + c[2]) / 3 + 1e-4, w = Object.values(g).map((m) => { const M = (m[0] + m[1] + m[2]) / 3; let d = 0; for (let k = 0; k < 3; k++) d += (c[k] / L - m[k] / M) ** 2; d = d * 1.6 + (Math.log(L / M) * 0.42) ** 2; return 1 / (d * d + 1e-4); }), s = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / s);
}
async function painting(kind, buffer) {
  if (pics[kind]) return; const [x0, y0, size] = SLOT[kind], { data } = await sharp(buffer).removeAlpha().resize(size, size).raw().toBuffer({ resolveWithObject: true }), px = new Float32Array(size * size * 3), groups = Object.values(GROUPS[kind]);
  for (let i = 0; i < px.length; i++) px[i] = lin(data[i] / 255);
  // First find the true averages, then divide by them
  const sum = groups.map(() => [0, 0, 0, 0]), many = groups.length > 1; for (let i = 0; i < size * size; i += 7) { const c = [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]], w = share(kind, c); w.forEach((x, k) => { if (x > 0.6) { for (let j = 0; j < 3; j++) sum[k][j] += c[j]; sum[k][3]++; } }); }
  const mean = kind === 'eyes' ? [[1, 1, 1]] : kind.startsWith('skin') ? groups : sum.map((s, k) => (s[3] > 50 ? s.slice(0, 3).map((x) => x / s[3]) : groups[k]));
  pics[kind] = { px, size, mean };
  for (let i = 0; i < size * size; i++) { const c = [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]], w = many ? share(kind, c) : [1], at = ((y0 + Math.floor(i / size)) * AW + x0 + (i % size)) * 3; for (let j = 0; j < 3; j++) { let m = 0; w.forEach((x, k) => (m += x * mean[k][j])); atlas[at + j] = Math.min(1, (c[j] / (m + 0.002)) * 0.5); } }
}
/** Small hand-made patterns for parts that have no painting: beaten metal, fur and woven cloth. */
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function pattern(kind, f) { const [x0, y0, n] = SLOT[kind]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = Math.min(1, Math.max(0.02, f(x / n, y / n) * 0.5)); for (let j = 0; j < 3; j++) atlas[((y0 + y) * AW + x0 + x) * 3 + j] = v; } }
function noise(n) { const g = Array.from({ length: n * n }, rnd); return (u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), s = (a) => a * a * (3 - 2 * a), a = s(x - i), b = s(y - j), at = (p, q) => g[(((q % n) + n) % n) * n + (((p % n) + n) % n)]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; }
{ const a = noise(5), b = noise(17), c = noise(64), cuts = Array.from({ length: 46 }, () => [rnd(), rnd(), rnd() * Math.PI, 0.03 + rnd() * 0.1]);
  pattern('metal', (u, v) => { let s = 0.78 + a(u, v) * 0.36 + (b(u, v) - 0.5) * 0.22 + (c(u, v) - 0.5) * 0.1; for (const [x, y, r, l] of cuts) { const dx = u - x, dy = v - y, t = dx * Math.cos(r) + dy * Math.sin(r), d = -dx * Math.sin(r) + dy * Math.cos(r); if (Math.abs(t) < l) { if (Math.abs(d) < 0.003) s *= 0.68; else if (d > 0.003 && d < 0.008) s *= 1.18; } } return s; });
  const h = noise(40), k = noise(7); pattern('fur', (u, v) => { const bend = u + 0.05 * Math.sin(v * 13), lock = noiseLine(h, bend, v); return 0.55 + lock * 0.75 + (k(u, v) - 0.5) * 0.4; });
  pattern('cloth', (u, v) => 0.9 + (a(u, v) - 0.5) * 0.25 + (b(u, v) - 0.5) * 0.14 + 0.035 * Math.sin(u * 400) * Math.sin(v * 400)); }
function noiseLine(h, u, v) { return h(u * 1, v * 0.16) * 0.6 + h(u * 2 + 0.3, v * 0.3) * 0.4; }
const patch = (kind, u, v) => { const [x, y, n] = SLOT[kind], tri = (t) => { t = Math.abs(t % 2); return t > 1 ? 2 - t : t; }; return [(x + 3 + tri(u) * (n - 6)) / AW, (y + 3 + tri(v) * (n - 6)) / AH]; };

/* ---------- Reading ---------- */
const KIND = (mat, file) => (/Eye/.test(mat) ? 'eyes' : /Hair_1/.test(mat) ? 'hair1' : /Hair_2/.test(mat) ? 'hair2' : /Ranger/.test(mat) ? 'ranger' : /Peasant/.test(mat) ? 'peasant' : /Female/.test(mat + file) ? 'skinF' : 'skinM');
/** How far the T-pose joints turn to reach the rest pose, about world axes. `s` is 1 on the left side. Right hands close round a grip, left hands stay half open. */
function turn(joint, s) {
  const grip = s < 0 ? 1 : 0.62; let m;
  if (/^clavicle/.test(joint)) return [0, 0, -s * 0.12]; if (/^upperarm/.test(joint)) return [0, 0, -s * 1.18]; if (/^lowerarm/.test(joint)) return [0, -s * 0.16, 0]; if (/^thigh/.test(joint)) return [0, 0, s * 0.03];
  if ((m = joint.match(/^(index|middle|ring|pinky)_0(\d)/))) return [0, 0, -s * [1.05, 1.45, 0.75, 0][m[2] - 1] * grip]; if ((m = joint.match(/^thumb_0(\d)/))) return [[0.35, 0.3, 0.2, 0][m[1] - 1] * grip, 0, -s * [0.55, 0.5, 0.5, 0][m[1] - 1] * grip]; return null;
}
const FOLD = (j) => {
  const s = j.endsWith('_l') ? 'L' : 'R'; if (j === 'root' || j === 'pelvis') return { hips: 1 }; if (j === 'spine_01') return { hips: 0.5, spine: 0.5 }; if (/^spine/.test(j)) return { spine: 1 }; if (j === 'neck_01') return { spine: 0.5, head: 0.5 }; if (j === 'Head') return { head: 1 };
  if (/^clavicle/.test(j)) return { spine: 0.75, ['arm' + s]: 0.25 }; if (/^upperarm/.test(j)) return { ['arm' + s]: 1 }; if (/^thigh/.test(j)) return { ['leg' + s]: 1 }; if (/^(calf|foot|ball)/.test(j)) return { ['shin' + s]: 1 }; return { ['fore' + s]: 1 };
};
/** Reads a file and moves it into the rest pose. `rest` keeps the T-pose place of each corner, which is handy for choosing body parts. */
async function read(file) {
  const doc = await io.read(path.join(ROOT, file)), out = { verts: [], tris: [], joints: {} };
  const skinned = doc.getRoot().listNodes().filter((n) => n.getMesh() && n.getSkin()), js = skinned[0].getSkin().listJoints(), at = Object.fromEntries(js.map((j) => [j.getName(), V(0, 0, 0).setFromMatrixPosition(new THREE.Matrix4().fromArray(j.getWorldMatrix()))])), D = {};
  const delta = (j) => { const n = j.getName(); if (D[n]) return D[n]; const p = j.getParentNode(), up = p && at[p.getName()] ? delta(p) : new THREE.Matrix4(), r = turn(n, n.endsWith('_l') ? 1 : -1), m = up.clone(); if (r) { const c = at[n]; m.multiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r, 'YZX'))).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); } return (D[n] = m); };
  for (const j of js) { delta(j); out.joints[j.getName()] = at[j.getName()].clone().applyMatrix4(D[j.getName()]); }
  for (const n of skinned) {
    const skin = n.getSkin(), jl = skin.listJoints(), ibm = skin.getInverseBindMatrices(), jw = jl.map((j, i) => new THREE.Matrix4().fromArray(j.getWorldMatrix()).multiply(new THREE.Matrix4().fromArray(ibm.getElement(i, []))));
    for (const p of n.getMesh().listPrimitives()) {
      const mat = p.getMaterial(), kind = KIND(mat.getName(), file), tex = mat.getBaseColorTexture(); if (tex) await painting(kind, Buffer.from(tex.getImage()));
      const base = out.verts.length, P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0');
      for (let i = 0; i < P.getCount(); i++) {
        const p0 = V(...P.getElement(i, [])), n0 = V(...N.getElement(i, [])), ji = J.getElement(i, []), wi = W.getElement(i, []), sum = wi.reduce((a, b) => a + b, 0), pos = V(0, 0, 0), nor = V(0, 0, 0), rest = V(0, 0, 0), w = {}, own = {};
        for (let k = 0; k < 4; k++) if (wi[k] > 0) { const name = jl[ji[k]].getName(), q = wi[k] / sum, t = p0.clone().applyMatrix4(jw[ji[k]]), d = n0.clone().transformDirection(jw[ji[k]]); rest.addScaledVector(t, q); pos.addScaledVector(t.applyMatrix4(D[name]), q); nor.addScaledVector(d.transformDirection(D[name]), q); own[name] = (own[name] ?? 0) + q; for (const [b, x] of Object.entries(FOLD(name))) w[b] = (w[b] ?? 0) + x * q; }
        const u = U.getElement(i, []); out.verts.push({ pos, nor: nor.normalize(), rest, w, joint: Object.entries(own).sort((a, b) => b[1] - a[1])[0][0], own, uv: [u[0] - Math.floor(u[0]), u[1] - Math.floor(u[1])], kind, mesh: n.getName(), shade: 1 });
      }
      const I = p.getIndices(); for (let i = 0; i < I.getCount(); i++) out.tris.push(base + I.getScalar(i));
    }
  }
  return out;
}

/* ---------- Colour groups per triangle ---------- */
function group(kind, tri) {
  const { px, size } = pics[kind], names = Object.keys(GROUPS[kind]); if (names.length === 1) return names[0]; const total = names.map(() => 0);
  for (const [a, b, c] of [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]]) { const s = a + b + c, u = (tri[0].uv[0] * a + tri[1].uv[0] * b + tri[2].uv[0] * c) / s, v = (tri[0].uv[1] * a + tri[1].uv[1] * b + tri[2].uv[1] * c) / s, i = (Math.min(size - 1, Math.floor(v * size)) * size + Math.min(size - 1, Math.floor(u * size))) * 3; share(kind, [px[i], px[i + 1], px[i + 2]]).forEach((x, k) => (total[k] += x)); }
  return names[total.indexOf(Math.max(...total))];
}
/** A list of loose triangles: three corners each, and the region that says which dye they take. */
const soup = (src) => { const out = []; for (let i = 0; i < src.tris.length; i += 3) { const t = [0, 1, 2].map((k) => src.verts[src.tris[i + k]]); out.push({ v: t, mesh: t[0].mesh, kind: t[0].kind, region: group(t[0].kind, t) }); } return out; };
const place = (t) => ({ rest: V(0, 0, 0).add(t.v[0].rest).add(t.v[1].rest).add(t.v[2].rest).divideScalar(3), joint: t.v[0].joint, all: (re) => t.v.every((v) => re.test(v.joint)), any: (re) => t.v.some((v) => re.test(v.joint)) });
const atlasUv = (v) => { const [x, y, n] = SLOT[v.kind]; return [(x + Math.min(n - 1, Math.max(1, v.uv[0] * n))) / AW, (y + Math.min(n - 1, Math.max(1, v.uv[1] * n))) / AH]; };

/* ---------- Slimming and writing ---------- */
const bytes = [], models = {}, report = []; let size = 0;
const write = (arr) => { while (size % 4) { bytes.push(Buffer.alloc(1)); size++; } const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), at = size; bytes.push(b); size += b.length; return at; };
const four = (w) => { let l = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4).filter((x) => x[1] > 0.02); const s = l.reduce((a, x) => a + x[1], 0), q = l.map((x) => Math.round((x[1] / s) * 255)); q[0] += 255 - q.reduce((a, b) => a + b, 0); return [[0, 1, 2, 3].map((k) => (l[k] ? BI[l[k][0]] : 0)), [0, 1, 2, 3].map((k) => q[k] ?? 0)]; };
function slim(tris, goal, regions, smooth) {
  const of = new Map(), verts = [], idx = [], r5 = (x) => Math.round(x * 20000), r4 = (x) => Math.round(x * 4096);
  for (const t of tris) for (const v of t.v) { const uv = v.auv ?? atlasUv(v), pal = regions.indexOf(t.region), key = `${v.pos.toArray().map(r5)}|${smooth ? '' : v.nor.toArray().map((x) => Math.round(x * 12))}|${uv.map(r4)}|${pal}`; let n = of.get(key); if (n === undefined) { n = verts.length; of.set(key, n); verts.push({ pos: v.pos, nor: v.nor.clone(), uv, w: v.w, pal, shade: v.shade }); } else verts[n].nor.add(v.nor); idx.push(n); }
  for (const v of verts) v.nor.normalize();
  const pos = new Float32Array(verts.flatMap((v) => v.pos.toArray())), attr = new Float32Array(verts.flatMap((v) => [...v.nor.toArray(), v.uv[0] * 4, v.uv[1] * 4, v.pal * 4])), full = new Uint32Array(idx);
  const many = full.length / 3 > goal, run = (flags) => MeshoptSimplifier.simplifyWithAttributes(full, pos, 3, attr, 6, [0.12, 0.12, 0.12, 0.7, 0.7, 0.5], null, goal * 3, 1, flags)[0]; let best = many ? run(smooth ? ['Prune'] : []) : full; if (many && smooth && (best.length < goal * 1.5 || best.length > goal * 6)) best = MeshoptSimplifier.simplifySloppy(full, pos, 3, null, goal * 3, 1)[0];
  const map = new Map(), out = [], tri = [...best].map((i) => { let n = map.get(i); if (n === undefined) { n = out.length; map.set(i, n); out.push(verts[i]); } return n; });
  return { verts: out, tris: tri };
}
function store(m, lo, step) {
  const n = m.verts.length, p = new Int16Array(n * 3), o = new Uint8Array(n * 5), u = new Uint16Array(n * 2), s = new Uint8Array(n * 8);
  m.verts.forEach((v, i) => { v.pos.toArray().forEach((c, k) => (p[i * 3 + k] = Math.round((c - lo[k]) / step) - 32767)); o.set([...v.nor.toArray().map((c) => Math.round(c * 127) & 255), v.pal, Math.round(clamp(v.shade / 2) * 255)], i * 5); u.set(v.uv.map((x) => Math.round(clamp(x) * 65535)), i * 2); const [b, w] = four(v.w); s.set([...b, ...w], i * 8); });
  return [n, m.tris.length, write(p), write(o), write(new Uint16Array(m.tris)), write(u), write(s)];
}
/** `full` and `lite` are triangle counts. */
function bake(name, tris, full, lite) {
  if (!tris.length) throw new Error(`${name} is empty`);
  const regions = [...new Set(tris.map((t) => t.region))], hi = slim(tris, full, regions, false), lo = slim(tris, lite, regions, true), all = [...hi.verts, ...lo.verts].map((v) => v.pos.toArray()), min = [0, 1, 2].map((k) => Math.min(...all.map((v) => v[k]))), max = [0, 1, 2].map((k) => Math.max(...all.map((v) => v[k]))), st = Math.max(...max.map((m, k) => m - min[k])) / 65534;
  models[name] = { min: min.map((v) => +v.toFixed(5)), step: st, size: max.map((m, k) => +(m - min[k]).toFixed(3)), pal: regions.map((r) => { const m = tris.find((t) => t.region === r), g = GROUPS[m.kind], c = g?.[m.group] ?? [0.5, 0.5, 0.5]; return [r, ...c, 0]; }), full: store(hi, min, st), lite: store(lo, min, st) };
  report.push(`${name.padEnd(14)} full ${String(hi.tris.length / 3).padStart(5)} lite ${String(lo.tris.length / 3).padStart(4)}  ${regions.join(' ')}`);
}

/* ---------- Armour peeled off the body ---------- */
const lerp = (a, b, t) => a + (b - a) * t;
/** Cuts triangles along the line where `f` is zero and keeps the positive side, so that plates get clean edges. */
function clip(tris, f) {
  const out = [], mid = (a, b, k) => { const w = {}; for (const [n, x] of Object.entries(a.w)) w[n] = x * (1 - k); for (const [n, x] of Object.entries(b.w)) w[n] = (w[n] ?? 0) + x * k; return { ...a, pos: a.pos.clone().lerp(b.pos, k), rest: a.rest.clone().lerp(b.rest, k), nor: a.nor.clone().lerp(b.nor, k).normalize(), w, uv: a.uv && [lerp(a.uv[0], b.uv[0], k), lerp(a.uv[1], b.uv[1], k)] }; };
  for (const t of tris) { const d = t.v.map(f); if (d.every((x) => x >= 0)) { out.push(t); continue; } if (d.every((x) => x <= 0)) continue; const poly = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, [a, b] = [t.v[i], t.v[j]]; if (d[i] >= 0) poly.push(a); if (d[i] * d[j] < 0) poly.push(d[i] > 0 ? mid(a, b, d[i] / (d[i] - d[j])) : mid(b, a, d[j] / (d[j] - d[i]))); } for (let i = 2; i < poly.length; i++) out.push({ ...t, v: [poly[0], poly[i - 1], poly[i]] }); }
  return out;
}
/** Lifts a patch of skin into a plate. The edge is folded back to the body, so the plate looks thick. `lift(v)` is the distance, `soften` smooths out the muscles underneath. */
function plate(tris, keep, { lift, cuts = [], soften = 0, trim, tile = 'metal', scale = 2.2, region = 'plate' }) {
  tris = tris.filter((t) => keep(place(t), t)); for (const f of cuts) { tris = clip(tris, f); if (trim) tris = [...clip(tris, (v) => trim - f(v)).map((t) => ({ ...t, rim: true })), ...clip(tris, (v) => f(v) - trim)]; }
  const key = (v) => v.rest.toArray().map((x) => Math.round(x * 5000)).join(), pts = new Map(), rims = tris.map((t) => t.rim), faces = tris.map((t) => t.v.map((v) => { const k = key(v); if (!pts.has(k)) pts.set(k, { pos: v.pos.clone(), base: v.pos.clone(), nor: V(0, 0, 0), rest: v.rest, w: v.w, near: new Set() }); pts.get(k).nor.add(v.nor); return k; }));
  const edge = new Map(); for (const f of faces) for (let i = 0; i < 3; i++) { const [a, b] = [f[i], f[(i + 1) % 3]]; pts.get(a).near.add(b); pts.get(b).near.add(a); edge.set(`${a}|${b}`, [a, b]); }
  const rim = [...edge.values()].filter(([a, b]) => !edge.has(`${b}|${a}`)), onRim = new Set(rim.flat()); for (const p of pts.values()) p.nor.normalize();
  for (let r = 0; r < soften; r++) { const next = new Map(); for (const [k, p] of pts) if (!onRim.has(k)) { const m = V(0, 0, 0), n = V(0, 0, 0); for (const o of p.near) { m.add(pts.get(o).pos); n.add(pts.get(o).nor); } next.set(k, [p.pos.clone().lerp(m.divideScalar(p.near.size), 0.6), p.nor.clone().lerp(n.normalize(), 0.6).normalize()]); } for (const [k, [p, n]] of next) { pts.get(k).pos = p; pts.get(k).nor = n; } }

  const corner = (k, out = true, dark = 1) => { const p = pts.get(k), d = lift(p), q = out ? p.pos.clone().addScaledVector(p.nor, d) : p.base.clone().addScaledVector(p.nor, -0.004), a = Math.atan2(p.pos.x, p.pos.z); return { pos: q, nor: p.nor.clone(), rest: p.rest, w: p.w, auv: patch(tile, a * 0.5 * scale * 0.35 + p.pos.x * scale, p.pos.y * scale), shade: (0.8 + 0.28 * p.nor.y + 0.12 * p.nor.z) * dark }; };
  const out = faces.map((f, i) => ({ v: f.map((k) => corner(k)), kind: tile, region: rims[i] ? 'trim' : region }));
  for (const [a, b] of rim) { const A = corner(a), B = corner(b), C = corner(b, false, 0.6), D = corner(a, false, 0.6), n = A.pos.clone().sub(D.pos).cross(B.pos.clone().sub(A.pos)).normalize(); void n; const side = B.pos.clone().sub(A.pos).cross(A.nor).normalize(); for (const q of [A, B, C, D]) q.nor = side.clone(); const r = trim ? 'trim' : region; out.push({ v: [B, A, D], kind: tile, region: r }, { v: [B, D, C], kind: tile, region: r }); }
  return out;
}
/** Triangles from a grid of corners. `f(u, v)` gives a corner, or a region change through `paint(u, v)`. */
function grid(nu, nv, f, paint, kind, flip = false) {
  const g = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) g.push(f(i / nu, j / nv)); const at = (i, j) => g[j * (nu + 1) + i], out = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = at(Math.min(nu, i + 1), j).pos.clone().sub(at(Math.max(0, i - 1), j).pos), b = at(i, Math.min(nv, j + 1)).pos.clone().sub(at(i, Math.max(0, j - 1)).pos); at(i, j).nor = a.cross(b).normalize().multiplyScalar(flip ? 1 : -1); }
  // The seam of a closed shape shares one direction
  for (let j = 0; j <= nv; j++) if (at(0, j).pos.distanceTo(at(nu, j).pos) < 1e-5) { const n = at(0, j).nor.clone().add(at(nu, j).nor).normalize(); at(0, j).nor.copy(n); at(nu, j).nor.copy(n); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const r = paint((i + 0.5) / nu, (j + 0.5) / nv), q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; for (const t of flip ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) out.push({ v: t.map((k) => ({ ...q[k] })), kind, region: r }); }
  return out;
}

/* ---------- People ---------- */
const joints = {}, REGION = {
  ranger: { Legs: { '*': 'legs', brown: 'belt', metal: 'metal' }, Arms: { '*': 'sleeves', brown: 'bracer', metal: 'metal' }, Arms_Bracer: { '*': 'bracer', metal: 'metal' }, Feet: { '*': 'boots', metal: 'metal' }, Head_Hood: { '*': 'hood', brown: 'trim' }, Body: { '*': 'torso', brown: 'trim', metal: 'metal' }, Body_Belt: { '*': 'belt', metal: 'metal' }, Acc: { '*': 'plate', brown: 'belt', green: 'torso' } },
  peasant: { Legs: { '*': 'legs' }, Feet: { '*': 'boots', metal: 'metal' }, Body: { '*': 'torso', dark: 'trim', brown: 'trim', tan: 'trim', metal: 'metal' }, Arms: { '*': 'sleeves', dark: 'trim', brown: 'trim', tan: 'trim', metal: 'metal' } },
};
function dress(tris, sex) {
  for (const t of tris) {
    t.group = t.region; if (t.kind.startsWith('skin')) { t.region = t.region === 'under' ? 'under' : 'skin'; continue; } if (t.kind.startsWith('hair')) { t.region = 'hair'; continue; } if (t.kind === 'eyes') continue;
    const part = t.mesh.replace(/^(Fem|M)ale_(Ranger|Peasant)_/, ''), table = Object.entries(REGION[t.kind]).sort((a, b) => b[0].length - a[0].length).find(([k]) => part.startsWith(k))[1]; t.region = table[t.region] ?? table['*'];
    if (sex === 'f' && t.kind === 'peasant' && part === 'Arms' && t.v.every((v) => /hand|index|middle|ring|pinky|thumb/.test(v.joint))) t.region = 'hands';
  }
  return tris;
}
const has = (re) => (t) => re.test(t.mesh);
for (const [sex, Sex] of [['m', 'Male'], ['f', 'Female']]) {
  const src = await read(`characters/Superhero_${Sex}.glb`), body = dress(soup(src), sex), J = src.joints, skin = body.filter((t) => t.kind.startsWith('skin')), W = sex === 'f';
  const fist = J.middle_01_r.clone().lerp(J.middle_02_r, 0.5), palm = J.hand_r.clone().sub(J.middle_01_r).normalize();
  const at = { hips: J.pelvis, spine: J.spine_01, head: J.neck_01.clone().lerp(J.Head, 0.5), armL: J.upperarm_l, foreL: J.lowerarm_l, armR: J.upperarm_r, foreR: J.lowerarm_r, legL: J.thigh_l, shinL: J.calf_l, legR: J.thigh_r, shinR: J.calf_r };
  const grip = (s) => { const k = J[`middle_01_${s}`], t = J[`middle_03_${s}`], i = J[`thumb_02_${s}`]; return V((k.x + t.x) / 2, (k.y + t.y) / 2, k.z).lerp(V(k.x, k.y, k.z), 0.1).setZ((k.z + J[`ring_01_${s}`].z) / 2 + (i.z - i.z)); };
  at.weapon = grip('r'); at.shield = grip('l'); at.cape = V(0, J.clavicle_l.y - 0.02, J.spine_03.z - 0.11); at.tail = J.pelvis.clone().add(V(0, 0.03, -0.1)); void fist; void palm;
  joints[sex === 'm' ? 'man' : 'woman'] = Object.fromEntries(BONES.map((b) => [b, at[b].toArray().map((x) => +x.toFixed(4))]));
  const neckY = J.neck_01.y, isHead = (p) => p.any(/^(Head|neck_01)$/) || (p.rest.y > neckY - 0.03 && Math.abs(p.rest.x) < 0.13);
  // The neck slips under every collar
  const tuck = (t) => ({ ...t, v: t.v.map((v) => { const k = step01(neckY + 0.07, neckY + 0.015, v.rest.y); return k ? { ...v, pos: v.pos.clone().addScaledVector(v.nor, -0.02 * k) } : v; }) });
  bake(`${sex}.head`, [...skin.filter((t) => isHead(place(t))).map((t) => tuck({ ...t, region: 'skin' })), ...body.filter((t) => t.kind === 'eyes'), ...body.filter((t) => t.kind.startsWith('hair')).map((t) => ({ ...t, region: 'brows' }))], 5200, 900);
  bake(`${sex}.neck`, skin.filter((t) => { const p = place(t); return isHead(p) && p.rest.y < neckY + 0.07; }).map(tuck), 500, 90);
  bake(`${sex}.upper`, clip(skin.filter((t) => !place(t).any(/^(calf|foot|ball|Head)/)), (v) => v.rest.y - J.pelvis.y - (W ? 0.05 : 0.02)), 5200, 760);
  bake(`${sex}.legs`, skin.filter((t) => { const p = place(t); return p.rest.y < J.pelvis.y + 0.12 && !p.any(/arm|hand|_0\d_|spine_0[23]/); }), 2600, 420);
  // Outfits
  for (const [k, K] of [['ranger', 'Ranger'], ['peasant', 'Peasant']]) {
    const all = dress(soup(await read(`outfits/${Sex}_${K}.glb`)), sex), pick = (re) => all.filter(has(re)), hands = (t) => ({ ...t, region: t.region === 'skin' ? (t.v.every((v) => /hand|index|middle|ring|pinky|thumb/.test(v.joint)) ? 'hands' : 'skin') : t.region });
    bake(`${sex}.${k}.body`, pick(/_Body$/), 2600, 420); bake(`${sex}.${k}.legs`, pick(/_Legs$/), 1100, 220); bake(`${sex}.${k}.feet`, pick(/_Feet/), 2600, 300); bake(`${sex}.${k}.arms`, pick(/_Arms(_\d)?$|_Arms$/).map(hands), 3400, 520);
    if (k === 'ranger') { bake(`${sex}.hands`, pick(/_Arms(_\d)?$|_Arms$/).map(hands).filter((t) => t.region === 'hands'), 1600, 260); bake(`${sex}.sabatons`, clip(pick(/_Feet/), (v) => J.foot_l.y + 0.075 - v.rest.y), 1100, 90); bake(`${sex}.bracers`, pick(/Bracer/), 1500, 160); bake(`${sex}.hood`, pick(/Hood/).map((t) => ({ ...t, region: 'hood' })), 1900, 220); bake(`${sex}.belts`, pick(/Belt/), 900, 110); bake(`${sex}.pauldron`, pick(/Pauldron/), 1200, 130); }
  }
  // Plate armour
  const chestY = J.spine_03.y, hipY = J.pelvis.y;
  const trunk = (p) => !p.any(/^(upperarm|lowerarm|hand|thigh|Head|neck)/), mid = (p) => Math.abs(p.rest.x) < 0.25;
  const neckline = (v) => neckY + 0.012 - 0.5 * Math.max(0, 0.085 - Math.abs(v.rest.x)) * step01(-0.03, 0.05, v.rest.z) - v.rest.y, armhole = (at) => (v) => at - Math.abs(v.rest.x) + 0.3 * step01(chestY + 0.06, chestY - 0.03, v.rest.y);
  bake(`${sex}.cuirass`, plate(skin, trunk, { cuts: [(v) => v.rest.y - hipY - 0.075 - 0.25 * Math.max(0, Math.abs(v.rest.x) - 0.02) * (v.rest.z > 0 ? 1 : 0.4), neckline, armhole(W ? 0.142 : 0.172)], lift: (v) => 0.022 + 0.014 * step01(chestY - 0.1, chestY + 0.06, v.rest.y) * step01(0, 0.1, v.rest.z), soften: W ? 6 : 4, trim: 0.014 }), 2800, 380);
  // Close-fitting clothes under the plates, for the whole body
  bake(`${sex}.padding`, plate(skin, (p) => !p.any(/^(hand|Head)/), { cuts: [(v) => v.rest.y - J.foot_l.y - 0.03, (v) => neckY + 0.05 - v.rest.y], lift: (v) => 0.011 - 0.005 * step01(0.3, 0.45, Math.abs(v.rest.x)), soften: 3, tile: 'cloth', region: 'torso' }).map((t) => ({ ...t, region: Math.max(...t.v.map((v) => v.rest.y)) < hipY - 0.05 ? 'legs' : t.v.some((v) => Math.abs(v.rest.x) > 0.2) ? 'sleeves' : 'torso' })), 3000, 460);
  bake(`${sex}.bustier`, plate(skin, trunk, { cuts: [(v) => v.rest.y - chestY + 0.13, (v) => chestY + (v.rest.z > 0 ? 0.095 : 0.06) + 0.12 * step01(0.05, 0.11, Math.abs(v.rest.x)) * step01(-0.05, 0.02, v.rest.z) - v.rest.y, armhole(W ? 0.145 : 0.172)], lift: (v) => 0.013 + (W ? 0.014 * step01(0.02, 0.08, v.rest.z) : 0), soften: 4, trim: 0.012, tile: 'cloth', region: 'torso' }), 1300, 180);
  const leg = (y) => (J.calf_l.y - y) / (J.calf_l.y - J.foot_l.y), reach = (re) => skin.flatMap((t) => t.v).filter((v) => re.test(v.joint)).map((v) => Math.abs(v.rest.x)), wrist = Math.max(...reach(/^lowerarm_l/)), elbow = Math.min(...skin.flatMap((t) => t.v).filter((v) => v.own.lowerarm_l > 0.9).map((v) => v.rest.x));
  bake(`${sex}.greaves`, plate(skin, (p) => p.all(/^(calf|thigh|foot)/), { cuts: [(v) => J.calf_l.y + 0.075 - 0.07 * step01(0.02, -0.06, v.rest.z) - v.rest.y, (v) => v.rest.y - lerp(J.calf_l.y, J.foot_l.y, 0.8)], lift: (v) => 0.03 + 0.02 * step01(0.14, -0.05, leg(v.rest.y)) * step01(0, 0.6, v.nor.z), soften: 3, trim: 0.014 }), 1700, 240);
  bake(`${sex}.vambraces`, plate(skin, (p) => p.all(/^(lowerarm|upperarm|hand)/), { cuts: [(v) => Math.abs(v.rest.x) - elbow + 0.02, (v) => wrist - 0.012 - Math.abs(v.rest.x)], lift: (v) => 0.018 + 0.024 * step01(wrist - 0.13, elbow, Math.abs(v.rest.x)), soften: 3, trim: 0.013 }), 1500, 200);
  // Robe: a pleated skirt from the waist to the ankles, and wide sleeves
  const waist = hipY + 0.1, hem = 0.05, side = (x, y) => { const s = step01(-0.09, 0.09, x), down = step01(waist, J.thigh_l.y - 0.22, y), low = step01(J.calf_l.y + 0.12, J.calf_l.y - 0.2, y) * 0.75; return { hips: 1 - down * 0.94, legL: down * 0.94 * s * (1 - low), shinL: down * 0.94 * s * low, legR: down * 0.94 * (1 - s) * (1 - low), shinR: down * 0.94 * (1 - s) * low }; };
  const prof = W ? [[0, 0.142, 0.118], [0.12, 0.196, 0.158], [0.3, 0.216, 0.176], [0.62, 0.25, 0.225], [1, 0.33, 0.315]] : [[0, 0.17, 0.142], [0.12, 0.192, 0.165], [0.3, 0.21, 0.182], [0.62, 0.25, 0.225], [1, 0.32, 0.31]];
  const skirt = (inset) => (u, v) => { const a = -u * Math.PI * 2 + Math.PI, i = prof.findIndex((q) => q[0] >= v), [p0, p1] = [prof[Math.max(0, i - 1)], prof[i]], k = p1 === p0 ? 0 : (v - p0[0]) / (p1[0] - p0[0]), fold = 1 + (0.012 + 0.075 * v) * Math.sin(a * 11 + Math.sin(a * 3) * 1.2) * step01(0.05, 0.5, v) - inset, y = lerp(waist, hem, v) + 0.012 * v * Math.sin(a * 11), pos = V(Math.sin(a) * lerp(p0[1], p1[1], k) * fold, y, Math.cos(a) * lerp(p0[2], p1[2], k) * fold + (W ? -0.012 : -0.028) * (1 - v)); return { pos, rest: pos, w: side(pos.x, y), auv: patch('cloth', u * 6, v * 2.4), shade: 0.95 + 1.6 * (fold + inset - 1) * step01(0.05, 0.5, v) - 0.12 * v }; };
  const tone = (u, v) => { const a = Math.abs(u - 0.5); return v > 0.93 || (a > 0.045 && a < 0.062) || v < 0.035 ? 'trim' : a < 0.045 ? 'panel' : 'torso'; };
  bake(`${sex}.skirt`, [...grid(108, 26, skirt(0), tone, 'cloth', true), ...grid(54, 10, skirt(0.03), () => 'lining', 'cloth')], 4600, 620);
  const sleeve = []; for (const s of [1, -1]) { const S = s > 0 ? 'l' : 'r', a = J[`lowerarm_${S}`], b = J[`hand_${S}`], dir = b.clone().sub(a), len = dir.length() * 1.06; dir.normalize(); const X = V(s, 0, 0).addScaledVector(dir, -dir.x * s).normalize(), Z = dir.clone().cross(X), F = s > 0 ? 'foreL' : 'foreR', A = s > 0 ? 'armL' : 'armR'; const f = (thin) => (u, v) => { const t = u * Math.PI * 2, r = (W ? 0.047 : 0.058) + 0.07 * v * v * (1 + 0.35 * Math.cos(t + Math.PI)) + 0.006 * v * Math.sin(t * 7) - thin, pos = a.clone().addScaledVector(dir, -0.05 + v * (len + 0.05) + 0.05 * v * v * Math.cos(t + Math.PI)).addScaledVector(X, Math.sin(t) * r).addScaledVector(Z, Math.cos(t) * r * s), k = step01(0.22, 0, v) * 0.5; return { pos, rest: pos, w: { [F]: 1 - k, [A]: k }, auv: patch('cloth', u * 2, v), shade: 0.9 + 0.12 * Math.sin(t * 7) * v }; }; sleeve.push(...grid(28, 9, f(0), (u, v) => (v > 0.87 ? 'trim' : 'torso'), 'cloth', false), ...grid(20, 5, f(0.006), () => 'lining', 'cloth', true)); }
  bake(`${sex}.cuffs`, sleeve, 1500, 260);
  bake(`${sex}.mask`, plate(skin, (p) => p.any(/^(Head|neck_01)$/), { cuts: [(v) => v.rest.y - neckY - 0.045, (v) => J.Head.y + (W ? 0.05 : 0.056) - 0.25 * Math.max(0, 0.06 - v.rest.z) - v.rest.y], lift: () => 0.009, soften: 4, tile: 'cloth', region: 'mask' }), 500, 90);
  { const top = J.clavicle_l.y + 0.045, f = (thin) => (u, v) => { const a = (u - 0.5) * 2, w = lerp(W ? 0.15 : 0.19, W ? 0.33 : 0.38, v ** 0.8), fold = Math.sin(a * 9 + Math.sin(v * 3)) * 0.02 * v, pos = V(a * w, lerp(top, 0.24, v) + 0.03 * v * Math.cos(a * 9) - 0.045 * a * a * (1 - v), J.spine_03.z - (W ? 0.105 : 0.115) - 0.1 * v - 0.09 * Math.sin(Math.min(1, v * 2.6) * Math.PI / 2) + 0.075 * a * a * (1 - 0.3 * v) + fold + thin), k = step01(0, 0.12, v); return { pos, rest: pos, w: { spine: 1 - k, cape: k }, auv: patch('cloth', u * 1.8, v * 2.6), shade: 0.95 + fold * -9 - 0.1 * v }; }; bake(`${sex}.cape`, [...grid(30, 16, f(0), (u, v) => (v > 0.94 || u < 0.03 || u > 0.97 ? 'trim' : 'cape'), 'cloth', true), ...grid(16, 8, f(0.008), () => 'lining', 'cloth')], 1200, 170); }
  // Tassets: overlapping metal or fur strips round the hips
  for (const [name, tile, n, long, lap] of [['tassets', 'metal', 8, 0.25, 0.07], ['kilt', 'cloth', 10, 0.36, 0.05]]) { const all = []; for (let q = 0; q < n; q++) { const c = ((q + 0.5) / n) * Math.PI * 2, wide = Math.PI / n + lap, odd = q % 2 ? 0.009 : 0; const rx = W ? [0.172, 0.232] : [0.186, 0.226], rz = W ? [0.142, 0.196] : [0.158, 0.2]; all.push(...grid(6, 6, (u, v) => { const a = c + (u - 0.5) * 2 * wide * (1 - 0.18 * v), drop = long * v * (1 - 0.16 * (2 * u - 1) ** 2 * (v > 0.6 ? 1 : 0)), y = hipY + 0.075 - drop, k = Math.sin(Math.min(1, v * 1.5) * Math.PI / 2), bulge = 0.013 * (1 - (2 * u - 1) ** 2), pos = V(Math.sin(a) * (lerp(rx[0], rx[1], k) + odd + bulge), y, Math.cos(a) * (lerp(rz[0], rz[1], k) + odd + bulge) - 0.025); const w = side(pos.x, y); return { pos, rest: pos, w: { ...w, hips: w.hips + 0.35 }, auv: patch(tile, u * 0.5 + q * 0.31, v * 0.6), shade: 0.75 + 0.35 * (1 - v) + (bulge / 0.013) * 0.12 }; }, (u, v) => (v > 0.83 || u < 0.13 || u > 0.87 ? 'trim' : 'plate'), tile)); } bake(`${sex}.${name}`, all, 700, 150); }
}

/* ---------- Hair ---------- */
for (const [n, f] of [['short', 'SimpleParted'], ['buzz', 'Buzzed'], ['buzz.f', 'BuzzedFemale'], ['long', 'Long'], ['buns', 'Buns'], ['beard', 'Beard']]) bake(`hair.${n}`, dress(soup(await read(`hair/Hair_${f}.glb`))), 2600, 320);

/* ---------- Weapons ---------- */
/** Which dye each material takes. Steel gets the beaten metal pattern. */
const ALLOY = { claymore: { DarkSteel: 'guard', Black: 'grip', DarkBrown: 'grip', Red: 'blade', LightRed: 'edge' }, '*': { LightSteel: 'edge', Steel: 'blade', DarkSteel: 'guard', Gold: 'guard', DarkWood: 'grip', LightWood: 'wood', White: 'string', Black: 'grip', DarkBrown: 'grip' } };
/** `grip` is the height of the hand on the original model, `s` the scale to metres. */
for (const [name, file, s, grip, full, lite, turned] of [['claymore', 'Claymore', 0.2, 0.75, 1100, 130], ['battleaxe', 'Axe_Double', 0.225, -0.7, 1600, 150], ['handaxe', 'Axe_Small', 0.25, -0.5, 1200, 110], ['longbow', 'Bow_Golden', 0.245, 0, 900, 130, true], ['warhammer', 'Hammer_Small', 0.17, -0.6, 1200, 110], ['heater', 'Shield_Heater', 0.36, 0, 2000, 160], ['targe', 'Shield_Round', 0.36, 0, 1800, 160]]) {
  const doc = await io.read(path.join(ROOT, `weapons/${file}.glb`)), out = []; for (const n of doc.getRoot().listNodes()) { const mesh = n.getMesh(); if (!mesh) continue; const world = new THREE.Matrix4().fromArray(n.getWorldMatrix());
    for (const p of mesh.listPrimitives()) { const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), I = p.getIndices(), mat = n.getName().replace(/\W.*$/, ''), region = (ALLOY[name] ?? ALLOY['*'])[mat] ?? ALLOY['*'][mat] ?? 'blade', steel = /blade|edge|guard/.test(region), v = [];
      for (let i = 0; i < P.getCount(); i++) { const pos = V(...P.getElement(i, [])).applyMatrix4(world), nor = V(...N.getElement(i, [])).transformDirection(world); pos.y -= grip; if (name === 'battleaxe') pos.x -= 0.62; pos.multiplyScalar(s); const uv = patch(steel ? 'metal' : 'cloth', pos.x * 1.7 + pos.z, pos.y * 1.1); if (turned) for (const q of [pos, nor]) q.set(-q.x, q.z, q.y); v.push({ pos, nor, rest: pos, w: { weapon: 1 }, auv: uv, shade: 1 }); }
      for (let i = 0; i < I.getCount(); i += 3) out.push({ v: [0, 1, 2].map((k) => v[I.getScalar(i + k)]), kind: 'metal', region }); } }
  bake(`w.${name}`, out, full, lite);
}

await sharp(Buffer.from(Uint8Array.from(atlas, (v) => Math.round(srgb(v) * 255))), { raw: { width: AW, height: AH, channels: 3 } }).webp({ quality: 82, smartSubsample: true, effort: 5 }).toFile(path.join(OUT, 'heroes.webp'));
fs.writeFileSync(path.join(OUT, 'heroes.json'), JSON.stringify({ rigs: joints, models, data: Buffer.concat(bytes).toString('base64') }));
console.log(report.join('\n')); console.log(JSON.stringify(joints)); for (const f of ['heroes.json', 'heroes.webp']) console.log(f, (fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0), 'KB');
