import * as THREE from 'three';
import leafPicture from '../../assets/leaves.webp';
import surfacePicture from '../../assets/surfaces.webp';

/**
 * The hand-painted textures of the world, made by scripts/paint-textures.py.
 * `surfaces` holds one tiling square for each kind of surface. A model's own colours stay in its corners and the painting multiplies them,
 * so one plank texture serves every colour of wood. `leaves` holds cut-out leaves, needles, grass and flowers.
 */
export const SURFACE = { none: 0, plain: 1, blocks: 2, rock: 3, planks: 4, plaster: 5, shingles: 6, bark: 7, cloth: 8, metal: 9, slab: 10, grass: 11, dirt: 12, cobble: 13, litter: 14 } as const;
export type SurfaceName = keyof typeof SURFACE;
/** Metres one square covers, in the order of SURFACE. */
const TILE = [1, 3, 2.7, 4.2, 1.5, 3.4, 2, 1.7, 1.8, 1.4, 1.8, 2.8, 3, 3.2, 3];
const SIZE = 512, LAYERS = TILE.length - 1;

/** 188 is one half after the sRGB curve, which leaves every colour as it is until the picture has loaded. */
export const surfaces = new THREE.DataArrayTexture(new Uint8Array(SIZE * SIZE * 4 * LAYERS).fill(188), SIZE, SIZE, LAYERS);
Object.assign(surfaces, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
export const leaves = new THREE.Texture(); Object.assign(leaves, { colorSpace: THREE.SRGBColorSpace, flipY: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 2 });

const picture = (src: string) => new Promise<HTMLImageElement | null>((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
let loading: Promise<void> | null = null;
/** Loads the paintings once. The world waits for this, so nothing appears half painted. */
export const loadSurfaces = () => (loading ??= (async () => {
  const [walls, plants] = await Promise.all([picture(surfacePicture), picture(leafPicture)]);
  if (plants) { leaves.image = plants; leaves.needsUpdate = true; }
  if (!walls) return; const c = document.createElement('canvas'); c.width = SIZE; c.height = SIZE * LAYERS; const g = c.getContext('2d', { willReadFrequently: true }); if (!g) return;
  g.drawImage(walls, 0, 0); (surfaces.image.data as Uint8Array).set(g.getImageData(0, 0, SIZE, SIZE * LAYERS).data); surfaces.needsUpdate = true;
})());

const hsl = { h: 0, s: 0, l: 0 }, tmp = new THREE.Color();
/** What a plain coloured shape is most likely made of. `size` is its longest side. */
export function guessSurface(color: THREE.ColorRepresentation, size: number, slim: boolean): SurfaceName {
  tmp.set(color).getHSL(hsl, THREE.SRGBColorSpace); const { s, l } = hsl, h = hsl.h * 360;
  if (h > 65 && h < 175 && s > 0.16) return 'grass';
  if (s < 0.2 || (h > 200 && h < 290 && s < 0.3)) return l < 0.27 ? 'metal' : size > 2.6 && !slim ? 'blocks' : 'slab';
  if (h < 48 || h > 345) return l > 0.62 ? 'plaster' : s > 0.42 && h > 30 && l > 0.4 ? 'metal' : s > 0.5 ? 'cloth' : 'planks';
  return 'cloth';
}
/** What the regions of the ready-made models are made of. */
export function regionSurface(model: string, region: string, color: THREE.Color): SurfaceName {
  if (/^(skull|bone|ribcage|candles)/.test(model)) return 'plain';
  if (/^rock/.test(model)) return 'rock';
  switch (region) {
    case 'stone': return /^(house|smithy|chapel|tower|wall|crypt|well)/.test(model) ? 'blocks' : 'slab';
    case 'wood': case 'timber': return model === 'tent' && region === 'timber' ? 'cloth' : 'planks';
    case 'roof': return model === 'tent' ? 'cloth' : 'shingles';
    case 'plaster': return model === 'tent' ? 'cloth' : /^(house|smithy|chapel|tower)/.test(model) ? 'plaster' : 'slab';
    case 'bark': return 'bark'; case 'leaf': return 'grass'; case 'cloth': return 'cloth'; case 'window': case 'flame': return 'none';
  }
  return model === 'haybale' ? 'grass' : guessSurface(color, 1, false);
}

/** Reads the painting for a point on a model. `place` is where it is on the model, `face` which way it looks there. */
export const SURFACE_GLSL = `
  uniform mediump sampler2DArray uSurfaces;
  const float TILES[${TILE.length}] = float[${TILE.length}](${TILE.map((t) => (1 / t).toFixed(5)).join(', ')});
  // One level for the whole pixel, a little sharper than usual. Anisotropic filtering made the ground cost six times as much.
  float sharpness(vec2 dx, vec2 dy) { float a = dot(dx, dx), b = dot(dy, dy); return 0.5 * log2(max(mix(min(a, b), max(a, b), 0.45), 1e-12)) + 8.8; }
  vec3 painted(vec2 uv, int layer, vec2 dx, vec2 dy) { return textureLod(uSurfaces, vec3(uv.x, -uv.y, float(layer - 1)), sharpness(dx, dy)).rgb * 2.0; }
  vec3 surfaceAt(vec3 place, vec3 face, int layer) {
    if (layer == 0) return vec3(1.0);
    vec3 p = place * TILES[layer], px = dFdx(p), py = dFdy(p);
    if (layer == ${SURFACE.shingles}) {
      // Rows of shingles follow the slope of the roof
      vec3 n = normalize(cross(px, py) + vec3(0.0, 0.0, 1e-9)); if (abs(n.y) > 0.98) return painted(p.xz, layer, px.xz, py.xz);
      float k = 1.0 / sqrt(1.0 - n.y * n.y); vec3 s = vec3(1.0, k, 1.0); p *= s; px *= s; py *= s;
      return abs(n.x) > abs(n.z) ? painted(p.zy, layer, px.zy, py.zy) : painted(p.xy, layer, px.xy, py.xy);
    }
    vec3 a = abs(face); a *= a; a *= a; a *= a; a /= a.x + a.y + a.z + 1e-6;
    #ifdef ONE_SAMPLE
      return a.y > a.x && a.y > a.z ? painted(p.xz, layer, px.xz, py.xz) : a.x > a.z ? painted(p.zy, layer, px.zy, py.zy) : painted(p.xy, layer, px.xy, py.xy);
    #else
      vec3 c = vec3(0.0); float sum = 0.0;
      if (a.x > 0.04) { c += painted(p.zy, layer, px.zy, py.zy) * a.x; sum += a.x; }
      if (a.y > 0.04) { c += painted(p.xz, layer, px.xz, py.xz) * a.y; sum += a.y; }
      if (a.z > 0.04) { c += painted(p.xy, layer, px.xy, py.xy) * a.z; sum += a.z; }
      return c / max(sum, 1e-4);
    #endif
  }`;
