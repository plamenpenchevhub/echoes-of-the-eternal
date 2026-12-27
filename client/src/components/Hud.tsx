import { ABILITIES, CHAMPIONS, CLASS_ABILITIES, ENEMIES, enemyName, isAvailable, ITEMS, nextQuest, NPC_BY_ID, NPCS, openTalentTiers, QUEST_LIST, questMarkers, WORLD_HALF, type AbilityId, type PowerId, type SelfState, ECHO_POWER, echoRankOf, FATES, pendingFates, POWER_KEYS, powerSlots, RING, tune } from '@echoes/shared';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { audio } from '../game/audio/Audio';
import { npcMarker } from '../game/world/Props';
import { bridge, useGame, type WindowId } from '../stores/game';
import { useSettings } from '../stores/settings';
import { usePortrait } from './CharacterPreview';
import { AbilityIcon, ItemIcon } from './Icons';
import { pathTodo } from './Path';
import { PowerIcon } from './PathIcons';
import { AbilityTip, ItemTip, PowerTip, tip } from './Tooltip';


const Bar = ({ kind, v, max, label }: { kind: string; v: number; max: number; label?: string }) => <div className={`bar ${kind}`}><i style={{ transform: `scaleX(${max ? Math.max(0, Math.min(1, v / max)) : 0})` }} /><b style={{ transform: `scaleX(${max ? Math.max(0, Math.min(1, v / max)) : 0})` }} /><span>{label ?? `${v} / ${max}`}</span></div>;

/** Runs a callback every frame without re-rendering React. */
function useFrame(fn: () => void) { const f = useRef(fn); f.current = fn; useEffect(() => { let r = 0; const l = () => { f.current(); r = requestAnimationFrame(l); }; r = requestAnimationFrame(l); return () => cancelAnimationFrame(r); }, []); }

const effectText = (e: SelfState['effects'][number], save: SelfState['save']) => (e.id === 'divine_shield' ? `Damage taken reduced by ${Math.round(tune(save, 'divine_shield').power * 100)}%.` : e.id === 'healing_light' || e.id === 'arcane_shield' ? `Absorbs ${e.amount} more damage.` : e.id === 'consecration' ? 'The ground around you burns with holy light.' : ABILITIES[e.id].description);
function PlayerFrame() {
  const me = useGame((s) => s.me), fighting = useGame((s) => s.self?.inCombat), effects = useGame((s) => s.self?.effects), boons = useGame((s) => s.self?.boons), save = useGame((s) => s.self?.save), src = usePortrait(me); if (!me || !save) return null;
  return <div className={`unit player ${fighting ? 'fighting' : ''}`} onClick={() => useGame.getState().toggle('character')}><div className="portrait">{src ? <img src={src} alt="" /> : null}<em>{me.level}</em></div><div className="unit-body"><h3>{me.name}</h3><Bar kind={`hp ${me.hp / me.maxHp < 0.3 ? 'low' : ''}`} v={me.hp} max={me.maxHp} /><Bar kind="mp" v={me.mp} max={me.maxMp} /><div className="buffs">{effects?.map((e) => <span key={e.id} className="buff" {...tip(<><h4>{ABILITIES[e.id].name}</h4><p>{effectText(e, save)}</p></>)}><AbilityIcon id={e.id} /></span>)}{boons?.map((b) => <span key={b.id} className="buff boon" style={{ color: b.color }} {...tip(<><h4 style={{ color: b.color }}>{b.name}</h4><p>{b.text}</p></>)}>{b.name[0]}{b.n ? <small>{b.n}</small> : null}</span>)}</div></div></div>;
}
const AILMENTS = { bleed: 'Bleeding', poison: 'Poisoned', burn: 'Burning' } as const;
function TargetFrame() {
  const t = useGame((s) => s.target), lvl = useGame((s) => s.me?.level ?? 1); if (!t) return null; const gap = t.level - lvl, state = [t.state === 'stunned' ? 'Stunned' : t.rooted ? 'Rooted' : t.slowed ? 'Slowed' : '', t.ailment ? AILMENTS[t.ailment] : '', t.hexed ? 'Weakened' : '', t.state === 'return' ? 'Returning home' : t.state === 'windup' ? 'Attacking!' : ''].filter(Boolean).join(' · ');
  return <div className="unit target"><div className="unit-body"><h3><em className={gap > 2 ? 'deadly' : gap > 0 ? 'hard' : 'even'}>{t.level}</em> {enemyName(t)}</h3><Bar kind="hp foe" v={t.hp} max={t.maxHp} /><p className="state">{state}</p></div></div>;
}
function BossBar() { const b = useGame((s) => s.boss); if (!b) return null; return <div className={`boss ${b.type}`}><h2>{enemyName(b)}</h2><Bar kind="hp foe" v={b.hp} max={b.maxHp} />{b.enraged ? <p>Enraged</p> : null}</div>; }

function CastBar() {
  const cast = useGame((s) => s.me?.cast), bar = useRef<HTMLElement>(null); useFrame(() => { if (cast && bar.current) bar.current.style.transform = `scaleX(${Math.min(1, Math.max(0, (bridge.now() - cast.t0) / (cast.t1 - cast.t0)))})`; });
  if (!cast) return null; const a = ABILITIES[cast.id]; return <div className="cast bar"><i ref={bar as RefObject<HTMLElement>} /><span>{a.name}</span></div>;
}

function Cooldown({ id }: { id: AbilityId | PowerId | 'potion' }) {
  const cd = useGame((s) => s.self?.cooldowns[id]), shade = useRef<HTMLDivElement>(null), num = useRef<HTMLSpanElement>(null);
  useFrame(() => { if (!shade.current || !num.current) return; const left = cd ? cd.t1 - bridge.now() : 0, f = cd ? Math.max(0, left / (cd.t1 - cd.t0)) : 0; shade.current.style.setProperty('--cd', `${f * 360}deg`); shade.current.hidden = f <= 0; const s = left > 0.05 && cd!.t1 - cd!.t0 > 1.6 ? (left < 3 ? left.toFixed(1) : String(Math.ceil(left))) : ''; if (num.current.textContent !== s) num.current.textContent = s; });
  return <><div className="cd" ref={shade} hidden /><span className="cd-num" ref={num} /></>;
}
function ActionBar() {
  const self = useGame((s) => s.self), mp = useGame((s) => s.me?.mp ?? 0), toggle = useGame((s) => s.toggle); if (!self) return null; const { save } = self, count = (k: 'heal' | 'mana') => save.bag.reduce((n, s) => n + (s && ITEMS[s.id][k] ? s.qty : 0), 0), abilities = CLASS_ABILITIES[save.cls].map((a) => tune(save, a.id)), powers = powerSlots(save), free = self.boons.some((b) => b.id === 'road'), beast = self.boons.some((b) => b.id === 'beast'), todo = Object.values(pathTodo(save)).some(Boolean);
  const wins: [WindowId, string, string][] = [['character', 'C', 'Character'], ['path', 'P', 'Path'], ['inventory', 'I', 'Bag'], ['journal', 'J', 'Journal'], ['map', 'M', 'Map'], ['settings', 'Esc', 'Menu']];
  return <div className="action-wrap"><CastBar /><div className="actions"><div className="slots">
    {abilities.map((a) => { const locked = save.level < a.unlock; return <button key={a.id} className={`slot ability ${locked || beast ? 'locked' : mp < a.mana && !free ? 'nomana' : ''} ${a.slot === 1 && self.autoAttack ? 'auto' : ''}`} onClick={() => bridge.useAbility(a.slot)} aria-label={a.name} {...tip(<AbilityTip id={a.id} self={self} />)}><AbilityIcon id={a.id} />{locked ? <span className="lock">Lv {a.unlock}</span> : <Cooldown id={a.id} />}<kbd>{a.slot}</kbd>{!locked && a.mana ? <small>{free ? 0 : a.mana}</small> : null}</button>; })}
    {powers.some(Boolean) ? <span className="gap" /> : null}{powers.map((p, i) => { if (!p) return null; const e = i < 2 ? save.path.powers[i] : null; return <button key={p.id} className={`slot ability power ${mp < p.mana ? 'nomana' : ''} ${i === 3 && beast ? 'auto' : ''}`} onClick={() => bridge.usePower(i)} aria-label={p.name} {...tip(<PowerTip id={p.id} self={self} k={e ? ECHO_POWER[echoRankOf(save, e)] : 1} />)}><PowerIcon id={p.id} /><Cooldown id={p.id} /><kbd>{POWER_KEYS[i]}</kbd>{p.mana ? <small>{p.mana}</small> : null}</button>; })}
    <span className="gap" />{(['heal', 'mana'] as const).map((k, i) => <button key={k} className={`slot ${count(k) ? '' : 'locked'}`} onClick={() => bridge.usePotion(k)} aria-label={k === 'heal' ? 'Health Potion' : 'Mana Potion'} {...tip(<ItemTip id={k === 'heal' ? 'health_potion' : 'mana_potion'} />)}><ItemIcon id={k === 'heal' ? 'health_potion' : 'mana_potion'} /><Cooldown id="potion" /><kbd>{6 + i}</kbd><small>{count(k)}</small></button>)}</div></div>
    <div className="xp" {...tip(<><h4>Experience</h4><p>{self.xpNext ? `${save.xp} of ${self.xpNext} to level ${save.level + 1}` : 'You have reached the level cap.'}</p></>)}><i style={{ transform: `scaleX(${self.xpNext ? save.xp / self.xpNext : 1})` }} /></div>
    <nav className="menu">{wins.map(([w, k, n]) => <button key={w} onClick={() => { audio.ui('open'); toggle(w); }} className={w === 'character' && (save.skillPoints || openTalentTiers(save.level, save.talents).length) || w === 'path' && todo ? 'has-points' : ''}>{n} <kbd>{k}</kbd></button>)}</nav></div>;
}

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
function MiniMap() {
  const ref = useRef<HTMLCanvasElement>(null), zone = useGame((s) => s.zone), clock = useGame((s) => s.clock), online = useGame((s) => s.online), mode = useGame((s) => s.mode), fps = useGame((s) => s.fps), graphics = useGame((s) => s.graphics), show = useSettings((s) => s.showFps), n = useRef(0); useFrame(() => { if (ref.current && n.current++ % 5 === 0) drawMap(ref.current, 110, true); });
  return <div className="minimap"><h3>{zone || 'Eldoria'}</h3><button className="map-ring" onClick={() => useGame.getState().toggle('map')} aria-label="Open map"><canvas ref={ref} width={220} height={220} /><span className="north">N</span></button><p>{clock}{mode === 'online' ? ` · ${online} online` : ''}{show ? <><br />{fps} fps · {graphics}</> : ''}</p></div>;
}
export function WorldMap() { const ref = useRef<HTMLCanvasElement>(null); useEffect(() => { const d = () => ref.current && drawMap(ref.current, 372, false); d(); const t = setInterval(d, 200); return () => clearInterval(t); }, []); const labels: [string, number, number][] = [['Hollowmere', 0, 24], ['Gloamwood', 62, -8], ['Ashfang Camp', -100, -26], ['Field of Quiet Stones', 0, -52], ['Crypt of the Forgotten', 0, -132], ['Ruins of Vael', 105, -84], ['Mirrormere', 95, 122], ['The Grimspine', -120, 150], ['Ring of Oaths', RING.x, RING.z]]; return <div className="world-map"><canvas ref={ref} width={900} height={900} />{labels.map(([t, x, z]) => <span key={t} style={{ left: `${50 + (x / 372) * 100}%`, top: `${50 + (z / 372) * 100}%` }}>{t}</span>)}</div>; }

function QuestTracker() {
  const save = useGame((s) => s.self?.save); if (!save) return null; const act = QUEST_LIST.filter((q) => ['active', 'ready'].includes(save.quests[q.id]?.status ?? '')), next = nextQuest(save);
  return <div className="tracker">{act.map((q) => { const st = save.quests[q.id]!; return <section key={q.id} onClick={() => useGame.getState().toggle('journal', true)}><h4>{q.name}</h4>{st.status === 'ready' ? <p className="ready">Return to {NPC_BY_ID[q.turnIn].name}</p> : q.objectives.map((o, i) => <p key={o.label} className={st.progress[i] >= o.count ? 'done' : ''}>{o.label}{o.count > 1 ? <b> {Math.floor(st.progress[i])}/{o.count}</b> : null}</p>)}</section>; })}{!act.length && next ? <section><h4>{next.name}</h4><p className="ready">Speak to {NPC_BY_ID[next.giver].name}</p></section> : null}{!act.length && !next ? <section><h4>The door is shut</h4><p className="ready">{QUEST_LIST.some((q) => q.chapter === 'bounty' && isAvailable(save, q.id)) ? `Ilka at the north gate pays bounties` : 'Eldoria is safe'}</p></section> : null}</div>;
}
function Chat() {
  const lines = useGame((s) => s.chat), list = useRef<HTMLDivElement>(null), [text, set] = useState(''); useEffect(() => { list.current?.scrollTo(0, 1e6); }, [lines]);
  return <div className="chat"><div className="lines" ref={list} role="log">{lines.map((l) => <p key={l.id} className={l.tone}>{l.from ? <b>{l.from}: </b> : null}{l.text}</p>)}</div><form onSubmit={(e) => { e.preventDefault(); if (text.trim()) bridge.send({ c: 'chat', text }); set(''); (document.activeElement as HTMLElement).blur(); }}><input id="chat-input" value={text} maxLength={200} onChange={(e) => set(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { set(''); e.currentTarget.blur(); } }} placeholder="Press Enter to chat" aria-label="Chat message" autoComplete="off" /></form></div>;
}
/** A fallen enemy waits for a decision. */
function Waiting() { const save = useGame((s) => s.self?.save), fighting = useGame((s) => s.self?.inCombat), busy = useGame((s) => !!s.scene || !!s.dialogue || !!s.loot || !!s.windows.path || !!s.me?.dead); if (!save || fighting || busy) return null; const id = pendingFates(save)[0]; return id ? <button className="waiting" onClick={() => useGame.setState({ scene: { kind: 'fate', id } })}>Decide the fate of {FATES[id].name}</button> : null; }
function Notices() { const toasts = useGame((s) => s.toasts), w = useGame((s) => s.warning), hint = useGame((s) => s.hint), busy = useGame((s) => !!s.dialogue || !!s.loot); return <><div className="toasts">{toasts.map((t) => <div key={t.id} className={`toast ${t.tone}`}><h2>{t.title}</h2>{t.sub ? <p>{t.sub}</p> : null}</div>)}</div>{w ? <p key={w.id} className={`warning ${w.good ? 'good' : ''}`} role="alert">{w.text}</p> : null}{hint && !busy ? <button className="hint" onClick={() => bridge.interact()}><kbd>E</kbd> {hint.label}</button> : null}</>; }
/** The usual reason for a very low frame rate, so it is worth a message the player has to close. */
function GraphicsNotice() {
  const software = useGame((s) => s.softwareGraphics), [closed, close] = useState(false); if (!software || closed) return null;
  return <div className="gfx-note" role="alert"><p><b>Your browser is not using your graphics card.</b> That makes the game slow. In Chrome, open Settings, System, turn on graphics acceleration, and relaunch. Other browsers call it hardware acceleration.</p><button className="btn" onClick={() => close(true)}>Got it</button></div>;
}
function SlowNotice() {
  const slow = useGame((s) => s.slowGraphics && !s.graphicsTest), [closed, close] = useState(false); if (!slow || closed) return null;
  return <div className="gfx-note" role="alert"><p><b>The game is still slow on this computer.</b> A 30 second test can show what is slowing it down.</p><button className="btn gold" onClick={() => { close(true); bridge.testGraphics(); }}>Test my graphics</button><button className="btn" onClick={() => close(true)}>Not now</button></div>;
}
/** Progress and result of the graphics test. It stays outside `.hud`, which the test hides. */
export function GraphicsTestPanel() {
  const t = useGame((s) => s.graphicsTest), text = useRef<HTMLTextAreaElement>(null), [copied, setCopied] = useState(false); if (!t) return null;
  if (!t.report) return <div className="gfx-test running" role="status">Testing your graphics, {t.done + 1} of {t.total}. The picture will change and parts will vanish.</div>;
  const copy = async () => { text.current!.select(); let ok = false; try { await navigator.clipboard.writeText(t.report); ok = true; } catch { ok = document.execCommand('copy'); } setCopied(ok); };
  return <div className="gfx-test" role="dialog" aria-label="Graphics test result"><h3>Graphics test result</h3><p>Copy this and paste it into the chat with Claude.</p><textarea ref={text} readOnly value={t.report} onFocus={(e) => e.target.select()} onKeyDown={(e) => e.stopPropagation()} /><div className="row-btns"><button className="btn gold" onClick={() => void copy()}>{copied ? 'Copied' : 'Copy result'}</button><button className="btn" onClick={() => { setCopied(false); useGame.setState({ graphicsTest: null }); }}>Close</button></div></div>;
}
function Death() { const dead = useGame((s) => s.me?.dead); return dead ? <div className="death"><h1>You have fallen</h1><p>The shrine still remembers your name.</p><button className="btn big" autoFocus onClick={() => bridge.send({ c: 'respawn' })}>Rise again</button></div> : null; }

export function Hud() { return <div className="hud"><PlayerFrame /><TargetFrame /><BossBar /><div className="right-col"><MiniMap /><QuestTracker /></div><ActionBar /><Chat /><Notices /><Waiting /><GraphicsNotice /><SlowNotice /><Death /></div>; }

