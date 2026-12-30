import * as THREE from 'three';
import { type Part, type Placed, rebind, type Warp } from './GeoBuilder';
import { heroPainting } from './models';
import { MAX_BONES, shared } from './materials';

/**
 * A second, very light version of every model for the Lowest preset.
 * Ready-made models bring their own light version. Shapes built from primitives are worked out here: small parts are dropped,
 * rounded parts lose most of their corners, and the rest share corners.
 * One corner is a position, four bytes of colour, and a direction. A direction of zero means flat shading. Old graphics chips can be hundreds of times slower with corners than with pixels.
 */

/** Light for the whole scene, set once per frame. */
export const liteLight = { sky: { value: new THREE.Color() }, ground: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 1, 0) } };
const GLOW = 2.5;

export class LiteBuffer {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private bone: number[] = []; private uv: number[] = []; private skin: number[] = []; private idx: number[] = [];
  get empty() { return this.idx.length === 0; }
  private push(x: number, y: number, z: number, r: number, g: number, b: number, glow: number, bone: number, n?: THREE.Vector3, uv?: ArrayLike<number>, skin?: Uint8Array, at = 0) {
    if (uv) this.uv.push(uv[at * 2], uv[at * 2 + 1]); else this.uv.push(0, 0); if (skin) for (let k = 0; k < 8; k++) this.skin.push(skin[at * 8 + k]); else this.skin.push(bone, 0, 0, 0, 255, 0, 0, 0);
    // Square roots keep dark colours smooth in one byte. The shader squares them again.
    const c = (v: number) => Math.min(255, Math.round(Math.sqrt(Math.max(0, v)) * 255)); this.pos.push(x, y, z); this.col.push(c(r), c(g), c(b), Math.min(255, Math.round((Math.max(0, glow) / GLOW) * 255))); this.bone.push(bone); if (n) this.nor.push(Math.round(n.x * 127), Math.round(n.y * 127), Math.round(n.z * 127), 0); else this.nor.push(0, 0, 0, 0); return this.pos.length / 3 - 1;
  }
  /** Copies the light version of a ready-made model in. */
  model({ mesh: g0, matrix, colors, bone, loose }: Placed, warp?: Warp) {
    let g = g0; if (warp && !loose && bone === undefined && g.skin) { const skin = g.skin.slice(), at = new THREE.Vector3(), i4 = [0, 0, 0, 0], w4 = [0, 0, 0, 0]; for (let i = 0; i < g.count; i++) { at.fromArray(g.pos, i * 3).applyMatrix4(matrix); for (let k = 0; k < 4; k++) { i4[k] = skin[i * 8 + k]; w4[k] = skin[i * 8 + 4 + k]; } if (rebind(warp, at, i4, w4)) for (let k = 0; k < 4; k++) { skin[i * 8 + k] = i4[k]; skin[i * 8 + 4 + k] = Math.round(w4[k]); } } g = { ...g, skin }; }
    const p = new THREE.Vector3(), o = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(matrix), base = this.pos.length / 3;
    for (let i = 0; i < g.count; i++) { v.fromArray(g.pos, i * 3).applyMatrix4(matrix); if (warp?.bend) { if (bone === undefined && g.skin) { p.copy(v); v.set(0, 0, 0); for (let k = 0; k < 4; k++) { const f = g.skin[i * 8 + 4 + k] / 255; if (f > 0) { o.copy(p); warp.bend(o, g.skin[i * 8 + k]); v.addScaledVector(o, f); } } } else warp.bend(v, bone ?? g.bone[i]); } n.fromArray(g.nor, i * 3); if (n.lengthSq() > 0) n.applyMatrix3(nm).normalize(); const c = colors[g.pal[i]], b = c.glow > 0 ? 1 : g.shade[i]; this.push(v.x, v.y, v.z, c.color.r * b, c.color.g * b, c.color.b * b, c.glow, bone ?? g.bone[i], n, g.uv, bone === undefined ? g.skin : undefined, i); }
    for (const i of g.idx) this.idx.push(base + i);
  }
  /** Copies a lite geometry in, moved and tinted. */
  instance(src: LiteBuffer, m: THREE.Matrix4, tint: THREE.Color) {
    const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m), base = this.pos.length / 3, t = [Math.sqrt(tint.r), Math.sqrt(tint.g), Math.sqrt(tint.b)];
    for (let i = 0; i < src.bone.length; i++) { v.fromArray(src.pos, i * 3).applyMatrix4(m); this.pos.push(v.x, v.y, v.z); v.fromArray(src.nor, i * 4); if (v.lengthSq() > 0) v.applyMatrix3(nm).normalize().multiplyScalar(127); this.nor.push(Math.round(v.x), Math.round(v.y), Math.round(v.z), 0); for (let k = 0; k < 3; k++) this.col.push(Math.min(255, Math.round(src.col[i * 4 + k] * t[k]))); this.col.push(src.col[i * 4 + 3]); this.bone.push(0); this.uv.push(0, 0); this.skin.push(0, 0, 0, 0, 255, 0, 0, 0); }
    for (const i of src.idx) this.idx.push(base + i);
  }
  /** Simplifies part `k` of a geometry made by `GeoBuilder`. `lift` brightens big dark walls whose lighter bricks are left out. */
  part(g: THREE.BufferGeometry, k: number, min: number, lift = 1) {
    const { from, to, smooth, corners } = (g.userData.parts as Part[])[k], dir = g.attributes.normal.array, p = g.attributes.position.array, c = g.attributes.color.array, w = g.attributes.glow.array, bone = g.attributes.skinIndex ? g.attributes.skinIndex.getX(from) : 0;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = from * 3; i < to * 3; i++) { const a = i % 3; if (p[i] < lo[a]) lo[a] = p[i]; if (p[i] > hi[a]) hi[a] = p[i]; }
    const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); if (size < (w[from] > 0 ? min * 0.4 : min)) return;
    const weld = (key: (i: number) => string) => { const of = new Map<string, number>(), at: number[] = [], sum: number[][] = []; for (let i = from; i < to; i++) { const q = key(i); let n = of.get(q); if (n === undefined) { n = sum.length; of.set(q, n); sum.push([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); } at.push(n); const s = sum[n]; s[0] += p[i * 3]; s[1] += p[i * 3 + 1]; s[2] += p[i * 3 + 2]; s[3] += c[i * 3]; s[4] += c[i * 3 + 1]; s[5] += c[i * 3 + 2]; s[6] += w[i]; s[7]++; s[8] += dir[i * 3]; s[9] += dir[i * 3 + 1]; s[10] += dir[i * 3 + 2]; } return { at, sum }; };
    let r = weld((i) => `${Math.round(p[i * 3] * 500)},${Math.round(p[i * 3 + 1] * 500)},${Math.round(p[i * 3 + 2] * 500)}`);
    // A block with worn edges has three corners where a plain one has one
    if (corners) r = weld((i) => `${corners[i - from]}`);
    // Round shapes snap to a coarse grid inside their own box. Large parts, such as roofs and rings on the ground, stay as they are.
    if (!corners && r.sum.length > 16 && size < 3.4) { const s = (i: number, a: number) => Math.round(((p[i * 3 + a] - lo[a]) / (hi[a] - lo[a] || 1)) * 2); r = weld((i) => `${s(i, 0)},${s(i, 1)},${s(i, 2)}`); }
    const up = lift > 1 && size > 4 && w[from] === 0 && r.sum[0][4] / r.sum[0][7] < 0.035 ? lift : 1;
    const base = r.sum.map((s) => this.push(s[0] / s[7], s[1] / s[7], s[2] / s[7], (s[3] / s[7]) * up, (s[4] / s[7]) * up, (s[5] / s[7]) * up, s[6] / s[7], bone, smooth ? new THREE.Vector3(s[8], s[9], s[10]).normalize() : undefined));
    const seen = new Set<string>(); for (let i = 0; i < r.at.length; i += 3) { const [a, b, d] = [r.at[i], r.at[i + 1], r.at[i + 2]]; if (a === b || b === d || a === d) continue; const key = `${a},${b},${d}`; if (seen.has(key)) continue; seen.add(key); this.idx.push(base[a], base[b], base[d]); }
  }
  geometry(bones = false) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.col), 4, true)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.nor), 4, true)); if (bones) { const s = new THREE.InterleavedBuffer(new Uint8Array(this.skin), 8); g.setAttribute('bone', new THREE.InterleavedBufferAttribute(s, 4, 0)); g.setAttribute('weight', new THREE.InterleavedBufferAttribute(s, 4, 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); }
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1)); g.computeBoundingSphere(); return g;
  }
}

export function liteModel(g: THREE.BufferGeometry, min: number) { const b = new LiteBuffer(); for (let k = 0; k < g.userData.parts.length; k++) b.part(g, k, min); for (const m of g.userData.models as Placed[]) if (m.size >= min) b.model(m, g.userData.warp); return b; }

/** Splits big merged geometries into map squares, so that whole squares can be skipped. */
export class LiteCells {
  private cells = new Map<string, LiteBuffer>();
  constructor(private size: number) {}
  private at(x: number, z: number) { const k = `${Math.floor(x / this.size)}:${Math.floor(z / this.size)}`; let b = this.cells.get(k); if (!b) this.cells.set(k, (b = new LiteBuffer())); return b; }
  add(g: THREE.BufferGeometry, min: number, lift = 1) { const p = g.attributes.position; (g.userData.parts as Part[]).forEach(({ from }, k) => this.at(p.getX(from), p.getZ(from)).part(g, k, min, lift)); for (const m of g.userData.models as Placed[]) if (m.size >= min) this.at(m.matrix.elements[12], m.matrix.elements[14]).model(m); }
  instance(m: LiteBuffer, at: THREE.Matrix4, tint: THREE.Color) { this.at(at.elements[12], at.elements[14]).instance(m, at, tint); }
  build(material: THREE.Material) { const g = new THREE.Group(); for (const [k, b] of this.cells) if (!b.empty) { const m = new THREE.Mesh(b.geometry(), material); m.name = k; g.add(m); } return g; }
}

type Uniforms = Record<string, THREE.IUniform>;
/** Models are shaded smoothly. Corners without a direction get flat shading, worked out per pixel. */
export function liteMaterial(kind: 'world' | 'ground' | 'character', extra: Uniforms = {}) {
  return new THREE.ShaderMaterial({
    fog: true, defines: { [kind.toUpperCase()]: '' }, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...liteLight, uNight: shared.uNight, uReach: shared.uReach, ...(kind === 'ground' ? { place: { value: new THREE.Vector3(0, 0, 400) } } : {}), ...(kind === 'character' ? { painting: { value: heroPainting } } : {}), ...extra },
    vertexShader: `
      varying vec3 vP; varying float vFogDepth;
      varying vec3 vN;
      #ifndef GROUND
        attribute vec4 color; varying vec4 vC;
      #endif
      #ifdef CHARACTER
        attribute vec4 bone, weight; uniform mat4 uBones[${MAX_BONES}]; varying vec2 vPaint;
      #endif
      void main(){
        #ifdef CHARACTER
          ivec4 i = ivec4(bone + 0.5); mat4 b = uBones[i.x] * weight.x + uBones[i.y] * weight.y + uBones[i.z] * weight.z + uBones[i.w] * weight.w; vPaint = uv; vec4 w = b * vec4(position, 1.0); vN = mat3(b) * normal;
        #else
          vec4 w = modelMatrix * vec4(position, 1.0); vN = normal;
        #endif
        #ifndef GROUND
          vC = vec4(color.rgb * color.rgb, color.a * ${GLOW.toFixed(1)});
        #endif
        vec4 v = viewMatrix * w; vP = w.xyz; vFogDepth = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      varying vec3 vP; varying float vFogDepth; uniform vec3 fogColor; uniform float fogNear, fogFar, uNight; uniform vec3 sky, ground, sun, dir;
      varying vec3 vN;
      #ifdef GROUND
        uniform sampler2D map; uniform vec3 place; // middle and width of the picture
      #else
        varying vec4 vC;
      #endif
      #ifdef CHARACTER
        uniform vec3 tint, uFlash; uniform float uDissolve; uniform sampler2D painting; varying vec2 vPaint;
      #endif
      uniform float uReach;
      void main(){
        #ifdef WORLD
          // Thins out scenery between the camera and the player
          vec2 side = (viewMatrix * vec4(vP, 1.0)).xy; float near = smoothstep(uReach - 1.6, uReach - 2.4, vFogDepth), rr = mix(0.5, 1.7, clamp(vFogDepth / max(uReach, 0.1), 0.0, 1.0)), hole = near * smoothstep(rr, rr * 0.6, length(side));
          // Tree crowns open much wider, or they would fill the whole picture
          vec3 eye = (viewMatrix * vec4(vP, 1.0)).xyz; float over = dot(vec3(eye.xy, eye.z + uReach), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), wide = mix(2.4, 5.0, clamp(-eye.z / max(uReach, 0.1), 0.0, 1.0)); hole = max(hole, 1.1 * near * smoothstep(0.1, 0.9, over) * smoothstep(wide, wide * 0.6, length(side)));
          if (hole > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < hole * 0.94) discard;
        #endif
        #ifdef GROUND
          vec3 n = normalize(vN), c = texture2D(map, (vP.xz - place.xy) / place.z + 0.5).rgb; float glow = 0.0;
        #else
          vec3 n = dot(vN, vN) > 0.0001 ? normalize(vN) : normalize(cross(dFdx(vP), dFdy(vP))), c = vC.rgb; float glow = vC.a;
        #endif
        #ifdef CHARACTER
          if (uDissolve > 0.0 && fract(sin(dot(floor(vP * 12.0), vec3(12.9, 78.2, 37.7))) * 43758.5) < uDissolve) discard;
          c *= tint * texture2D(painting, vPaint).rgb * 2.0;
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
