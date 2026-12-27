import { PLACES, WORLD_HALF, worldLayout } from '@echoes/shared';

/** Bakes the painted ground, trees and buildings into one canvas, north up. */
export function paintMinimap(ground: { data: Uint8Array; size: number }): HTMLCanvasElement {
  const N = 1024, src = document.createElement('canvas'); src.width = src.height = ground.size; const sc = src.getContext('2d')!, img = sc.createImageData(ground.size, ground.size); img.data.set(ground.data); sc.putImageData(img, 0, 0);
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d')!, k = N / (WORLD_HALF * 2), at = (v: number) => (v + WORLD_HALF) * k; g.drawImage(src, 0, 0, N, N); g.fillStyle = 'rgba(28,16,40,.22)'; g.fillRect(0, 0, N, N);
  g.fillStyle = '#2f7f94'; g.beginPath(); g.arc(at(PLACES.lake.x), at(PLACES.lake.z), 30 * k, 0, 7); g.fill(); g.fillStyle = '#b9a473'; g.beginPath(); g.arc(at(102), at(94), 4.5 * k, 0, 7); g.fill();
  for (const t of worldLayout().trees) { g.fillStyle = { pine: '#1f4d42', oak: '#3a5f2c', dead: '#4b4150', birch: '#a5782c' }[t.kind]; g.beginPath(); g.arc(at(t.x), at(t.z), 1.9 * t.s * k, 0, 7); g.fill(); }
  for (const s of worldLayout().structures) { if (['lamp', 'grave', 'crates', 'cart', 'campfire'].includes(s.kind)) continue; g.save(); g.translate(at(s.x), at(s.z)); g.rotate(-s.rot); const w = s.w * k, d = s.d * k; g.fillStyle = '#1c1420'; g.fillRect(-w / 2 - 1.5, -d / 2 - 1.5, w + 3, d + 3); g.fillStyle = s.kind === 'wall' || s.kind === 'palisade' ? '#8a8093' : s.kind === 'tent' ? '#9a5a42' : '#c9b48c'; g.fillRect(-w / 2, -d / 2, w, d); g.restore(); }
  return c;
}
