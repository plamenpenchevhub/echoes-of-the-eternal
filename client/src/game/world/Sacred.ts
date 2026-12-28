import * as THREE from 'three';
import { CURSES, dist2, GODS, heightAt, OATH_STONES, RING, type GodId, type SelfState } from '@echoes/shared';
import type { Particles } from '../combat/Particles';
import { GeoBuilder } from '../render/GeoBuilder';
import { worldMaterial } from '../render/materials';
import { gap } from '../render/scenery';

/** Lines cut into each oath stone, as x, y, length and turn. */
const MARKS: Record<GodId, [number, number, number, number][]> = {
  hel: [[0, 1.6, 1.2, 0], [-0.17, 1.3, 0.5, 0.8], [0.17, 1.3, 0.5, -0.8]], skadi: [[0, 1.6, 1, 0], [0, 1.6, 0.9, 1.05], [0, 1.6, 0.9, -1.05]], hecate: [[0, 1.9, 0.6, 0], [-0.2, 1.4, 0.6, -1], [0.2, 1.4, 0.6, 1]], ares: [[0, 1.5, 1.2, 0], [-0.15, 1.95, 0.4, -0.8], [0.15, 1.95, 0.4, 0.8]],
  morrigan: [[-0.18, 1.8, 0.6, 0.9], [0.18, 1.8, 0.6, -0.9], [0, 1.35, 0.7, 0]], cernunnos: [[0, 1.2, 0.6, 0], [-0.22, 1.75, 0.65, 0.5], [0.22, 1.75, 0.65, -0.5], [-0.32, 1.65, 0.3, 1.3], [0.32, 1.65, 0.3, -1.3]], perun: [[0, 1.6, 1.1, 0], [0, 1.6, 0.8, 1.57], [0, 1.6, 0.8, 0.78], [0, 1.6, 0.8, -0.78]], veles: [[0, 1.3, 0.8, 0], [-0.2, 1.85, 0.5, 1.1], [0.2, 1.85, 0.5, -1.1], [0, 1.15, 0.5, 1.57]],
};

/** The Ring of Oaths and the two places that offer a curse. */
export class Sacred {
  readonly group = new THREE.Group(); private stones: { god: GodId; mark: THREE.Mesh; color: THREE.Color; x: number; y: number; z: number }[] = []; private wine: THREE.Mesh; private claws: THREE.Mesh; /** The ring and the two altars. */ private places: THREE.Mesh[] = []; private time = 0;

  constructor() {
    const place = (b: GeoBuilder) => { const m = new THREE.Mesh(b.build(), worldMaterial); m.geometry.computeBoundingSphere(); m.castShadow = m.receiveShadow = true; this.group.add(m); this.places.push(m); };
    let still = new GeoBuilder(); const stone = '#7d7a90', y0 = heightAt(RING.x, RING.z);
    still.cyl(2.3, 2.5, 0.24, '#6d6a80', [RING.x, y0 + 0.05, RING.z], undefined, undefined, 12); still.cyl(0.8, 1.05, 0.8, stone, [RING.x, y0 + 0.5, RING.z], undefined, undefined, 8); still.cyl(1.05, 0.8, 0.22, '#918da6', [RING.x, y0 + 0.98, RING.z], undefined, undefined, 8); still.model('candles', {}, [RING.x, y0 + 1.08, RING.z], [0, 0.4, 0], 1.2);
    OATH_STONES.forEach((o, i) => {
      const y = heightAt(o.x, o.z), lean = ((i * 37) % 7) / 7 - 0.5, h = 2.9 + ((i * 53) % 5) * 0.14;
      still.push(o.x, y, o.z, o.rot, 1, lean * 0.08, lean * 0.1); still.taper(1.2, 0.62, 0.86, 0.42, h, i % 2 ? stone : '#8b8799', [0, h / 2 - 0.15, 0]); still.taper(0.86, 0.42, 0.3, 0.3, 0.4, '#8b8799', [0, h + 0.03, 0]); still.box(1.6, 0.3, 1.1, '#5f5c72', [0, 0.02, 0], [0, lean, 0]); still.ball(0.35, '#55703f', [0.55, 0.1, 0.35], [1.3, 0.5, 1], undefined, 0); still.pop();
      const m = new GeoBuilder(); for (const [x, my, len, turn] of MARKS[o.god]) m.box(0.09, len, 0.05, '#ffffff', [x, my, 0.31 - my * 0.032], [-0.03, 0, turn], { glow: 1.15 }); m.ring(0.62, 0.03, '#ffffff', [0, 0.03, 1.5], [Math.PI / 2, 0, 0], { glow: 0.8 }, 18);
      const mark = new THREE.Mesh(m.build(), new THREE.MeshBasicMaterial({ color: GODS[o.god].color })); mark.position.set(o.x, y, o.z); mark.rotation.set(lean * 0.08, o.rot, lean * 0.1, 'YXZ'); this.group.add(mark); this.stones.push({ god: o.god, mark, color: new THREE.Color(GODS[o.god].color), x: o.x, y, z: o.z });
    });
    place(still); still = new GeoBuilder(); const { blood, moon } = CURSES, by = heightAt(blood.x, blood.z), my = heightAt(moon.x, moon.z);
    still.model('pillar', { stone: '#5a3a48' }, [blood.x, by - 0.05, blood.z], [0, 0, 0], [0.55, 0.22, 0.55]); still.taper(0.9, 0.9, 0.7, 0.7, 0.85, '#4d3542', [blood.x, by + 0.42, blood.z]); still.cyl(0.05, 0.16, 0.3, '#d9a94a', [blood.x, by + 0.98, blood.z]); still.cyl(0.27, 0.1, 0.3, '#d9a94a', [blood.x, by + 1.25, blood.z], undefined, undefined, 10); for (let i = 0; i < 4; i++) still.ball(0.045, '#ff4a5a', [blood.x + Math.sin(i * 1.57) * 0.24, by + 1.28, blood.z + Math.cos(i * 1.57) * 0.24], [1, 1, 1], { glow: 0.8 }, 0);
    place(still); still = new GeoBuilder(); still.push(moon.x, my, moon.z, 0.7, 1, 0.06, -0.08); still.taper(1.25, 0.8, 0.7, 0.5, 2.5, '#aab4d0', [0, 1.1, 0]); still.taper(0.7, 0.5, 0.2, 0.2, 0.4, '#c3cce6', [0, 2.5, 0]); still.pop(); for (let i = 0; i < 6; i++) { const a = i * 1.1; still.ball(0.28, '#6f7a99', [moon.x + Math.sin(a) * 1.4, my + 0.05, moon.z + Math.cos(a) * 1.4], [1.2, 0.7, 1], undefined, 0); }
    place(still);
    this.wine = new THREE.Mesh(new THREE.CircleGeometry(0.24, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff2a3f' })); this.wine.position.set(blood.x, by + 1.385, blood.z);
    const c = new GeoBuilder(); for (let i = 0; i < 4; i++) c.box(0.06, 1.1 - Math.abs(i - 1.5) * 0.16, 0.06, '#ffffff', [-0.24 + i * 0.16, 1.45 - i * 0.05, 0.37], [-0.1, 0, 0.22], { glow: 1 }); this.claws = new THREE.Mesh(c.build(), new THREE.MeshBasicMaterial({ color: '#a9c8ff' })); this.claws.position.set(moon.x, my, moon.z); this.claws.rotation.set(0.06, 0.7, -0.08, 'YXZ'); this.group.add(this.wine, this.claws);
  }

  update(dt: number, focus: THREE.Vector3, self: SelfState | null, night: boolean, far: number, fx: Particles) {
    this.time += dt; for (const m of this.places) m.visible = gap(m, focus) < far; const path = self?.save.path, near = dist2(focus.x, focus.z, RING.x, RING.z);
    for (const s of this.stones) s.mark.visible = near < Math.min(far, 120); if (near < 95) for (const s of this.stones) { const sworn = !!path?.oaths.includes(s.god), beat = sworn ? 1.15 + Math.sin(this.time * 2) * 0.25 : 0.42; (s.mark.material as THREE.MeshBasicMaterial).color.copy(s.color).multiplyScalar(beat); if (sworn && near < 50 && Math.random() < dt * 10) fx.emit(s.x + (Math.random() - 0.5) * 1.2, s.y + Math.random() * 2, s.z + (Math.random() - 0.5) * 1.2, 0, 0.9, 0, s.color.r, s.color.g, s.color.b, 0.28, 1.4); }
    const { blood, moon } = CURSES; (this.wine.material as THREE.MeshBasicMaterial).color.set('#ff2a3f').multiplyScalar(0.75 + Math.sin(this.time * 2.4) * 0.25); (this.claws.material as THREE.MeshBasicMaterial).color.set('#a9c8ff').multiplyScalar(night ? 1.2 : 0.55);
    if (dist2(focus.x, focus.z, blood.x, blood.z) < 30 && Math.random() < dt * 9) fx.emit(blood.x + (Math.random() - 0.5) * 0.4, this.wine.position.y, blood.z + (Math.random() - 0.5) * 0.4, 0, 0.6, 0, 0.9, 0.08, 0.14, 0.3, 1.3);
    if (dist2(focus.x, focus.z, moon.x, moon.z) < 45 && Math.random() < dt * (night ? 14 : 5)) fx.emit(moon.x + (Math.random() - 0.5) * 2.4, this.claws.position.y + Math.random() * 2, moon.z + (Math.random() - 0.5) * 2.4, 0, 0.5, 0, 0.5, 0.66, 1, 0.28, 1.6);
  }
}
