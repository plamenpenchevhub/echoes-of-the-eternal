import { BARGAINS, BLESSINGS, DELVE_BOSSES, DELVE_NAME, DELVE_LEVEL, ENEMIES, ITEMS, KEEP_ON_FALL, MARK_IDS, markCost, MARKS, MODES, RARITY_COLOR, RUNES, THEMES, TROPHIES, type BargainId, type BlessingId, type RunEnd, type RunView } from '@echoes/shared';
import { useEffect, useRef, useState } from 'react';
import { audio } from '../game/audio/Audio';
import { bridge, useGame } from '../stores/game';
import { useFrame, useSteady } from './hooks';
import { Coin, ItemIcon } from './Icons';
import { ItemTip, tip } from './Tooltip';

const Cinder = () => <svg viewBox="0 0 20 20" className="coin" aria-label="cinders"><path d="M10 1c1 5 6 6 6 12a6 6 0 01-12 0c0-3 2-4 3-7 1 2 2 2 2 3 1-2 1-5 1-8z" fill="#ff8a4a" /><path d="M10 10c1 2 3 3 3 5a3 3 0 01-6 0c0-2 2-3 3-5z" fill="#ffe0a0" /></svg>;
const RuneMark = () => <svg viewBox="0 0 20 20" className="coin" aria-label="runes"><path d="M10 1l7 5v8l-7 5-7-5V6z" fill="#4a78c8" stroke="#1c2f5c" strokeWidth="1.2" /><path d="M10 5v10M10 5l3.5 3M10 10l-3.5 3" stroke="#e6f0ff" strokeWidth="1.6" fill="none" /></svg>;
const close = () => { audio.ui('close'); useGame.setState({ scene: null }); };

/* ---------- During a run ---------- */
function Bell({ until }: { until: number }) { const el = useRef<HTMLElement>(null); useFrame(() => { const t = `${Math.max(0, Math.ceil(until - bridge.now()))} s`; if (el.current && el.current.textContent !== t) el.current.textContent = t; }); return <b ref={el} />; }
function Goal({ run }: { run: RunView }) {
  if (run.fighting) { const m = run.kind === 'boss' ? { name: 'Something large', text: 'It has been waiting.' } : MODES[run.mode ?? 'slay']; return <p className="goal"><span><strong>{m.name}</strong><br />{m.text}</span>{run.mode === 'hold' ? <Bell until={run.until} /> : run.mode === 'marked' || run.kind === 'boss' ? null : <b>{run.left} left</b>}</p>; }
  return <p className="goal ready"><span>{run.offer?.of === 'blessing' ? 'A blessing waits in the middle of the room.' : run.altar === 'fire' ? 'Rest by the fire, or go on.' : run.altar ? 'Hear the bargain, or walk past it.' : 'Choose a door.'}</span></p>;
}
/** Where the player is, what the room asks for and what there is to lose. Takes the place of the journal's list. */
export function RunPanel() {
  const run = useSteady((s) => s.self?.run ?? null), [sure, ask] = useState(false); useEffect(() => ask(false), [run?.n]); if (!run) return null; const { haul } = run, items = haul.items.length;
  return <div className="run"><h4>{THEMES[run.theme].name}<small>Floor {run.floor} · {run.cleared} cleared</small></h4><Goal run={run} />
    <p className="haul" {...tip(<><h4>Your haul</h4><p>It is yours when you climb out after a boss.</p><p className="note">If you fall or give up, you keep {Math.round(run.keep * 100)}%, and all cinders.</p></>)}><span><Coin />{haul.gold}</span><span><Cinder />{haul.cinders}</span><span><RuneMark />{haul.runes}</span>{items ? <span>{items} {items === 1 ? 'relic' : 'relics'}</span> : null}</p>
    <p className={run.sips ? 'sips' : 'sips none'} {...tip(<p>How many potions you may still drink on this run. A fire or a door with supplies gives more.</p>)}>{run.sips ? `${run.sips} ${run.sips === 1 ? 'potion' : 'potions'} left to drink` : 'No more potions on this run'}</p>
    {run.blessings.length || run.bargains.length ? <div className="chips">{run.blessings.map(([id, n]) => <span key={id} style={{ color: BLESSINGS[id].color }} {...tip(<><h4 style={{ color: BLESSINGS[id].color }}>{BLESSINGS[id].name}</h4><p>{BLESSINGS[id].text}</p>{n > 1 ? <p className="note">Taken {n} times.</p> : null}</>)}>{short(BLESSINGS[id].name)}{n > 1 ? ` ${n}` : ''}</span>)}{run.bargains.map((id) => <span key={id} className="risk" {...tip(<><h4 className="bad">{BARGAINS[id].name}</h4><p>{BARGAINS[id].risk}</p><p className="up">{BARGAINS[id].pay}</p></>)}>{short(BARGAINS[id].name)}</span>)}</div> : null}
    {sure ? <div className="sure"><p>Give up here? You keep {Math.round(run.keep * 100)}% of your haul.</p><button className="btn danger" onClick={() => { ask(false); bridge.send({ c: 'delve', do: 'leave' }); }}>Give up</button><button className="btn" onClick={() => ask(false)}>Stay</button></div> : <button className="link" onClick={() => ask(true)}>Give up this run</button>}</div>;
}
const short = (name: string) => name.replace(/^(The|Something|A|An) /, '').replace(/^\S+'s /, '');

/* ---------- Choosing ---------- */
export function OfferScene() {
  const run = useSteady((s) => s.self?.run ?? null), offer = run?.offer ?? null, n = offer?.ids.length ?? 0;
  const choose = (pick: number | null) => { audio.ui(pick === null ? 'close' : 'complete'); useGame.setState({ scene: null }); bridge.send({ c: 'delve', do: 'choose', pick }); }, act = useRef(choose); act.current = choose;
  useEffect(() => { if (!offer) { useGame.setState({ scene: null }); return; } const key = (e: KeyboardEvent) => { const k = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (k && Number(k[1]) <= n) act.current(Number(k[1]) - 1); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [offer, n]);
  if (!run || !offer) return null; const deal = offer.of === 'bargain', have = new Map(run.blessings);
  return <div className="modal scene"><div className={`panel offer ${deal ? 'deal' : ''}`} role="dialog" aria-label={deal ? 'A bargain' : 'A blessing'}><h2>{deal ? 'Something offers a bargain' : 'Choose a blessing'}</h2><p className="sub">{deal ? 'It lasts until the run ends, and so does the price.' : 'It lasts until the run ends.'}</p>
    <div className="cards">{deal ? (offer.ids as BargainId[]).map((id, i) => { const b = BARGAINS[id]; return <button key={id} className="card" onClick={() => choose(i)}><kbd>{i + 1}</kbd><b>{b.name}</b><span className="bad">{b.risk}</span><span className="up">{b.pay}</span><i>{b.says}</i></button>; }) : (offer.ids as BlessingId[]).map((id, i) => { const b = BLESSINGS[id], had = have.get(id); return <button key={id} className="card" style={{ borderTopColor: b.color }} onClick={() => choose(i)}><kbd>{i + 1}</kbd><b style={{ color: b.color }}>{b.name}</b><span>{b.text}</span>{had ? <i>You have it {had === 1 ? 'once' : `${had} times`}. It adds up.</i> : null}</button>; })}</div>
    {deal ? <button className="btn" onClick={() => choose(null)}>Walk away</button> : <button className="link" onClick={close}>Decide later</button>}</div></div>;
}

/* ---------- At the stair ---------- */
export function StairScene() {
  const save = useGame((s) => s.self?.save); if (!save) return null; const d = save.delve, young = save.level < DELVE_LEVEL;
  return <div className="modal scene"><div className="panel stair" role="dialog" aria-label={DELVE_NAME}><h2>{DELVE_NAME}</h2><blockquote>The steps go down, and not to the same place twice. Whoever built this kept changing their mind, and did not stop when they died.</blockquote>
    <div className="stair-body"><section><h4>How it works</h4><ul><li>Every door shows what waits behind it. You choose the way.</li><li>Blessings make you stronger, and bargains trade danger for reward. Both last for one run.</li><li>After each boss you can climb out with everything, or go deeper.</li><li>If you fall, you keep {Math.round((KEEP_ON_FALL + (d.marks.rope ?? 0) * 0.1) * 100)}% of your haul and all your cinders.</li></ul>
      <p className="record">{d.runs ? <>Your best run: <b>{d.best}</b> {d.best === 1 ? 'room' : 'rooms'} · Runs: <b>{d.runs}</b></> : 'You have not been down yet.'}</p><p className="trophies">{DELVE_BOSSES.map((b) => <span key={b} className={d.bosses.includes(b) ? 'won' : ''} {...tip(d.bosses.includes(b) ? <><h4>{ENEMIES[b].name}</h4><p>You have beaten it. It leaves {ITEMS[TROPHIES[b]].name}.</p></> : <p>One of four that wait down there. You have not beaten it yet.</p>)}>{d.bosses.includes(b) ? ENEMIES[b].name : '?'}</span>)}</p></section>
      <section><h4>Lasting help <span className="cinders"><Cinder />{d.cinders}</span></h4><div className="mark-list">{MARK_IDS.map((id) => { const m = MARKS[id], n = d.marks[id] ?? 0, cost = markCost(id, n); return <button key={id} disabled={cost === null || d.cinders < cost} className={cost === null ? 'full' : ''} onClick={() => { audio.ui('complete'); bridge.send({ c: 'delve', do: 'mark', id }); }}><span><b>{m.name}</b><small>{m.text}</small></span><em>{m.cost.length > 1 ? `${n}/${m.cost.length} ` : ''}{cost === null ? '✓' : <><Cinder />{cost}</>}</em></button>; })}</div></section></div>
    <div className="row-btns"><button className="btn gold big" autoFocus disabled={young} onClick={() => bridge.send({ c: 'delve', do: 'enter' })}>Go down</button><button className="btn" onClick={close}>Not now</button></div>{young ? <p className="bad">The stair opens for you at level {DELVE_LEVEL}.</p> : null}</div></div>;
}

export function EndScene({ end }: { end: RunEnd }) {
  const out = end.how === 'out', none = !end.gold && !end.runes.length && !end.items.length && !end.extra;
  return <div className="modal scene"><div className="panel run-end" role="dialog" aria-label="The run is over"><h2>{out ? 'Up, into the light' : end.how === 'fall' ? 'The Deep lets go of you' : 'You turn back'}</h2><blockquote>{out ? 'You climb with your hands full. Behind you, the rooms are already moving.' : end.how === 'fall' ? 'Somebody carried you up. They kept their share.' : 'The stair is shorter on the way up. It always is, for those who leave early.'}</blockquote>
    <p className="tally"><b>{end.cleared}</b> {end.cleared === 1 ? 'room' : 'rooms'} cleared · floor <b>{end.floor}</b>{end.record && end.cleared ? <em>New best</em> : null}</p>
    <div className="got">{end.gold + end.extra ? <span><Coin />{end.gold + end.extra} gold</span> : null}<span><Cinder />{end.cinders} cinders</span>{end.runes.map((r) => <span key={r} className="rune" {...tip(<><h4>{RUNES[r].name}</h4><p>{RUNES[r].text}</p><p className="note">Press P to use it.</p></>)}><RuneMark />{RUNES[r].name}</span>)}{end.items.map((s, i) => <span key={i} style={{ color: RARITY_COLOR[ITEMS[s.id].rarity] }} {...tip(<ItemTip id={s.id} />)}><i className="slot"><ItemIcon id={s.id} /></i>{ITEMS[s.id].name}</span>)}</div>
    {none ? <p className="dim">Nothing else came up with you this time.</p> : null}{end.cinders ? <p className="dim">Spend cinders at the stair on lasting help for the next run.</p> : null}<button className="btn gold" autoFocus onClick={close}>Go on</button></div></div>;
}
