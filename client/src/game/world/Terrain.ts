import { applyLighting, lighting } from '../render/materials';
import * as THREE from 'three';
import { CELL, clamp, dist2, distToPath, fbm, forestDensity, GRID, heightAt, heightGrid, isCarved, noise2, PLACES, slopeAt, smoothstep, WORLD_HALF } from '@echoes/shared';
import { cryptCap } from '../physics/Physics';

type RGB = [number, number, number];
const hex = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const C = {
  grass: hex('#5a7f42'), grassLight: hex('#7b9850'), grassDark: hex('#3d6b3a'), forest: hex('#3f5a35'), moss: hex('#4f7a4a'), dead: hex('#6a6650'), ash: hex('#544a4a'),
  path: hex('#a08a70'), pathDark: hex('#75614f'), cobble: hex('#8e8791'), rock: hex('#76718a'), rockDark: hex('#4e4b63'), snow: hex('#dfe6f5'), sand: hex('#b9a473'), mud: hex('#4b4a3a'), crypt: hex('#4a4b5c'),
};

/** Paints the whole region into one texture: grass, roads, cobbles, rock and snow. Also feeds the minimap. */
export function paintGround(size: number): { data: Uint8Array; size: number } {
  const data = new Uint8Array(size * size * 4), step = (WORLD_HALF * 2) / size;
  // Coarse fields are sampled every 4 pixels and blended, which keeps the bake under a second.
  const Q = 4, n = size / Q + 2, forest = new Float32Array(n * n), slope = new Float32Array(n * n), path = new Float32Array(n * n), height = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -WORLD_HALF + i * Q * step, z = -WORLD_HALF + j * Q * step, k = j * n + i;
    forest[k] = forestDensity(x, z); slope[k] = slopeAt(x, z); path[k] = distToPath(x, z); height[k] = heightAt(x, z);
  }
  const bi = (f: Float32Array, u: number, v: number) => { const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + n] * (1 - a) + f[k + n + 1] * a) * b; };
  const c: RGB = [0, 0, 0];
  const blend = (t: RGB, a: number) => { if (a > 0) { a = Math.min(1, a); c[0] += (t[0] - c[0]) * a; c[1] += (t[1] - c[1]) * a; c[2] += (t[2] - c[2]) * a; } };
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const x = -WORLD_HALF + (px + 0.5) * step, z = -WORLD_HALF + (py + 0.5) * step, u = px / Q, v = py / Q;
    const big = noise2(x * 0.09, z * 0.09), mid = noise2(x * 0.45, z * 0.45), fine = noise2(x * 1.7, z * 1.7);
    const f = bi(forest, u, v), s = bi(slope, u, v), h = bi(height, u, v), pd = bi(path, u, v) + mid * 0.55 + fine * 0.25;
    c[0] = C.grass[0]; c[1] = C.grass[1]; c[2] = C.grass[2];
    blend(C.grassLight, smoothstep(0.05, 0.7, big + mid * 0.4)); blend(C.grassDark, smoothstep(0.1, 0.8, -big + mid * 0.4));
    blend(C.forest, f * 0.75); blend(C.moss, f * smoothstep(0.2, 0.7, mid) * 0.6);
    const gd = dist2(x, z, PLACES.graveyard.x, PLACES.graveyard.z), cd = dist2(x, z, PLACES.camp.x, PLACES.camp.z), ld = dist2(x, z, PLACES.lake.x, PLACES.lake.z), vd = dist2(x, z, PLACES.village.x, PLACES.village.z), rd = dist2(x, z, PLACES.ruins.x, PLACES.ruins.z);
    blend(C.dead, (1 - smoothstep(22, 44, gd + mid * 5)) * 0.85); blend(C.ash, (1 - smoothstep(10, 24, cd + mid * 4)) * 0.85);
    if (ld < 60) { blend(C.sand, (1 - smoothstep(0.6, 1.9, h + mid * 0.3)) * 0.9); blend(C.mud, 1 - smoothstep(-0.8, 0.2, h)); }
    blend(C.path, 1 - smoothstep(1.7, 2.6, pd)); blend(C.pathDark, (1 - smoothstep(0.7, 1.8, Math.abs(Math.abs(pd) - 1))) * (pd < 2.4 ? 0.3 : 0));
    // Cobbled square and ruin floor
    const paved = Math.max(1 - smoothstep(12.5, 14.5, vd + mid * 1.2), 1 - smoothstep(10, 13, rd + mid * 3));
    if (paved > 0) { blend(C.cobble, paved); }
    blend(C.rock, smoothstep(0.62, 0.95, s + mid * 0.12)); blend(C.rockDark, smoothstep(0.62, 0.95, s) * smoothstep(-0.1, 0.5, noise2(x * 0.3, h * 0.55)) * 0.7);
    blend(C.snow, smoothstep(27, 34, h + mid * 4) * (1 - smoothstep(1.1, 1.9, s)));
    if (z < -106 && isCarved(x, z)) blend(C.crypt, 1);
    const l = 1 + fine * 0.055 + mid * 0.04, o = (py * size + px) * 4;
    data[o] = clamp(c[0] * l, 0, 255); data[o + 1] = clamp(c[1] * l, 0, 255); data[o + 2] = clamp(c[2] * l, 0, 255); data[o + 3] = 255;
  }
  return { data, size };
}

/** Small tiling noise that adds brush-stroke detail up close. */
function detailTexture() {
  const s = 128, d = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const a = (x / s) * Math.PI * 2, b = (y / s) * Math.PI * 2, r = 2.2;
    const v = fbm(Math.cos(a) * r + 9 + Math.cos(b) * r, Math.sin(a) * r + Math.sin(b) * r * 1.7 + 31, 4), k = (y * s + x) * 4, g = clamp(128 + v * 120, 0, 255);
    d[k] = d[k + 1] = d[k + 2] = g; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, s, s); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export function buildTerrain(ground: { data: Uint8Array; size: number }) {
  const g = heightGrid(), geo = new THREE.BufferGeometry();
  const pos = new Float32Array(GRID * GRID * 3), uv = new Float32Array(GRID * GRID * 2), nor = new Float32Array(GRID * GRID * 3);
  const h = (i: number, j: number) => g[clamp(j, 0, GRID - 1) * GRID + clamp(i, 0, GRID - 1)];
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    const k = j * GRID + i;
    pos.set([-WORLD_HALF + i * CELL, g[k], -WORLD_HALF + j * CELL], k * 3); uv.set([i / (GRID - 1), j / (GRID - 1)], k * 2);
    const nx = h(i - 1, j) - h(i + 1, j), nz = h(i, j - 1) - h(i, j + 1), l = Math.hypot(nx, 2 * CELL, nz); nor.set([nx / l, (2 * CELL) / l, nz / l], k * 3);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));

  const map = new THREE.DataTexture(ground.data, ground.size, ground.size);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 2; map.needsUpdate = true;
  const mat = new THREE.MeshLambertMaterial({ map });
  const detail = { value: detailTexture() };
  mat.onBeforeCompile = (s) => {
    s.uniforms.detail = detail;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D detail;\nfloat ch(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1))) * 43758.5453); }')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float dt = ${lighting.perVertex ? 'texture2D(detail, vW.xz * 0.16).r' : 'texture2D(detail, vW.xz * 0.11).r * 0.6 + texture2D(detail, vW.xz * 0.37 + vW.y * 0.2).r * 0.4'};
        diffuseColor.rgb *= 0.62 + dt * 0.78;
        #ifndef PLAIN
        // Paving stones, drawn per pixel so they stay sharp underfoot
        float wob = (dt - 0.5) * 2.6;
        float pave = max(1.0 - smoothstep(12.6, 13.6, distance(vW.xz, vec2(0.0, 50.0)) + wob), 1.0 - smoothstep(9.5, 11.5, distance(vW.xz, vec2(105.0, -60.0)) + wob * 2.0));
        if (pave > 0.0) {
          vec2 q = vW.xz - vec2(0.0, 50.0); float rr = length(q), row = floor(rr / 0.95), n = max(6.0, floor(row * 5.6));
          if (distance(vW.xz, vec2(105.0, -60.0)) < 16.0) { q = vW.xz; row = floor(q.y / 0.95); rr = q.y; n = 0.0; }
          float along = n > 0.0 ? (atan(q.x, q.y) / 6.28318 + 0.5) * n + ch(vec2(row, 3.0)) : q.x / 1.25 + mod(row, 2.0) * 0.5;
          vec2 f = vec2(fract(along), fract(rr / 0.95)); vec2 e = min(f, 1.0 - f) * vec2(1.05, 0.95); float gap = smoothstep(0.02, 0.085, min(e.x, e.y) + (dt - 0.5) * 0.05);
          float tone = 0.82 + ch(vec2(floor(along), row)) * 0.34;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(0.42, tone, gap), pave);
        }
        #endif`);
    if (lighting.plain) s.fragmentShader = `#define PLAIN\n${s.fragmentShader}`;
    applyLighting(s);
  };
  mat.customProgramCacheKey = () => `terrain-${lighting.perVertex}-${lighting.plain}`;
  // Tiles share one set of vertices, and only those in view are drawn.
  const tiles: THREE.Mesh[] = [], T = 25;
  for (let tj = 0; tj < GRID - 1; tj += T) for (let ti = 0; ti < GRID - 1; ti += T) {
    const w = Math.min(T, GRID - 1 - ti), d = Math.min(T, GRID - 1 - tj), idx = new Uint32Array(w * d * 6), box = new THREE.Box3(); let n = 0;
    for (let j = tj; j < tj + d; j++) for (let i = ti; i < ti + w; i++) { const a = j * GRID + i, b = a + 1, c = a + GRID, e = c + 1; idx.set([a, c, b, b, c, e], n); n += 6; }
    for (let j = tj; j <= tj + d; j++) for (let i = ti; i <= ti + w; i++) box.expandByPoint(new THREE.Vector3(-WORLD_HALF + i * CELL, g[j * GRID + i], -WORLD_HALF + j * CELL));
    const t = new THREE.BufferGeometry(); for (const name of ['position', 'normal', 'uv']) t.setAttribute(name, geo.getAttribute(name)); t.setIndex(new THREE.BufferAttribute(idx, 1)); t.boundingBox = box; t.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(t, mat); m.receiveShadow = true; m.name = 'terrain'; m.renderOrder = 2; tiles.push(m);
  }

  // The hill that closes over the carved crypt
  const cap = cryptCap(), cg = new THREE.BufferGeometry(), cuv = new Float32Array((cap.positions.length / 3) * 2);
  for (let i = 0; i < cuv.length / 2; i++) { cuv[i * 2] = (cap.positions[i * 3] + WORLD_HALF) / 400; cuv[i * 2 + 1] = (cap.positions[i * 3 + 2] + WORLD_HALF) / 400; }
  cg.setAttribute('position', new THREE.BufferAttribute(cap.positions, 3)); cg.setAttribute('uv', new THREE.BufferAttribute(cuv, 2)); cg.setIndex(new THREE.BufferAttribute(cap.indices, 1)); cg.computeVertexNormals();
  const capMat = new THREE.MeshLambertMaterial({ color: '#4d5f45' });
  const capMesh = new THREE.Mesh(cg, capMat); capMesh.name = 'cap'; capMesh.castShadow = capMesh.receiveShadow = true;
  const group = new THREE.Group(); group.add(...tiles, capMesh);
  return group;
}

export function buildWater() {
  const geo = new THREE.CircleGeometry(48, 48).rotateX(-Math.PI / 2);
  const u = { uTime: { value: 0 }, deep: { value: new THREE.Color('#1d5468') }, shallow: { value: new THREE.Color('#4fa3a5') }, sky: { value: new THREE.Color('#ffffff') }, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) };
  const mat = new THREE.ShaderMaterial({
    transparent: true, fog: true, uniforms: u,
    vertexShader: '#include <common>\n#include <fog_pars_vertex>\nvarying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      varying vec3 vW; uniform float uTime; uniform vec3 deep, shallow, sky;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 p = vW.xz;
        #ifdef PLAIN
        float a = 1.5, b = 0.0;
        #else
        float a = n(p*0.7 + uTime*0.35) + n(p*0.9 - uTime*0.28 + 7.0), b = n(p*2.6 + uTime*0.6);
        #endif
        vec3 v = normalize(cameraPosition - vW); float fr = pow(1.0 - max(v.y, 0.0), 3.0);
        vec3 c = mix(shallow, deep, 0.55 + 0.2 * sin(a * 3.0)); c = mix(c, sky, fr * 0.65);
        float line = smoothstep(0.035, 0.0, abs(a - 1.0)) * smoothstep(0.5, 0.85, b); c += sky * line * 0.28;
        gl_FragColor = vec4(c, 0.8 + fr * 0.15);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.position.set(PLACES.lake.x, 0.1, PLACES.lake.z); m.renderOrder = 1;
  return { mesh: m, setPlain(on: boolean) { mat.defines = on ? { PLAIN: '' } : {}; mat.needsUpdate = true; }, update(t: number, sky: THREE.Color) { u.uTime.value = t; u.sky.value.copy(sky); } };
}

