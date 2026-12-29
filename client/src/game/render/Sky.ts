import * as THREE from 'three';
import { homeOf, type LandId, clamp, lerp, placeAt, smoothstep, type PlaceId } from '@echoes/shared';
import { liteLight } from './Lite';
import { shared } from './materials';

interface Key { t: number; top: string; mid: string; low: string; sun: string; power: number; ambSky: string; ambGround: string; amb: number }
/** Colour script for the day. Nights stay blue and bright enough to play in. */
const KEYS: Key[] = [
  { t: 0.0, top: '#0b0f2e', mid: '#1f2658', low: '#3b3a74', sun: '#9db4ff', power: 1.15, ambSky: '#7885c4', ambGround: '#3c3858', amb: 1.9 },
  { t: 0.2, top: '#1a1c4b', mid: '#5a3f7d', low: '#c8627a', sun: '#b9a6ff', power: 1.0, ambSky: '#8a86c4', ambGround: '#483a55', amb: 1.8 },
  { t: 0.28, top: '#3f5fa8', mid: '#c98fa6', low: '#ffc38a', sun: '#ffc489', power: 2.3, ambSky: '#a9a5d8', ambGround: '#5a4552', amb: 1.4 },
  { t: 0.42, top: '#2468bf', mid: '#69b0e0', low: '#dbe2d2', sun: '#fff0cf', power: 3.0, ambSky: '#b9cbe6', ambGround: '#6d6a55', amb: 1.75 },
  { t: 0.6, top: '#2a66b8', mid: '#74afdc', low: '#eddcb4', sun: '#ffe9bd', power: 2.9, ambSky: '#b9c8e4', ambGround: '#6e6552', amb: 1.7 },
  { t: 0.67, top: '#3457ad', mid: '#92a3d6', low: '#ffd592', sun: '#ffd79a', power: 2.8, ambSky: '#b7bbdf', ambGround: '#6e5c50', amb: 1.65 },
  { t: 0.73, top: '#3d3f8f', mid: '#c0608a', low: '#ffa35e', sun: '#ff9f5c', power: 2.6, ambSky: '#a99cd2', ambGround: '#6a4c52', amb: 1.75 },
  { t: 0.8, top: '#191a4a', mid: '#5b3f86', low: '#a9537e', sun: '#b7a2ff', power: 1.0, ambSky: '#8885c4', ambGround: '#463a58', amb: 1.9 },
  { t: 1.0, top: '#0b0f2e', mid: '#1f2658', low: '#3b3a74', sun: '#9db4ff', power: 1.15, ambSky: '#7885c4', ambGround: '#3c3858', amb: 1.9 },
];

/** The air of a place: the colour of its haze, how strong it is, and how much of the usual view is left. */
const AIR: Partial<Record<PlaceId, [string, number, number]>> = {
  mire: ['#55643f', 0.72, 0.5], graveyard: ['#58707c', 0.4, 0.78], camp: ['#96604a', 0.35, 0.85], farm: ['#b89c62', 0.34, 0.86], choir: ['#6f6aa8', 0.36, 0.82], boneyard: ['#b0a488', 0.34, 0.8],
  heartwood: ['#e0a452', 0.42, 0.84], falls: ['#b4d2da', 0.4, 0.8], starfall: ['#6a54a4', 0.5, 0.8], keep: ['#8a7f8c', 0.25, 0.92], gate: ['#8a86a4', 0.3, 0.88],
};

const HOME_AIR: Record<LandId, [string, number, number]> = { reach: ['#a8b878', 0.42, 1], marches: ['#6a4660', 0.66, 0.8], run: ['#a8c4ec', 0.55, 1], human: ['#e0b878', 0.34, 1], elf: ['#8fb890', 0.4, 0.86], upir: ['#5c4a66', 0.6, 0.68], vargr: ['#c2d2ea', 0.5, 0.8], nephilim: ['#dfe4f6', 0.45, 1.05], ashborn: ['#b0502c', 0.72, 0.78] };

const mix = (out: THREE.Color, a: string, b: string, t: number, tmp: THREE.Color) => out.set(a).lerp(tmp.set(b), t);

/** Tiling noise: red has four layers, green has one. */
function skyNoise() {
  const N = 256, cells = 16, d = new Uint8Array(N * N * 4), h = (x: number, y: number, m: number, s: number) => { const v = Math.sin(((x % m) + m) % m * 127.1 + (((y % m) + m) % m) * 311.7 + s * 17.3) * 43758.5453; return v - Math.floor(v); };
  const n = (x: number, y: number, m: number, s: number) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return lerp(lerp(h(i, j, m, s), h(i + 1, j, m, s), u), lerp(h(i, j + 1, m, s), h(i + 1, j + 1, m, s), u), v); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = (x / N) * cells, q = (y / N) * cells, one = n(p, q, 16, 0), k = (y * N + x) * 4; d[k] = 255 * (one * 0.5 + n(p * 2, q * 2, 32, 1) * 0.27 + n(p * 4, q * 4, 64, 2) * 0.14 + n(p * 8, q * 8, 128, 3) * 0.07); d[k + 1] = 255 * one; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export class Sky {
  readonly mesh: THREE.Mesh;
  readonly sun = new THREE.DirectionalLight(0xffffff, 2);
  readonly ambient = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  readonly fog = new THREE.Fog(0x8899aa, 40, 220);
  /** 0..1, where 0 is midnight. Starts in late afternoon. */
  /** Time of day from 0 to 1. Set from the simulation's clock. */
  day = 0.6;
  private tmp = new THREE.Color();
  private inside = 0; private mat: THREE.ShaderMaterial; private plain = false;
  private air = { color: new THREE.Color('#8899aa'), k: 0, view: 1 };
  private lightDir = new THREE.Vector3(0, 1, 0);
  private u = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, moonDir: { value: new THREE.Vector3() }, night: { value: 0 }, uTime: shared.uTime, noise: { value: skyNoise() }, sunCol: { value: new THREE.Color() } };

  constructor(scene: THREE.Scene) {
    const mat = this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
      fragmentShader: `
        varying vec3 vDir; uniform vec3 top, mid, low, sunDir, moonDir, sunCol; uniform float night, uTime; uniform sampler2D noise;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        // Layered noise comes from a small texture. Working it out per pixel cost more than the rest of the sky.
        float n(vec2 p){ return texture2D(noise, p / 16.0).g; }
        float fb(vec2 p){ return texture2D(noise, p / 16.0).r; }
        void main(){
          vec3 d = normalize(vDir); float y = max(d.y, 0.0);
          vec3 c = mix(low, mid, smoothstep(0.0, 0.17, y)); c = mix(c, top, smoothstep(0.1, 0.6, y));
          float s = max(dot(d, sunDir), 0.0);
          c += sunCol * (pow(s, 6.0) * 0.18 + pow(s, 60.0) * 0.35) * (1.0 - night);
          c += vec3(1.0,0.9,0.7) * smoothstep(0.9988, 0.9993, s) * 2.0 * (1.0 - night);
          #ifndef PLAIN
          // Oversized moon with a cracked face
          float m = dot(d, moonDir);
          if (m > 0.98 && night > 0.01) {
            vec3 r = normalize(cross(vec3(0,1,0), moonDir)), q = cross(moonDir, r); vec2 uv = vec2(dot(d,r), dot(d,q)) / 0.095;
            float disc = smoothstep(1.0, 0.97, length(uv)); float crater = fb(uv * 3.0 + 4.0);
            c = mix(c, vec3(0.86,0.9,1.0) * (0.72 + crater * 0.55), disc * night);
          }
          c += vec3(0.35,0.42,0.75) * pow(max(m,0.0), 40.0) * 0.45 * night;
          if (night > 0.01) {
          vec2 sp = d.xz / (0.25 + y) * 60.0; vec2 cell = floor(sp); float st = h(cell);
          float tw = 0.6 + 0.4 * sin(uTime * 2.0 + st * 100.0);
          c += vec3(0.8,0.88,1.0) * step(0.985, st) * smoothstep(0.35, 0.0, length(fract(sp) - 0.5)) * tw * night * smoothstep(0.02, 0.3, y);
          // Aurora over the northern peaks
          float band = fb(vec2(d.x * 3.0 + uTime * 0.02, uTime * 0.03)) * 0.5 + 0.12;
          float a = smoothstep(0.16, 0.0, abs(y - band)) * smoothstep(0.2, -0.6, d.z) * (0.5 + 0.5 * n(vec2(d.x * 26.0, uTime * 0.25)));
          c += mix(vec3(0.1,0.9,0.6), vec3(0.55,0.25,0.95), smoothstep(0.1, 0.5, y)) * a * 0.55 * night;
          }
          // Painted clouds
          vec2 cp = d.xz / (0.18 + y) * 1.3 + uTime * 0.006; float cl = smoothstep(0.5, 0.85, fb(cp)) * smoothstep(0.0, 0.2, y);
          c = mix(c, mix(mix(low, vec3(1.0), 0.45), vec3(0.16,0.17,0.32), night), cl * 0.55);
          #endif
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; // after solid things, so hidden sky is never shaded
    scene.add(this.mesh, this.sun, this.sun.target, this.ambient);
    scene.fog = this.fog;
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 220; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.06;
  }

  /** Leaves out clouds, stars and aurora. */
  setPlain(on: boolean) { if (on === this.plain) return; this.plain = on; this.mesh.geometry.dispose(); this.mesh.geometry = on ? new THREE.SphereGeometry(400, 12, 8) : new THREE.SphereGeometry(400, 32, 20); this.mat.defines = on ? { PLAIN: '' } : {}; this.mat.needsUpdate = true; }
  setShadows(size: number) {
    this.sun.castShadow = size > 0;
    if (!size) return;
    const c = this.sun.shadow.camera, r = size >= 2048 ? 58 : 42;
    c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix();
    this.sun.shadow.mapSize.set(size, size);
    this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
  }

  update(dt: number, focus: THREE.Vector3, inCrypt: boolean, far: number) {
    this.inside = lerp(this.inside, inCrypt ? 1 : 0, 1 - Math.exp(-dt * 2.5));
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].t < this.day) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = clamp((this.day - a.t) / (b.t - a.t), 0, 1), T = this.tmp;
    mix(this.u.top.value, a.top, b.top, t, T); mix(this.u.mid.value, a.mid, b.mid, t, T); mix(this.u.low.value, a.low, b.low, t, T);
    mix(this.sun.color, a.sun, b.sun, t, T); this.u.sunCol.value.copy(this.sun.color);
    const night = 1 - smoothstep(0.21, 0.28, this.day) + smoothstep(0.74, 0.8, this.day);
    this.u.night.value = night; shared.uNight.value = Math.max(night, this.inside);

    const ang = (this.day - 0.25) * Math.PI * 2;
    this.u.sunDir.value.set(Math.cos(ang) * 0.85, Math.sin(ang), 0.45).normalize();
    const ma = ang + Math.PI;
    this.u.moonDir.value.set(Math.cos(ma) * 0.75, Math.max(0.12, Math.sin(ma) * 0.75), -0.62).normalize();
    const key = night > 0.5 ? this.u.moonDir.value : this.u.sunDir.value;
    this.lightDir.set(key.x, Math.max(key.y, 0.38), key.z).normalize();
    // Dim the key light while sun and moon trade places, so shadows do not jump.
    const swap = 1 - Math.pow(1 - Math.abs(night - 0.5) * 2, 3);
    this.sun.intensity = lerp(a.power, b.power, t) * swap * (1 - this.inside);
    mix(this.ambient.color, a.ambSky, b.ambSky, t, T).lerp(T.set('#8d93b4'), this.inside);
    mix(this.ambient.groundColor, a.ambGround, b.ambGround, t, T).lerp(T.set('#4a3a52'), this.inside);
    this.ambient.intensity = lerp(lerp(a.amb, b.amb, t), this.plain ? 3.8 : 1.6, this.inside);
    const here = inCrypt ? null : placeAt(focus.x, focus.z), home = homeOf(focus.x), [hue, k, view] = (home && HOME_AIR[home]) ?? (here && AIR[here.id]) ?? ['', 0, 1], ease = 1 - Math.exp(-dt * 0.8), o = this.air;
    if (hue) o.color.lerp(T.set(hue), o.k < 0.02 ? 1 : ease); o.k = lerp(o.k, k, ease); o.view = lerp(o.view, view, ease);
    T.copy(o.color).multiplyScalar(lerp(1, 0.32, night)); this.u.low.value.lerp(T, o.k); this.u.mid.value.lerp(T, o.k * 0.45);
    this.fog.color.copy(this.u.low.value).lerp(this.u.mid.value, 0.62 * (1 - o.k)).lerp(T.set('#0c1a24'), this.inside);
    this.fog.near = lerp(far * 0.16 * o.view, 14, this.inside); this.fog.far = lerp(far * 0.95 * o.view, 62, this.inside);

    liteLight.sky.value.copy(this.ambient.color).multiplyScalar(this.ambient.intensity); liteLight.ground.value.copy(this.ambient.groundColor).multiplyScalar(this.ambient.intensity); liteLight.sun.value.copy(this.sun.color).multiplyScalar(this.sun.intensity); liteLight.dir.value.copy(this.lightDir);

    // Snap the shadow camera to whole metres to stop edges from shimmering.
    this.sun.target.position.set(Math.round(focus.x), Math.round(focus.y), Math.round(focus.z));
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.lightDir, 110);
    this.mesh.position.copy(focus);
  }
}
