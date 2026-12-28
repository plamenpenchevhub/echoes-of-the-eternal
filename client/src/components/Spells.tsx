import { ABILITIES, ARTS, CALLINGS, CLASS_ABILITIES, DEEP_SPELLS, keyOf, knows, MAX_RANK, NPC_BY_ID, PAGE_RANKS, pagesOpen, QUEST_LIST, QUESTS, SPELLBOOK, taughtBy, teacherOf, ULTIMATES, type AbilityId, type CharacterSave } from '@echoes/shared';
import { Fragment, useState } from 'react';
import { audio } from '../game/audio/Audio';
import { bridge } from '../stores/game';
import { AbilityIcon } from './Icons';
import { AbilityTip, tip } from './Tooltip';

/** The spells of a class: how strong each one is, and as much of its story as has been earned. */
export function Spells({ save }: { save: CharacterSave }) {
  const plain = CLASS_ABILITIES[save.cls], deep = DEEP_SPELLS[save.cls], high = [ULTIMATES[save.cls], ...ARTS[save.cls]], list = [...plain, ...deep, ...high], [open, set] = useState<AbilityId>(list[0].id), calling = CALLINGS[save.cls], teacher = NPC_BY_ID[calling.teacher], story = SPELLBOOK[open], known = knows(save, open), pages = known ? pagesOpen(save.ranks[open] ?? 1) : 0;
  const lesson = (id: AbilityId) => QUEST_LIST.find((q) => (!q.cls || q.cls === save.cls) && (taughtBy(q, save.cls) === id || q.lends === id)), taught = lesson(open);
  return <div className="skills"><p className="sub"><b>{calling.name}.</b> {calling.text}</p>
    <p className="sub">{save.skillPoints ? `You have ${save.skillPoints} skill ${save.skillPoints === 1 ? 'point' : 'points'} to spend.` : 'You gain one skill point each level.'} Each rank adds 12% power. Ranks 3 and 5 open another page of the spell's story.</p>
    {[plain, deep, high].filter((g) => g.length).map((group) => <Fragment key={group[0].id}>{group === deep ? <p className="sub"><b>Deep spells, on {deep.map(keyOf).join(', ')}.</b> They do little when pressed at random, and a lot when you have thought first. {teacher.name} begins to teach them after "{QUESTS.q4.name}".</p> : group === high ? <p className="sub"><b>{high.length > 1 ? 'Ultimate and arts' : 'Ultimate'}, on {high.map(keyOf).join(', ')}.</b> Slow to return, and worth waiting for.</p> : null}{group.map((a) => { const r = save.ranks[a.id] ?? 1, locked = !knows(save, a.id); return <div key={a.id} className={`skill ${locked ? 'locked' : ''} ${a.id === open ? 'sel' : ''}`} {...tip(<AbilityTip id={a.id} />)}>
      <button className="spell" aria-pressed={a.id === open} onClick={() => { audio.ui('click'); set(a.id); }}><span className="slot"><AbilityIcon id={a.id} /></span><span><b>{a.name}</b><span className="pips">{locked ? `Learned in "${lesson(a.id)?.name}"` : Array.from({ length: MAX_RANK }, (_, i) => <i key={i} className={i < r ? 'on' : ''} />)}</span></span></button>
      <button className="btn" disabled={locked || !save.skillPoints || r >= MAX_RANK} onClick={() => { audio.ui('progress'); set(a.id); bridge.send({ c: 'rank', ability: a.id }); }}>{r >= MAX_RANK ? 'Mastered' : 'Improve'}</button></div>; })}</Fragment>)}
    <article className="pages"><h3>{list.find((a) => a.id === open)!.name}{pages === 3 ? <small>{story.trueName}</small> : null}</h3>
      {known && ABILITIES[open].deep ? <p className="ask">{ABILITIES[open].deep.ask}</p> : null}{known ? story.pages.map((p, i) => (i < pages ? <blockquote key={i}>{p}</blockquote> : i === pages ? <p key={i} className="dim">The next page opens at rank {PAGE_RANKS[i]}.</p> : null)) : <p className="dim">{teacherOf(open)} will teach you this in &ldquo;{taught?.name}&rdquo;.</p>}</article></div>;
}
