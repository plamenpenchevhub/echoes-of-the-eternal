import * as THREE from 'three';

const compute = THREE.Object3D.prototype.updateMatrixWorld;
/** Works out where everything inside stands once, and leaves it at that. Three would otherwise do it again for every tree and house in every frame. Call it again after adding something. */
export function still<T extends THREE.Object3D>(o: T): T { compute.call(o, true); o.updateMatrixWorld = () => {}; return o; }
/** Works out the bones and parts of a body only while it is shown. */
export function restful<T extends THREE.Object3D>(o: T): T { o.updateMatrixWorld = function (force) { if (this.visible) compute.call(this, force); }; return o; }

/** A merged mesh cut into squares of `size` metres, so that only those in view are drawn. All of them share one set of corners. */
export function tiled(g: THREE.BufferGeometry, material: THREE.Material, size: number): THREE.Group {
  const all = new THREE.Group(), p = g.attributes.position, idx = g.index!, cells = new Map<string, number[]>();
  for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2), k = `${Math.floor((p.getX(a) + p.getX(b) + p.getX(c)) / 3 / size)}:${Math.floor((p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3 / size)}`; let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(a, b, c); }
  const v = new THREE.Vector3();
  for (const l of cells.values()) {
    const t = new THREE.BufferGeometry(), box = new THREE.Box3(); for (const [name, a] of Object.entries(g.attributes)) t.setAttribute(name, a); t.setIndex(p.count > 65535 ? new THREE.Uint32BufferAttribute(l, 1) : new THREE.Uint16BufferAttribute(l, 1));
    for (const i of l) box.expandByPoint(v.fromBufferAttribute(p, i)); t.boundingBox = box; t.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); all.add(new THREE.Mesh(t, material));
  }
  return all;
}
/** Metres from a point on the ground to the edge of a shape that does not move. */
export const gap = (o: THREE.Mesh, at: THREE.Vector3) => { const s = o.geometry.boundingSphere!; return Math.sqrt((s.center.x - at.x) ** 2 + (s.center.z - at.z) ** 2) - s.radius; };
