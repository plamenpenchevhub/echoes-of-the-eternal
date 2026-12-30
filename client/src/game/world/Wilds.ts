import * as THREE from 'three';
import { heightAt, homeOf, inHome, type LandId, makeRng, MEMORIES, PLACES, SIGNS, TAU, WATER_LEVEL, WAYSTONES, worldLayout, type SelfState } from '@echoes/shared';
import { audio } from '../audio/Audio';
import type { Particles } from '../combat/Particles';
import { GeoBuilder } from '../render/GeoBuilder';
import { shared, worldMaterial } from '../render/materials';
import { Wildlife } from './Wildlife';

/** Who stands in each memory: how far aside, how far in front, how tall, and which way they look. */
const PEOPLE: Record<string, [number, number, number, number][]> = {
  well: [[-0.4, 0, 0.62, 0.9], [0.45, 0.1, 0.7, -0.9]], fire: [[0, 0.9, 0.98, Math.PI], [0.9, 0, 1, -1.57], [-0.9, 0, 0.94, 1.57], [0, -0.9, 1.04, 0]], mason: [[0, 0, 1, 0.4]], market: [[-1.3, 0.3, 1, 1.2], [0.2, -0.6, 0.94, -0.6], [1.2, 0.5, 1.02, -1.8], [0.3, 1.2, 0.6, 2.4]],
  ferry: [[0, 0, 1, 1.4]], miller: [[-0.25, 0, 1.04, 0.3], [0.45, 0.15, 0.55, 0.1]], lantern: [[0, 0, 0.95, -2.2]], watch: [[-0.8, 0, 1.03, 1.2], [0.7, 0.4, 0.95, -1.5], [0, -0.8, 1, 0]], rehearsal: [[-1.2, 0, 0.68, 0], [-0.4, -0.15, 0.7, 0], [0.4, -0.15, 0.66, 0], [1.2, 0, 0.72, 0], [0, 1.7, 1.06, Math.PI]],
  reach_cart: [[0, 0, 0.98, 2.6]], reach_asked: [[0, 1.4, 1, 3.1], [-0.9, 1.1, 0.96, 2.5], [0.9, 1.1, 1.02, -2.5], [-1.5, 0.3, 0.98, 1.8], [1.5, 0.3, 0.95, -1.8]], marches_sign: [[-1.4, 0, 1, 1.2], [0, 0.2, 1.02, 0], [1.4, 0, 0.97, -1.2], [0, -1.9, 1.12, 0]], marches_flowers: [[0, 0, 0.9, 1.2], [-0.9, 0.5, 0.7, 1.4], [0.8, 0.7, 0.98, -2.4], [0.3, -0.9, 0.62, 0.3]], run_child: [[0, 0, 0.55, -1.4]], run_ship: [[-0.7, 0, 1.02, 1.1], [0.6, 0.2, 0.96, -1.2], [0, -1.1, 1, 0.2]],
  hunter: [[-0.4, 0, 1.05, 0.5], [0.5, 0.2, 0.78, -0.4]], lovers: [[-0.35, 0, 1, 0.8], [0.35, 0, 0.93, -0.8]], pilgrim: [[0, 0, 0.98, 0.9]], stargazer: [[-0.45, 0, 0.9, 0.3], [0.45, 0, 0.92, -0.2]], porter: [[0, 0, 1.08, 0], [-1.4, 1.9, 1, 2.8], [0.2, 2.3, 0.98, 3.1], [1.3, 2, 0.6, -2.7]], sculptor: [[-0.6, 0, 1, 0.5], [0.7, 0.3, 1.1, -0.7]],
};
const FALL = { x: PLACES.falls.x, foot: 139.4 };

/** Everything in the wide world that moves by itself: the mill, the falls, the memories, the waystones and the animals. */
export class Wilds {
  readonly group = new THREE.Group();
  private life = new Wildlife(); private mill = new THREE.Group(); private sails: THREE.Mesh; private falls: THREE.Mesh; private ghosts: THREE.InstancedMesh; private seen: THREE.InstancedBufferAttribute; /** Every figure: whose memory it belongs to, and where it stands. */ private figures: { spot: number; m: THREE.Matrix4 }[] = []; private near = '?'; private shards: THREE.InstancedMesh; private signs: THREE.Texture; private key = '?'; private time = 0;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private c = new THREE.Color();
  private spots = MEMORIES.map((o) => ({ ...o, y: inHome(o.x) ? 0 : heightAt(o.x, o.z) + (o.up ?? 0) })); private stones = WAYSTONES.map((o) => ({ ...o, y: heightAt(o.x, o.z) }));

  constructor() {
    const mill = worldLayout().structures.find((o) => o.kind === 'windmill')!; this.sails = new THREE.Mesh(sailGeometry(), worldMaterial); this.sails.castShadow = true; this.sails.position.set(0, 8, 2.9); this.mill.position.set(mill.x, mill.y, mill.z); this.mill.rotation.y = mill.rot; this.mill.add(this.sails);
    this.falls = new THREE.Mesh(fallGeometry(), fallMaterial()); this.falls.renderOrder = 3;
    this.spots.forEach((o, spot) => { for (const [dx, dz, k, yaw] of PEOPLE[o.id] ?? [[0, 0, 1, 0]]) this.figures.push({ spot, m: new THREE.Matrix4().compose(new THREE.Vector3(o.x + dx, o.up ? o.y : inHome(o.x) ? 0 : heightAt(o.x + dx, o.z + dz), o.z + dz), this.q.setFromEuler(this.e.set(0, yaw, 0)), this.s.setScalar(k)) }); });
    this.seen = new THREE.InstancedBufferAttribute(new Float32Array(this.figures.length), 1); const g = ghostGeometry(); g.setAttribute('seen', this.seen); this.ghosts = new THREE.InstancedMesh(g, ghostMaterial(), this.figures.length); this.ghosts.frustumCulled = false; this.ghosts.renderOrder = 4;
    const shard = new GeoBuilder(); shard.add(new THREE.OctahedronGeometry(0.26).scale(0.8, 1.9, 0.8), '#ffffff', [0, 0, 0], undefined, { glow: 1.5 }); shard.ring(0.52, 0.03, '#ffffff', [0, 0, 0], [Math.PI / 2, 0, 0], { glow: 1.2 }, 14);
    this.shards = new THREE.InstancedMesh(shard.build(), worldMaterial, this.stones.length); this.shards.frustumCulled = false; this.stones.forEach((_, i) => this.shards.setColorAt(i, this.c.set('#5a5668')));
    const signs = signBoards(); this.signs = signs.map; this.group.add(this.mill, this.falls, this.ghosts, this.shards, signs.mesh, this.life.group);
  }

  /** The ground of a far land is only known once somebody is there. */
  setHome(land: LandId | null) { if (!land) return; for (const o of this.spots) if (homeOf(o.x) === land) o.y = heightAt(o.x, o.z); for (const f of this.figures) if (homeOf(this.spots[f.spot].x) === land) { this.p.setFromMatrixPosition(f.m); f.m.setPosition(this.p.x, heightAt(this.p.x, this.p.z), this.p.z); } this.near = '?'; }
  update(dt: number, focus: THREE.Vector3, self: SelfState | null, night: number, indoors: boolean, far: number, fx: Particles) {
    this.group.visible = !indoors || focus.z > -112; this.life.update(dt, focus, night, indoors, far, fx, (at) => audio.wings(at));
    const d = (x: number, z: number) => Math.hypot(focus.x - x, focus.z - z), fall = d(FALL.x, FALL.foot), lake = Math.max(0, d(PLACES.lake.x, PLACES.lake.z) - 30); audio.setWater(indoors ? 0 : Math.max(Math.max(0, 1 - fall / 60) ** 2, Math.max(0, 1 - lake / 22) ** 2 * 0.16)); if (indoors) return;
    this.time += dt; const t = this.time; this.mill.visible = d(this.mill.position.x, this.mill.position.z) < far + 10; this.sails.rotation.z = t * 0.34; this.falls.visible = fall < far + 20;
    const key = self ? `${self.save.memories.length}|${self.save.stones.length}` : '';
    if (self && key !== this.key) { this.key = key; this.near = '?'; this.stones.forEach((w, i) => this.shards.setColorAt(i, this.c.set(self.save.stones.includes(w.id) ? '#7fe4ff' : '#5a5668'))); this.shards.instanceColor!.needsUpdate = true; }
    const close = this.spots.map((o, i) => (d(o.x, o.z) < 70 ? i : -1)).filter((i) => i >= 0), near = close.join(); if (near !== this.near) { this.near = near; let n = 0; for (const f of this.figures) if (close.includes(f.spot)) { this.ghosts.setMatrixAt(n, f.m); this.seen.setX(n++, self?.save.memories.includes(this.spots[f.spot].id) ? 1 : 0); } this.ghosts.count = n; this.ghosts.visible = n > 0; this.ghosts.instanceMatrix.needsUpdate = this.seen.needsUpdate = true; }
    this.stones.forEach((w, i) => { const lit = !!self?.save.stones.includes(w.id); this.shards.setMatrixAt(i, this.m.compose(this.p.set(w.x, w.y + 3.85 + (lit ? Math.sin(t * 1.3 + i) * 0.12 : -0.18), w.z), this.q.setFromEuler(this.e.set(0, lit ? t * 0.8 + i : i, 0)), this.s.setScalar(lit ? 1 : 0.8))); if (lit && d(w.x, w.z) < 40 && Math.random() < dt * 7 * fx.density) { const a = Math.random() * TAU; fx.emit(w.x + Math.sin(a) * 0.9, w.y + 0.3, w.z + Math.cos(a) * 0.9, 0, 0.9, 0, 0.25, 0.7, 0.9, 0.16, 2.6); } });
    this.shards.instanceMatrix.needsUpdate = true;
    for (const o of this.spots) { const fresh = !self?.save.memories.includes(o.id); if (d(o.x, o.z) < 46 && Math.random() < dt * (fresh ? 12 : 3) * Math.max(0.5, fx.density)) { const a = Math.random() * TAU, r = 0.4 + Math.random() * 1.1; fx.emit(o.x + Math.sin(a) * r, o.y + 0.2 + Math.random() * 1.4, o.z + Math.cos(a) * r, Math.cos(a) * 0.35, 0.45, -Math.sin(a) * 0.35, 0.62, 0.8, 1, fresh ? 0.17 : 0.1, 2.4); } }
    // Spray at the foot of the falls, and fish in the mere
    if (fall < 55) for (let i = 0; i < 3; i++) if (Math.random() < dt * 16 * Math.max(0.4, fx.density)) { const v = (fx.density > 0.5 ? 0.05 : 0.018) * (1 + Math.random() * 0.8); fx.emit(FALL.x + (Math.random() - 0.5) * 8, WATER_LEVEL + 0.3, FALL.foot - Math.random() * 1.5, (Math.random() - 0.5) * 1.4, 1 + Math.random() * 1.8, -0.5 - Math.random() * 1.3, v, v * 1.1, v * 1.15, 1.7 + Math.random() * 1.6, 2.2, 0.8, 0.5); }
    if (lake < 24 && Math.random() < dt * 0.22) { const a = Math.random() * TAU, r = 6 + Math.random() * 20, x = PLACES.lake.x + Math.sin(a) * r, z = PLACES.lake.z + Math.cos(a) * r; if (heightAt(x, z) < -0.5) { fx.burst({ x, y: WATER_LEVEL + 0.1, z, n: 26, color: '#b9e2ea', speed: 2.6, up: 2, size: 0.13, life: 0.6, gravity: 9 }); audio.splash({ x, z }); } }
  }
  dispose() { this.signs.dispose(); audio.setWater(0); }
}

function sailGeometry() {
  const b = new GeoBuilder(), wood = '#5a4232'; b.cyl(0.35, 0.35, 0.7, wood, [0, 0, 0], [Math.PI / 2, 0, 0], undefined, 8);
  for (let i = 0; i < 4; i++) {
    b.push(0, 0, 0.15, 0, 1, 0, i * Math.PI / 2); b.box(0.2, 6.6, 0.16, wood, [0, 3.3, 0]); b.box(0.09, 5.2, 0.08, wood, [1.15, 3.9, 0]);
    for (let k = 0; k < 7; k++) b.box(1.25, 0.08, 0.07, wood, [0.6, 1.4 + k * 0.83, 0]);
    // The cloth has rotted away in different places on every arm
    for (let k = 0; k < 6; k++) if ((k * 3 + i * 5) % 7 > 1) b.box(1.1, 0.78, 0.03, k % 2 ? '#b8a88c' : '#a39479', [0.6, 1.82 + k * 0.83, 0.05], [0.05, 0.1, (k % 3) * 0.02], { jitter: 0.08 }); b.pop();
  }
  return b.build();
}

/** Ribbons of water that lie against the cliff, from the stream on top down to the pool. */
function fallGeometry() {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const ribbon = (cx: number, w: number, seed: number) => {
    const n = 22, across = 8, first = pos.length / 3; let run = 0, py = 0, pz = 0;
    for (let j = 0; j <= n; j++) {
      const t = j / n, z = t < 0.28 ? 148 - t / 0.28 * 6.2 : 141.8 - (t - 0.28) / 0.72 * 2.3;
      for (let i = 0; i <= across; i++) {
        const u = i / across - 0.5, x = cx + u * w * (1 + (t > 0.28 ? (t - 0.28) * 0.35 : 0)) + Math.sin(j * 0.9 + seed) * 0.12, ground = heightAt(x, Math.max(z, 140)), lip = Math.sin(Math.min(1, Math.max(0, (t - 0.28) / 0.72)) * Math.PI) * 0.9;
        const y = t <= 0.28 ? heightAt(cx, z) + 0.35 : heightAt(cx, 142) + 0.35 - ((t - 0.28) / 0.72) ** 1.25 * (heightAt(cx, 142) + 0.35 - WATER_LEVEL); if (i === 0) { run += j ? Math.hypot(y - py, z - pz) : 0; py = y; pz = z; }
        pos.push(x, t <= 0.28 ? Math.max(y, ground + 0.12) : y, z - lip * (0.75 + 0.25 * Math.cos(u * 5)) - (t > 0.28 ? 0.35 : 0)); uv.push(u + 0.5 + seed, run);
      }
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < across; i++) { const a = first + j * (across + 1) + i, b = a + across + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  };
  ribbon(FALL.x, 6.2, 0); ribbon(FALL.x - 7.6, 1.7, 3); ribbon(FALL.x + 6.6, 1.2, 7);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
function fallMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, fog: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: shared.uTime, uNight: shared.uNight },
    vertexShader: '#include <common>\n#include <fog_pars_vertex>\nvarying vec2 vUv; varying float vY; void main(){ vUv = uv; vY = position.y; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      varying vec2 vUv; varying float vY; uniform float uTime, uNight;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        float across = fract(vUv.x), edge = smoothstep(0.0, 0.16, across) * smoothstep(1.0, 0.84, across), fast = smoothstep(16.5, 13.0, vY), run = vUv.y - uTime * mix(1.6, 7.0, fast);
        float a = n(vec2(vUv.x * 13.0, run * 0.32)), b = n(vec2(vUv.x * 31.0, run * 0.9)), foam = smoothstep(3.2, 0.0, vY);
        float white = smoothstep(0.42, 0.85, a * 0.65 + b * 0.45) * mix(0.35, 1.0, fast) + foam * 0.7;
        vec3 c = mix(vec3(0.16, 0.42, 0.5), vec3(0.88, 0.96, 1.0), clamp(white, 0.0, 1.0)) * mix(1.0, 0.42, uNight);
        gl_FragColor = vec4(c, clamp(0.5 + white * 0.5, 0.0, 0.95) * edge * smoothstep(0.0, 1.5, vUv.y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

/** A hooded outline, turned in one piece so that it reads as mist and not as glass. */
function ghostGeometry() {
  const line = [[0.44, 0.02], [0.36, 0.3], [0.29, 0.7], [0.25, 1], [0.3, 1.24], [0.27, 1.36], [0.13, 1.44], [0.17, 1.54], [0.18, 1.64], [0.13, 1.76], [0.05, 1.86], [0, 1.9]].map(([x, y]) => new THREE.Vector2(x, y)), body = new THREE.LatheGeometry(line, 12).scale(1.08, 1, 0.78); body.computeVertexNormals(); return body;
}
function ghostMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uNight: shared.uNight },
    vertexShader: 'attribute float seen; varying float vSeen, vY, vRim, vFar; uniform float uTime; void main(){ vec3 p = position; float id = float(gl_InstanceID); p.x += sin(uTime * 1.3 + p.y * 3.0 + id) * 0.03 * p.y; p.y += sin(uTime * 0.8 + id * 1.7) * 0.03; vSeen = seen; vY = position.y; vec4 v = modelViewMatrix * instanceMatrix * vec4(p, 1.0); vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); vRim = 1.0 - abs(dot(normalize(-v.xyz), n)); vFar = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: `varying float vSeen, vY, vRim, vFar; uniform float uTime, uNight;
      void main(){ float a = smoothstep(0.05, 0.9, vY) * (0.2 + vRim * vRim * 0.8) * (0.85 + 0.15 * sin(vY * 16.0 - uTime * 2.2)) * smoothstep(58.0, 24.0, vFar) * mix(1.0, 0.3, vSeen) * mix(1.0, 0.75, uNight);
        gl_FragColor = vec4(mix(vec3(0.45, 0.78, 1.0), vec3(0.6, 0.62, 0.75), vSeen) * a, a); 
        #include <colorspace_fragment>
      }`,
  });
}

/** Every signpost arm in one mesh. The words are painted into a single picture. */
function signBoards() {
  const arms = SIGNS.flatMap((s) => s.arms.map((a, k) => ({ s, a, k }))), W = 1024, row = 64, cols = 4, cw = W / cols, c = document.createElement('canvas'); c.width = W; c.height = 512; const g = c.getContext('2d')!, rng = makeRng(3);
  const paint = () => {
    g.fillStyle = '#6b4c34'; g.fillRect(0, 0, W, c.height); for (let i = 0; i < 520; i++) { g.fillStyle = rng() < 0.5 ? 'rgba(40,24,14,.16)' : 'rgba(190,150,105,.12)'; g.fillRect(rng() * W, rng() * c.height, 30 + rng() * 140, 1 + rng() * 2.5); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    arms.forEach(({ a }, i) => { const x = (i % cols) * cw, y = Math.floor(i / cols) * row; let size = 38; do g.font = `600 ${size}px "Grenze Gotisch", serif`; while (g.measureText(a.text).width > cw - 46 && --size > 20); g.fillStyle = 'rgba(20,10,6,.75)'; g.fillText(a.text, x + cw / 2 + 1.5, y + row / 2 + 4); g.fillStyle = '#f0dcae'; g.fillText(a.text, x + cw / 2, y + row / 2 + 2); });
  };
  paint(); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; void document.fonts?.load('600 38px "Grenze Gotisch"').then(() => { paint(); map.needsUpdate = true; }).catch(() => {});
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [], v = new THREE.Vector3(), m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
  arms.forEach(({ s, a, k }, i) => {
    // Local +x points to the place. The board ends in a point on that side.
    m.makeRotationAxis(up, Math.atan2(-(a.z - s.z), a.x - s.x)).setPosition(s.x, heightAt(s.x, s.z) + 2.85 - k * 0.42, s.z);
    const L = 0.1, R = 1.62, T = 1.85, h = 0.17, u0 = ((i % cols) * cw + 2) / W, u1 = ((i % cols) * cw + cw - 2) / W, v0 = 1 - ((Math.floor(i / cols) + 1) * row - 2) / c.height, v1 = 1 - (Math.floor(i / cols) * row + 2) / c.height, um = u0 + (u1 - u0) * 0.93;
    for (const f of [1, -1]) { const at = pos.length / 3; for (const [x, y] of [[L, -h], [R, -h], [T, 0], [R, h], [L, h]] as const) { v.set(x, y, f * 0.045).applyMatrix4(m); pos.push(v.x, v.y, v.z); const t = Math.min(1, (x - L) / (R - L)), e = x === T ? u1 : u0 + (um - u0) * t; uv.push(f > 0 ? e : u0 + u1 - e, y === 0 ? (v0 + v1) / 2 : y > 0 ? v1 : v0); v.set(0, 0, f).transformDirection(m); nor.push(v.x, v.y, v.z); } for (const t of [[0, 1, 3], [0, 3, 4], [1, 2, 3]]) idx.push(at + t[0], at + t[f > 0 ? 1 : 2], at + t[f > 0 ? 2 : 1]); }
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map })); mesh.castShadow = true; mesh.frustumCulled = false; return { mesh, map };
}
