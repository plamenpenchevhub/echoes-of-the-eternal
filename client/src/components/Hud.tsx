import { FAR, HOMES, isFar, LOCALS, nextFar, nextHome, type LandId, ABILITIES, CLASSES, DELVE_LEVEL, DELVE_NAME, enemyName, FATES, isAvailable, nextDeep, nextKin, nextLesson, nextQuest, NPC_BY_ID, pendingFates, QUEST_LIST, RACES, resourceOf, tune, type QuestDef, type SelfState } from '@echoes/shared';
import { useRef, useState, type CSSProperties } from 'react';
import { bridge, useGame } from '../stores/game';
import { ActionBar, CastBar, MenuBar } from './ActionBar';
import { RunPanel } from './Delve';
import { usePortrait } from './CharacterPreview';
import { useFrame, useSteady } from './hooks';
import { AbilityIcon } from './Icons';
import { MiniMap } from './Maps';
import { enemyNote } from '../game/render/Overlay';
import { tip } from './Tooltip';

const Bar = ({ kind, v, max, label }: { kind: string; v: number; max: number; label?: string }) => <div className={`bar ${kind}`}><i style={{ transform: `scaleX(${max ? Math.max(0, Math.min(1, v / max)) : 0})` }} /><b style={{ transform: `scaleX(${max ? Math.max(0, Math.min(1, v / max)) : 0})` }} /><span>{label ?? `${v} / ${max}`}</span></div>;

const effectText = (e: SelfState['effects'][number], save: SelfState['save']) => (e.id === 'divine_shield' ? `Damage taken reduced by ${Math.round(tune(save, 'divine_shield').power * 100)}%.` : e.id === 'healing_light' || e.id === 'arcane_shield' || e.id === 'spirit_ward' ? `Absorbs ${e.amount} more damage.` : e.id === 'consecration' ? 'The ground around you burns with holy light.' : ABILITIES[e.id].description);
/** Seconds left on a buff. It blinks when it is about to run out. */
function TimeLeft({ until }: { until: number }) { const el = useRef<HTMLElement>(null); useFrame(() => { const s = until - bridge.now(), t = s > 0 ? (s < 60 ? String(Math.ceil(s)) : `${Math.ceil(s / 60)}m`) : ''; if (!el.current || el.current.textContent === t) return; el.current.textContent = t; el.current.parentElement!.classList.toggle('ending', s < 4); }); return <small ref={el} />; }
function Buffs() {
  const { effects, boons } = useSteady((s) => ({ effects: s.self?.effects ?? [], boons: s.self?.boons ?? [] })), save = useGame.getState().self?.save; if (!save) return null;
  return <div className="buffs">{effects.map((e) => <span key={e.id} className="buff" {...tip(<><h4>{ABILITIES[e.id].name}</h4><p>{effectText(e, save)}</p></>)}><AbilityIcon id={e.id} /><TimeLeft until={e.until} /></span>)}{boons.map((b) => <span key={b.id} className="buff boon" style={{ color: b.color }} {...tip(<><h4 style={{ color: b.color }}>{b.name}</h4><p>{b.text}</p></>)}>{b.name[0]}{b.n ? <small>{b.n}</small> : null}</span>)}</div>;
}
/** A handful of something, counted one by one. */
const Shards = ({ n, of }: { n: number; of: number }) => <div className="shards" role="img" aria-label={`${n} of ${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < Math.floor(n) ? 'on' : ''} />)}</div>;
function Vitals() { const [hp, maxHp, mp, maxMp] = useSteady((s) => (s.me ? [s.me.hp, s.me.maxHp, s.me.mp, s.me.maxMp] : [0, 1, 0, 1])), cls = useGame((s) => s.me?.cls); if (!cls) return null; const r = resourceOf(cls); return <><Bar kind={`hp ${hp / maxHp < 0.3 ? 'low' : ''}`} v={hp} max={maxHp} /><div style={{ '--c': r.color, '--light': r.light } as CSSProperties} {...tip(<><h4 style={{ color: r.light }}>{r.name}</h4><p>{r.text}</p></>)}>{r.max && r.max < 20 ? <Shards n={mp} of={maxMp} /> : <Bar kind="mp" v={mp} max={maxMp} label={`${mp} / ${maxMp}`} />}</div></>; }
function PlayerFrame() {
  const who = useSteady((s) => s.me && { name: s.me.name, level: s.me.level, race: s.me.race, cls: s.me.cls, appearance: s.me.appearance, equipment: s.me.equipment }), fighting = useGame((s) => !!s.self?.inCombat), src = usePortrait(who); if (!who) return null;
  return <div className={`unit player ${fighting ? 'fighting' : ''}`}><button className="portrait" onClick={() => useGame.getState().toggle('character')} aria-label="Open character window" {...tip(<><h4>{who.name}</h4><p className="dim">Level {who.level} {RACES[who.race].name} {CLASSES[who.cls].name}</p><p>{fighting ? 'You are in a fight.' : 'You are not in a fight.'}</p></>)}>{src ? <img src={src} alt="" /> : null}<em>{who.level}</em></button><div className="unit-body"><h3>{who.name}</h3><Vitals /><Buffs /></div></div>;
}
const AILMENTS = { bleed: 'Bleeding', poison: 'Poisoned', burn: 'Burning' } as const;
function TargetFrame() {
  const t = useGame((s) => (s.target && s.target.id !== s.boss?.id ? s.target : null)), lvl = useGame((s) => s.me?.level ?? 1); if (!t) return null;
  const gap = t.level - lvl, marks = [t.mood === 'bones' || t.mood === 'guard' || t.mood === 'howl' ? null : t.state === 'windup' ? ['Attacking!', 'warn'] : t.state === 'return' ? ['Going home, immune', 'cold'] : t.state === 'stunned' ? ['Stunned', 'good'] : null, t.rooted ? ['Rooted', 'good'] : t.slowed ? ['Slowed', 'good'] : null, t.ailment ? [AILMENTS[t.ailment], t.ailment] : null, t.hexed ? ['Weakened', 'good'] : null].filter((m): m is string[] => !!m), note = enemyNote(t);
  return <div className={`unit target ${t.champion || (t.local && LOCALS[t.local].says) ? 'champion' : ''}`}><h3><em className={gap > 2 ? 'deadly' : gap > 0 ? 'hard' : 'even'}>{t.level}</em>{enemyName(t)}</h3><Bar kind="hp foe" v={t.hp} max={t.maxHp} /><p className="marks">{note ? <span className={note[1]}>{note[0]}</span> : null}{marks.map(([m, c]) => <span key={m} className={c}>{m}</span>)}</p></div>;
}
function BossBar() { const b = useGame((s) => s.boss); if (!b) return null; return <div className={`boss ${b.type}`}><h2>{enemyName(b)}</h2><Bar kind="hp foe" v={b.hp} max={b.maxHp} />{b.guard ? <p className="guard">Shielded in front. Get behind it, or answer its heavy blow.</p> : b.enraged ? <p>Enraged</p> : null}</div>; }

interface Tracked { id: string; name: string; tag?: string; lines: { text: string; now?: number; of?: number; ready?: boolean }[] }
/** What to do next, worked out from the journal. */
function tracked(save: SelfState['save'] | undefined, home: LandId | null): Tracked[] {
  if (!save) return []; const act = QUEST_LIST.filter((q) => ['active', 'ready'].includes(save.quests[q.id]?.status ?? '') && (home && isFar(home) ? q.id.startsWith(`far_${home}`) : (q.chapter === 'home') === !!home)), next = nextQuest(save), lesson = nextLesson(save), deep = nextDeep(save), kin = nextKin(save), far = nextFar(save);
  const kind = (q: QuestDef) => (q.chapter === 'bounty' ? 'Bounty' : q.chapter === 'calling' ? 'Calling' : q.chapter === 'deep' ? 'Deep spell' : q.chapter === 'kin' ? 'Your people' : q.chapter === 'home' ? 'Home' : q.chapter === 'far' ? 'Beyond Eldoria' : undefined);
  const offer = (q: QuestDef): Tracked => ({ id: q.id, name: q.name, tag: kind(q), lines: [{ text: `Speak to ${NPC_BY_ID[q.giver].name}`, ready: true }] }), waiting = [...(next && !act.some((q) => typeof q.chapter === 'number') ? [next] : []), ...(lesson ? [lesson] : []), ...(kin ? [kin] : []), ...(far && !act.some((q) => q.chapter === 'far') ? [far] : []), ...(deep && !act.some((q) => q.chapter === 'deep') ? [deep] : [])].map(offer);
  if (home && isFar(home)) {
    const own = QUEST_LIST.find((q) => q.id.startsWith(`far_${home}`) && q.giver === FAR[home].host && isAvailable(save, q.id)); waiting.length = 0; if (own && !act.length) waiting.push(offer(own));
    if (!act.length && !own) waiting.push({ id: 'leave', name: FAR[home].land, lines: [{ text: save.quests[`far_${home}_5`]?.status === 'done' ? 'Look for places you have not seen' : `Their story begins with ${NPC_BY_ID[FAR[home].sender].name} in Hollowmere`, ready: true }] });
  }
  else if (home) {
    const own = nextHome(save); waiting.length = 0; if (own && !act.length) waiting.push(offer(own));
    if (!act.length && !own) waiting.push({ id: 'leave', name: save.quests.q1 ? HOMES[home].village : 'The Road to Hollowmere', lines: [{ text: save.quests.q1 ? 'The waystone takes you back to Eldoria' : 'Use the waystone by the south road', ready: true }] });
  }
  else if (save.level >= DELVE_LEVEL && !save.delve.runs) waiting.push({ id: 'delve', name: DELVE_NAME, tag: 'Dungeon', lines: [{ text: 'Find the stone door west of the crypt road', ready: true }] });
  if (act.length) return [...act.map((q) => { const st = save.quests[q.id]!; return { id: q.id, name: q.name, tag: kind(q), lines: st.status === 'ready' ? [{ text: `Return to ${NPC_BY_ID[q.turnIn].name}`, ready: true }] : q.objectives.map((o, i) => ({ text: o.label, now: Math.min(o.count, Math.floor(st.progress[i])), of: o.count })) }; }), ...waiting];
  if (waiting.length) return waiting;
  return [{ id: '', name: 'The door is shut', lines: [{ text: QUEST_LIST.some((q) => q.chapter === 'bounty' && isAvailable(save, q.id)) ? 'Ilka at the north gate pays bounties' : 'Eldoria is safe', ready: true }] }];
}
function QuestTracker() {
  const list = useSteady((s) => tracked(s.self?.save, s.home)), below = useGame((s) => !!s.self?.run); if (below) return <RunPanel />;
  return <div className="tracker">{list.map((q) => <button key={q.id} onClick={() => useGame.getState().toggle('journal', true)}><h4>{q.name}{q.tag ? <small>{q.tag}</small> : null}</h4>{q.lines.map((l) => { const done = !l.ready && l.now! >= l.of!; return <p key={l.text} className={l.ready ? 'ready' : done ? 'done' : ''}><span>{l.text}</span>{!l.ready && l.of! > 1 ? <b>{l.now}/{l.of}</b> : <i aria-hidden>{l.ready ? '?' : done ? '✓' : ''}</i>}</p>; })}</button>)}</div>;
}
function Chat() {
  const lines = useGame((s) => s.chat), [text, set] = useState('');
  return <div className="chat"><div className="lines" role="log"><div>{lines.map((l) => <p key={l.id} className={l.tone}>{l.from ? <b>{l.from}: </b> : null}{l.text}</p>)}</div></div><form onSubmit={(e) => { e.preventDefault(); if (text.trim()) bridge.send({ c: 'chat', text }); set(''); (document.activeElement as HTMLElement).blur(); }}><input id="chat-input" value={text} maxLength={200} onChange={(e) => set(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { set(''); e.currentTarget.blur(); } }} placeholder="Press Enter to chat" aria-label="Chat message" autoComplete="off" /></form></div>;
}
/** A fallen enemy waits for a decision. */
function Waiting() { const id = useSteady((s) => (s.self && !s.self.inCombat ? pendingFates(s.self.save)[0] ?? null : null)), busy = useGame((s) => !!s.scene || !!s.dialogue || !!s.loot || !!s.reading || !!s.windows.path || !!s.me?.dead); return id && !busy ? <button className="waiting" onClick={() => useGame.setState({ scene: { kind: 'fate', id } })}>Decide the fate of {FATES[id].name}</button> : null; }
function Toasts() { const toasts = useGame((s) => s.toasts); return <div className="toasts">{toasts.map((t) => <div key={t.id} className={`toast ${t.tone}`}><h2>{t.title}</h2>{t.sub ? <p>{t.sub}</p> : null}</div>)}</div>; }
function Warning() { const w = useGame((s) => s.warning); return w ? <p key={w.id} className={`warning ${w.good ? 'good' : ''}`} role="alert">{w.text}</p> : null; }
function Hint() { const hint = useGame((s) => (s.dialogue || s.loot || s.reading ? null : s.hint)); return hint ? <button className="hint" onClick={() => bridge.interact()}><kbd>E</kbd> {hint.label}</button> : null; }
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
function Death() { const dead = useGame((s) => s.me?.dead), keep = useGame((s) => s.self?.run?.keep ?? 0); return dead ? <div className="death"><h1>You have fallen</h1><p>{keep ? `The Deep keeps its share. ${Math.round(keep * 100)}% of your haul comes back up with you.` : 'The shrine still remembers your name.'}</p><button className="btn big" autoFocus onClick={() => bridge.send({ c: 'respawn' })}>Rise again</button></div> : null; }

/** Everything sits in one of five stacks, so parts push each other aside instead of overlapping, whatever the size of the window. */
export function Hud() {
  return <div className="hud"><div className="at-left"><PlayerFrame /><GraphicsNotice /><SlowNotice /></div><div className="at-top"><TargetFrame /><BossBar /><Toasts /><Waiting /></div><div className="at-right"><MiniMap /><QuestTracker /></div>
    <div className="at-bottom"><Warning /><Hint /><CastBar /><ActionBar /></div><MenuBar /><Chat /><Death /></div>;
}
