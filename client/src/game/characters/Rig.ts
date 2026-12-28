import * as THREE from 'three';
import { lerp } from '@echoes/shared';
import { liteMaterial, liteModel } from '../render/Lite';
import { GeoBuilder } from '../render/GeoBuilder';
import { characterMaterial, lighting, type CharacterMaterial } from '../render/materials';

export type BoneDef = { name: string; parent: string | null; at: [number, number, number] };
export type Pose = Record<string, [number, number, number]>;

/** The shapes one body can take: up close, in the distance, and on the Lowest preset. Creatures that look alike share one. */
export class Body {
  readonly full: THREE.BufferGeometry; readonly bones?: BoneDef[]; private distant: THREE.BufferGeometry | null = null; private light: THREE.BufferGeometry | null = null;
  constructor(b: GeoBuilder) { this.full = b.build(true); this.bones = b.bones; }
  get far() { return (this.distant ??= GeoBuilder.distant(this.full, 0.14)); }
  get lite() { return (this.light ??= liteModel(this.full, 0.13).geometry(true)); }
  dispose() { this.full.dispose(); this.distant?.dispose(); this.light?.dispose(); }
}

/** A skinned mesh that follows the game's bones. One draw call per character. */
export class Rig {
  readonly root = new THREE.Group();
  readonly bones: Record<string, THREE.Bone> = {};
  readonly material: CharacterMaterial = characterMaterial();
  private rest: Record<string, THREE.Vector3> = {};
  private mesh: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>;
  private flash = 0; private shape: Body; /** A shared body belongs to whoever made it. */ private own: boolean; private liteSkin: THREE.ShaderMaterial | null = null; private away = false;
  static index(defs: BoneDef[], name: string) { return defs.findIndex((d) => d.name === name); }

  /** Height of the first bone at rest. */
  hips: number;
  /** `made` is the hip height the poses were written for, so that crouches and hops fit shorter legs. */
  constructor(readonly defs: BoneDef[], b: GeoBuilder | Body, private made = 0) {
    this.hips = defs[0].at[1]; this.own = b instanceof GeoBuilder; this.shape = b instanceof GeoBuilder ? new Body(b) : b;
    this.mesh = this.makeMesh();
    this.root.add(this.mesh);
  }
  private makeMesh() {
    const mesh = new THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>(this.shape.full, this.material), list: THREE.Bone[] = [];
    for (const d of this.defs) {
      const bone = new THREE.Bone(), p = this.defs.find((o) => o.name === d.parent);
      bone.position.set(d.at[0] - (p?.at[0] ?? 0), d.at[1] - (p?.at[1] ?? 0), d.at[2] - (p?.at[2] ?? 0));
      this.rest[d.name] = bone.position.clone(); this.bones[d.name] = bone; list.push(bone);
      if (d.parent) this.bones[d.parent].add(bone); else mesh.add(bone);
    }
    mesh.updateMatrixWorld(true); const sk = new THREE.Skeleton(list), texture = sk.computeBoneTexture.bind(sk), matrices = sk.boneMatrices!; mesh.bind(sk);
    // The low presets pass bones as uniforms, so the bone texture is only made when a better preset needs it.
    sk.computeBoneTexture = () => (lighting.perVertex ? sk : texture());
    Object.defineProperty(this.material.uBones, 'value', { get: () => sk.boneMatrices ?? matrices });
    mesh.castShadow = true; mesh.receiveShadow = true;
    // A fixed, roomy sphere around the body. Three skips the character when it leaves the view.
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.4);
    return mesh;
  }
  /** Swaps the geometry, for example after changing equipment. A body made for other joints, such as a woman's instead of a man's, moves the bones too. */
  setGeometry(b: GeoBuilder) {
    if (b.bones) { this.hips = b.bones[0].at[1]; b.bones.forEach((d, i) => { const p = b.bones!.find((o) => o.name === d.parent), bone = this.bones[d.name]; this.rest[d.name].set(d.at[0] - (p?.at[0] ?? 0), d.at[1] - (p?.at[1] ?? 0), d.at[2] - (p?.at[2] ?? 0)); bone.position.copy(this.rest[d.name]); this.mesh.skeleton.boneInverses[i].makeTranslation(-d.at[0], -d.at[1], -d.at[2]); }); }
    if (this.own) this.shape.dispose(); this.shape = new Body(b); this.own = true; this.dress(); }
  /** Wears the light version on the Lowest preset, and a simpler body in the distance. */
  private dress() {
    if (!lighting.plain) { this.mesh.geometry = this.away ? this.shape.far : this.shape.full; this.mesh.material = this.material; return; }
    this.liteSkin ??= liteMaterial('character', { uBones: this.material.uBones, uFlash: this.material.uFlash, uDissolve: this.material.uDissolve, tint: { value: this.material.color } });
    this.mesh.geometry = this.shape.lite; this.mesh.material = this.liteSkin;
  }
  /** Tells the body how far the camera is, in body heights. The gap between the two limits stops it from flickering back and forth. */
  set distance(d: number) { const away = d > (this.away ? 15 : 17); if (away !== this.away) { this.away = away; this.dress(); } }

  /** Eases every bone towards the pose. Bones the pose leaves out return to rest. */
  apply(pose: Pose, rate: number, dt: number, lift: [number, number, number] = [0, 0, 0]) {
    const k = 1 - Math.exp(-rate * dt);
    for (const d of this.defs) {
      const b = this.bones[d.name], r = pose[d.name], e = b.rotation;
      e.x = lerp(e.x, r?.[0] ?? 0, k); e.y = lerp(e.y, r?.[1] ?? 0, k); e.z = lerp(e.z, r?.[2] ?? 0, k);
    }
    const h = this.bones[this.defs[0].name], f = this.made ? this.hips / this.made : 1, rp = this.rest[this.defs[0].name];
    h.position.set(lerp(h.position.x, rp.x + lift[0] * f, k), lerp(h.position.y, rp.y + lift[1] * f, k), lerp(h.position.z, rp.z + lift[2] * f, k));
  }
  hit(color: THREE.ColorRepresentation = '#ff6a50') { this.flash = 1; this.flashColor.set(color); }
  private flashColor = new THREE.Color();
  tick(dt: number) { if (lighting.plain !== (this.mesh.material !== this.material)) this.dress(); const sk = this.mesh.skeleton; if (lighting.perVertex && sk.boneTexture) { sk.boneTexture.dispose(); sk.boneTexture = null; } this.flash = Math.max(0, this.flash - dt * 5); this.material.uFlash.value.copy(this.flashColor).multiplyScalar(this.flash * 0.8); }
  /** Hides the body but keeps what is attached to it. */
  set body(v: boolean) { this.mesh.visible = v; }
  set shadow(v: boolean) { this.mesh.castShadow = v; }
  dispose() { if (this.own) this.shape.dispose(); this.liteSkin?.dispose(); this.material.dispose(); this.mesh.skeleton.dispose(); this.root.removeFromParent(); }
}
