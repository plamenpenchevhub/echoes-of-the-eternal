import * as THREE from 'three';
import type { QualityPreset } from './quality';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LEVELS = 4;
type U = Record<string, THREE.IUniform>;
const pass = (fragmentShader: string, uniforms: U, o: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });

/**
 * Glow, tone mapping, colour grading and edge smoothing.
 * The glow starts at quarter size and everything else shares a single full-size pass, which is what keeps it affordable on integrated graphics.
 */
export class Post {
  private main: THREE.WebGLRenderTarget; private mips: THREE.WebGLRenderTarget[] = [];
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private scene = new THREE.Scene(); private cam = new THREE.Camera();
  private bright: THREE.ShaderMaterial; private down: THREE.ShaderMaterial; private up: THREE.ShaderMaterial; private final: THREE.ShaderMaterial;
  constructor(private gl: THREE.WebGLRenderer, p: QualityPreset) {
    const rt = (depth: boolean, samples = 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: depth, samples });
    this.main = rt(true, p.samples); for (let i = 0; i < LEVELS; i++) this.mips.push(rt(false));
    const u = (): U => ({ map: { value: null }, px: { value: new THREE.Vector2() } });
    this.bright = pass(`varying vec2 vUv; uniform sampler2D map; uniform vec2 px;
      vec3 b(vec2 o){ vec3 c = min(texture2D(map, vUv + o * px).rgb, vec3(12.0)); float l = dot(c, vec3(0.3,0.59,0.11)); return c * smoothstep(0.85, 1.05, l); }
      void main(){ gl_FragColor = vec4((b(vec2(-1.0)) + b(vec2(1.0,-1.0)) + b(vec2(-1.0,1.0)) + b(vec2(1.0))) * 0.25, 1.0); }`, u());
    this.down = pass(`varying vec2 vUv; uniform sampler2D map; uniform vec2 px; vec3 t(float x, float y){ return texture2D(map, vUv + vec2(x, y) * px).rgb; }
      void main(){ gl_FragColor = vec4(t(0.0,0.0) * 0.5 + (t(-1.0,-1.0) + t(1.0,-1.0) + t(-1.0,1.0) + t(1.0,1.0)) * 0.125, 1.0); }`, u());
    this.up = pass(`varying vec2 vUv; uniform sampler2D map; uniform vec2 px; vec3 t(float x, float y){ return texture2D(map, vUv + vec2(x, y) * px).rgb; }
      void main(){ gl_FragColor = vec4((t(-1.0,0.0) + t(1.0,0.0) + t(0.0,-1.0) + t(0.0,1.0)) / 12.0 + (t(-0.5,-0.5) + t(0.5,-0.5) + t(-0.5,0.5) + t(0.5,0.5)) / 6.0, 1.0); }`, u(), { blending: THREE.AdditiveBlending });
    this.final = pass(`varying vec2 vUv; uniform sampler2D map, glow; uniform vec2 px; uniform float hurt, dead;
      vec3 s(vec2 o){ return texture2D(map, vUv + o * px).rgb; } float lum(vec3 c){ float l = dot(c, vec3(0.3,0.59,0.11)); return l / (1.0 + l); }
      void main(){
        vec3 c = s(vec2(0.0));
        #ifdef SMOOTH
          float m = lum(c), a = lum(s(vec2(-1.0,-1.0))), b = lum(s(vec2(1.0,-1.0))), d = lum(s(vec2(-1.0,1.0))), e = lum(s(vec2(1.0,1.0)));
          float lo = min(m, min(min(a,b), min(d,e))), hi = max(m, max(max(a,b), max(d,e)));
          if (hi - lo > max(0.025, hi * 0.11)) {
            vec2 g = vec2((d + e) - (a + b), (a + d) - (b + e)); g *= 1.0 / (min(abs(g.x), abs(g.y)) + max((a + b + d + e) * 0.03, 0.008)); g = clamp(g, -6.0, 6.0);
            vec3 n = 0.5 * (s(g * -0.1667) + s(g * 0.1667)), w = n * 0.5 + 0.25 * (s(g * -0.5) + s(g * 0.5)); float l = lum(w); c = l < lo || l > hi ? n : w;
          }
        #endif
        gl_FragColor = vec4(c + texture2D(glow, vUv).rgb * 0.34, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        c = gl_FragColor.rgb; float l0 = dot(c, vec3(0.3,0.59,0.11));
        c = mix(vec3(l0), c, 1.14 - dead); c *= mix(vec3(0.95,0.95,1.06), vec3(1.05,1.0,0.95), smoothstep(0.0, 0.6, l0));
        float v = smoothstep(0.42, 0.95, distance(vUv, vec2(0.5)) * 1.15); c *= 1.0 - v * (0.42 + dead * 0.4);
        gl_FragColor.rgb = mix(c, vec3(0.55,0.02,0.04), v * hurt);
      }`, { ...u(), glow: { value: null }, hurt: { value: 0 }, dead: { value: 0 } }, { toneMapped: true, defines: p.smooth ? { SMOOTH: '' } : {} });
    this.quad.frustumCulled = false; this.scene.add(this.quad);
  }
  /** What the world is drawn into before the glow is added. */
  get target() { return this.main; }
  setMood(hurt: number, dead: number) { this.final.uniforms.hurt.value = hurt; this.final.uniforms.dead.value = dead; }
  setSize(w: number, h: number) { this.main.setSize(w, h); this.mips.forEach((m, i) => m.setSize(Math.max(1, w >> (i + 2)), Math.max(1, h >> (i + 2)))); }
  private blit(m: THREE.ShaderMaterial, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget | null) {
    m.uniforms.map.value = from.texture; (m.uniforms.px.value as THREE.Vector2).set(1 / from.width, 1 / from.height); this.quad.material = m; this.gl.setRenderTarget(to); this.gl.render(this.scene, this.cam);
  }
  render(scene: THREE.Scene, camera: THREE.Camera) {
    const { gl, mips } = this; gl.setRenderTarget(this.main); gl.render(scene, camera);
    const auto = gl.autoClear; gl.autoClear = false;
    this.blit(this.bright, this.main, mips[0]); for (let i = 1; i < LEVELS; i++) this.blit(this.down, mips[i - 1], mips[i]);
    for (let i = LEVELS - 1; i > 0; i--) this.blit(this.up, mips[i], mips[i - 1]);
    this.final.uniforms.glow.value = mips[0].texture; this.blit(this.final, this.main, null); gl.autoClear = auto;
  }
  dispose() { this.main.dispose(); this.mips.forEach((m) => m.dispose()); for (const m of [this.bright, this.down, this.up, this.final]) m.dispose(); this.quad.geometry.dispose(); }
}
