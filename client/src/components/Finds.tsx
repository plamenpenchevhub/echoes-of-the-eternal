import { ANY_FROM_FLOOR, clueKnown, findChance, FIND_COLOR, FIND_RANKS, FINDS, FINDS_WORN, findsFor, findText, ITEMS, SLOT_NAMES, TEMPER, wearing, type CharacterSave, type FindId } from '@echoes/shared';
import { useState } from 'react';
import { audio } from '../game/audio/Audio';
import { bridge, useGame } from '../stores/game';
import { Coin, ItemIcon } from './Icons';
import { hideTip, ItemTip, tip } from './Tooltip';

const send = (f: () => void) => () => { audio.ui('equip'); hideTip(); f(); };
/** The collection book: what has been found, what it does, and where to look for the rest. */
export function Finds({ save }: { save: CharacterSave }) {
  const smithy = useGame((s) => s.dialogue === 'hakon'), fight = useGame((s) => (s.self?.run ? s.self.run.fighting : !!s.self?.inCombat)), [picked, pick] = useState<FindId | null>(null), all = findsFor(save.cls), { got } = save.finds, worn = wearing(save), id = picked ?? worn[0] ?? all.find((f) => got[f]) ?? all[0];
  const spares = Object.values(got).reduce((n, g) => n + g.spare, 0), have = all.filter((f) => got[f]).length;
  const list = (title: string, ids: FindId[]) => <section><h4>{title}</h4><div>{ids.map((f) => { const g = got[f], lead = !g && clueKnown(save, f); return <button key={f} className={`find ${g ? '' : 'missing'} ${worn.includes(f) ? 'worn' : ''}`} aria-pressed={f === id} onClick={() => { audio.ui('click'); pick(f); }} aria-label={g ? ITEMS[f].name : lead ? 'Not found yet, but there is a trail' : 'Not found yet'} {...(g ? tip(<ItemTip id={f} compare={false} />) : {})}><span className="slot" style={g ? { borderColor: FIND_COLOR } : undefined}><ItemIcon id={f} />{g && g.spare ? <small>+{g.spare}</small> : null}{g ? null : <b>{lead ? '!' : '?'}</b>}</span></button>; })}</div></section>;
  return <><p className="sub">Each of these changes a rule for you, and most of them want something back. You can wear {FINDS_WORN} at once. They keep pace with your level, take no room in your bag and cannot be lost.</p>
    <p className="tally">Found <b>{have}</b> of {all.length} · Wearing <b>{worn.length}</b> of {FINDS_WORN} · Spare copies <b>{spares}</b></p>
    <div className="book"><div className="shelf">{list('Your calling', all.filter((f) => FINDS[f].cls))}{list('For anyone', all.filter((f) => !FINDS[f].cls))}</div>{got[id] ? <Found id={id} save={save} worn={worn} spares={spares} smithy={smithy} fight={fight} /> : <Missing id={id} save={save} />}</div>
    <p className="dim">The Restless Deep is the best place to look, and deeper floors are luckier. From floor {ANY_FROM_FLOOR} down, any boss may carry any find that is not hidden somewhere.</p></>;
}
function Found({ id, save, worn, spares, smithy, fight }: { id: FindId; save: CharacterSave; worn: FindId[]; spares: number; smithy: boolean; fight: boolean }) {
  const it = ITEMS[id], g = save.finds.got[id]!, t = findText(id, g.rank), next = g.rank < FIND_RANKS ? findText(id, g.rank + 1) : null, step = TEMPER[g.rank - 1], on = worn.includes(id), full = !on && worn.filter((f) => ITEMS[f].slot !== it.slot).length >= FINDS_WORN;
  return <article className="find-page"><header><span className="slot" style={{ borderColor: FIND_COLOR }}><ItemIcon id={id} /></span><div><h3 style={{ color: FIND_COLOR }}>{it.name}</h3><small className="dim">{SLOT_NAMES[it.slot!]} · Strength {g.rank} of {FIND_RANKS}{g.spare ? ` · ${g.spare} spare` : ''}</small></div></header><blockquote>{it.description}</blockquote>
    <p>{t.power}</p>{t.price ? <p className="price"><b>The price:</b> {t.price}</p> : null}
    <div className="row-btns"><button className="btn gold" disabled={full || fight} onClick={send(() => bridge.send({ c: 'find', do: 'wear', id }))}>{fight ? 'Not while you are fighting' : on ? 'Take it off' : full ? `You already wear ${FINDS_WORN}` : 'Wear it'}</button></div>
    {next ? <div className="temper"><h4>Next strength</h4><p>{next.power !== t.power ? next.power : next.price}</p>{smithy ? <button className="btn" disabled={spares < step.spares || save.gold < step.gold} onClick={send(() => bridge.send({ c: 'find', do: 'melt', id }))}>Melt down {step.spares} spare {step.spares === 1 ? 'copy' : 'copies'} <Coin /> {step.gold}</button> : <p className="dim">Hakon can melt {step.spares} spare {step.spares === 1 ? 'copy' : 'copies'} of any find into it, for {step.gold} gold.</p>}</div> : <p className="ready">It cannot become any stronger.</p>}</article>;
}
function Missing({ id, save }: { id: FindId; save: CharacterSave }) {
  const d = FINDS[id], dry = save.finds.dry[id] ?? 0, lead = clueKnown(save, id);
  return <article className="find-page"><header><span className="slot off"><ItemIcon id={id} /></span><div><h3>Not found yet</h3><small className="dim">{SLOT_NAMES[ITEMS[id].slot!]}</small></div></header><blockquote>{d.hint}</blockquote>
    {lead ? <p className="ready">{d.clue!.leads}</p> : d.clue ? <p className="dim">{'npc' in d.clue.from ? 'Somebody in Hollowmere has heard something about it. Ask what they know.' : 'One of the memories scattered over Eldoria knows more.'}</p> : <p className="dim">Nobody knows any more than that.</p>}
    {d.home.of === 'hidden' ? null : <p>{dry ? <>You have looked in the right place <b>{dry}</b> {dry === 1 ? 'time' : 'times'} without luck. The next try has a chance of <b>{Math.round(findChance(id, dry) * 100)}%</b>.</> : 'Every try without luck makes the next one better.'}</p>}</article>;
}
