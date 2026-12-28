import { CHAMPIONS, ENEMIES, NPCS, QUEST_LIST, questMarkers, RING, WORLD_HALF } from '@echoes/shared';
import { useEffect, useRef } from 'react';
import { npcMarker } from '../game/world/Props';
import { bridge, useGame } from '../stores/game';
import { useSettings } from '../stores/settings';
import { useFrame } from './hooks';
import { tip } from './Tooltip';

/** Draws the region around the player. `span` is metres from edge to edge. */
function drawMap(c: HTMLCanvasElement, span: number, follow: boolean) {
  const g = c.getContext('2d')!, N = c.width, { x, z, yaw, cam, enemies, players } = bridge.view, src = bridge.minimap, cx = follow ? x : 0, cz = follow ? z : 0, k = N / span, at = (px: number, pz: number): [number, number] => [N / 2 + (px - cx) * k, N / 2 + (pz - cz) * k], self = useGame.getState().self;
  g.fillStyle = '#17121f'; g.fillRect(0, 0, N, N); if (src) { const s = src.width / (WORLD_HALF * 2); g.drawImage(src, (cx - span / 2 + WORLD_HALF) * s, (cz - span / 2 + WORLD_HALF) * s, span * s, span * s, 0, 0, N, N); }
  const targets = self ? QUEST_LIST.flatMap((q) => { const st = self.save.quests[q.id]; return st ? questMarkers(q, st, self.save.wards) : []; }) : [];
  for (const m of targets) if (m.r) { const [mx, my] = at(m.x, m.z); g.beginPath(); g.arc(mx, my, m.r * k, 0, 7); g.fillStyle = 'rgba(255,207,90,.2)'; g.strokeStyle = 'rgba(255,214,110,.9)'; g.lineWidth = N / 160; g.fill(); g.stroke(); }
  const dot = (px: number, pz: number, r: number, col: string) => { const [a, b] = at(px, pz); g.beginPath(); g.arc(a, b, r * (N / 200), 0, 7); g.fillStyle = col; g.fill(); g.strokeStyle = '#120c18'; g.lineWidth = N / 260; g.stroke(); };
  if (follow) for (const e of enemies) if (e.state !== 'dead' && e.type !== 'dummy') dot(e.x, e.z, ENEMIES[e.type].boss ? 5 : e.champion ? 4.4 : 3, e.champion ? CHAMPIONS[e.champion].tint : '#ff5442');
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(N / (follow ? 10 : 34))}px "Alegreya Sans", sans-serif`;
  for (const n of NPCS) { const m = npcMarker(n.id, self), [a, b] = at(n.x, n.z); if (m === 'offer' || m === 'ready') { g.lineWidth = N / 60; g.strokeStyle = '#1a1020'; const t = m === 'offer' ? '!' : '?'; g.strokeText(t, a, b); g.fillStyle = '#ffd04a'; g.fillText(t, a, b); } else dot(n.x, n.z, 2.4, '#9be07a'); }
  for (const p of players) if (Math.hypot(p.x - x, p.z - z) > 0.8) dot(p.x, p.z, 3.4, '#5ac8ff');
  // Arrows on the rim point to quest places outside the small map
  if (follow) for (const m of targets) { const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz); if (d * k < N * 0.47 + m.r * k * 0.5) continue; const s = N * 0.055; g.save(); g.translate(N / 2 + (dx / d) * N * 0.43, N / 2 + (dz / d) * N * 0.43); g.rotate(Math.atan2(dz, dx)); g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * 0.8, -s * 0.9); g.lineTo(-s * 0.3, 0); g.lineTo(-s * 0.8, s * 0.9); g.closePath(); g.fillStyle = '#ffd04a'; g.strokeStyle = '#1a1020'; g.lineWidth = N / 70; g.stroke(); g.fill(); g.restore(); }
  const [a, b] = at(x, z), r = N / (follow ? 19 : 60); if (follow) { g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.moveTo(a, b); g.arc(a, b, N * 0.32, Math.PI / 2 - cam - 0.5, Math.PI / 2 - cam + 0.5); g.fill(); }
  g.save(); g.translate(a, b); g.rotate(Math.PI - yaw); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.72, r * 0.8); g.lineTo(0, r * 0.38); g.lineTo(-r * 0.72, r * 0.8); g.closePath(); g.fillStyle = '#fff6da'; g.strokeStyle = '#1a1020'; g.lineWidth = N / 110; g.stroke(); g.fill(); g.restore();
}
/** Kept apart from the map, so that the clock does not redraw it. */
function MapFacts() {
  const zone = useGame((s) => s.zone), clock = useGame((s) => s.clock), online = useGame((s) => (s.mode === 'online' ? s.online : 0)), show = useSettings((s) => s.showFps), rate = useGame((s) => (show ? `${s.fps} fps · ${s.graphics}` : ''));
  return <><span className="clock">{clock}</span><h3>{zone || 'Eldoria'}</h3>{online ? <p>{online} online</p> : null}{show ? <p>{rate}</p> : null}</>;
}
export function MiniMap() {
  const ref = useRef<HTMLCanvasElement>(null), n = useRef(0); useFrame(() => { if (ref.current && n.current++ % 5 === 0) drawMap(ref.current, 110, true); });
  return <div className="minimap"><button className="map-ring" onClick={() => useGame.getState().toggle('map')} aria-label="Open map" {...tip(<><h4>Map</h4><p>Gold marks show quests, red dots show enemies.</p><p className="note">Click or press M to open the region map</p></>)}><canvas ref={ref} width={220} height={220} /><span className="north">N</span></button><MapFacts /></div>;
}
export function WorldMap() { const ref = useRef<HTMLCanvasElement>(null); useEffect(() => { const d = () => ref.current && drawMap(ref.current, 372, false); d(); const t = setInterval(d, 200); return () => clearInterval(t); }, []); const labels: [string, number, number][] = [['Hollowmere', 0, 24], ['Gloamwood', 62, -8], ['Ashfang Camp', -100, -26], ['Field of Quiet Stones', 0, -52], ['Crypt of the Forgotten', 0, -132], ['Ruins of Vael', 105, -84], ['Mirrormere', 95, 122], ['The Grimspine', -120, 150], ['Ring of Oaths', RING.x, RING.z]]; return <div className="world-map"><canvas ref={ref} width={900} height={900} />{labels.map(([t, x, z]) => <span key={t} style={{ left: `${50 + (x / 372) * 100}%`, top: `${50 + (z / 372) * 100}%` }}>{t}</span>)}</div>; }
