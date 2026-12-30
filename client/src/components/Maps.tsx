import { CHAMPIONS, DELVE_LEVEL, delveRoom, doorColor, doorPlaces, ENEMIES, STAIR, MEMORIES, NPCS, PLACE_BY_ID, PLACE_LIST, QUEST_LIST, questMarkers, THEMES, WAYSTONES, homeOf, HOMES, homePlaces, homeStone, homeX, inHome, LOCALS, FAR, FAR_IDS, FAR_PLACE_LIST, FAR_CHEST_LIST, halfOf, isFar, type FarId, type RaceId, type StoneId, type RunView } from '@echoes/shared';
import { useEffect, useRef, useState } from 'react';
import { audio } from '../game/audio/Audio';
import { npcMarker } from '../game/world/Props';
import { bridge, useGame } from '../stores/game';
import { useSettings } from '../stores/settings';
import { useFrame } from './hooks';
import { hideTip, tip } from './Tooltip';

/** Draws the region around the player. `span` is metres from edge to edge. */
function drawMap(c: HTMLCanvasElement, span: number, follow: boolean) {
  const g = c.getContext('2d')!, N = c.width, { x, z, yaw, cam, enemies, players } = bridge.view, src = bridge.minimap, area = bridge.area, here = (px: number) => inHome(px) === inHome(x) && homeOf(px) === homeOf(x), cx = follow ? x : area.x, cz = follow ? z : 0, k = N / span, at = (px: number, pz: number): [number, number] => [N / 2 + (px - cx) * k, N / 2 + (pz - cz) * k], self = useGame.getState().self;
  g.fillStyle = '#17121f'; g.fillRect(0, 0, N, N); if (src) { const s = src.width / (area.half * 2); g.drawImage(src, (cx - area.x - span / 2 + area.half) * s, (cz - span / 2 + area.half) * s, span * s, span * s, 0, 0, N, N); }
  if (follow && self?.run) return drawRoom(g, N, k, self.run);
  const targets = self ? QUEST_LIST.flatMap((q) => { const st = self.save.quests[q.id]; return st ? questMarkers(q, st, self.save).filter((m) => here(m.x)) : []; }) : [];
  for (const m of targets) if (m.r) { const [mx, my] = at(m.x, m.z); g.beginPath(); g.arc(mx, my, m.r * k, 0, 7); g.fillStyle = 'rgba(255,207,90,.2)'; g.strokeStyle = 'rgba(255,214,110,.9)'; g.lineWidth = N / 160; g.fill(); g.stroke(); }
  const dot = (px: number, pz: number, r: number, col: string) => { const [a, b] = at(px, pz); g.beginPath(); g.arc(a, b, r * (N / 200), 0, 7); g.fillStyle = col; g.fill(); g.strokeStyle = '#120c18'; g.lineWidth = N / 260; g.stroke(); };
  if (follow) for (const e of enemies) if (e.state !== 'dead' && e.type !== 'dummy') dot(e.x, e.z, ENEMIES[e.type].boss ? 5 : e.champion || (e.local && LOCALS[e.local].says) ? 4.4 : 3, e.champion ? CHAMPIONS[e.champion].tint : e.local && LOCALS[e.local].says ? '#ffb04a' : '#ff5442');
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(N / (follow ? 10 : 34))}px "Alegreya Sans", sans-serif`;
  for (const n of NPCS) { if (!here(n.x)) continue; const m = npcMarker(n.id, self), [a, b] = at(n.x, n.z); if (m === 'offer' || m === 'ready') { g.lineWidth = N / 60; g.strokeStyle = '#1a1020'; const t = m === 'offer' ? '!' : '?'; g.strokeText(t, a, b); g.fillStyle = '#ffd04a'; g.fillText(t, a, b); } else dot(n.x, n.z, 2.4, '#9be07a'); }
  if (follow && self) for (const w of homeOf(x) ? [homeStone(homeOf(x)!)] : WAYSTONES.filter((v) => self.save.stones.includes(v.id))) { const [a, b] = at(w.x, w.z), q = N / 34; g.beginPath(); g.moveTo(a, b - q * 1.4); g.lineTo(a + q, b); g.lineTo(a, b + q * 1.4); g.lineTo(a - q, b); g.closePath(); g.fillStyle = '#7fe4ff'; g.strokeStyle = '#120c18'; g.lineWidth = N / 160; g.fill(); g.stroke(); }
  if (self && !inHome(x) && self.save.level >= DELVE_LEVEL) { const [a, b] = at(STAIR.x, STAIR.z), q = N / (follow ? 26 : 70); g.beginPath(); g.rect(a - q, b - q, q * 2, q * 2); g.fillStyle = '#b48cff'; g.strokeStyle = '#120c18'; g.lineWidth = N / 160; g.fill(); g.stroke(); g.fillStyle = '#1a1020'; g.fillRect(a - q * 0.45, b - q * 0.35, q * 0.9, q * 1.35); }
  for (const p of players) if (Math.hypot(p.x - x, p.z - z) > 0.8) dot(p.x, p.z, 3.4, '#5ac8ff');
  // Arrows on the rim point to quest places outside the small map
  if (follow) for (const m of targets) { const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz); if (d * k < N * 0.47 + m.r * k * 0.5) continue; const s = N * 0.055; g.save(); g.translate(N / 2 + (dx / d) * N * 0.43, N / 2 + (dz / d) * N * 0.43); g.rotate(Math.atan2(dz, dx)); g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * 0.8, -s * 0.9); g.lineTo(-s * 0.3, 0); g.lineTo(-s * 0.8, s * 0.9); g.closePath(); g.fillStyle = '#ffd04a'; g.strokeStyle = '#1a1020'; g.lineWidth = N / 70; g.stroke(); g.fill(); g.restore(); }
  arrow(g, N, at(x, z), yaw, cam, follow);
}
/** The player, and where the camera looks. */
function arrow(g: CanvasRenderingContext2D, N: number, [a, b]: [number, number], yaw: number, cam: number, follow: boolean) {
  const r = N / (follow ? 19 : 60); if (follow) { g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.moveTo(a, b); g.arc(a, b, N * 0.32, Math.PI / 2 - cam - 0.5, Math.PI / 2 - cam + 0.5); g.fill(); }
  g.save(); g.translate(a, b); g.rotate(Math.PI - yaw); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.72, r * 0.8); g.lineTo(0, r * 0.38); g.lineTo(-r * 0.72, r * 0.8); g.closePath(); g.fillStyle = '#fff6da'; g.strokeStyle = '#1a1020'; g.lineWidth = N / 110; g.stroke(); g.fill(); g.restore();
}
/** The room of the Deep: its floor, what stands in the way, and the doors in the colour of what waits behind them. */
function drawRoom(g: CanvasRenderingContext2D, N: number, scale: number, run: RunView) {
  const { x, z, yaw, cam, enemies } = bridge.view, room = delveRoom(run.seed, run.n, run.kind, run.slot), t = THEMES[run.theme], k = scale * 2.1, at = (px: number, pz: number): [number, number] => [N / 2 + (px - x) * k, N / 2 + (pz - z) * k], rect = (px: number, pz: number, hx: number, hz: number) => { const [a, b] = at(px - hx, pz - hz); g.fillRect(a, b, hx * 2 * k + 0.5, hz * 2 * k + 0.5); };
  const dot = (px: number, pz: number, r: number, col: string) => { const [a, b] = at(px, pz); g.beginPath(); g.arc(a, b, r * (N / 200), 0, 7); g.fillStyle = col; g.fill(); g.strokeStyle = '#120c18'; g.lineWidth = N / 260; g.stroke(); };
  g.fillStyle = '#0d0a12'; g.fillRect(0, 0, N, N); g.fillStyle = t.brick[0]; for (const w of room.walls) rect(w.x, w.z, w.hx, w.hz); g.fillStyle = t.floor[1]; for (const f of room.floors) rect(f.x, f.z, 2, 2);
  g.fillStyle = t.dark; for (const b of room.blocks) rect(b.x, b.z, b.hx, b.hz); for (const p of room.pillars) rect(p.x, p.z, p.r * 0.8, p.r * 0.8); for (const o of room.tombs) { const side = Math.abs(Math.sin(o.rot)) > 0.5; rect(o.x, o.z, side ? 1.5 : 0.9, side ? 0.9 : 1.5); }
  doorPlaces(room, run.doors.length).forEach((d, i) => { if (run.doors[i]) dot(d.x, d.z, 7, doorColor(run.doors[i])); }); if (run.altar) dot(room.heart.x, room.heart.z, 5, run.altar === 'fire' ? '#ffb27a' : run.offer?.of === 'bargain' ? '#ff6fd0' : '#ffe38a');
  for (const e of enemies) if (e.state !== 'dead') dot(e.x, e.z, ENEMIES[e.type].boss ? 7 : e.marked || e.prime ? 5.5 : 4, e.marked ? '#ffe38a' : e.type === 'singer' ? '#8fd0ff' : '#ff5442'); arrow(g, N, at(x, z), yaw, cam, true);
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
/** Names that are not places to find. */
const REGIONS: [string, number, number][] = [['Gloamwood', 58, 14], ['Crypt of the Forgotten', 0, -150]];
const SPAN = 372, spot = (x: number, z: number) => ({ left: `${50 + (x / SPAN) * 100}%`, top: `${50 + (z / SPAN) * 100}%` });
/** The map of a homeland. Its waystone knows the way to every stone the player has woken. */
function HomeMap({ race }: { race: RaceId }) {
  const ref = useRef<HTMLCanvasElement>(null), save = useGame((s) => s.self?.save), here = useGame((s) => s.atStone), HALF = 176, h = HOMES[race], s = homeStone(race), at = (x: number, z: number) => ({ left: `${50 + ((x - homeX(race)) / HALF) * 100}%`, top: `${50 + (z / HALF) * 100}%` });
  useEffect(() => { const d = () => ref.current && drawMap(ref.current, HALF, false); d(); const t = setInterval(d, 200); return () => clearInterval(t); }, []);
  if (!save) return null; const travel = here === 'home';
  return <div className="map-layout"><div className="world-map"><canvas ref={ref} width={900} height={900} />
    {homePlaces(race).map((p) => <span key={p.name} style={at(p.x, p.z - 9)}>{p.name}</span>)}<button className="waystone" disabled style={at(s.x, s.z)} aria-label="Waystone" />
  </div><aside className="found"><h3>{h.land}</h3><p className="sub">{h.line}</p>
    <p className={travel ? 'lead' : 'sub'}>{travel ? 'The stone is listening. Where to?' : 'Stand at the waystone by the south road to leave for Eldoria. You can always come back.'}</p>
    <div className="stones">{WAYSTONES.filter((w) => save.stones.includes(w.id)).map((w) => <button key={w.id} className="btn gold" disabled={!travel} onClick={() => goTo(w.id)}>{PLACE_BY_ID[w.id].name}</button>)}</div>
    {save.level >= FAR.reach.level ? <FarRoads level={save.level} open={travel} /> : null}
  </aside></div>;
}
/** The roads that lead out of Eldoria. A stone only carries whoever is strong enough. */
function FarRoads({ level, open, here }: { level: number; open: boolean; here?: FarId }) {
  return <><h4>Beyond Eldoria</h4><div className="stones">{FAR_IDS.filter((id) => id !== here).map((id) => { const l = FAR[id], ready = level >= l.level; return <button key={id} className="btn gold" disabled={!open || !ready} onClick={() => goTo(id)} {...tip(<><h4>{l.land}</h4><p>{l.line}</p><p className="note">{ready ? `Enemies of level ${l.foesFrom} to ${l.lord.level}.` : `The stone carries nobody there below level ${l.level}.`}</p></>)}>{l.land.replace('The ', '')}{ready ? '' : ` (level ${l.level})`}</button>; })}</div></>;
}
/** The map of a far land. Its places have to be found, like those of Eldoria. */
function FarMap({ id }: { id: FarId }) {
  const ref = useRef<HTMLCanvasElement>(null), save = useGame((s) => s.self?.save), here = useGame((s) => s.atStone), span = halfOf(id) * 1.84, l = FAR[id], s = homeStone(id), at = (x: number, z: number) => ({ left: `${50 + ((x - homeX(id)) / span) * 100}%`, top: `${50 + (z / span) * 100}%` });
  useEffect(() => { const d = () => ref.current && drawMap(ref.current, span, false); d(); const t = setInterval(d, 200); return () => clearInterval(t); }, [span]);
  if (!save) return null; const travel = here === id, places = FAR_PLACE_LIST.filter((p) => homeOf(p.x) === id), memories = MEMORIES.filter((m) => homeOf(m.x) === id), chests = FAR_CHEST_LIST.filter((c) => homeOf(c.x) === id);
  return <div className="map-layout"><div className="world-map"><canvas ref={ref} width={900} height={900} />
    {places.map((p) => { const known = save.places.includes(p.id); return <span key={p.id} className={known ? '' : 'unknown'} style={at(p.x, p.z - (known ? 11 : 0))}>{known ? p.name : '?'}</span>; })}<button className="waystone" disabled style={at(s.x, s.z)} aria-label="Waystone" />
  </div><aside className="found"><h3>{l.land}</h3><p className="sub">{l.line}</p>
    <p className={travel ? 'lead' : 'sub'}>{travel ? 'The stone is listening. Where to?' : 'Stand at the waystone in the south to travel. Question marks are places you have not been to.'}</p>
    <dl><dt>Places</dt><dd>{places.filter((p) => save.places.includes(p.id)).length} of {places.length}</dd><dt>Memories</dt><dd>{memories.filter((m) => save.memories.includes(m.id)).length} of {memories.length}</dd><dt>Chests</dt><dd>{chests.filter((c) => save.chests[c.id]).length} of {chests.length}</dd></dl>
    <div className="stones">{WAYSTONES.filter((w) => save.stones.includes(w.id)).map((w) => <button key={w.id} className="btn gold" disabled={!travel} onClick={() => goTo(w.id)}>{PLACE_BY_ID[w.id].name}</button>)}<button className="btn gold" disabled={!travel} onClick={() => goTo('home')}>Home, to {HOMES[save.race].village}</button></div>
    <FarRoads level={save.level} open={travel} here={id} />
  </aside></div>;
}
const goTo = (id: StoneId) => { audio.stone(); hideTip(); bridge.send({ c: 'travel', to: id }); useGame.getState().toggle('map', false); };
/** The region map. Places nobody has been to are question marks, and at a waystone the others can be clicked. */
export function WorldMap() { const home = useGame((s) => s.home); return home ? (isFar(home) ? <FarMap id={home} /> : <HomeMap race={home} />) : <RegionMap />; }
function RegionMap() {
  const ref = useRef<HTMLCanvasElement>(null), save = useGame((s) => s.self?.save), here = useGame((s) => s.atStone), [open, read] = useState<string | null>(null);
  useEffect(() => { const d = () => ref.current && drawMap(ref.current, SPAN, false); d(); const t = setInterval(d, 200); return () => clearInterval(t); }, []);
  if (!save) return null; const travel = !!here && here !== 'home' && !isFar(here) && save.stones.includes(here), memory = MEMORIES.find((m) => m.id === open);
  const go = goTo;
  return <div className="map-layout"><div className="world-map"><canvas ref={ref} width={900} height={900} />
    {REGIONS.map(([t, x, z]) => <span key={t} className="region" style={spot(x, z)}>{t}</span>)}
    {PLACE_LIST.map((p) => { const known = save.places.includes(p.id), at = known ? p.label ?? p : p; return <span key={p.id} className={known ? '' : 'unknown'} style={spot(at.x, at.z)}>{known ? p.name : '?'}</span>; })}
    {WAYSTONES.filter((w) => save.stones.includes(w.id)).map((w) => <button key={w.id} className="waystone" disabled={!travel || w.id === here} style={spot(w.x, w.z)} onClick={() => go(w.id)} aria-label={`Travel to ${PLACE_BY_ID[w.id].name}`} {...tip(<><h4>{PLACE_BY_ID[w.id].name}</h4><p>{w.id === here ? 'You are here.' : travel ? 'Click to travel.' : 'Stand at any waystone you have woken to travel here.'}</p></>)} />)}
  </div><aside className="found">
    <p className={travel ? 'lead' : 'sub'}>{travel ? 'The stone is listening. Choose another one on the map.' : 'Question marks are places you have not been to.'}</p>
    {travel ? <div className="stones"><button className="btn gold" onClick={() => go('home')}>Go home to {HOMES[save.race].village}</button></div> : null}
    <FarRoads level={save.level} open={travel} />
    <dl><dt>Places</dt><dd>{PLACE_LIST.filter((p) => save.places.includes(p.id)).length} of {PLACE_LIST.length}</dd><dt>Waystones</dt><dd>{save.stones.length} of {WAYSTONES.length}</dd><dt>Memories</dt><dd>{save.memories.length} of {MEMORIES.length}</dd></dl>
    <ul>{MEMORIES.filter((m) => save.memories.includes(m.id)).map((m) => <li key={m.id}><button aria-expanded={open === m.id} onClick={() => { audio.ui('click'); read(open === m.id ? null : m.id); }}>{m.title}<small>{PLACE_BY_ID[m.place].name}</small></button>{memory?.id === m.id ? <blockquote>{m.text}</blockquote> : null}</li>)}</ul>
    {save.memories.length ? null : <p className="sub">Pale figures stand where something happened once. Listen to them, and what they remember is kept here.</p>}
  </aside></div>;
}
