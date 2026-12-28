import * as THREE from 'three';
import { foliageMaterial, lighting, releaseMaterials } from './materials';
import { Post } from './Post';
import { QUALITY, type Quality } from './quality';

/** Name the browser gives the graphics device, and whether that device is really the processor. */
export function graphicsInfo(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  const ext = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return { name, /** Integrated graphics from before about 2014. */ old: /HD Graphics (?:[2345]000|P?4[0-6]00)\b|Intel.*HD Graphics(?! \w*\d)/i.test(name), software: /swiftshader|llvmpipe|softpipe|software|basic render|mesa offscreen/i.test(name) };
}

/** Owns the WebGL context, post-processing and resolution. */
export class Renderer {
  readonly gl: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.1, 900);
  readonly info: { name: string; software: boolean; old: boolean };
  private post: Post | null = null;
  private q: Quality;
  scale = 1;
  private frame = 0;

  constructor(readonly canvas: HTMLCanvasElement, quality: Quality) {
    this.q = quality;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, powerPreference: 'high-performance' });
    this.info = graphicsInfo(this.gl.getContext());
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.08;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    this.setQuality(quality);
  }
  get quality() { return QUALITY[this.q]; }
  get level() { return this.q; }
  /** Drawn pixels per CSS pixel, along one side. */
  get sharpness() { return this.gl.getPixelRatio(); }

  setQuality(q: Quality) {
    this.q = q;
    const p = QUALITY[q];
    this.gl.shadowMap.enabled = p.shadows > 0; lighting.perVertex = q === 'low' || q === 'lowest'; lighting.plain = q === 'lowest'; foliageMaterial.alphaToCoverage = p.samples > 0; /* only smooths leaves where there is multisampling */
    this.post?.dispose(); this.post = p.bloom ? new Post(this.gl, p) : null;
    this.scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true; });
    this.frame = 0; this.resize();
  }
  /** Draws fewer pixels and lets the browser stretch the picture. The interface stays sharp because it is separate. */
  setScale(s: number) { if (s === this.scale) return; this.scale = s; this.resize(); }
  resize() {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth), h = Math.max(1, this.canvas.clientHeight || window.innerHeight), p = this.quality;
    this.gl.setPixelRatio(Math.min(p.pixelRatio, window.devicePixelRatio || 1, Math.sqrt(p.maxPixels / (w * h))) * this.scale);
    this.gl.setSize(w, h, false);
    this.post?.setSize(this.canvas.width, this.canvas.height);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  /** Has the graphics card make the shaders for everything in `what` now, so that nothing stalls when it is first drawn. */
  prepare(what: THREE.Object3D) { this.gl.setRenderTarget(this.post?.target ?? null); this.gl.compile(what, this.camera, this.scene); this.gl.setRenderTarget(null); }
  setMood(hurt: number, dead: number) { this.post?.setMood(hurt, dead); }
  render() {
    if (this.frame++ % this.quality.shadowEvery === 0) this.gl.shadowMap.needsUpdate = true;
    if (this.post) this.post.render(this.scene, this.camera); else this.gl.render(this.scene, this.camera);
  }
  /** Milliseconds until the graphics card has finished everything asked of it so far. */
  finish() { const c = this.gl.getContext(), t = performance.now(); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - t; }
  /** Facts about the browser's graphics, for the graphics test. */
  describe() {
    const c = this.gl.getContext() as WebGL2RenderingContext, i = this.gl.info, a = c.getContextAttributes();
    return [`Graphics: ${this.info.name}`, `Drawn at ${this.canvas.width}x${this.canvas.height}, shown at ${this.canvas.clientWidth}x${this.canvas.clientHeight}, screen scale ${window.devicePixelRatio}`,
      `On Low: ${i.render.calls} draw calls, ${i.render.triangles} triangles, ${i.programs?.length ?? 0} shaders, ${i.memory.geometries} geometries, ${i.memory.textures} textures`,
      `Limits: vertex uniforms ${c.getParameter(c.MAX_VERTEX_UNIFORM_VECTORS)}, varyings ${c.getParameter(c.MAX_VARYING_VECTORS)}, texture ${c.getParameter(c.MAX_TEXTURE_SIZE)}, alpha ${a?.alpha}, slow-device flag ${a?.failIfMajorPerformanceCaveat}, error ${c.getError()}`];
  }
  /** Average milliseconds to draw a frame, measured by waiting for the graphics card. */
  measure(frames = 3) {
    const c = this.gl.getContext(), px = new Uint8Array(4), one = () => { this.render(); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, px); };
    one(); one(); const t = performance.now(); for (let i = 0; i < frames; i++) one(); return (performance.now() - t) / frames;
  }
  dispose() {
    // Geometry, materials and pictures remember every renderer that drew them. Letting go of them here is what frees a closed world.
    this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const x of m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []) { (x as THREE.MeshLambertMaterial).map?.dispose(); x.dispose(); } if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); (o as THREE.DirectionalLight).shadow?.dispose?.(); });
    releaseMaterials(); this.post?.dispose(); this.gl.dispose(); this.gl.forceContextLoss();
  }
}
