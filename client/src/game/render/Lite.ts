import * as THREE from 'three';
import { shared } from './materials';

/**
 * A second, very light version of every model for the Lowest preset.
 * It is worked out from the normal models: small parts are dropped, rounded parts lose most of their corners, and the rest share corners.
 * One corner is a position and four bytes of colour. Old graphics chips can be hundreds of times slower with corners than with pixels.
 */

/** Light for the whole scene, set once per frame. */
export const liteLight = { sky: { value: new THREE.Color() }, ground: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 1, 0) } };
const GLOW = 2.5;

export class LiteBuffer {
  private pos: number[] = []; private col: number[] = []; private bone: number[] = []; private idx: number[] = [];
  get empty() { return this.idx.length === 0; }
  private push(x: number, y: number, z: number, r: number, g: number, b: number, glow: number, bone: number) {
    // Square roots keep dark colours smooth in one byte. The shader squares them again.
    const c = (v: number) => Math.min(255, Math.round(Math.sqrt(Math.max(0, v)) * 255)); this.pos.push(x, y, z); this.col.push(c(r), c(g), c(b), Math.min(255, Math.round((glow / GLOW) * 255))); this.bone.push(bone); return this.pos.length / 3 - 1;
  }
  /** Copies a lite geometry in, moved and tinted. */
  instance(src: LiteBuffer, m: THREE.Matrix4, tint: THREE.Color) {
    const v = new THREE.Vector3(), base = this.pos.length / 3, t = [Math.sqrt(tint.r), Math.sqrt(tint.g), Math.sqrt(tint.b)];
    for (let i = 0; i < src.bone.length; i++) { v.fromArray(src.pos, i * 3).applyMatrix4(m); this.pos.push(v.x, v.y, v.z); for (let k = 0; k < 3; k++) this.col.push(Math.min(255, Math.round(src.col[i * 4 + k] * t[k]))); this.col.push(src.col[i * 4 + 3]); this.bone.push(0); }
    for (const i of src.idx) this.idx.push(base + i);
  }
  /** Simplifies part `k` of a geometry made by `GeoBuilder`. `lift` brightens big dark walls whose lighter bricks are left out. */
  part(g: THREE.BufferGeometry, k: number, min: number, lift = 1) {
    const parts = g.userData.parts as number[], from = parts[k], to = parts[k + 1] ?? g.attributes.position.count, p = g.attributes.position.array, c = g.attributes.color.array, w = g.attributes.glow.array, bone = g.attributes.skinIndex ? g.attributes.skinIndex.getX(from) : 0;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = from * 3; i < to * 3; i++) { const a = i % 3; if (p[i] < lo[a]) lo[a] = p[i]; if (p[i] > hi[a]) hi[a] = p[i]; }
    const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); if (size < (w[from] > 0 ? min * 0.4 : min)) return;
    const weld = (key: (i: number) => string) => { const of = new Map<string, number>(), at: number[] = [], sum: number[][] = []; for (let i = from; i < to; i++) { const q = key(i); let n = of.get(q); if (n === undefined) { n = sum.length; of.set(q, n); sum.push([0, 0, 0, 0, 0, 0, 0, 0]); } at.push(n); const s = sum[n]; s[0] += p[i * 3]; s[1] += p[i * 3 + 1]; s[2] += p[i * 3 + 2]; s[3] += c[i * 3]; s[4] += c[i * 3 + 1]; s[5] += c[i * 3 + 2]; s[6] += w[i]; s[7]++; } return { at, sum }; };
    let r = weld((i) => `${Math.round(p[i * 3] * 500)},${Math.round(p[i * 3 + 1] * 500)},${Math.round(p[i * 3 + 2] * 500)}`);
    // Round shapes snap to a coarse grid inside their own box. Large parts, such as roofs and rings on the ground, stay as they are.
    if (r.sum.length > 16 && size < 3.4) { const s = (i: number, a: number) => Math.round(((p[i * 3 + a] - lo[a]) / (hi[a] - lo[a] || 1)) * 2); r = weld((i) => `${s(i, 0)},${s(i, 1)},${s(i, 2)}`); }
    const up = lift > 1 && size > 4 && w[from] === 0 && r.sum[0][4] / r.sum[0][7] < 0.035 ? lift : 1;
    const base = r.sum.map((s) => this.push(s[0] / s[7], s[1] / s[7], s[2] / s[7], (s[3] / s[7]) * up, (s[4] / s[7]) * up, (s[5] / s[7]) * up, s[6] / s[7], bone));
    const seen = new Set<string>(); for (let i = 0; i < r.at.length; i += 3) { const [a, b, d] = [r.at[i], r.at[i + 1], r.at[i + 2]]; if (a === b || b === d || a === d) continue; const key = `${a},${b},${d}`; if (seen.has(key)) continue; seen.add(key); this.idx.push(base[a], base[b], base[d]); }
  }
  geometry(bones = false) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.col), 4, true)); if (bones) g.setAttribute('bone', new THREE.Float32BufferAttribute(this.bone, 1));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1)); g.computeBoundingSphere(); return g;
  }
}

export function liteModel(g: THREE.BufferGeometry, min: number) { const b = new LiteBuffer(); for (let k = 0; k < g.userData.parts.length; k++) b.part(g, k, min); return b; }

/** Splits big merged geometries into map squares, so that whole squares can be skipped. */
export class LiteCells {
  private cells = new Map<string, LiteBuffer>();
  constructor(private size: number) {}
  private at(x: number, z: number) { const k = `${Math.floor(x / this.size)}:${Math.floor(z / this.size)}`; let b = this.cells.get(k); if (!b) this.cells.set(k, (b = new LiteBuffer())); return b; }
  add(g: THREE.BufferGeometry, min: number, lift = 1) { const p = g.attributes.position; g.userData.parts.forEach((from: number, k: number) => this.at(p.getX(from), p.getZ(from)).part(g, k, min, lift)); }
  instance(m: LiteBuffer, at: THREE.Matrix4, tint: THREE.Color) { this.at(at.elements[12], at.elements[14]).instance(m, at, tint); }
  build(material: THREE.Material) { const g = new THREE.Group(); for (const [k, b] of this.cells) if (!b.empty) { const m = new THREE.Mesh(b.geometry(), material); m.name = k; g.add(m); } return g; }
}

type Uniforms = Record<string, THREE.IUniform>;
/** Flat shading worked out per pixel, so corners need no direction of their own. */
export function liteMaterial(kind: 'world' | 'ground' | 'character', extra: Uniforms = {}) {
  return new THREE.ShaderMaterial({
    fog: true, defines: { [kind.toUpperCase()]: '' }, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...liteLight, uNight: shared.uNight, uReach: shared.uReach, ...extra },
    vertexShader: `
      varying vec3 vP; varying float vFogDepth;
      #ifdef GROUND
        varying vec3 vN;
      #else
        attribute vec4 color; varying vec4 vC;
      #endif
      #ifdef CHARACTER
        attribute float bone; uniform mat4 uBones[16];
      #endif
      void main(){
        #ifdef CHARACTER
          vec4 w = uBones[int(bone + 0.5)] * vec4(position, 1.0);
        #else
          vec4 w = modelMatrix * vec4(position, 1.0);
        #endif
        #ifdef GROUND
          vN = normal;
        #else
          vC = vec4(color.rgb * color.rgb, color.a * ${GLOW.toFixed(1)});
        #endif
        vec4 v = viewMatrix * w; vP = w.xyz; vFogDepth = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      varying vec3 vP; varying float vFogDepth; uniform vec3 fogColor; uniform float fogNear, fogFar, uNight; uniform vec3 sky, ground, sun, dir;
      #ifdef GROUND
        varying vec3 vN; uniform sampler2D map;
      #else
        varying vec4 vC;
      #endif
      #ifdef CHARACTER
        uniform vec3 tint, uFlash; uniform float uDissolve;
      #endif
      uniform float uReach;
      void main(){
        #ifdef WORLD
          // Thins out scenery between the camera and the player
          vec2 side = (viewMatrix * vec4(vP, 1.0)).xy; float near = smoothstep(uReach - 1.6, uReach - 2.4, vFogDepth), rr = mix(0.5, 1.7, clamp(vFogDepth / max(uReach, 0.1), 0.0, 1.0)), hole = near * smoothstep(rr, rr * 0.6, length(side));
          if (hole > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < hole * 0.94) discard;
        #endif
        #ifdef GROUND
          vec3 n = normalize(vN), c = texture2D(map, vP.xz / 400.0 + 0.5).rgb; float glow = 0.0;
        #else
          vec3 n = normalize(cross(dFdx(vP), dFdy(vP))), c = vC.rgb; float glow = vC.a;
        #endif
        #ifdef CHARACTER
          if (uDissolve > 0.0 && fract(sin(dot(floor(vP * 12.0), vec3(12.9, 78.2, 37.7))) * 43758.5) < uDissolve) discard;
          c *= tint;
        #endif
        vec3 o = c * (mix(ground, sky, 0.5 * n.y + 0.5) + sun * max(dot(n, dir), 0.0)) * 0.3183 + c * glow * (0.75 + uNight * 0.75);
        #ifdef CHARACTER
          o += c * 0.13 + uFlash;
        #endif
        gl_FragColor = vec4(o, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth));
      }`,
  });
}
