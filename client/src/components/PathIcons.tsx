import { ABILITIES, CURSES, DISCIPLINES, GODS, POWERS, RUNES, type CurseId, type Discipline, type GodId, type PowerId, type RuneId } from '@echoes/shared';
import { useId, type ReactNode } from 'react';
import { SCHOOL_COLOR } from '../game/combat/schools';

/** Icons for runes, gods, powers and skills. Same painted tile as the ability icons. */
function Tile({ from, to, children }: { from: string; to: string; children: ReactNode }) {
  const g = useId(); return <svg viewBox="0 0 64 64" className="icon" aria-hidden><defs><radialGradient id={g} cx=".4" cy=".3" r=".9"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></radialGradient></defs><rect width="64" height="64" fill={`url(#${g})`} />{children}</svg>;
}
const L = (d: string, w = 4.5) => <path d={d} fill="none" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
const F = (d: string) => <path d={d} fill="#fff6e4" stroke="none" />;

const POWER_ART: Record<PowerId, ReactNode> = {
  wolfs_leap: <>{F('M8 40l10-18 4 6 12-8 10-12 2 10 12 6-10 8-10 2-6 12-4-8-10 2z')}{L('M8 52c12-2 22-2 34-8', 3)}</>,
  black_vein_flask: <>{F('M26 8h12v14c10 5 14 11 14 19 0 9-8 15-20 15s-20-6-20-15c0-8 4-14 14-19z')}<path d="M16 40c6-5 12 4 18 0s10-3 14 0c1 8-6 12-16 12S16 48 16 40z" fill="#3f7a2f" stroke="none" /></>,
  bone_ward: <>{L('M14 54C10 34 14 18 32 8c18 10 22 26 18 46', 5)}{L('M20 24h24M17 34h30M17 44h30')}</>,
  grave_volley: <>{L('M10 54L40 24M20 58l24-24M6 44l24-24', 3.5)}{F('M54 10l-4 18-14-14zM56 24l-4 14-10-10zM42 8l-4 14-10-10z')}</>,
  greymaws_howl: <>{F('M10 56l4-24 10-8 8-16 6 14 14 4-8 8-10 2 2 8 6 2-12 4-4 6z')}{L('M50 34c4 3 4 9 0 12M56 28c8 6 8 18 0 24', 3.5)}</>,
  ground_breaker: <>{L('M8 46h12l6-10 8 14 8-16 6 12h10', 5)}{F('M26 6h12v14h8L32 34 18 20h8z')}</>,
  dirge: <>{F('M32 8c14 0 20 8 20 18 0 8-4 12-8 14v8H20v-8c-4-2-8-6-8-14C12 16 18 8 32 8z')}<circle cx="24" cy="27" r="5" fill="#123" stroke="none" /><circle cx="40" cy="27" r="5" fill="#123" stroke="none" />{L('M10 58c6-4 10 0 14-2M40 56c4 2 8-2 14 2', 3)}</>,
  soulfire: <>{F('M32 6c12 14 16 20 14 30-2 9-8 12-14 12s-13-3-14-12c0-6 4-9 6-14 4 4 6 4 8-16z')}<ellipse cx="32" cy="54" rx="22" ry="5" fill="none" strokeWidth="3.5" /></>,
  rift: <>{F('M36 4L20 30h9l-9 30 26-36H35z')}{L('M8 16l8 8M50 40l8 8M10 48l6-6M48 18l8-8', 3)}</>,
  open_gate: <>{L('M12 58V26C12 14 20 6 32 6s20 8 20 20v32', 5)}{F('M22 58V28c0-7 4-12 10-12s10 5 10 12v30z')}{L('M6 58h52')}</>,
  avalanche: <>{F('M4 56l18-34 8 12 10-24 20 46z')}{L('M14 16l4 4M46 10l4-6M24 12l0-8', 3)}</>,
  three_torches: <>{F('M12 8c6 8 6 12 0 18-6-6-6-10 0-18zM32 2c7 9 7 14 0 21-7-7-7-12 0-21zM52 8c6 8 6 12 0 18-6-6-6-10 0-18z')}{L('M12 32l16 26M32 28v30M52 32L36 58', 5)}</>,
  war_cry: <>{F('M8 26l24-14v36L8 38z')}{L('M40 20c6 6 6 18 0 24M48 12c11 11 11 29 0 40', 4.5)}{L('M14 40l4 16', 6)}</>,
  murder_of_crows: <>{F('M6 22c8-8 16-6 20 2 6-8 16-8 22-4-8 2-12 6-14 14-6 4-12 2-14-4-4-4-8-8-14-8zM30 48c4-6 10-6 14 0 4-4 10-4 14-2-6 2-8 4-10 8-6 2-10 0-10-4-2 0-6-2-8-2z')}</>,
  living_wood: <>{L('M32 60V32M32 44L18 30M32 38l14-14M18 30V16M18 30L6 26M46 24V10M46 24l12-4M32 32V8', 4.5)}</>,
  axe_of_perun: <>{L('M32 60V10', 5)}{F('M32 10c-8-6-18-6-26 0 4 6 4 12 0 20 10 4 20 2 26-6 6 8 16 10 26 6-4-8-4-14 0-20-8-6-18-6-26 0z')}</>,
  shed_skin: <>{L('M12 52c14 6 40 2 40-10S20 36 20 24s16-14 26-10', 7)}{F('M44 8l14 4-6 8-10-2z')}</>,
  mist_form: <>{L('M8 22c8-8 14 6 24 0s14-8 24 0M6 34c8-8 16 6 26 0s16-6 26 0M12 46c8-6 12 4 20 0s12-4 20 0', 5)}{F('M32 2c4 6 6 8 6 11a6 6 0 01-12 0c0-3 2-5 6-11z')}</>,
  beast_form: <>{F('M12 8l10 10h20L52 8l2 22-8 14-6 12h-16l-6-12-8-14z')}<path d="M20 28l8 4-6 3zM44 28l-8 4 6 3z" fill="#2a4a9a" stroke="none" /><path d="M27 48l5-6 5 6z" fill="#2a2240" stroke="none" /></>,
  indomitable_will: <>{F('M22 60V34l-6-8 4-6 6 5V10h5v13l2-15h5l0 15 4-12 5 2-3 14 4-5 4 3-6 14-3 6v21z')}{L('M6 14l6 5M58 12l-6 5M32 4V0', 3.5)}</>,
  mortal_resolve: <>{F('M14 4h36v7H14zM14 53h36v7H14z')}{L('M18 12c0 12 10 14 10 20s-10 8-10 20M46 12c0 12-10 14-10 20s10 8 10 20', 4)}{F('M24 50c0-6 8-8 8-14 0 6 8 8 8 14zM25 18h14l-7 9z')}</>,
  ancient_sight: <>{F('M4 34C14 18 50 18 60 34 50 50 14 50 4 34z')}<circle cx="32" cy="34" r="10" fill="#4a2a8a" stroke="none" /><circle cx="32" cy="34" r="4" fill="#fff6e4" stroke="none" />{L('M32 12V4M16 16l-4-7M48 16l4-7', 3.5)}</>,
  elven_grace: <>{F('M8 50C10 26 26 10 56 8 54 34 40 50 8 50z')}<path d="M10 56C20 38 32 26 48 16" stroke="#2a6a4a" strokeWidth="3.500" fill="none" />{L('M34 56h20M40 48h18', 3.5)}</>,
  blood_essence: <>{F('M32 4c10 15 16 23 16 33a16 16 0 01-32 0C16 27 22 19 32 4z')}<path d="M24 38a8 8 0 008 8" stroke="#a8142a" strokeWidth="4" fill="none" strokeLinecap="round" />{L('M6 58h52', 4)}</>,
  blood_surge: <>{L('M4 34h12l6-18 10 34 8-24 5 8h15', 5.5)}{F('M32 52c4 5 5 6 5 8a5 5 0 01-10 0c0-2 1-3 5-8z')}</>,
  primal_instinct: <>{F('M32 30c9 0 17 9 17 17 0 7-8 6-17 6s-17 1-17-6c0-8 8-17 17-17z')}{([[13, 25], [25, 14], [39, 14], [51, 25]] as const).map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="6" ry="8.500" fill="#fff6e4" stroke="none" />)}</>,
  feral_transformation: <>{L('M12 6c8 14 10 34 4 52M28 4c8 16 10 36 4 56M44 6c8 14 10 34 4 52', 6)}{F('M10 4l6-4 4 10zM26 2l6-4 4 10zM42 4l6-4 4 10z')}</>,
  celestial_resistance: <>{F('M32 14c6 4 12 5 17 5 0 19-5 31-17 39-12-8-17-20-17-39 5 0 11-1 17-5z')}<path d="M32 24v24M22 34h20" stroke="#b8862a" strokeWidth="5" strokeLinecap="round" /><ellipse cx="32" cy="7" rx="14" ry="4.500" fill="none" strokeWidth="3.500" /></>,
  radiant_pulse: <><circle cx="32" cy="32" r="10" fill="#fff6e4" stroke="none" /><circle cx="32" cy="32" r="18" fill="none" strokeWidth="3.500" /><circle cx="32" cy="32" r="27" fill="none" strokeWidth="2.500" strokeDasharray="9 7" />{L('M32 2v7M32 55v7M2 32h7M55 32h7', 4)}</>,
  abyssal_resistance: <>{F('M10 4c-2 14 4 20 12 22 3-2 7-3 10-3s7 1 10 3c8-2 14-8 12-22-4 8-8 10-14 11H24C18 14 14 12 10 4z')}{F('M32 26c10 0 16 7 16 16 0 10-7 18-16 18s-16-8-16-18c0-9 6-16 16-16z')}<path d="M32 32c4 5 6 8 6 12a6 6 0 01-12 0c0-4 2-7 6-12z" fill="#c8421f" stroke="none" /></>,
  infernal_surge: <>{F('M32 2c14 16 20 24 18 38-2 12-9 18-18 18s-16-6-18-18c-1-8 4-12 8-19 4 6 7 4 10-19z')}<path d="M32 32c6 7 8 10 8 15a8 8 0 01-16 0c0-5 2-8 8-15z" fill="#c8421f" stroke="none" /></>,
};
export function PowerIcon({ id, color }: { id: PowerId; color?: string }) { const c = color ?? SCHOOL_COLOR[POWERS[id].school]; return <Tile from={c} to="#1b1028"><g stroke="#fff6e4" transform="translate(4 4) scale(.875)">{POWER_ART[id]}</g></Tile>; }

const GOD_ART: Record<GodId, ReactNode> = {
  hel: <>{L('M32 8v48M18 20l14 14 14-14')}{F('M32 8a14 14 0 000 28z')}</>, skadi: L('M32 6v52M10 18l44 28M54 18L10 46M24 10l8 8 8-8M24 54l8-8 8 8'), hecate: <>{L('M32 32V8M32 32L10 48M32 32l22 16')}<circle cx="32" cy="32" r="7" fill="#fff6e4" stroke="none" /><circle cx="32" cy="32" r="25" fill="none" strokeWidth="3" /></>,
  ares: <>{L('M10 54L46 18', 5)}{F('M56 8l-4 20-16-16z')}{L('M12 34l18 18')}</>, morrigan: F('M6 20c10-6 18-2 22 6 6-12 18-16 30-12-10 4-14 10-16 20-4 12-14 16-22 14l-8 8v-10c-6-8-4-18-6-26z'), cernunnos: L('M32 58V38M32 38C16 36 10 26 10 8M32 38c16-2 22-12 22-30M12 22l-8-4M16 30l-4-14M52 22l8-4M48 30l4-14'), perun: <>{L('M32 6v52M8 32h48M14 14l36 36M50 14L14 50', 4)}<circle cx="32" cy="32" r="9" fill="#fff6e4" stroke="none" /></>, veles: L('M8 10c0 18 12 20 24 20s24-2 24-20M32 30v26M22 44h20', 6),
};
export const GodIcon = ({ id }: { id: GodId }) => <Tile from={GODS[id].color} to="#1b1028"><g stroke="#fff6e4" transform="translate(6 6) scale(.81)">{GOD_ART[id]}</g></Tile>;
export const CurseIcon = ({ id }: { id: CurseId }) => <PowerIcon id={CURSES[id].power} color={CURSES[id].color} />;

const DISCIPLINE_ART: Record<Discipline, ReactNode> = {
  physical: L('M10 54L50 10M14 40l12 12', 6), holy: <>{L('M32 4v12M32 48v12M4 32h12M48 32h12M12 12l8 8M44 44l8 8M52 12l-8 8M20 44l-8 8')}<circle cx="32" cy="32" r="10" fill="#fff6e4" stroke="none" /></>, arcane: L('M32 6l20 12v28L32 58 12 46V18zM32 20v24M22 26l20 12M42 26L22 38', 4), fire: F('M32 4c14 16 18 24 16 36-2 11-9 16-16 16s-14-5-16-16c0-8 4-12 7-18 4 6 7 4 9-18z'), frost: L('M32 6v52M10 19l44 26M54 19L10 45', 5), storm: F('M38 3L16 34h13l-7 27 27-36H35z'), shadow: F('M40 6a26 26 0 100 52A30 30 0 0140 6z'), nature: <>{F('M10 54C6 24 26 8 56 8c0 30-16 48-46 46z')}<path d="M10 56L44 20" stroke="#2a4a1c" strokeWidth="4" fill="none" /></>, blood: F('M32 4c12 18 18 26 18 36a18 18 0 01-36 0C14 30 20 22 32 4z'),
  evasion: L('M8 44c10-20 24-26 40-26M38 8l12 10-12 10M8 56c6-8 12-12 20-14', 5), endurance: F('M32 5c8 5 15 6 21 6 1 22-6 38-21 47C17 49 10 33 11 11c6 0 13-1 21-6z'), mending: F('M25 8h14v17h17v14H39v17H25V39H8V25h17z'), swiftness: <>{F('M18 6h16v26c10 6 20 6 22 14v8H18z')}{L('M4 20h8M2 32h10M4 44h8', 4)}</>,
};
export const DisciplineIcon = ({ id }: { id: Discipline }) => <Tile from={DISCIPLINES[id].color} to="#1b1028"><g stroke="#fff6e4" transform="translate(8 8) scale(.75)">{DISCIPLINE_ART[id]}</g></Tile>;

/** Every rune gets its own carved sign: a stave with branches chosen by its name. */
export function RuneIcon({ id, dim }: { id: RuneId; dim?: boolean }) {
  const r = RUNES[id], c = SCHOOL_COLOR[r.set?.school ?? ABILITIES[r.ability].school]; let h = 7; for (const ch of id) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  const next = (n: number) => { h = (h * 1103515245 + 12345) >>> 0; return (h >>> 8) % n; }, two = next(3) === 0, staves = two ? [22, 42] : [30], d = staves.map((x) => `M${x} 10v44`);
  if (two) d.push(['M22 18l20 14', 'M22 34h20', 'M22 14l20 34M42 14L22 48', 'M22 44l20-14'][next(4)]); for (let i = 0; i < (two ? 1 : 2 + next(2)); i++) { const y = 14 + i * 13 + next(5), side = next(2) ? 1 : -1, x = two ? (side > 0 ? 42 : 22) : 30, len = two ? 10 : 15; d.push([`M${x} ${y}l${side * len} 9`, `M${x} ${y + 9}l${side * len}-9`, `M${x} ${y}l${side * len} 8l${-side * len} 8`][next(3)]); }
  return <svg viewBox="0 0 64 64" className="icon" aria-hidden><rect width="64" height="64" fill="#1c1626" /><path d="M10 14L22 5l24 2 10 12-2 30-14 11-22-2L8 46z" fill={dim ? '#2c2636' : '#4a4358'} stroke="#0d0913" strokeWidth="2" /><path d="M14 17l10-8 20 2 8 9" fill="none" stroke="#ffffff" strokeOpacity={dim ? 0.08 : 0.22} strokeWidth="2" /><g transform="rotate(4 32 32)"><path d={d.join('')} fill="none" stroke="#0d0913" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /><path d={d.join('')} fill="none" stroke={dim ? '#6b6278' : c} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></g></svg>;
}
