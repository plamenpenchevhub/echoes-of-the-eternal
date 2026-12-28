import * as THREE from 'three';
import { beastPainting, heroPainting } from './models';
import { leaves, SURFACE_GLSL, surfaces } from './surfaces';

/** Uniforms shared by every material, updated once per frame. */
export const shared = { uTime: { value: 0 }, uNight: { value: 0 }, /** Distance from camera to player, so scenery between them can thin out. */ uReach: { value: 0 } };

/** On the lowest preset, light is worked out per corner instead of per pixel. Flat-shaded models look the same and cost far less. */
export const lighting = { perVertex: false, /** Lowest preset: also leaves out per-pixel extras. */ plain: false };
export function applyLighting(s: { vertexShader: string; fragmentShader: string }) {
  if (!lighting.perVertex) return;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n// The shared light code mentions derivatives, which vertex shaders lack. Nothing here calls that part.\n#define dFdx(v) (v)\n#define dFdy(v) (v)\n#include <lights_pars_begin>\n#undef dFdx\n#undef dFdy\nvarying vec3 vLit;').replace('#include <fog_vertex>', `#include <fog_vertex>
    { vec3 n = normalize(transformedNormal); vLit = ambientLightColor;
      #if NUM_HEMI_LIGHTS > 0
        for (int i = 0; i < NUM_HEMI_LIGHTS; i++) vLit += getHemisphereLightIrradiance(hemisphereLights[i], n);
      #endif
      #if NUM_DIR_LIGHTS > 0
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) vLit += directionalLights[i].color * max(0.0, dot(n, directionalLights[i].direction));
      #endif
      #if NUM_POINT_LIGHTS > 0
        IncidentLight l; for (int i = 0; i < NUM_POINT_LIGHTS; i++) { getPointLightInfo(pointLights[i], mvPosition.xyz, l); vLit += l.color * max(0.0, dot(n, l.direction)); }
      #endif
    }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLit;').replace('#include <lights_lambert_fragment>', '').replace('#include <lights_fragment_begin>', 'reflectedLight.directDiffuse += diffuseColor.rgb * vLit * RECIPROCAL_PI;').replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '');
}

/** Most bones any character has. */
export const MAX_BONES = 20;
interface Extra { sway?: boolean; character?: boolean }
export interface CharacterMaterial extends THREE.MeshLambertMaterial { uFlash: { value: THREE.Color }; uDissolve: { value: number }; uBones: { value: Float32Array | null } }

/** Lambert material that also reads the `glow` attribute and the hand-painted surfaces, bends in the wind, and gives characters a rim light. */
function extend(m: THREE.MeshLambertMaterial, e: Extra) {
  const bones = { value: null as Float32Array | null }, flash = { value: new THREE.Color(0, 0, 0) }, dissolve = { value: 0 };
  Object.assign(m, { uBones: bones, uFlash: flash, uDissolve: dissolve });
  m.onBeforeCompile = (s) => {
    const painted = !e.character && !lighting.plain;
    Object.assign(s.uniforms, { uReach: shared.uReach, uTime: shared.uTime, uNight: shared.uNight, uFlash: flash, uDissolve: dissolve, uBones: bones, uSurfaces: { value: surfaces } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float glow; varying float vGlow; varying vec3 vObj; uniform float uTime;${e.sway ? ' attribute float sway;' : ''}${painted ? ' attribute vec3 place; attribute vec4 face; varying vec3 vPlace; varying vec3 vFace; flat varying int vSurface;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlow = glow; vObj = position;${painted ? ' vPlace = place; vFace = face.xyz; vSurface = int(face.w + 0.5);' : ''}${e.sway ? `
        #ifdef USE_INSTANCING
          vec2 wp = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        #else
          vec2 wp = vec2(0.0);
        #endif
        float gust = sin(uTime * 0.9 + wp.x * 0.08 + wp.y * 0.05) * 0.6 + sin(uTime * 2.3 + wp.x * 0.7 + position.y) * 0.25;
        transformed.x += gust * sway; transformed.z += gust * sway * 0.6;` : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vGlow; varying vec3 vObj; uniform float uNight; uniform vec3 uFlash; uniform float uDissolve; uniform float uReach;${painted ? `\nvarying vec3 vPlace; varying vec3 vFace; flat varying int vSurface;\n${lighting.perVertex ? '#define ONE_SAMPLE' : ''}\n${SURFACE_GLSL}` : ''}
        float hash31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace('#include <clipping_planes_fragment>', e.character || lighting.plain ? '#include <clipping_planes_fragment>' : `#include <clipping_planes_fragment>
        { float near = smoothstep(uReach - 1.6, uReach - 2.4, vViewPosition.z), rr = mix(0.5, 1.7, clamp(vViewPosition.z / max(uReach, 0.1), 0.0, 1.0)), hole = near * smoothstep(rr, rr * 0.6, length(vViewPosition.xy));
${e.sway ? `
          // Tree crowns between the camera and the player open much wider, or they would fill the whole picture
          float over = dot(vec3(-vViewPosition.xy, uReach - vViewPosition.z), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), wide = mix(2.4, 5.0, clamp(vViewPosition.z / max(uReach, 0.1), 0.0, 1.0)); hole = max(hole, 1.1 * near * smoothstep(0.1, 0.9, over) * smoothstep(wide, wide * 0.6, length(vViewPosition.xy)));` : ''}
          if (hole > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < hole * 0.94) discard; }`)
      .replace('#include <normal_fragment_begin>', e.sway ? THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0') : '#include <normal_fragment_begin>')
      .replace('#include <map_fragment>', e.character ? '#ifdef USE_MAP\ndiffuseColor.rgb *= texture2D(map, vMapUv).rgb * 2.0;\n#endif' : e.sway ? `#ifdef USE_MAP
        // Leaves are cut out of a picture. Smaller copies of it lose their thin parts, so those get a little back.
        vec4 leaf = texture2D(map, vMapUv); vec2 size = max(fwidth(vMapUv) * vec2(2048.0, 1024.0), vec2(1.0)); leaf.a *= 1.0 + 0.22 * log2(max(size.x, size.y)); diffuseColor.rgb *= leaf.rgb * 2.0; diffuseColor.a = ${painted ? 'vSurface > 0 ? 1.0 : ' : ''}min(leaf.a, 1.0);
        #endif` : '#include <map_fragment>')
      .replace('#include <color_fragment>', painted ? '#include <color_fragment>\ndiffuseColor.rgb *= surfaceAt(vPlace, vFace, vSurface);' : '#include <color_fragment>')
      .replace('#include <emissivemap_fragment>', `
        ${e.sway ? `// Daylight that shines through the leaves, so crowns are never black from below
        ${lighting.plain ? '' : 'if (vSurface == 0) totalEmissiveRadiance += diffuseColor.rgb * vec3(0.24, 0.25, 0.13) * (1.0 - uNight * 0.75);'}` : ''}
        totalEmissiveRadiance += ${e.character ? 'diffuseColor' : 'vColor'}.rgb * max(vGlow, 0.0) * (0.75 + uNight * 0.75);
        ${e.character ? `${lighting.plain ? '' : `
        // Armour: a painted reflection of the sky, and one bright glint
        if (vGlow < -0.01) { float up = smoothstep(-0.35, 0.95, normal.y + normal.x * 0.25); diffuseColor.rgb *= mix(1.0, mix(0.45, 1.45, up), -vGlow); totalEmissiveRadiance += (diffuseColor.rgb * 0.5 + 0.06) * pow(max(dot(normal, vec3(0.28, 0.62, 0.73)), 0.0), 22.0) * -vGlow; }`}
        float rim = ${lighting.plain ? '0.15' : 'pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0)'};
        totalEmissiveRadiance += vec3(0.42, 0.5, 0.72) * rim * 0.3 + diffuseColor.rgb * 0.13 + uFlash;
        if (uDissolve > 0.0) {
          float n = hash31(floor(vObj * 14.0));
          if (n < uDissolve) discard;
          if (n < uDissolve + 0.08) totalEmissiveRadiance += vec3(0.25, 1.0, 0.8);
        }` : ''}`);
    if (lighting.perVertex && e.character) {
      // Bones as plain uniforms, so no texture has to be uploaded per character and frame.
      s.vertexShader = s.vertexShader.replace('#include <skinning_pars_vertex>', `uniform mat4 bindMatrix, bindMatrixInverse; uniform mat4 uBones[${MAX_BONES}];`).replace('#include <skinbase_vertex>', 'ivec4 bi = ivec4(skinIndex); mat4 skinMatrix = bindMatrixInverse * (uBones[bi.x] * skinWeight.x + uBones[bi.y] * skinWeight.y + uBones[bi.z] * skinWeight.z + uBones[bi.w] * skinWeight.w) * bindMatrix;')
        .replace('#include <skinnormal_vertex>', 'objectNormal = (skinMatrix * vec4(objectNormal, 0.0)).xyz;').replace('#include <skinning_vertex>', 'transformed = (skinMatrix * vec4(transformed, 1.0)).xyz;');
    }
    applyLighting(s);
  };
  m.customProgramCacheKey = () => `echoes-${lighting.plain ? 'p' : ''}${lighting.perVertex ? 'v' : ''}${e.sway ? 's' : ''}${e.character ? 'c' : ''}`;
  return m;
}

/** Lets go of the graphics memory these materials hold in a world that closes. They work again in the next one. */
export function releaseMaterials() { worldMaterial.dispose(); foliageMaterial.dispose(); heroPainting.dispose(); beastPainting.dispose(); surfaces.dispose(); leaves.dispose(); }
export const worldMaterial = extend(new THREE.MeshLambertMaterial({ vertexColors: true }), {});
export const foliageMaterial = extend(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: leaves, alphaTest: 0.45, alphaToCoverage: true }), { sway: true });
export const characterMaterial = () => extend(new THREE.MeshLambertMaterial({ vertexColors: true, map: heroPainting }), { character: true }) as CharacterMaterial;
