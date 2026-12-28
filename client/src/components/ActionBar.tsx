import { ABILITIES, ARTS, CLASS_ABILITIES, DEEP_SPELLS, ECHO_POWER, echoRankOf, ENEMIES, inResource, ITEMS, keyOf, knows, openTalentTiers, POWER_KEYS, POWERS, powerSlots, tune, ULTIMATES, type AbilityId, type PowerId } from '@echoes/shared';
import { useRef, type ReactNode, type RefObject } from 'react';
import { audio } from '../game/audio/Audio';
import { bridge, useGame, type WindowId } from '../stores/game';
import { useFrame, useSteady } from './hooks';
import { AbilityIcon, DodgeIcon, ItemIcon, MenuIcon } from './Icons';
import { pathTodo } from './Path';
import { PowerIcon } from './PathIcons';
import { AbilityTip, ItemTip, PowerTip, tip } from './Tooltip';

export function CastBar() {
  const cast = useGame((s) => s.me?.cast), bar = useRef<HTMLElement>(null); useFrame(() => { if (cast && bar.current) bar.current.style.transform = `scaleX(${Math.min(1, Math.max(0, (bridge.now() - cast.t0) / (cast.t1 - cast.t0)))})`; });
  if (!cast) return null; const a = ABILITIES[cast.id]; return <div className="cast bar"><i ref={bar as RefObject<HTMLElement>} /><span>{a.name}</span></div>;
}

/** Shade, seconds and a short flash when something is ready again. Abilities also show the pause that follows every ability. */
function Cooldown({ id, pause = false }: { id: AbilityId | PowerId | 'potion' | 'dodge'; pause?: boolean }) {
  const shade = useRef<HTMLDivElement>(null), num = useRef<HTMLSpanElement>(null), busy = useRef(false);
  useFrame(() => {
    const el = shade.current, n = num.current, self = useGame.getState().self; if (!el || !n || !self) return;
    const now = bridge.now(), cd = self.cooldowns[id], long = cd ? cd.t1 - cd.t0 : 1, left = cd ? Math.max(0, cd.t1 - now) : 0, wait = pause ? Math.max(0, self.gcd - now) : 0, short = wait > left, f = Math.min(1, short ? wait / 0.5 : left && left / long);
    if (f > 0) { el.style.setProperty('--cd', `${f * 360}deg`); el.classList.toggle('pause', short); } if (el.hidden !== f <= 0) el.hidden = f <= 0;
    if (busy.current && !left && long > 1.6) { const key = el.parentElement!; key.classList.remove('ready-now'); void key.offsetWidth; key.classList.add('ready-now'); } busy.current = left > 0;
    const s = left > 0.05 && long > 1.6 ? (left < 3 ? left.toFixed(1) : String(Math.ceil(left))) : ''; if (n.textContent !== s) n.textContent = s;
  });
  return <><div className="cd" ref={shade} hidden /><span className="cd-num" ref={num} /></>;
}

/** Tints the keys of everything that cannot reach the target from here. */
function useReach(bar: RefObject<HTMLElement | null>) {
  const n = useRef(0); useFrame(() => {
    if (!bar.current || n.current++ % 6) return; const { target } = useGame.getState(), { x, z, enemies } = bridge.view, e = target && enemies.find((v) => v.id === target.id), d = e ? Math.hypot(e.x - x, e.z - z) - ENEMIES[e.type].radius : 0;
    for (const b of bar.current.querySelectorAll<HTMLElement>('[data-range]')) b.classList.toggle('far', !!e && d > Number(b.dataset.range));
  });
}

const MENU: { id: WindowId; key: string; name: string; text: string }[] = [
  { id: 'character', key: 'C', name: 'Character', text: 'Equipment, statistics, spells and talents.' }, { id: 'path', key: 'P', name: 'Path', text: 'Runes, echoes, oaths and choices.' }, { id: 'inventory', key: 'I', name: 'Bag', text: 'Everything you carry.' },
  { id: 'journal', key: 'J', name: 'Journal', text: 'Your quests and their rewards.' }, { id: 'map', key: 'M', name: 'Map', text: 'The whole region.' }, { id: 'settings', key: 'Esc', name: 'Menu', text: 'Settings, controls, and leaving the game.' },
];
export function MenuBar() {
  const open = useGame((s) => s.windows), todo = useSteady((s) => { const v = s.self?.save; return { character: !!v && (v.skillPoints > 0 || openTalentTiers(v.level, v.talents).length > 0), path: !!v && Object.values(pathTodo(v)).some(Boolean) } as Partial<Record<WindowId, boolean>>; });
  return <nav className="menu" aria-label="Game windows">{MENU.map((m) => <button key={m.id} aria-label={m.name} aria-pressed={!!open[m.id]} className={todo[m.id] ? 'has-points' : ''} onClick={() => { audio.ui(open[m.id] ? 'close' : 'open'); useGame.getState().toggle(m.id); }} {...tip(<><h4>{m.name}</h4><p>{m.text}</p>{todo[m.id] ? <p className="note">You have something to choose here.</p> : null}</>)}><MenuIcon id={m.id} /><kbd>{m.key}</kbd></button>)}</nav>;
}

function Experience() {
  const x = useSteady((s) => s.self && { level: s.self.save.level, xp: s.self.save.xp, next: s.self.xpNext }); if (!x) return null;
  return <div className="xp" {...tip(<><h4>Experience</h4><p>{x.next ? `${x.xp} of ${x.next} to level ${x.level + 1}` : 'You have reached the level cap.'}</p></>)}><i style={{ transform: `scaleX(${x.next ? x.xp / x.next : 1})` }} /><s /></div>;
}

/** What came later: deep spells, the ultimate, arts, and the two gifts of birth, in a row of their own. Lamps show which omens hold for the target. They do not say when to act: that is up to the player. */
function UpperBar({ free, beast }: { free: boolean; beast: boolean }) {
  const v = useSteady((s) => {
    const x = s.self?.save, mp = s.me?.mp ?? 0; if (!x) return null; const last = ULTIMATES[x.cls];
    return { omens: s.me?.omens ?? null, set: s.self!.boons.map((b) => b.id), list: [...DEEP_SPELLS[x.cls], last, ...ARTS[x.cls]].filter((a) => knows(x, a.id)).map((a) => ({ id: a.id, mana: tune(x, a.id).mana })).map((a) => ({ ...a, last: a.id === last.id, dry: mp < a.mana && !free })), gifts: powerSlots(x).slice(GIFTS).map((p) => { const cost = inResource(x.cls, p!.mana); return { id: p!.id, cost, dry: mp < cost }; }) };
  }), bar = useRef<HTMLDivElement>(null); useReach(bar);
  if (!v) return null;
  return <div className="slots deep" ref={bar}>{v.list.map(({ id, mana, dry, last }) => { const a = ABILITIES[id], set = v.set.includes(id); return <span key={id} className="deep-slot"><button className={`slot ability ${last ? 'ultimate' : ''} ${beast ? 'locked' : dry && !set ? 'nomana' : ''} ${set ? 'auto' : ''}`} data-range={a.target === 'enemy' ? a.range : undefined} onClick={() => bridge.useAbility(a.slot)} aria-label={a.name} {...tip(<AbilityTip id={id} />)}><AbilityIcon id={id} /><Cooldown id={id} pause /><small>{set ? 'again' : free ? 0 : mana}</small><kbd>{keyOf(a)}</kbd></button>{a.deep?.omens ? <span className="omens" aria-label="Omens">{a.deep.omens.map((o, i) => <i key={o} className={v.omens?.[i] ? 'on' : ''} />)}</span> : null}</span>; })}
    {v.list.length ? <span className="gap" /> : null}{v.gifts.map(({ id, cost, dry }, i) => { const p = POWERS[id]; return <button key={id} className={`slot ability gift ${beast ? 'locked' : dry ? 'nomana' : ''}`} data-range={p.target === 'enemy' ? p.range : undefined} onClick={() => bridge.usePower(GIFTS + i)} aria-label={p.name} {...tip(<PowerTip id={id} note="A gift of your people." />)}><PowerIcon id={id} /><Cooldown id={id} pause />{cost ? <small>{cost}</small> : null}<kbd>{POWER_KEYS[GIFTS + i]}</kbd></button>; })}</div>;
}
/** The first of the two slots for gifts of birth. */
const GIFTS = 4;
const POTIONS = [['heal', 'health_potion', 'Health Potion'], ['mana', 'mana_potion', 'Mana Potion']] as const;
export function ActionBar() {
  const save = useSteady((s) => { const v = s.self?.save; return v && { ...v, xp: 0, hp: 0, mp: 0, gold: 0, quests: {}, bag: [], chests: {}, crates: [], updatedAt: 0, path: { ...v.path, growth: {}, favour: v.path.favour } } as typeof v; });
  const on = useSteady((s) => ({ auto: !!s.self?.autoAttack, free: !!s.self?.boons.some((b) => b.id === 'road'), beast: !!s.self?.boons.some((b) => b.id === 'beast') }));
  const count = useSteady((s) => POTIONS.map(([k]) => s.self?.save.bag.reduce((n, i) => n + (i && ITEMS[i.id][k] ? i.qty : 0), 0) ?? 0));
  const abilities = save ? CLASS_ABILITIES[save.cls].map((a) => tune(save, a.id)) : [], powers = save ? powerSlots(save).slice(0, GIFTS) : [], cost = (mana: number) => (save ? inResource(save.cls, mana) : mana);
  const dry = useSteady((s) => { const mp = s.me?.mp ?? 0; return [abilities.map((a) => mp < a.mana && !on.free), powers.map((p) => !!p && mp < cost(p.mana))]; });
  const bar = useRef<HTMLDivElement>(null); useReach(bar); if (!save) return null;
  const slot = (key: string, name: string, state: string, press: () => void, hint: ReactNode, inside: ReactNode, k: string | number, range?: number) => <button key={key} className={`slot ability ${state}`} data-range={range} onClick={press} aria-label={name} {...tip(hint)}>{inside}<kbd>{k}</kbd></button>;
  return <div className="actions"><UpperBar free={on.free} beast={on.beast} /><div className="slots" ref={bar}>
    {slot('dodge', 'Dodge', 'dodge', () => bridge.dodge(), <><h4>Dodge</h4><p className="dim">Free</p><p>Roll in the direction you are moving. Nothing can hit you for a moment.</p></>, <><DodgeIcon /><Cooldown id="dodge" /></>, 'Q')}<span className="gap" />
    {abilities.map((a, i) => { const locked = !knows(save, a.id); return slot(a.id, a.name, `${locked || on.beast ? 'locked' : dry[0][i] ? 'nomana' : ''} ${a.slot === 1 && on.auto ? 'auto' : ''}`, () => bridge.useAbility(a.slot), <AbilityTip id={a.id} />, <><AbilityIcon id={a.id} />{locked ? <span className="lock" aria-hidden>?</span> : <Cooldown id={a.id} pause />}{!locked && a.mana ? <small>{on.free ? 0 : a.mana}</small> : null}</>, a.slot, !locked && a.target === 'enemy' ? a.range : undefined); })}
    {powers.some(Boolean) ? <span className="gap" /> : null}{powers.map((p, i) => { if (!p) return null; const e = i < 2 ? save.path.powers[i] : null; return slot(p.id, p.name, `power ${dry[1][i] ? 'nomana' : ''} ${i === 3 && on.beast ? 'auto' : ''}`, () => bridge.usePower(i), <PowerTip id={p.id} k={e ? ECHO_POWER[echoRankOf(save, e)] : 1} />, <><PowerIcon id={p.id} /><Cooldown id={p.id} pause />{p.mana ? <small>{cost(p.mana)}</small> : null}</>, POWER_KEYS[i], p.target === 'enemy' ? p.range : undefined); })}
    <span className="gap" />{POTIONS.map(([k, id, name], i) => slot(k, name, count[i] ? '' : 'locked', () => bridge.usePotion(k), <ItemTip id={id} />, <><ItemIcon id={id} /><Cooldown id="potion" /><small>{count[i]}</small></>, 6 + i))}</div><Experience /></div>;
}
