import { EndScene, OfferScene, StairScene } from './Delve';
import { Finds } from './Finds';
import { FIND_IDS, FINDS, CHAMPIONS, CLASS_ABILITIES, CURE_COST, CURSE_DEPTHS, CURSE_IDS, CURSE_LEVEL, curseDepth, curseLines, CURSES, DISCIPLINE_IDS, DISCIPLINES, echoRankOf, ECHO_SOURCES, ECHOES, FATE_IDS, FATES, FAVOUR, favourRank, GOD_IDS, GODS, GROWTH_CAP, growthNeed, MEMORIES, PLACE_BY_ID, knows, MASTERY_RANK, wearing, OATH_LEVELS, oathPlaces, PASSIVE_SLOT_LEVELS, pendingFates, POWER_KEYS, POWER_SLOT_LEVELS, POWERS, rankOf, RUNES, runesFor, type CharacterSave, type CurseId, type EchoSource, type FateId, type GodId, type SelfState, type Verdict } from '@echoes/shared';
import { useState } from 'react';
import { audio } from '../game/audio/Audio';
import { bridge, useGame, type PathTab } from '../stores/game';
import { CurseIcon, DisciplineIcon, GodIcon, PowerIcon, RuneIcon } from './PathIcons';
import { AbilityIcon } from './Icons';
import { AbilityTip, EchoTip, hideTip, RuneTip, tip } from './Tooltip';
import { Panel } from './Windows';

const NUMERAL = ['', 'I', 'II', 'III'];
const act = (f: () => void) => () => { audio.ui('progress'); hideTip(); f(); };

/** What the player could do on each tab right now. */
export function pathTodo(s: CharacterSave): Partial<Record<PathTab, number>> {
  const p = s.path, runes = CLASS_ABILITIES[s.cls].filter((a) => knows(s, a.id) && !p.sockets[a.id] && p.runes.some((r) => RUNES[r].ability === a.id)).length, known = ECHO_SOURCES.filter((e) => echoRankOf(s, e) > 0).length;
  const free = (levels: readonly number[], used: (EchoSource | null)[]) => Math.max(0, Math.min(levels.filter((l) => s.level >= l).length, known) - used.filter(Boolean).length);
  return { runes, echoes: free(POWER_SLOT_LEVELS, p.powers) + free(PASSIVE_SLOT_LEVELS, p.passives), oaths: Math.max(0, oathPlaces(s.level) - p.oaths.length), choices: pendingFates(s).length, finds: !wearing(s).length && Object.keys(s.finds.got).length ? 1 : 0 };
}

function Runes({ self }: { self: SelfState }) {
  const { save } = self, p = save.path, total = CLASS_ABILITIES[save.cls].length * 3;
  return <><p className="sub">A rune changes what an ability does. Set one in each, and swap them whenever you are not fighting. You have {p.runes.length} of {total}. Quests, chests, bosses and lucky kills hold the rest, and Hakon carves them for gold.</p>
    <div className="rune-rows">{CLASS_ABILITIES[save.cls].map((a) => <section key={a.id}><span className="slot" {...tip(<AbilityTip id={a.id} />)}><AbilityIcon id={a.id} /></span><h4>{a.name}{knows(save, a.id) ? null : <small>Not learned yet</small>}</h4>
      <div>{runesFor(a.id).map((r) => { const have = p.runes.includes(r.id), on = p.sockets[a.id] === r.id; return <button key={r.id} className="rune" aria-pressed={on} disabled={!have} onClick={act(() => bridge.send({ c: 'socket', ability: a.id, rune: on ? null : r.id }))} {...tip(<RuneTip id={r.id} note={!have ? 'Not found yet' : on ? 'Click to take out' : 'Click to set'} />)}><span className="slot"><RuneIcon id={r.id} dim={!have} /></span><b>{r.name}</b></button>; })}</div></section>)}</div></>;
}

const sourceName = (e: EchoSource) => (Object.hasOwn(CHAMPIONS, e) ? CHAMPIONS[e as keyof typeof CHAMPIONS].name : ECHOES[e].name);
function Echoes({ save }: { save: CharacterSave }) {
  const p = save.path, [open, set] = useState<{ kind: 'power' | 'passive'; slot: number }>({ kind: 'power', slot: 0 }), use = open.kind === 'power' ? p.powers : p.passives, sel = use[open.slot];
  const place = (kind: 'power' | 'passive', slot: number, level: number) => { const e = (kind === 'power' ? p.powers : p.passives)[slot], locked = save.level < level, d = e && ECHOES[e]; return <button key={kind + slot} className="echo-slot" aria-pressed={open.kind === kind && open.slot === slot} disabled={locked} onClick={() => { audio.ui('click'); set({ kind, slot }); }} {...(e ? tip(<EchoTip id={e} kind={kind} save={save} />) : {})}><span className="slot">{d ? <PowerIcon id={d.power} color={d.color} /> : null}{kind === 'power' ? <kbd>{POWER_KEYS[slot]}</kbd> : null}</span><b>{locked ? `Level ${level}` : d ? (kind === 'power' ? POWERS[d.power].name : d.passive.name) : 'Empty'}</b><small>{kind === 'power' ? 'Power' : 'Passive'}</small></button>; };
  return <><p className="sub">Kill something often enough and you learn what it knew. Each echo can be used as a power on a key, or as a passive.</p>
    <div className="echo-slots">{POWER_SLOT_LEVELS.map((l, i) => place('power', i, l))}<i />{PASSIVE_SLOT_LEVELS.map((l, i) => place('passive', i, l))}</div>
    <div className="echo-list">{ECHO_SOURCES.map((e) => { const d = ECHOES[e], r = echoRankOf(save, e), kills = p.foes[e] ?? 0, next = r < 3 ? d.need[r as 0 | 1 | 2] : 0, from = r ? d.need[r - 1] : 0, on = sel === e, usable = save.level >= (open.kind === 'power' ? POWER_SLOT_LEVELS : PASSIVE_SLOT_LEVELS)[open.slot];
      return <button key={e} disabled={!r || !usable} aria-pressed={on} onClick={act(() => bridge.send({ c: 'echo', kind: open.kind, slot: open.slot, source: on ? null : e }))} {...tip(<EchoTip id={e} kind={open.kind} save={save} />)}><span className={`slot ${r ? '' : 'off'}`}><PowerIcon id={d.power} color={d.color} /></span><span><b>{open.kind === 'power' ? POWERS[d.power].name : d.passive.name} {NUMERAL[r]}</b><small>{sourceName(e)} · {next ? `${kills} of ${next} kills` : `${kills} kills`}</small><span className="meter"><i style={{ width: `${next ? ((kills - from) / (next - from)) * 100 : 100}%`, background: d.color }} /></span></span></button>; })}</div></>;
}

function Oaths({ save }: { save: CharacterSave }) {
  const p = save.path, asked = useGame((s) => s.pathGod), [picked, pick] = useState<GodId | null>(null), [sure, setSure] = useState(false), id = picked ?? asked ?? p.oaths[0] ?? 'hel', g = GODS[id], sworn = p.oaths.includes(id), first = p.oaths[0] === id, favour = p.favour[id] ?? 0, rank = sworn ? favourRank(favour) : 0, places = oathPlaces(save.level), full = p.oaths.length >= places, m = POWERS[g.miracle], next = rank < 3 ? FAVOUR[rank as 1 | 2] : 0;
  const gift = (n: number, name: string, text: string, what: string) => <li className={rank >= n ? 'on' : ''}><b>{name}</b><small>{what}</small><span>{text}</span></li>;
  return <><p className="sub">Swear at the Ring of Oaths, on the road south of Hollowmere. You can serve one god from level {OATH_LEVELS[0]} and two from level {OATH_LEVELS[1]}. Deeds that please them earn favour, and favour opens their gifts.</p>
    <div className="gods" role="tablist">{GOD_IDS.map((x) => <button key={x} role="tab" aria-selected={x === id} className={p.oaths.includes(x) ? 'sworn' : ''} onClick={() => { audio.ui('click'); setSure(false); pick(x); }}><span className="slot"><GodIcon id={x} /></span><b>{GODS[x].name}</b></button>)}</div>
    <article className="god" style={{ borderColor: g.color }}><header><h3>{g.name}</h3><span className="dim">{g.people} · {g.title}</span></header><blockquote>{g.voice}</blockquote><p>Earns favour: <b>{g.deed}</b> Bosses count double or more.</p>
      {sworn ? <div className="favour"><span className="meter"><i style={{ width: `${next ? Math.min(100, (favour / next) * 100) : 100}%`, background: g.color }} /></span><small>{next ? `${Math.floor(favour)} of ${next} favour to the next gift` : 'All gifts are open'}</small></div> : favour ? <p className="dim">{Math.floor(favour)} favour left from an earlier oath.</p> : null}
      <ul className="gifts">{gift(1, g.first.name, g.first.text, 'With the oath')}{gift(2, m.name, `${m.text} ${m.cooldown}s cooldown.${sworn && !first ? ' Only your first god grants a miracle.' : ''}`, `Miracle · ${FAVOUR[1]} favour · key V`)}{gift(3, g.third.name, `${g.third.text} The miracle also grows 30% stronger.`, `${FAVOUR[2]} favour`)}</ul>
      <div className="row-btns">{!sworn ? <button className="btn gold" disabled={full} onClick={act(() => bridge.send({ c: 'swear', god: id }))}>{full ? (places < OATH_LEVELS.length ? `Another oath at level ${OATH_LEVELS[places]}` : 'You already serve two gods') : `Swear to ${g.name}`}</button> : <>{!first ? <button className="btn gold" onClick={act(() => bridge.send({ c: 'patron', god: id }))}>Make {g.name} first</button> : null}{sure ? <><button className="btn danger" onClick={act(() => { setSure(false); bridge.send({ c: 'forsake', god: id }); })}>Break it and lose half the favour</button><button className="btn" onClick={() => setSure(false)}>Keep it</button></> : <button className="btn" onClick={() => setSure(true)}>Break this oath</button>}</>}</div></article></>;
}

function Growth({ save }: { save: CharacterSave }) {
  return <><p className="sub">You get better at what you do. Rank {MASTERY_RANK} brings a mastery. Training dummies teach nothing.</p><div className="growth">{DISCIPLINE_IDS.map((d) => { const x = DISCIPLINES[d], r = rankOf(save, d), n = save.path.growth[d] ?? 0, a = r ? growthNeed(d, r) : 0, b = growthNeed(d, Math.min(GROWTH_CAP, r + 1));
    return <div key={d} className={r >= MASTERY_RANK ? 'mastered' : ''} {...tip(<><h4>{x.name}</h4><p>{x.how}</p><p className="up">Each rank: {x.each}.</p><p className={r >= MASTERY_RANK ? 'up' : 'dim'}>Rank {MASTERY_RANK}, {x.mastery.name}: {x.mastery.text}</p></>)}><span className="slot"><DisciplineIcon id={d} /></span><span><b>{x.name}<em>{r}</em></b><small>{r >= MASTERY_RANK ? x.mastery.name : x.each}</small><span className="meter"><i style={{ width: `${r >= GROWTH_CAP ? 100 : ((n - a) / (b - a)) * 100}%`, background: x.color }} /></span></span></div>; })}</div></>;
}

const Bargain = ({ id, depth }: { id: CurseId; depth: number }) => <div className="bargain"><section><h4 className="up">What you gain</h4><ul>{curseLines(id, 'gifts', depth).map((l) => <li key={l}>{l}</li>)}</ul></section><section><h4 className="bad">What it costs</h4><ul>{curseLines(id, 'price', depth).map((l) => <li key={l}>{l}</li>)}</ul></section></div>;
function Curse({ save }: { save: CharacterSave }) {
  const c = save.path.curse; if (!c) return <><p className="sub">Two things in Eldoria offer a bargain from level {CURSE_LEVEL}. They give more than they should, and the price is real. You can carry one, and it deepens as you kill.</p><div className="curses">{CURSE_IDS.map((id) => <article key={id}><header><span className="slot"><CurseIcon id={id} /></span><h3>{CURSES[id].name}</h3></header><p className="dim">{CURSES[id].place}</p><Bargain id={id} depth={1} /></article>)}</div></>;
  const d = CURSES[c.id], depth = curseDepth(c.kills), next = depth < 3 ? CURSE_DEPTHS[depth as 1 | 2] : 0;
  return <article className="curses"><header><span className="slot"><CurseIcon id={c.id} /></span><h3>{d.name} {NUMERAL[depth]}</h3></header><blockquote>{d.story}</blockquote><Bargain id={c.id} depth={depth} /><p>{next ? `${c.kills} of ${next} kills until it deepens.` : 'It cannot go deeper.'} Press <kbd>{POWER_KEYS[3]}</kbd> for {POWERS[d.power].name}.</p><p className="dim">Ysolde at the shrine can lift it for {CURE_COST} gold.</p></article>;
}

function Choices({ save }: { save: CharacterSave }) {
  const p = save.path; return <><p className="sub">When a named enemy falls for the first time, you decide what becomes of it. You decide once, for good.</p><div className="fates">{FATE_IDS.map((id) => { const f = FATES[id], v = p.fates[id]; return <article key={id} className={v ? '' : 'unmet'}><h3>{f.name}</h3>{v === 'pending' ? <><p className="ready">Waiting for your word.</p><button className="btn gold" onClick={() => { audio.ui('open'); useGame.setState({ scene: { kind: 'fate', id } }); }}>Decide</button></> : v ? <><p><b>{f[v].gift}</b> · {f[v].text}</p><p className="dim">{f[v].action}. {f[v].after}</p></> : <p className="dim">You have not met.</p>}</article>; })}</div>{p.depth ? <p>The Hollow King has been called back and beaten <b>{p.depth}</b> {p.depth === 1 ? 'time' : 'times'}.</p> : save.quests.q8?.status === 'done' ? <p className="dim">The seal in the Ruins of Vael still answers you. The king will come back stronger each time.</p> : null}</>;
}

const TABS: [PathTab, string][] = [['runes', 'Runes'], ['echoes', 'Echoes'], ['oaths', 'Oaths'], ['growth', 'Growth'], ['curse', 'Curse'], ['choices', 'Choices'], ['finds', 'Rare finds']];
export function PathWindow() {
  const self = useGame((s) => s.self), tab = useGame((s) => s.pathTab); if (!self) return null; const { save } = self, todo = pathTodo(save);
  return <Panel id="path" title="Your Path" className="path" onClose={() => useGame.getState().toggle('path', false)}><div className="tabs" role="tablist">{TABS.map(([t, n]) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => { audio.ui('click'); useGame.setState({ pathTab: t }); }}>{n}{todo[t] ? <em>{todo[t]}</em> : null}</button>)}</div>
    {tab === 'runes' ? <Runes self={self} /> : tab === 'echoes' ? <Echoes save={save} /> : tab === 'oaths' ? <Oaths save={save} /> : tab === 'growth' ? <Growth save={save} /> : tab === 'curse' ? <Curse save={save} /> : tab === 'finds' ? <Finds save={save} /> : <Choices save={save} />}</Panel>;
}

/** Moments that stop the player and ask something: a fallen enemy, or a curse. */
export function Scene() { const scene = useGame((s) => s.scene); return !scene ? null : scene.kind === 'fate' ? <FateScene key={scene.id} id={scene.id} /> : scene.kind === 'memory' ? <MemoryScene key={scene.id} id={scene.id} /> : scene.kind === 'curse' ? <CurseScene key={scene.id} id={scene.id} /> : scene.kind === 'stair' ? <StairScene /> : scene.kind === 'offer' ? <OfferScene /> : <EndScene end={scene.end} />; }
const leave = () => { audio.ui('close'); useGame.setState({ scene: null }); };
function FateScene({ id }: { id: FateId }) {
  const f = FATES[id], [done, set] = useState<Verdict | null>(null), choose = (v: Verdict) => { audio.ui('complete'); bridge.send({ c: 'fate', id, verdict: v }); set(v); };
  const side = (v: Verdict) => <button className={`verdict ${v}`} onClick={() => choose(v)}><b>{f[v].action}</b><span className="gift">{f[v].gift}</span><span>{f[v].text}</span></button>;
  return <div className="modal scene"><div className="panel" role="dialog" aria-label={f.name}><h2>{f.name}</h2>{done ? <><blockquote>{f[done].after}</blockquote><p className="gained"><b>{f[done].gift}</b><br />{f[done].text}</p><button className="btn gold" autoFocus onClick={leave}>Go on</button></> : <><blockquote>{f.scene}</blockquote><div className="verdicts">{side('mercy')}{side('power')}</div><p className="dim">You decide once, for good. <button className="link" onClick={leave}>Decide later</button></p></>}</div></div>;
}
/** A memory plays out in front of the player. The count says how much of the old world they have pieced together. */
function MemoryScene({ id }: { id: string }) {
  const m = MEMORIES.find((v) => v.id === id)!, lead = useGame((s) => FIND_IDS.some((f) => { const c = FINDS[f].clue; return !!c && 'memory' in c.from && c.from.memory === id && !s.self?.save.finds.got[f]; })), n = useGame((s) => s.self?.save.memories.length ?? 0);
  return <div className="modal scene memory"><div className="panel" role="dialog" aria-label={m.title}><p className="dim">{PLACE_BY_ID[m.place].name}</p><h2>{m.title}</h2><blockquote>{m.text}</blockquote><p className="dim">Memory {n} of {MEMORIES.length}</p>{lead ? <p className="ready">There was a clue in that. See Rare finds, on key P.</p> : null}<button className="btn gold" autoFocus onClick={leave}>Let it go</button></div></div>;
}
function CurseScene({ id }: { id: CurseId }) {
  const c = CURSES[id]; return <div className="modal scene"><div className="panel" role="dialog" aria-label={c.name}><h2>{c.name}</h2><blockquote>{c.story}</blockquote><Bargain id={id} depth={1} /><p className="dim">Ysolde can lift it for {CURE_COST} gold if you regret it.</p><div className="row-btns"><button className="btn danger" onClick={() => { audio.ui('complete'); bridge.send({ c: 'curse', id }); useGame.setState({ scene: null }); }}>{id === 'blood' ? 'Drink' : 'Lay your hand on it'}</button><button className="btn" autoFocus onClick={leave}>Walk away</button></div></div></div>;
}
