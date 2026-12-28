import * as THREE from 'three';
import { ALTAR, CRYPT_FLOOR, CRYPT_PILLARS, CRYPT_ROOMS, CRYPT_TOMBS, cryptWalls, heightAt, makeRng } from '@echoes/shared';
import { GeoBuilder } from '../render/GeoBuilder';
import { worldMaterial } from '../render/materials';
import { still, tiled } from '../render/scenery';
import { lightSources } from './Buildings';

const BRICK = ['#54546e', '#5d5b77', '#4b4c63', '#666180', '#50556a'], TEAL = '#4dffd2';

/** Dungeon interior: brick walls, tiled floors, rib arches, tombs and the Guardian's sanctum. */
export function buildCrypt(): { group: THREE.Group; shape: THREE.BufferGeometry } {
  const b = new GeoBuilder(), rng = makeRng(13), F = CRYPT_FLOOR, pick = () => BRICK[Math.floor(rng() * BRICK.length)];
  b.sharp = true;
  // Brick faces, with running bond
  for (const w of cryptWalls()) {
    b.box(w.hx * 2 - 0.06, w.y1 - w.y0, w.hz * 2 - 0.06, '#2b2a3b', [w.x, (w.y0 + w.y1) / 2, w.z], undefined, { shade: 0.8 });
    const alongX = w.hx > w.hz, L = (alongX ? w.hx : w.hz) * 2, bh = 0.95, bw = 1.7;
    for (let r = 0, y = Math.max(w.y0, F); y < w.y1 - 0.05; r++, y += bh) {
      const h = Math.min(bh, w.y1 - y);
      for (let u = r % 2 ? -bw / 2 : 0; u < L; u += bw) {
        const a = Math.max(0, u), z = Math.min(L, u + bw), len = z - a - 0.07; if (len < 0.1) continue;
        const c = (a + z) / 2 - L / 2, out = 0.03 + rng() * 0.05, fade = 1 - Math.min(0.5, Math.max(0, (y - F - 4) * 0.07)), col = new THREE.Color(pick()).multiplyScalar(fade);
        const t = (alongX ? w.hz : w.hx) * 2 + out * 2;
        b.box(alongX ? len : t, h - 0.07, alongX ? t : len, col.getHex(), [alongX ? w.x + c : w.x, y + h / 2, alongX ? w.z : w.z + c], undefined, { shade: 0.8, jitter: 0.03 });
      }
    }
  }
  // Floors
  for (const [name, r] of Object.entries(CRYPT_ROOMS)) {
    const s = name === 'stairs' ? 0.5 : 2, dx = name === 'stairs' ? 6 : s;
    for (let x = r.x0; x < r.x1 - 0.01; x += dx) for (let z = r.z0; z < r.z1 - 0.01; z += s) {
      const cx = x + dx / 2, cz = z + s / 2, y = heightAt(cx, cz);
      b.box(dx - 0.05, 0.3, s - 0.05, pick(), [cx, y - 0.11 + rng() * 0.015, cz], undefined, { shade: 1, jitter: 0.05 });
    }
    b.box(r.x1 - r.x0 + 2, 0.4, r.z1 - r.z0 + 0.5, '#23222f', [(r.x0 + r.x1) / 2, r.ceil + 0.2, (r.z0 + r.z1) / 2]);
  }
  const arch = (z: number, half: number, base: number, top: number) => { const at = (i: number) => { const a = (i / 10) * Math.PI; return [Math.cos(a) * half, base + Math.sin(a) * (top - base)]; };
    // Each block spans the chord between two points, so the ring closes at any width.
    for (let i = 0; i < 10; i++) { const [x0, y0] = at(i), [x1, y1] = at(i + 1), dx = x1 - x0, dy = y1 - y0; b.box(0.75, Math.hypot(dx, dy) * 1.05, 0.7, i % 2 ? '#6e6a88' : '#5b5873', [(x0 + x1) / 2, (y0 + y1) / 2, z], [0, 0, Math.atan2(-dx, dy)]); }
    for (const x of [-half, half]) b.box(0.75, base - F, 0.7, '#5b5873', [x, (F + base) / 2, z]); };
  for (const z of [-128, -135, -142]) arch(z, 11.6, 1.6, 5.7);
  for (const z of [-158, -165, -173, -180]) arch(z, 15.6, 3.5, 9.6);
  for (const p of CRYPT_PILLARS) {
    const top = p.z < -150 ? 10 : 6, h = top - F; b.model('pillar', { stone: '#7a7692' }, [p.x, F, p.z], [0, 0, 0], [p.r * 1.9, h / 4.4, p.r * 1.9]); b.ring(p.r * 0.92, 0.07, TEAL, [p.x, F + 2.3, p.z], [Math.PI / 2, 0, 0], { glow: 1.1 }, 8);
  }
  for (const [i, t] of CRYPT_TOMBS.entries()) b.model('coffin', { wood: '#6b5a66', timber: '#6b5a66', stone: '#8c88a5' }, [t.x, F, t.z], [0, i % 2 ? 0.12 : 0, 0], 0.95);
  for (const z of [-133, -139]) for (const x of [-1, 1]) b.model('banner', { cloth: '#6a1f3c' }, [x * 11.75, 1.4, z], [0, -x * Math.PI / 2, 0], 1.2);
  for (const z of [-165, -173]) for (const x of [-1, 1]) b.model('banner', { cloth: '#3b2a5c' }, [x * 15.75, 2.6, z], [0, -x * Math.PI / 2, 0], 1.8);
  const torch = (x: number, y: number, z: number, nx: number, nz: number, warm = false) => { b.box(0.12, 0.5, 0.12, '#33303c', [x + nx * 0.2, y - 0.25, z + nz * 0.2], [nz * 0.4, 0, -nx * 0.4]); b.cone(0.2, 0.55, warm ? '#ff9a3a' : TEAL, [x + nx * 0.36, y + 0.28, z + nz * 0.36], undefined, { glow: 1.9 }, 5); lightSources.push({ x: x + nx * 0.7, y: y + 0.4, z: z + nz * 0.7, color: warm ? 0xff9a4a : 0x46ffd4, power: warm ? 34 : 24, kind: warm ? 'forge' : 'soul', indoor: true }); };
  torch(-3, 4.6, -112, 1, 0, true); torch(3, 1.8, -119, -1, 0, true);
  for (const z of [-131.5, -138.5]) { torch(-12, 0.4, z, 1, 0, true); torch(12, 0.4, z, -1, 0); }
  torch(-3, 0, -150, 1, 0, true);
  for (const z of [-161, -169, -177]) { torch(-16, 1.4, z, 1, 0, z !== -169); torch(16, 1.4, z, -1, 0, z !== -169); }
  // Bones and candles
  for (let i = 0; i < 46; i++) { const hall = i < 22, r = hall ? CRYPT_ROOMS.hall : CRYPT_ROOMS.sanctum, side = rng() < 0.5 ? -1 : 1, x = side * (r.x1 - 0.8 - rng() * 2.4), z = r.z0 + 1.6 + rng() * (r.z1 - r.z0 - 3.2), k = rng(); const h = 0.35 + rng() * 0.25; if (k < 0.3) b.model('skull', {}, [x, F, z], [0, rng() * 6, 0], 0.45); else if (k < 0.4) b.model('ribcage', {}, [x, F, z], [1.2, rng() * 6, 0], 0.7); else if (k < 0.7) b.model('bone', {}, [x, F + 0.03, z], [0, rng() * 6, 0], 0.8); else { b.model('candles', {}, [x, F, z], [0, rng() * 6, 0], h / 0.79); b.cone(0.05, 0.16, '#ffd070', [x, F + h + 0.1, z], undefined, { glow: 1.8 }, 4); } }
  // Sanctum: summoning circle, dais, throne wall
  const mid = -169; for (const [r, t] of [[8.5, 0.09], [8, 0.05], [4.4, 0.07]]) b.ring(r, t, TEAL, [0, F + 0.06, mid], [Math.PI / 2, 0, 0], { glow: 0.9 }, 40);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.box(0.16, 0.05, 1.1, TEAL, [Math.sin(a) * 6.3, F + 0.07, mid + Math.cos(a) * 6.3], [0, a + (i % 2) * 0.5, 0], { glow: 0.9 }); }
  b.box(9, 0.25, 4.4, '#5b5873', [0, F + 0.08, -181.6]); b.box(3.2, 1.1, 1.6, '#77728f', [ALTAR.x, F + 0.65, ALTAR.z]); b.box(3.6, 0.2, 1.9, '#4d4a63', [ALTAR.x, F + 1.2, ALTAR.z]); for (let i = 0; i < 4; i++) b.box(0.18, 0.5, 0.06, TEAL, [-1.05 + i * 0.7, F + 0.65, ALTAR.z + 0.83], [0, 0, (i % 2) * 0.6 - 0.3], { glow: 1.3 });
  for (const x of [-1, 1]) for (let i = 0; i < 5; i++) b.cyl(0.32 - i * 0.05, 0.46 - i * 0.05, 1.7, '#7a7692', [x * (2.4 + i * 0.62), F + 1.4 + i * 1.4, -183.3], [0, 0, -x * (0.55 - i * 0.24)], undefined, 6);
  b.ball(1.3, '#7a7692', [0, 4.6, -183.6], [1, 1.25, 0.5]); for (const x of [-1, 1]) b.ball(0.2, TEAL, [x * 0.45, 4.8, -182.95], [1.4, 0.7, 0.5], { glow: 2 });
  lightSources.push({ x: 0, y: 1.6, z: -179, color: 0x6fffe0, power: 40, kind: 'soul', indoor: true });
  const shape = b.build(), group = tiled(shape, worldMaterial, 14); for (const o of group.children) o.receiveShadow = true;
  return { group: still(group), shape };
}
