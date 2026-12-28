import { findText, isFind, itemAt, FIND_RANKS, ABILITIES, CLASSES, ECHO_POWER, echoRankOf, ECHOES, ITEMS, knows, OMEN_POWER, passiveText, POWERS, RING_POWER, RARITY_COLOR, RUNES, SLOT_NAMES, teacherOf, tune, inResource, resourceOf, type AbilityId, type CharacterSave, type ClassId, type EchoSource, type FindId, type ItemDef, type PowerId, type RuneId, type SelfState, WELL_COOLDOWN } from '@echoes/shared';
import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { create } from 'zustand';
import { SCHOOL_COLOR } from '../game/combat/schools';
import { useGame } from '../stores/game';

const useTip = create<{ node: ReactNode; x: number; y: number }>(() => ({ node: null, x: 0, y: 0 }));
/** Spread onto any element to give it a tooltip. */
export const tip = (node: ReactNode) => ({ onMouseEnter: (e: MouseEvent) => useTip.setState({ node, x: e.clientX, y: e.clientY }), onMouseMove: (e: MouseEvent) => useTip.setState({ node, x: e.clientX, y: e.clientY }), onMouseLeave: () => useTip.setState({ node: null }), onMouseDown: () => useTip.setState({ node: null }) });
export const hideTip = () => useTip.setState({ node: null });

export function TooltipLayer() {
  const { node, x, y } = useTip(), ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const el = ref.current; if (!el) return; const w = el.offsetWidth, h = el.offsetHeight; el.style.left = `${Math.max(6, x + 18 + w > innerWidth ? x - w - 14 : x + 18)}px`; el.style.top = `${Math.max(6, Math.min(innerHeight - h - 6, y - h * 0.4))}px`; });
  return node ? <div className="tooltip" ref={ref} role="tooltip">{node}</div> : null;
}

const STATS: [keyof ItemDef, string][] = [['weapon', 'Weapon power'], ['armor', 'Armor'], ['str', 'Strength'], ['int', 'Intelligence'], ['sta', 'Stamina']];
export function ItemTip({ id, note, compare = true }: { id: string; note?: string; compare?: boolean }) {
  const self = useGame((s) => s.self), level = self?.save.level ?? 1; if (!ITEMS[id]) return null; const it = itemAt(id, level), wornId = it.slot && self?.save.equipment[it.slot], worn = compare && wornId && wornId !== id ? itemAt(wornId, level) : null, bad = (ok: boolean) => (ok ? undefined : 'bad');
  return <><h4 style={{ color: RARITY_COLOR[it.rarity] }}>{it.name}</h4><p className="dim">{it.slot ? SLOT_NAMES[it.slot] : it.kind === 'potion' ? 'Potion' : it.kind === 'quest' ? 'Quest item' : 'Trade goods'}{it.cls ? <span className={bad(!self || self.save.cls === it.cls)}> · {CLASSES[it.cls].name} only</span> : ''}</p>
    {STATS.map(([k, n]) => { const v = (it[k] as number) ?? 0, d = worn || (compare && it.slot && !wornId) ? v - (((worn?.[k] as number) ?? 0)) : 0; return v || (worn && d) ? <p key={k} className="stat">{v ? `+${v} ` : ''}{n}{d && compare && wornId !== id ? <em className={d > 0 ? 'up' : 'down'}> ({d > 0 ? '+' : ''}{d})</em> : null}</p> : null; })}
    {it.heal ? <p className="up">Restores {it.heal} health.</p> : null}{it.mana ? <p className="up">Restores {self ? `${resourceMana(self.save.cls, it.mana)}` : `${it.mana} mana`}.</p> : null}{it.level ? <p className={bad(!self || self.save.level >= it.level) ?? 'dim'}>Requires level {it.level}</p> : null}{isFind(id) ? <FindFacts id={id} rank={self?.save.finds.got[id]?.rank ?? 1} /> : null}<p className="lore">{it.description}</p>{note ? <p className="note">{note}</p> : null}</>;
}
/** Every calling runs on something else. */
const costText = (cls: ClassId, n: number) => `${n} ${resourceOf(cls).name}`, resourceMana = (cls: ClassId, n: number) => { const r = resourceOf(cls); return `${Math.round(n * r.unit)} ${r.name}`; };
function FindFacts({ id, rank }: { id: FindId; rank: number }) { const t = findText(id, rank); return <><p className="power">{t.power}</p>{t.price ? <p className="price"><b>The price:</b> {t.price}</p> : null}<p className="dim">Rare find · Strength {rank} of {FIND_RANKS}</p></>; }
export function AbilityTip({ id }: { id: AbilityId }) {
  const self = useGame((s) => s.self); return self ? <AbilityFacts id={id} self={self} /> : null;
}
function AbilityFacts({ id, self }: { id: AbilityId; self: SelfState }) {
  const a = tune(self.save, id), r = self.save.ranks[id] ?? 1, form = a.rune?.form, power = a.base + self.stats.power * a.coef + self.stats.weapon * a.weapon, dot = a.dot ? Math.round(a.dot.base + self.stats.power * a.dot.coef) : 0, n = (k = 1) => Math.round(power * k);
  const deals = a.deep?.kind === 'omens' ? `Deals about ${OMEN_POWER.map((k) => n(k)).join(', ')} with none, one, two or three omens.` : id === 'red_cup' ? `Thrown, a full cup deals about ${n()}, plus ${a.power} times what the attack would have done.` : a.deep?.kind === 'answer' ? `Returns about ${n()}, plus ${a.power} times what the attack would have done.` : id === 'road_of_light' || id === 'two_places' ? `Deals about ${n(0.35)} to ${n(1.6)}.` : id === 'even_trade' ? `Deals about ${n(0.35)} to ${n(3.75)}, or ${n(0.2)} if you are the healthier one. Heals you for up to ${Math.round(a.power * 100)}% of your health.` : id === 'hold_ground' ? `Deals about ${RING_POWER.map((k) => n(k)).join(', ')} with none to five rings.` : id === 'quiet_field' ? `Deals about ${n(0.6)} in the widest field, ${n(1.7)} in the smallest.` : id === 'falling_star' ? `Deals about ${n()} at the centre, ${n(0.2)} at the edge.` : !power ? null : form?.f === 'split' ? `Deals about ${n(form.k)} with each.` : form?.f === 'wall' ? `Deals about ${n(form.k)} each second.` : form?.f === 'sunken' ? `Deals about ${n(form.k)} at once.` : form?.f === 'cloud' ? `Deals about ${n()}, then ${n(form.k)} each second.` : `${a.verb ?? 'Deals'} about ${n()}${a.per ?? ''}${dot ? `, then ${dot} over ${a.duration} seconds` : ''}.`;
  return <><h4>{a.name}</h4><p className="dim">Rank {r} · {a.blood ? `${a.blood} health` : a.mana ? costText(self.save.cls, a.mana) : 'Free'} · {a.cooldown}s cooldown{a.castTime ? ` · ${a.castTime}s cast` : ''}{a.target === 'enemy' ? ` · ${a.range > 6 ? `${a.range} m` : 'Melee'}` : ''}</p><p>{ABILITIES[id].description}</p>{a.deep ? <DeepFacts id={id} /> : null}{a.rune ? <p><b style={{ color: SCHOOL_COLOR[a.school] }}>{a.rune.name}.</b> {a.rune.text}</p> : null}{deals ? <p className="up">{deals}</p> : null}{knows(self.save, id) ? null : <p className="bad">{teacherOf(id)} can teach you this.</p>}</>;
}
/** What a deep spell asks for. */
function DeepFacts({ id }: { id: AbilityId }) { const d = ABILITIES[id].deep!; return <>{d.omens ? <p>Omens: {d.omens.join(' · ')}.</p> : null}<p className="ask">{d.ask}</p><p className="dim">Used well, it is ready again {Math.round((1 - WELL_COOLDOWN) * 100)}% sooner.</p></>; }
export function RuneTip({ id, note }: { id: RuneId; note: string }) { const r = RUNES[id]; return <><h4>{r.name}</h4><p className="dim">Rune for {ABILITIES[r.ability].name}</p><p>{r.text}</p><p className="note">{note}</p></>; }
export function PowerTip({ id, k = 1, note }: { id: PowerId; k?: number; note?: string }) {
  const self = useGame((s) => s.self), p = POWERS[id], hit = self && p.coef ? Math.round((6 * p.coef + self.stats.power * p.coef + self.stats.weapon * 0.6 * p.coef) * k) : 0;
  return <><h4 style={{ color: SCHOOL_COLOR[p.school] }}>{p.name}</h4><p className="dim">{p.mana ? (self ? costText(self.save.cls, inResource(self.save.cls, p.mana)) : `${p.mana} mana`) : 'Free'} · {p.cooldown}s cooldown{p.range ? ` · ${p.range} m` : ''}</p><p>{p.text}</p>{hit ? <p className="up">Each hit deals about {hit}.</p> : null}{note ? <p className="note">{note}</p> : null}</>;
}
export function EchoTip({ id, kind, save }: { id: EchoSource; kind: 'power' | 'passive'; save: CharacterSave }) {
  const e = ECHOES[id], r = echoRankOf(save, id); if (kind === 'power') return <PowerTip id={e.power} k={ECHO_POWER[Math.max(1, r)]} note={r ? `Rank ${r} of 3. Each rank is 25% stronger.` : `Learned after ${e.need[0]} ${e.need[0] === 1 ? 'kill' : 'kills'}.`} />;
  return <><h4 style={{ color: e.color }}>{e.passive.name}</h4><p>{passiveText(id, r)}</p><p className="note">{r === 0 ? `Learned after ${e.need[0]} ${e.need[0] === 1 ? 'kill' : 'kills'}.` : r < 3 ? `Rank ${r} of 3. Next: ${passiveText(id, r + 1)}` : 'Rank 3 of 3.'}</p></>;
}
