import { ABILITIES, CLASSES, ITEMS, RARITY_COLOR, rankMultiplier, SLOT_NAMES, type AbilityId, type ItemDef, type SelfState } from '@echoes/shared';
import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { create } from 'zustand';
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
  const it = ITEMS[id], self = useGame((s) => s.self); if (!it) return null; const wornId = it.slot && self?.save.equipment[it.slot], worn = compare && wornId && wornId !== id ? ITEMS[wornId] : null, bad = (ok: boolean) => (ok ? undefined : 'bad');
  return <><h4 style={{ color: RARITY_COLOR[it.rarity] }}>{it.name}</h4><p className="dim">{it.slot ? SLOT_NAMES[it.slot] : it.kind === 'potion' ? 'Potion' : it.kind === 'quest' ? 'Quest item' : 'Trade goods'}{it.cls ? <span className={bad(!self || self.save.cls === it.cls)}> · {CLASSES[it.cls].name} only</span> : ''}</p>
    {STATS.map(([k, n]) => { const v = (it[k] as number) ?? 0, d = worn || (compare && it.slot && !wornId) ? v - (((worn?.[k] as number) ?? 0)) : 0; return v || (worn && d) ? <p key={k} className="stat">{v ? `+${v} ` : ''}{n}{d && compare && wornId !== id ? <em className={d > 0 ? 'up' : 'down'}> ({d > 0 ? '+' : ''}{d})</em> : null}</p> : null; })}
    {it.heal ? <p className="up">Restores {it.heal} health.</p> : null}{it.mana ? <p className="up">Restores {it.mana} mana.</p> : null}{it.level ? <p className={bad(!self || self.save.level >= it.level) ?? 'dim'}>Requires level {it.level}</p> : null}<p className="lore">{it.description}</p>{note ? <p className="note">{note}</p> : null}</>;
}
export function AbilityTip({ id, self }: { id: AbilityId; self: SelfState }) {
  const a = ABILITIES[id], r = self.save.ranks[id] ?? 1, power = Math.round((a.base + self.stats.power * a.coef + self.stats.weapon * a.weapon) * rankMultiplier(r)), dot = a.dot ? Math.round((a.dot.base + self.stats.power * a.dot.coef) * rankMultiplier(r)) : 0;
  return <><h4>{a.name}</h4><p className="dim">Rank {r} · {a.mana ? `${a.mana} mana` : 'Free'} · {a.cooldown}s cooldown{a.castTime ? ` · ${a.castTime}s cast` : ''}{a.target === 'enemy' ? ` · ${a.range > 6 ? `${a.range} m` : 'Melee'}` : ''}</p><p>{a.description}</p>{power ? <p className="up">{a.verb ?? 'Deals'} about {power}{a.per ?? ''}{dot ? `, then ${dot} over ${a.duration} seconds` : ''}.</p> : null}{self.save.level < a.unlock ? <p className="bad">Unlocks at level {a.unlock}</p> : null}</>;
}
