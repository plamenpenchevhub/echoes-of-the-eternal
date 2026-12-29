import * as THREE from 'three';
import { clamp, dist2, boundOf, floorAt, gorgeAt, gridOf, halfOf, HOME_CELL, inPool, isFar, skinOf, trodden, homeGrid, homeHeight, HOMELANDS, homeLayout, homeX, makeRng, noise2, onRoad, smoothstep, TAU, woundAt, type HomeStructure, type Pool, type LandId, type RaceId, type Structure, type TreeKind } from '@echoes/shared';
import type { Particles } from '../combat/Particles';
import { bare, broadleaf, bush, fir, grandCrown } from '../render/Foliage';
import { GeoBuilder } from '../render/GeoBuilder';
import { LiteCells, liteMaterial, liteModel } from '../render/Lite';
import { foliageMaterial, worldMaterial } from '../render/materials';
import { gap, still } from '../render/scenery';
import { SURFACE } from '../render/surfaces';
import { chimneys, lightSources, MAKERS, shine } from './Buildings';
import { HOME_LIGHTS, HOME_MAKERS, isHomeKind } from './HomeBuildings';
import { groundMaterial } from './Terrain';
import { MODELS, rocks, small, type Shape } from './Vegetation';

type RGB = [number, number, number];
const hex = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
/** What a colour stands for: bare earth, rock, fallen leaves, paving, or nothing but the ground itself. */
type Kind = 0 | 1 | 2 | 3 | -1;
type Paint = [RGB, Kind];
const paint = (h: string, k: Kind = -1): Paint => [hex(h), k];
interface Ground { base: number; main: Paint; light: Paint; dark: Paint; path: Paint; edge: Paint; square: Paint; rock: Paint; rockDark: Paint; extra: Paint; other: Paint }
const HOME_GROUND: Record<RaceId, Ground> = {
  human: { base: SURFACE.grass, main: paint('#7d9440'), light: paint('#a8a24a'), dark: paint('#5f8038'), path: paint('#b08c5e', 0), edge: paint('#7d6244', 0), square: paint('#a0927f', 3), rock: paint('#8d8478', 1), rockDark: paint('#645c58', 1), extra: paint('#8a6a42', 0), other: paint('#c4a04c') },
  elf: { base: SURFACE.grass, main: paint('#44803f'), light: paint('#6fa04c'), dark: paint('#2f6a40'), path: paint('#92906a', 0), edge: paint('#5f6a48', 2), square: paint('#a4aa94', 3), rock: paint('#6f7a68', 1), rockDark: paint('#48554c', 1), extra: paint('#5a6e34', 2), other: paint('#8aa858') },
  upir: { base: SURFACE.grass, main: paint('#6d8468'), light: paint('#8c9a78'), dark: paint('#526a5c'), path: paint('#a29aac', 3), edge: paint('#6e665c', 0), square: paint('#a8a0b6', 3), rock: paint('#5f5a6e', 1), rockDark: paint('#403c4e', 1), extra: paint('#5a564a', 0), other: paint('#82825a') },
  vargr: { base: SURFACE.plaster, main: paint('#e2ecfa'), light: paint('#f6faff'), dark: paint('#bfd2ee'), path: paint('#a8adb8', 0), edge: paint('#c6d0e0'), square: paint('#9c9ca4', 0), rock: paint('#70768c', 1), rockDark: paint('#4d5168', 1), extra: paint('#6e6a5e', 0), other: paint('#9fc4d8') },
  nephilim: { base: SURFACE.slab, main: paint('#e2dace'), light: paint('#f0eadf'), dark: paint('#c8c4c4'), path: paint('#efe6d2', 3), edge: paint('#cdb98a', 3), square: paint('#e8dfd0', 3), rock: paint('#c9c1b8', 1), rockDark: paint('#a09aa4', 1), extra: paint('#9db878'), other: paint('#b8c890') },
  ashborn: { base: SURFACE.dirt, main: paint('#7c493c'), light: paint('#a0644a'), dark: paint('#523440'), path: paint('#b08466', 0), edge: paint('#6e4236', 0), square: paint('#a87358', 3), rock: paint('#54363c', 1), rockDark: paint('#33222c', 1), extra: paint('#241a24', 1), other: paint('#c05a2c', 0) },
};
/** The far lands are painted from the same pots, but not in the same mood. */
const GROUND: Record<LandId, Ground> = { ...HOME_GROUND,
  reach: { ...HOME_GROUND.elf, main: paint('#4a7a4c'), light: paint('#a89a48', 2), dark: paint('#2c5a48'), path: paint('#a0946c', 0), extra: paint('#b07a34', 2), other: paint('#6f9a52') },
  marches: { ...HOME_GROUND.upir, main: paint('#66715e'), light: paint('#8a7f86'), dark: paint('#4a5358'), path: paint('#a89ca8', 3), extra: paint('#4a4640', 0), other: paint('#7d6a78') },
  run: { ...HOME_GROUND.vargr, main: paint('#dbe8f8'), light: paint('#f8fbff'), dark: paint('#a9c4ea'), path: paint('#b8c4d8'), edge: paint('#c0cde2'), rock: paint('#5f6c88', 1), rockDark: paint('#424c66', 1), extra: paint('#7f8a94', 0) } };
/** The painted ground of one homeland, in the same form as that of Eldoria. */
export function paintHome(race: LandId, size: number): { data: Uint8Array; kinds: Uint8Array; size: number } {
  const g = GROUND[race], skin = skinOf(race), half = halfOf(race), land = HOMELANDS[race], ox = homeX(race), step = (half * 2) / size, data = new Uint8Array(size * size * 4), kinds = new Uint8Array(size * size * 4), c: RGB = [0, 0, 0], share = [0, 0, 0, 0];
  const blend = ([t, k]: Paint, a: number) => { if (a <= 0) return; a = Math.min(1, a); for (let i = 0; i < 3; i++) c[i] += (t[i] - c[i]) * a; for (let i = 0; i < 4; i++) share[i] += ((i === k ? 1 : 0) - share[i]) * a; };
  // Slope, roads and height are smooth, so every fourth pixel is enough
  const Q = 4, n = Math.ceil(size / Q) + 2, road = new Float32Array(n * n), tilt = new Float32Array(n * n), high = new Float32Array(n * n), H = (x: number, z: number) => homeHeight(ox + clamp(x, 1 - half, half - 1), clamp(z, 1 - half, half - 1));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -half + i * Q * step, z = -half + j * Q * step, k = j * n + i; road[k] = onRoad(race, x, z).d; high[k] = H(x, z); tilt[k] = Math.hypot(H(x + 1.4, z) - H(x - 1.4, z), H(x, z + 1.4) - H(x, z - 1.4)) / 2.8; }
  const bi = (f: Float32Array, u: number, v: number) => { const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + n] * (1 - a) + f[k + n + 1] * a) * b; };
  const fields = homeLayout(race).structures.filter((s) => s.kind === 'wheat'), lakes = land.pools.filter((p) => p.look !== 'cloud');
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const x = -half + (px + 0.5) * step, z = -half + (py + 0.5) * step, u = px / Q, v = py / Q, big = noise2(x * 0.07 + ox, z * 0.07), mid = noise2(x * 0.42, z * 0.42 + ox), fine = noise2(x * 1.7, z * 1.7), s = bi(tilt, u, v), h = bi(high, u, v), pd = bi(road, u, v) + mid * 0.6 + fine * 0.25, sq = dist2(x, z, 0, land.square.z);
    c[0] = g.main[0][0]; c[1] = g.main[0][1]; c[2] = g.main[0][2]; share.fill(0); blend(g.light, smoothstep(0.05, 0.7, big + mid * 0.4)); blend(g.dark, smoothstep(0.1, 0.8, -big + mid * 0.4));
    if (race === 'human') { blend(g.other, smoothstep(0.25, 0.7, -mid + big * 0.5) * 0.55); if (fields.some((f) => Math.abs(x + ox - f.x) < f.w / 2 + 0.7 && Math.abs(z - f.z) < f.d / 2 + 0.7)) blend(g.extra, 0.85); }
    if (skin === 'elf') { blend(g.extra, smoothstep(0.1, 0.6, mid + big * 0.6) * 0.7); blend(g.other, smoothstep(0.35, 0.7, fine * 0.5 - big) * 0.5); }
    if (race === 'reach') blend(g.rock, (1 - smoothstep(8, 13, gorgeAt(x, z) + mid * 2)) * smoothstep(0.35, 0.7, s) * 0.8);
    if (race === 'run') { const t = trodden(x, z); if (t > 0) { blend(g.dark, t * 0.75); blend(g.rock, smoothstep(0.7, 1, t) * 0.3); } }
    if (skin === 'upir') { blend(g.other, smoothstep(0, 0.7, mid) * 0.5); blend(g.extra, (1 - smoothstep(0.25, 1.2, h + mid * 0.3)) * 0.95); }
    if (skin === 'vargr') blend(g.dark, smoothstep(0.15, 0.6, Math.sin(x * 0.5 + z * 0.9 + mid * 2) * 0.5 + big * 0.4) * 0.35);
    if (race === 'nephilim') { blend(g.extra, smoothstep(0.02, 0.45, big + mid * 0.7) * (1 - smoothstep(0.3, 0.6, s)) * 0.95); blend(g.other, smoothstep(0.3, 0.7, mid) * 0.35); }
    if (race === 'ashborn') { blend(g.light, smoothstep(0.35, 0.8, Math.sin(x * 0.55 + z * 0.35 + mid * 1.6 + big * 3)) * 0.5); const w = woundAt(x, z); blend(g.extra, (1 - smoothstep(7, 13, w + mid * 2.5)) * 0.9); blend(g.other, (1 - smoothstep(4.5, 7, w + fine)) * smoothstep(0.25, 0.5, Math.abs(fine) + mid * 0.3) * 0.7); }
    for (const p of lakes) if (p.look !== 'black' && p.look !== 'lava' && p.look !== 'ice' && inPool(p, x, z, 3)) blend(g.extra, (1 - smoothstep(p.y - 0.4, p.y + 0.7, h + mid * 0.3)) * 0.85);
    const dd = dist2(x, z, land.den.x, land.den.z); blend(g.edge, (1 - smoothstep(land.den.r * 0.5, land.den.r * 1.1, dd + mid * 4)) * 0.6);
    blend(g.path, 1 - smoothstep(1.7, 2.7, pd)); blend(g.edge, (1 - smoothstep(0.5, 1.6, Math.abs(pd - 2.2))) * 0.45); const paved = 1 - smoothstep(12.4, 14.6, sq + mid * 1.3); blend(g.square, paved);
    blend(g.rock, smoothstep(0.7, 1.05, s + mid * 0.12)); blend(g.rockDark, smoothstep(0.7, 1.05, s) * smoothstep(-0.1, 0.5, noise2(x * 0.3, h * 0.55)) * 0.7);
    const l = 1 + fine * 0.05 + mid * 0.04, o = (py * size + px) * 4; for (let i = 0; i < 3; i++) data[o + i] = clamp(c[i] * l, 0, 255); data[o + 3] = 255; for (let i = 0; i < 4; i++) kinds[o + i] = share[i] * 255;
  }
  return { data, kinds, size };
}

/** Squares of ground that share one set of corners. */
function landMeshes(race: LandId, mat: THREE.Material) {
  const g = homeGrid(race), N = gridOf(race), half = halfOf(race), ox = homeX(race), pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2), h = (i: number, j: number) => g[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)], group = new THREE.Group(), T = 20, v = new THREE.Vector3();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; pos.set([ox - half + i * HOME_CELL, g[k], -half + j * HOME_CELL], k * 3); uv.set([i / (N - 1), j / (N - 1)], k * 2); v.set(h(i - 1, j) - h(i + 1, j), 2 * HOME_CELL, h(i, j - 1) - h(i, j + 1)).normalize(); nor.set([v.x, v.y, v.z], k * 3); }
  const shared = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), uv: new THREE.BufferAttribute(uv, 2) };
  for (let tj = 0; tj < N - 1; tj += T) for (let ti = 0; ti < N - 1; ti += T) {
    const idx = new Uint16Array(T * T * 6), box = new THREE.Box3(); let n = 0; for (let j = tj; j < tj + T; j++) for (let i = ti; i < ti + T; i++) { const a = j * N + i; idx.set([a, a + N, a + 1, a + 1, a + N, a + N + 1], n); n += 6; } for (let j = tj; j <= tj + T; j++) for (let i = ti; i <= ti + T; i++) box.expandByPoint(v.fromArray(pos, (j * N + i) * 3));
    const t = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(shared)) t.setAttribute(k, a); t.setIndex(new THREE.BufferAttribute(idx, 1)); t.boundingBox = box; t.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(t, mat); m.receiveShadow = true; m.renderOrder = 2; group.add(m);
  }
  return group;
}

/** Everything that lies level and moves: water, hot springs, fire from below, and clouds seen from above. */
const POOL_LOOK: Record<Pool['look'], [deep: string, shallow: string, alpha: number]> = { water: ['#1f5a70', '#5fb0a8', 0.82], black: ['#0d1216', '#1f2a2e', 0.94], spring: ['#2f9aa8', '#a8f0e4', 0.8], lava: ['#7a1406', '#ffb040', 1], cloud: ['#aebfe0', '#ffffff', 1], ice: ['#5f94b8', '#d4ecf8', 0.9] };
function poolMaterial(look: Pool['look'], u: Record<string, THREE.IUniform>, plain: boolean) {
  const [deep, shallow, alpha] = POOL_LOOK[look];
  return new THREE.ShaderMaterial({
    transparent: alpha < 1, fog: true, defines: { [look.toUpperCase()]: '', ...(plain ? { PLAIN: '' } : {}) }, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...u, deep: { value: new THREE.Color(deep) }, shallow: { value: new THREE.Color(shallow) } },
    vertexShader: '#include <common>\n#include <fog_pars_vertex>\nvarying vec2 vL; varying vec3 vW; void main(){ vL = position.xz; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      varying vec2 vL; varying vec3 vW; uniform float uTime, uDark; uniform vec3 deep, shallow, sky;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec2 p = vL; vec3 v = normalize(cameraPosition - vW), c; float fr = pow(1.0 - max(v.y, 0.0), 3.0);
        #if defined(LAVA)
          #ifdef PLAIN
            float a = n(p * 0.35 + uTime * 0.05), crack = smoothstep(0.35, 0.65, a);
          #else
            vec2 q = p + vec2(n(p * 0.3 + uTime * 0.07), n(p * 0.3 - uTime * 0.05 + 5.0)) * 3.0; float a = n(q * 0.45) * 0.6 + n(q * 1.3 + uTime * 0.1) * 0.4, crack = 1.0 - smoothstep(0.0, 0.16, abs(a - 0.5));
          #endif
          c = mix(deep * 0.35, deep * 2.2, crack); c = mix(c, shallow * 1.7, crack * crack * (0.7 + 0.3 * sin(uTime * 0.8 + a * 9.0)));
        #elif defined(ICE)
          #ifdef PLAIN
            float a = n(p * 0.12), crack = 0.0;
          #else
            vec2 q = p + vec2(n(p * 0.25), n(p * 0.25 + 9.0)) * 5.0; float a = n(p * 0.12) * 0.7 + n(p * 0.9) * 0.3, crack = smoothstep(0.03, 0.0, abs(n(q * 0.22) - 0.5)) + smoothstep(0.02, 0.0, abs(n(q * 0.55 + 3.0) - 0.5)) * 0.5;
          #endif
          c = mix(deep, shallow, smoothstep(0.2, 0.75, a)) * mix(1.0, 0.5, uDark); c = mix(c, vec3(1.0), min(crack, 1.0) * 0.55); c = mix(c, sky, 0.1 + fr * 0.6);
        #elif defined(CLOUD)
          #ifdef PLAIN
            float a = n(p * 0.03 + uTime * 0.01);
          #else
            vec2 q = p * 0.028 + uTime * 0.012; float a = n(q) * 0.5 + n(q * 2.3 + 3.0) * 0.27 + n(q * 5.1 - uTime * 0.02) * 0.15 + n(q * 11.0) * 0.08;
          #endif
          c = mix(deep, shallow, smoothstep(0.25, 0.7, a)) * mix(0.92, 0.3, uDark); c = mix(c, sky, 0.22 + 0.5 * fr);
        #else
          #ifdef PLAIN
            float a = 1.5, b = 0.0;
          #else
            float a = n(p*0.7 + uTime*0.3) + n(p*0.9 - uTime*0.24 + 7.0), b = n(p*2.6 + uTime*0.6);
          #endif
          c = mix(shallow, deep, 0.55 + 0.2 * sin(a * 3.0)) * mix(1.0, 0.45, uDark); c = mix(c, sky, fr * 0.6); float line = smoothstep(0.035, 0.0, abs(a - 1.0)) * smoothstep(0.5, 0.85, b);
          #ifdef BLACK
            c += sky * line * 0.12;
          #else
            c += sky * line * 0.3;
          #endif
        #endif
        gl_FragColor = vec4(c, ${alpha.toFixed(2)} + fr * ${((1 - alpha) * 0.7).toFixed(2)});
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

/** What grows between the trees: kind, share of all places, a tint over the ground's colour, and size. */
type Small = keyof typeof small;
type Growth = { much: number; mix: [Small, number, string | null, number][] };
const HOME_GROWTH: Record<RaceId, Growth> = {
  human: { much: 1, mix: [['grass', 0.72, null, 1], ['tuft', 0.18, '#d8b85a', 1], ['flower', 0.06, '#e85a3a', 1], ['flower', 0.04, '#f0e6c8', 1]] },
  elf: { much: 1, mix: [['grass', 0.68, null, 1.1], ['fern', 0.17, '#d0ffc0', 0.9], ['mushroom', 0.012, '#ffffff', 1], ['flower', 0.07, '#c8b0ff', 1.1], ['tuft', 0.068, null, 1.1]] },
  upir: { much: 0.95, mix: [['grass', 0.5, null, 1], ['reed', 0.3, '#7a7a58', 1], ['tuft', 0.18, '#8a8468', 1], ['mushroom', 0.012, '#ffc0d8', 0.9], ['flower', 0.008, '#b8283c', 1.2]] },
  vargr: { much: 0.12, mix: [['tuft', 0.7, '#c8c0a4', 0.8], ['grass', 0.3, '#e8f0fa', 0.8]] },
  nephilim: { much: 0.6, mix: [['grass', 0.76, '#c0d890', 0.8], ['flower', 0.14, '#ffffff', 0.9], ['flower', 0.1, '#ffdc7a', 0.9]] },
  ashborn: { much: 0.16, mix: [['tuft', 0.75, '#c88a5a', 0.8], ['grass', 0.23, '#d0986a', 0.8], ['flower', 0.02, '#ff8a3a', 1.2]] },
};
const GROWTH: Record<LandId, Growth> = { ...HOME_GROWTH,
  reach: { much: 1.9, mix: [['grass', 0.56, null, 1.1], ['fern', 0.2, '#c8e8a0', 1], ['fern', 0.05, '#e0a848', 0.9], ['mushroom', 0.02, '#ffd8a0', 1.2], ['flower', 0.05, '#ffd070', 1.1], ['tuft', 0.05, '#a8904c', 1], ['grass', 0.07, '#b8a050', 1.1]] },
  marches: { much: 1.9, mix: [['grass', 0.4, null, 1], ['reed', 0.4, '#8a7a68', 1.1], ['tuft', 0.17, '#8f7a80', 1], ['mushroom', 0.01, '#e0b0ff', 1], ['flower', 0.02, '#d8283c', 1.2]] },
  run: { much: 0.24, mix: [['tuft', 0.8, '#b8bcc4', 0.8], ['grass', 0.2, '#dce8f8', 0.8]] } };
/** The trees of a homeland. Those that no other place has are grown here. */
const OWN: Partial<Record<LandId, Partial<Record<TreeKind, (() => Shape)[]>>>> = (() => {
  const lite = (k: TreeKind) => MODELS[k][0]().near.userData.lite as THREE.BufferGeometry, own = (k: TreeKind, m: (far: boolean) => THREE.BufferGeometry) => () => { const near = m(false); near.userData.lite = lite(k); return { near, far: m(true) }; };
  return {
    reach: { oak: [own('oak', broadleaf(31, { leaf: '#3f8a58', bark: '#6e5c48', high: 10.4, wide: 4.4, trunk: 0.8, clouds: 9 })), own('oak', broadleaf(33, { cell: 'birch', leaf: '#d89a34', bark: '#7a5f48', high: 9.4, wide: 4, trunk: 0.7, clouds: 8 })), own('oak', broadleaf(35, { leaf: '#5f9a4c', bark: '#6a5a48', high: 9.8, wide: 4.2, trunk: 0.72, clouds: 9 }))], birch: [own('birch', broadleaf(16, { cell: 'birch', leaf: '#f0c850', bark: '#e4dfd0', high: 8.8, wide: 2.6, trunk: 0.3, clouds: 7, slim: true }))] },
    marches: { pine: [1, 2].map((k) => own('pine', fir(k * 5, { leaf: k === 1 ? '#3a4c56' : '#443f58', bark: '#3c343e', high: 12 + k, wide: 2.2 }))), dead: [own('dead', bare(15, { bark: '#5a4c58', high: 6.8, trunk: 0.5, reach: 1.6 }))] },
    run: { pine: [1, 2].map((k) => own('pine', fir(k * 9, { leaf: k === 1 ? '#b8d4e4' : '#d8e8f4', bark: '#5a5058', high: 9 + k, wide: 2.8 }))) },
    upir: { pine: [1, 2].map((k) => own('pine', fir(k * 5, { leaf: k === 1 ? '#3c5a58' : '#34504e', bark: '#4a4048', high: 11 + k, wide: 2.3 }))) }, vargr: { pine: [1, 2].map((k) => own('pine', fir(k * 9, { leaf: k === 1 ? '#a8c4d0' : '#c4d8e4', bark: '#6a5a58', high: 9 + k, wide: 2.7 }))) },
    nephilim: { birch: [own('birch', broadleaf(9, { cell: 'birch', leaf: '#f0e4c0', bark: '#f0ece2', high: 7.4, wide: 2.4, trunk: 0.28, clouds: 7, slim: true }))] }, elf: { oak: [own('oak', broadleaf(21, { leaf: '#4f9a4c', bark: '#6e5c48', high: 9.6, wide: 4.1, trunk: 0.7, clouds: 9 })), own('oak', broadleaf(23, { cell: 'birch', leaf: '#8fb85a', bark: '#7a6a54', high: 8.8, wide: 3.6, trunk: 0.6, clouds: 8 }))], birch: [own('birch', broadleaf(16, { cell: 'birch', leaf: '#b8e088', bark: '#ddd8c8', high: 8.4, wide: 2.6, trunk: 0.3, clouds: 7, slim: true }))] },
    ashborn: { dead: [own('dead', bare(15, { bark: '#3c2a30', high: 6.4, trunk: 0.5, reach: 1.5 })), own('dead', bare(18, { bark: '#4c3230', high: 5.6, trunk: 0.44, reach: 1.2 }))] }, human: { birch: [own('birch', broadleaf(26, { cell: 'birch', leaf: '#d8c050', bark: '#e6ddd0', high: 7.6, wide: 2.5, trunk: 0.3, clouds: 7, slim: true }))] },
  };
})();
const SHRUB: Record<LandId, [count: number, leaf: string]> = { reach: [150, '#c89a40'], marches: [70, '#54506a'], run: [26, '#c8d8e4'], human: [50, '#7fa040'], elf: [80, '#4f9a50'], upir: [30, '#4a5e4a'], vargr: [16, '#c0d0dc'], nephilim: [14, '#b8cc90'], ashborn: [18, '#8a5a44'] };
const ROCK_TINT: Record<LandId, [number, number, number]> = { reach: [0.86, 0.95, 0.8], marches: [0.66, 0.62, 0.78], run: [1.2, 1.32, 1.6], human: [1, 0.96, 0.9], elf: [0.82, 0.95, 0.82], upir: [0.72, 0.7, 0.82], vargr: [1.25, 1.32, 1.5], nephilim: [2.1, 1.95, 1.5], ashborn: [0.62, 0.42, 0.42] };

interface Tile { mesh: THREE.Mesh; far: number; shapes?: [THREE.BufferGeometry, THREE.BufferGeometry]; at?: { x: number; z: number } }
/** Draws the homeland the player is in, and only that one. */
export class Homeland {
  readonly group = new THREE.Group(); race: LandId | null = null;
  private u = { uTime: { value: 0 }, uDark: { value: 0 }, sky: { value: new THREE.Color('#ffffff') } }; private tiles: Tile[] = []; private waste: { dispose(): void }[] = []; private maps = new Map<LandId, HTMLCanvasElement>(); private steam: Pool[] = []; private seen = '';
  constructor() { this.group.visible = false; }

  /** Builds a homeland, and takes away the one before. */
  enter(race: LandId, plain: boolean, density: number, size: number) {
    this.leave(); this.race = race; const land = HOMELANDS[race], skin = skinOf(race), half = halfOf(race), ox = homeX(race), layout = homeLayout(race), detail = Math.min(1024, Math.max(384, size / 2)), ground = paintHome(race, isFar(race) ? Math.round((detail * 1.4) / 4) * 4 : detail), add = (o: THREE.Object3D) => { this.group.add(o); return o; }, bin = <T extends { dispose(): void }>(o: T) => { this.waste.push(o); return o; };
    if (!this.maps.has(race)) this.maps.set(race, drawHomeMap(race, ground));
    const map = bin(new THREE.DataTexture(ground.data, ground.size, ground.size)); Object.assign(map, { colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
    const earth = bin(plain ? liteMaterial('ground', { map: { value: map }, place: { value: new THREE.Vector3(ox, 0, half * 2) } }) : groundMaterial(ground, { x: ox, z: land.square.z, r: skin === 'vargr' ? 1 : 13.6 }, GROUND[race].base, false)); const soil = landMeshes(race, earth); for (const m of soil.children as THREE.Mesh[]) { bin(m.geometry); this.tiles.push({ mesh: m, far: 1 }); } add(soil);

    // Buildings, merged by square
    const cells = new Map<string, GeoBuilder>(); for (const s of layout.structures) { const id = `${Math.floor((s.x - ox) / 40)}:${Math.floor(s.z / 40)}`; let b = cells.get(id); if (!b) cells.set(id, (b = new GeoBuilder())); b.push(s.x, s.y, s.z, s.rot); if (isHomeKind(s.kind)) HOME_MAKERS[s.kind](b, s, plain); else MAKERS[s.kind](b, s as Structure); b.pop(); this.light(s); }
    const built = [...cells.values()].filter((b) => !b.empty).map((b) => bin(b.build()));

    // Trees and rocks
    const rng = makeRng(31), tint = new THREE.Color(), bins = new Map<string, { g: Shape; m: THREE.Matrix4[]; c: THREE.Color[]; x: number; z: number }>(), stones = rocks.map((f) => f()), shapes = new Map<TreeKind, Shape[]>(), at = (x: number, y: number, z: number, rot: number, s: number, sy = s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(s, sy, s));
    const put = (key: string, g: Shape, m: THREE.Matrix4, c: THREE.Color, x: number, z: number) => { const i = Math.floor((x - ox) / 50), j = Math.floor(z / 50), id = `${key}:${i}:${j}`; let b = bins.get(id); if (!b) bins.set(id, (b = { g, m: [], c: [], x: ox + (i + 0.5) * 50, z: (j + 0.5) * 50 })); b.m.push(m); b.c.push(c.clone()); };
    for (const t of layout.trees) { let l = shapes.get(t.kind); if (!l) shapes.set(t.kind, (l = (OWN[race]?.[t.kind] ?? MODELS[t.kind]).map((f) => f()))); const n = Math.floor(rng() * l.length), k = 0.88 + rng() * 0.24; tint.setHex(OWN[race]?.[t.kind] && !plain ? 0xffffff : t.tint).multiplyScalar(k * (plain && skin === 'vargr' ? 2.4 : 1)); put(t.kind + n, l[n], at(t.x, t.y, t.z, t.rot, t.s * 1.12, t.s * (1.05 + rng() * 0.25)), tint, t.x, t.z); }
    const [rr, rg, rb] = ROCK_TINT[race]; for (const r of layout.rocks) { const n = Math.floor(rng() * 3), k = 0.85 + rng() * 0.25; put('rock' + n, stones[n], at(r.x, r.y - r.s * 0.12, r.z, r.rot, r.s), tint.setRGB(rr * k, rg * k, rb * k), r.x, r.z); }
    const [shrubs, leaf] = SHRUB[race], y = (x: number, z: number) => homeHeight(ox + x, z), wet = (x: number, z: number) => land.pools.some((p) => inPool(p, x, z) && y(x, z) < p.y + 0.25), tilt = (x: number, z: number) => Math.hypot(y(x + 1, z) - y(x - 1, z), y(x, z + 1) - y(x, z - 1)) / 2, inside = (x: number, z: number, room: number) => layout.structures.some((o) => o.kind !== 'wheat' && dist2(ox + x, z, o.x, o.z) < Math.max(o.w, o.d) * 0.56 + room);
    if (!plain) {
      const bushes = [1, 2].map((k) => ({ near: bush(k + 3, leaf, k === 1 ? 'broad' : 'birch')(false), far: bush(k + 3, leaf, k === 1 ? 'broad' : 'birch')(true) }));
      for (let i = 0, left = shrubs; i < 1500 + shrubs * 6 && left > 0; i++) { const x = (rng() * 2 - 1) * (half - 10), z = (rng() * 2 - 1) * (half - 10); if (onRoad(race, x, z).d < 3 || dist2(x, z, 0, land.square.z) < 15 || wet(x, z) || tilt(x, z) > 0.8 || inside(x, z, 0.8) || (race === 'reach' && gorgeAt(x, z) < 12) || (race === 'run' && trodden(x, z) > 0) || (race === 'ashborn' && woundAt(x, z) < 10)) continue; const n = i % 2; put('bush' + n, bushes[n], at(ox + x, y(x, z), z, rng() * TAU, 0.6 + rng() * 0.7), tint.setScalar(0.9 + rng() * 0.2), ox + x, z); left--; }
      // Crowns of the houses that are trees
      const crown = skin === 'elf' ? grandCrown() : null; if (crown) for (const s of layout.structures) if (s.kind === 'treehome' || s.kind === 'greattree') put('crown', { near: crown, far: crown }, at(s.x, s.y + s.h * 0.02, s.z, s.rot, s.h * 0.052, s.h * 0.064), s.kind === 'greattree' ? tint.setRGB(1.5, 1.0, 0.5) : tint.setRGB(0.26 + rng() * 0.14, 1.05, 1.5), s.x, s.z);
      this.plants(race, density, ground, inside, wet, tilt, bin);
    }

    if (plain) {
      const world = bin(liteMaterial('world')), out = new LiteCells(40), m = new THREE.Matrix4(), models = new Map<Shape, ReturnType<typeof liteModel>>(); for (const g of built) out.add(g, 0.55);
      for (const b of bins.values()) { let l = models.get(b.g); if (!l) models.set(b.g, (l = liteModel(b.g.near.userData.lite as THREE.BufferGeometry, 1.3))); b.m.forEach((q, i) => out.instance(l, m.copy(q), b.c[i])); }
      const all = out.build(world); for (const o of all.children as THREE.Mesh[]) { bin(o.geometry); this.tiles.push({ mesh: o, far: 0.92 }); } add(all);
    } else {
      for (const g of built) { g.computeBoundingSphere(); const far = bin(GeoBuilder.distant(g, 0.3)); far.boundingSphere = g.boundingSphere; const mesh = new THREE.Mesh(g, worldMaterial); mesh.castShadow = mesh.receiveShadow = true; add(mesh); this.tiles.push({ mesh, far: 1, shapes: [g, far] }); }
      for (const b of bins.values()) { bin(b.g.near); bin(b.g.far); this.instanced(b.g.near, b.m, b.c, b.x, b.z, 1, true, [b.g.near, b.g.far]); }
    }

    for (const p of land.pools) { const mat = bin(poolMaterial(p.look, this.u, plain)), mesh = new THREE.Mesh(bin(p.long ? new THREE.PlaneGeometry(p.r * 2, p.long * 2).rotateX(-Math.PI / 2) : new THREE.CircleGeometry(p.r * (p.look === 'black' || p.look === 'lava' ? 1.3 : 1), p.r > 60 ? 64 : 40).rotateX(-Math.PI / 2)), mat); mesh.position.set(ox + p.x, p.y, p.z); mesh.renderOrder = 1; add(mesh); if (p.look === 'spring') this.steam.push({ ...p, x: ox + p.x }); }
    if (race === 'ashborn') for (let x = -80; x <= 80; x += 20) { let z = -24, best = 99; for (let q = -40; q < -8; q++) { const w = woundAt(x, q); if (w < best) { best = w; z = q; } } lightSources.push({ x: ox + x, y: 2.6, z, color: 0xff6a24, power: 60, kind: 'fire' }); }
    if (skin === 'vargr') for (const p of this.steam) lightSources.push({ x: p.x, y: p.y + 1.2, z: p.z, color: 0x7fe8e0, power: 14, kind: 'lamp' });
    this.group.visible = true; still(this.group);
  }

  /** Grass, ferns, reeds and the wheat of the fields. */
  private plants(race: LandId, density: number, ground: { data: Uint8Array; size: number }, inside: (x: number, z: number, room: number) => boolean, wet: (x: number, z: number) => boolean, tilt: (x: number, z: number) => number, bin: <T extends { dispose(): void }>(o: T) => T) {
    if (density <= 0 && race !== 'human') return; const land = HOMELANDS[race], ox = homeX(race), { much, mix } = GROWTH[race], half = halfOf(race), rng = makeRng(77), bins = new Map<string, { g: THREE.BufferGeometry; m: THREE.Matrix4[]; c: THREE.Color[]; x: number; z: number; far: number }>(), geos = new Map<Small, THREE.BufferGeometry>(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), size = 33.4;
    const put = (kind: Small, x: number, z: number, s: number, c: THREE.Color, far: number, lift = 0) => { const i = Math.floor(x / size), j = Math.floor(z / size), id = `${kind}:${far}:${i}:${j}`; let b = bins.get(id), g = geos.get(kind); if (!g) geos.set(kind, (g = bin(small[kind]()))); if (!b) bins.set(id, (b = { g, m: [], c: [], x: ox + (i + 0.5) * size, z: (j + 0.5) * size, far })); b.m.push(new THREE.Matrix4().compose(new THREE.Vector3(ox + x, homeHeight(ox + x, z) - 0.03 + lift, z), q.setFromAxisAngle(up, rng() * TAU), new THREE.Vector3(s, s, s))); b.c.push(c); };
    const earth = (x: number, z: number) => { const at = (v: number) => clamp(Math.floor(((v + half) / (half * 2)) * ground.size), 0, ground.size - 1), k = (at(z) * ground.size + at(x)) * 4; return new THREE.Color().setRGB(ground.data[k] / 255, ground.data[k + 1] / 255, ground.data[k + 2] / 255, THREE.SRGBColorSpace); };
    const n = Math.round(15500 * density * much), fields = homeLayout(race).structures.filter((s) => s.kind === 'wheat'); for (let k = 0; k < n; k++) {
      const x = (rng() * 2 - 1) * (half - 10), z = (rng() * 2 - 1) * (half - 10), roll = rng(), s0 = rng(); if (onRoad(race, x, z).d < 2.4 || dist2(x, z, 0, land.square.z) < 14.6 || tilt(x, z) > 0.8 || inside(x, z, 0) || homeHeight(ox + x, z) < floorAt(land, x, z) + 1 || (race === 'run' && trodden(x, z) > 0.1) || (race === 'ashborn' && woundAt(x, z) < 11) || fields.some((f) => Math.abs(ox + x - f.x) < f.w / 2 && Math.abs(z - f.z) < f.d / 2)) continue;
      let i = 0, sum = 0; while (i < mix.length - 1 && (sum += mix[i][1]) < roll) i++; const [kind, , color, scale] = mix[i], shore = wet(x, z); if (shore && (kind !== 'reed' || homeHeight(ox + x, z) < -0.6)) continue; if (kind === 'reed' && homeHeight(ox + x, z) > 1.4) continue;
      const c = color ? new THREE.Color(color) : earth(x, z).multiplyScalar(1 + s0 * 0.3); if (kind !== 'mushroom' && kind !== 'flower' && color) c.multiplyScalar(0.8 + s0 * 0.35); put(kind, x, z, (0.75 + s0 * 0.7) * scale, c, kind === 'mushroom' ? 0.8 : 0.4);
    }
    // Wheat stands on every preset that has leaves at all
    const gold = ['#e8c050', '#d8a840', '#f0d070'].map((v) => new THREE.Color(v)), step = density > 0.8 ? 0.52 : density > 0.3 ? 0.66 : 0.9; for (const f of fields) for (let a = -f.w / 2 + 0.3; a < f.w / 2; a += step) for (let b = -f.d / 2 + 0.3; b < f.d / 2; b += step) put('tuft', f.x - ox + a + rng() * 0.3, f.z + b + rng() * 0.3, 1.05 + rng() * 0.3, gold[Math.floor(rng() * 3)].clone().multiplyScalar(0.85 + rng() * 0.3), 0.75);
    for (const b of bins.values()) this.instanced(b.g, b.m, b.c, b.x, b.z, b.far, false);
  }
  private instanced(g: THREE.BufferGeometry, m: THREE.Matrix4[], c: THREE.Color[], x: number, z: number, far: number, shadow: boolean, shapes?: Tile['shapes']) { const im = new THREE.InstancedMesh(g, foliageMaterial, m.length); m.forEach((v, i) => { im.setMatrixAt(i, v); im.setColorAt(i, c[i]); }); im.castShadow = im.receiveShadow = shadow; im.computeBoundingSphere(); this.group.add(im); this.waste.push(im); this.tiles.push({ mesh: im, far, shapes, at: { x, z } }); }
  private light(s: HomeStructure) {
    if (!isHomeKind(s.kind)) { shine(s as Structure); return; } const l = HOME_LIGHTS[s.kind]?.(s), cs = Math.cos(s.rot), sn = Math.sin(s.rot), at = (lx: number, ly: number, lz: number) => ({ x: s.x + cs * lx + sn * lz, y: s.y + ly, z: s.z - sn * lx + cs * lz });
    if (l) lightSources.push({ ...at(l[0], l[1], l[2]), color: l[3], power: l[4], kind: l[5] ?? 'lamp' });
    if (s.kind === 'townhouse') chimneys.push(at(-s.w * 0.3, s.h + 2.1, -s.d * 0.2)); if (s.kind === 'kiln') chimneys.push(at(0, s.h + 0.4, 0)); if (s.kind === 'hidetent') chimneys.push(at(0, s.h + 0.4, 0)); if (s.kind === 'longhall') for (const x of [-1, 1]) chimneys.push(at(x * s.w * 0.3, s.h + 0.3, 0));
  }
  leave() {
    if (!this.race) return; this.race = null; this.group.clear(); for (const o of this.waste) o.dispose(); this.waste = []; this.tiles = []; this.steam = []; this.seen = ''; this.group.visible = false;
    for (const l of [lightSources, chimneys]) { const keep = (l as { x: number }[]).filter((o) => o.x > -600); l.length = 0; (l as { x: number }[]).push(...keep); }
  }
  /** The map of the homeland the player is in. */
  get map() { return this.race ? this.maps.get(this.race) ?? null : null; }
  update(dt: number, time: number, cam: THREE.Vector3, far: number, haze: THREE.Color, night: number, fx: Particles) {
    this.u.uTime.value = time; this.u.uDark.value = night; this.u.sky.value.copy(haze); if (!this.race) return;
    for (const p of this.steam) if (Math.hypot(p.x - cam.x, p.z - cam.z) < 55 && Math.random() < dt * 14 * Math.max(0.4, fx.density)) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * p.r * 0.6; fx.emit(p.x + Math.sin(a) * r, p.y + 0.1, p.z + Math.cos(a) * r, 0.2, 0.7 + Math.random() * 0.5, 0.1, 0.09, 0.1, 0.11, 1.6 + Math.random(), 3.4, -0.04); }
    const at = `${Math.round(cam.x)},${Math.round(cam.z)},${far}`; if (at === this.seen) return; this.seen = at;
    for (const t of this.tiles) { const d = t.at ? Math.hypot(t.at.x - cam.x, t.at.z - cam.z) - (t.shapes ? 36 : 24) : gap(t.mesh, cam); t.mesh.visible = d < far * t.far; if (t.shapes) t.mesh.geometry = t.shapes[d > (t.at ? 30 : 42) ? 1 : 0]; }
  }
}

/** A bird's view of a homeland, north up. */
function drawHomeMap(race: LandId, ground: { data: Uint8Array; size: number }): HTMLCanvasElement {
  const N = 768, half = halfOf(race), src = document.createElement('canvas'); src.width = src.height = ground.size; const sc = src.getContext('2d')!, img = sc.createImageData(ground.size, ground.size); img.data.set(ground.data); sc.putImageData(img, 0, 0);
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d')!, k = N / (half * 2), at = (v: number) => (v + half) * k, ox = homeX(race), land = HOMELANDS[race]; g.drawImage(src, 0, 0, N, N); g.fillStyle = 'rgba(28,16,40,.2)'; g.fillRect(0, 0, N, N);
  const color = { water: '#2f7f94', black: '#1b2429', spring: '#5fc8c0', lava: '#e0581c', cloud: '#c9d4ea', ice: '#a8d4ea' }; for (const p of land.pools) { g.fillStyle = color[p.look]; for (let z = -half; z < half; z++) for (let x = -half; x < half; x++) if (inPool(p, x, z) && homeHeight(ox + x, z) < p.y) g.fillRect(at(x) - 0.5, at(z) - 0.5, k + 1, k + 1); }
  const leaf = { human: '#5a7030', elf: '#2f5f38', upir: '#24383a', vargr: '#5f7f8c', nephilim: '#a8a070', ashborn: '#3a2428', reach: '#6f7a34', marches: '#2a2c3c', run: '#6f90a8' }[race], { trees, structures } = homeLayout(race); for (const t of trees) { g.fillStyle = leaf; g.beginPath(); g.arc(at(t.x - ox), at(t.z), 1.8 * t.s * k, 0, 7); g.fill(); }
  const BIG = new Set(['house', 'inn', 'treehome', 'manor', 'townhouse', 'longhall', 'hidetent', 'whitehouse', 'clayhouse', 'kiln', 'windmill', 'tent', 'mausoleum', 'ruin', 'moonwell', 'brokenstair', 'well', 'bigskull', 'greattree', 'burnthouse', 'frozenship', 'giantskull', 'rootbridge']), ROUND = new Set(['treehome', 'greattree', 'hidetent', 'whitehouse', 'kiln', 'moonwell', 'well']);
  for (const s of structures) { if (!BIG.has(s.kind)) continue; const w = s.w * k, d = s.d * k; g.save(); g.translate(at(s.x - ox), at(s.z)); g.rotate(-s.rot); g.fillStyle = { human: '#c9b48c', elf: '#8fc07a', upir: '#8a7f9c', vargr: '#a88a6c', nephilim: '#8fa8c8', ashborn: '#d08a5c' }[skinOf(race)]; g.strokeStyle = '#1c1420'; g.lineWidth = 2.5; g.beginPath(); if (ROUND.has(s.kind)) g.arc(0, 0, w / 2, 0, 7); else g.rect(-w / 2, -d / 2, w, d); g.fill(); g.stroke(); g.restore(); }
  // Beyond this nobody walks
  g.strokeStyle = 'rgba(18,10,28,.35)'; g.lineWidth = (half - boundOf(race)) * k * 2; g.strokeRect(0, 0, N, N); return c;
}
