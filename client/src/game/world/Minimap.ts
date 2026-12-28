import { heightAt, PLACES, WATER_LEVEL, WORLD_HALF, worldLayout } from '@echoes/shared';

/** Bakes the painted ground, trees and buildings into one canvas, north up. */
export function paintMinimap(ground: { data: Uint8Array; size: number }): HTMLCanvasElement {
  const N = 1024, src = document.createElement('canvas'); src.width = src.height = ground.size; const sc = src.getContext('2d')!, img = sc.createImageData(ground.size, ground.size); img.data.set(ground.data); sc.putImageData(img, 0, 0);
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d')!, k = N / (WORLD_HALF * 2), at = (v: number) => (v + WORLD_HALF) * k; g.drawImage(src, 0, 0, N, N); g.fillStyle = 'rgba(28,16,40,.22)'; g.fillRect(0, 0, N, N);
  g.fillStyle = '#2f7f94'; g.beginPath(); g.arc(at(PLACES.lake.x), at(PLACES.lake.z), 30 * k, 0, 7); g.fill(); g.fillStyle = '#b9a473'; g.beginPath(); g.arc(at(102), at(94), 4.5 * k, 0, 7); g.fill();
  // Black water of the mire and the pool under the falls, wherever the ground lies lower
  for (const [p, r, c0] of [[PLACES.mire, 43, '#39462f'], [PLACES.falls, 12, '#2f7f94']] as const) for (let z = p.z - r; z < p.z + r; z++) for (let x = p.x - r; x < p.x + r; x++) if (Math.hypot(x - p.x, z - p.z) < r && heightAt(x, z) < WATER_LEVEL - 0.05) { g.fillStyle = c0; g.fillRect(at(x) - 0.5, at(z) - 0.5, k + 1, k + 1); }
  for (const t of worldLayout().trees) { g.fillStyle = { pine: '#1f4d42', oak: '#3a5f2c', dead: '#4b4150', birch: '#a5782c' }[t.kind]; g.beginPath(); g.arc(at(t.x), at(t.z), 1.9 * t.s * k, 0, 7); g.fill(); }
  for (const s of worldLayout().structures) { if (['lamp', 'grave', 'crates', 'cart', 'campfire', 'fence', 'crops', 'scarecrow', 'hay', 'mourner', 'menhir', 'crystal', 'log', 'stump', 'cairn', 'oldwall', 'signpost', 'waystone', 'boat'].includes(s.kind)) continue; g.save(); g.translate(at(s.x), at(s.z)); g.rotate(-s.rot); const w = s.w * k, d = s.d * k; if (s.kind === 'heartwood' || s.kind === 'meteor') { g.fillStyle = s.kind === 'meteor' ? '#a37cff' : '#e0a040'; g.beginPath(); g.arc(0, 0, (s.kind === 'meteor' ? 3.4 : 8) * k, 0, 7); g.fill(); g.restore(); continue; } if (s.kind === 'plank' || s.kind === 'rib') { g.fillStyle = s.kind === 'rib' ? '#d9d0ba' : '#7a5a42'; g.fillRect(-w / 2, -d / 2, w, d); g.restore(); continue; } g.fillStyle = '#1c1420'; g.fillRect(-w / 2 - 1.5, -d / 2 - 1.5, w + 3, d + 3); g.fillStyle = s.kind === 'wall' || s.kind === 'palisade' ? '#8a8093' : s.kind === 'tent' ? '#9a5a42' : '#c9b48c'; g.fillRect(-w / 2, -d / 2, w, d); g.restore(); }
  return c;
}
