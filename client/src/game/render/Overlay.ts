import * as THREE from 'three';
import { LOCALS, ABILITIES, ENEMIES, enemyName, type EnemySnap, type FoeMood } from '@echoes/shared';
import { enemySize, type EntityViews } from '../enemies/EntityViews';
import type { Label } from '../world/Delve';
import type { Props } from '../world/Props';

const v = new THREE.Vector3();
interface Plate { el: HTMLDivElement; fill: HTMLElement; name: HTMLElement; note: HTMLElement; key: string }
const MOODS: Record<FoeMood, [string, string]> = { bones: ['Getting up. Break the bones!', 'warn'], guard: ['On guard. Hold your spells!', 'guard'], howl: ['Howling. Hit it hard!', 'warn'], open: ['Off balance!', 'open'], frenzy: ['Frenzied', 'warn'] };
/** What this enemy is up to right now, for those that have to be read before they are fought. */
export const enemyNote = (n: EnemySnap): [string, string] | null => (n.mood && n.mood !== 'frenzy' ? MOODS[n.mood] : n.embers ? [`${n.embers} ${n.embers === 1 ? 'ember' : 'embers'} waiting`, 'ember'] : n.arrows ? [`${n.arrows} ${n.arrows === 1 ? 'arrow' : 'arrows'} waiting`, 'guard'] : n.marked ? ['Carries the light', 'light'] : n.song !== undefined ? ['Healing. Stop her!', 'warn'] : n.heard ? [`Knows ${ABILITIES[n.heard].name}`, 'heard'] : n.mood ? MOODS[n.mood] : n.guard ? ['Shielded in front', 'guard'] : n.type === 'warden' || n.type === 'captain' ? ['Shield down!', 'open'] : null);

/** Nameplates and floating combat text. Plain DOM nodes, moved with transforms, outside React. */
export class Overlay {
  private plates = new Map<string, Plate>(); private pool: HTMLDivElement[] = []; private w = 1; private h = 1;
  constructor(private root: HTMLElement, private cam: THREE.PerspectiveCamera) {}
  resize(w: number, h: number) { this.w = w; this.h = h; }
  private project(x: number, y: number, z: number) { v.set(x, y, z).project(this.cam); return v.z > 1 || v.z < -1 ? null : { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h }; }
  private plate(id: string, cls: string): Plate {
    let p = this.plates.get(id); if (p) return p; const el = document.createElement('div'); el.className = `plate ${cls}`; el.innerHTML = '<span class="plate-name"></span><em class="plate-note"></em><div class="plate-bar"><i></i></div>';
    this.root.appendChild(el); p = { el, name: el.querySelector('.plate-name')!, fill: el.querySelector('i')!, note: el.querySelector('.plate-note')!, key: '' }; this.plates.set(id, p); return p;
  }
  update(views: EntityViews, props: Props, me: string, target: number | null, focus: THREE.Vector3, labels: Label[]) {
    const seen = new Set<string>();
    const put = (id: string, cls: string, x: number, y: number, z: number, dist: number, name: string, hp: number | null, extra: string, note: readonly [string, string] | null = null, color = '') => {
      const s = this.project(x, y, z); if (!s) return; seen.add(id); const p = this.plate(id, cls), key = `${name}|${hp?.toFixed(3)}|${extra}|${note?.[0] ?? ''}|${color}`;
      if (key !== p.key) { p.key = key; p.name.textContent = name; p.name.style.color = color; p.note.textContent = note?.[0] ?? ''; p.note.dataset.look = note?.[1] ?? ''; p.el.className = `plate ${cls} ${extra}`; if (hp !== null) p.fill.style.transform = `scaleX(${hp})`; }
      p.el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-100%) scale(${Math.max(0.62, 1.08 - dist * 0.014).toFixed(3)})`;
    };
    for (const e of views.enemies.values()) { const n = e.snap, d = Math.hypot(e.x - focus.x, e.z - focus.z), fighting = n.state === 'chase' || n.state === 'windup' || n.state === 'stunned'; if (n.state === 'dead' || (ENEMIES[n.type].boss && fighting) || !e.rig.root.visible || Math.abs(e.y - focus.y) > 8) continue; if (d > (fighting || n.id === target ? 45 : 22)) continue; put(`e${n.id}`, 'enemy', e.x, e.y + ENEMIES[n.type].height * (ENEMIES[n.type].boss ? 1.12 : enemySize(n)) + 0.45, e.z, d, `${n.level}  ${enemyName(n)}`, n.hp / n.maxHp, `${n.id === target ? 'target' : ''} ${fighting ? 'hot' : ''} ${n.champion || n.prime || (n.local && LOCALS[n.local].says) ? 'champion' : ''}`, enemyNote(n)); }
    for (const p of views.players.values()) if (p.snap.id !== me) put(`p${p.snap.id}`, 'ally', p.x, p.y + 2.25, p.z, Math.hypot(p.x - focus.x, p.z - focus.z), `${p.snap.name}  ${p.snap.level}`, p.snap.hp / p.snap.maxHp, '');
    for (const n of props.npcs) { const d = Math.hypot(n.def.x - focus.x, n.def.z - focus.z); if (d < 20) put(`n${n.def.id}`, 'npc', n.def.x, n.y + (n.mark.visible ? 2.95 : 2.2), n.def.z, d, n.def.name, null, ''); }
    for (const l of labels) put(l.id, 'npc place', l.x, l.y, l.z, Math.hypot(l.x - focus.x, l.z - focus.z), l.text, null, '', null, l.color);
    for (const [id, p] of this.plates) if (!seen.has(id)) { p.el.remove(); this.plates.delete(id); }
  }
  float(at: THREE.Vector3 | null, text: string, cls: string) {
    if (!at) return; const s = this.project(at.x, at.y, at.z); if (!s) return; const el = this.pool.pop() ?? document.createElement('div'); el.className = `floater ${cls}`; el.textContent = text;
    el.style.left = `${s.x + (Math.random() - 0.5) * 46}px`; el.style.top = `${s.y - 10 + (Math.random() - 0.5) * 18}px`; this.root.appendChild(el); setTimeout(() => { el.remove(); if (this.pool.length < 40) this.pool.push(el); }, 1100);
  }
  dispose() { this.root.replaceChildren(); this.plates.clear(); }
}
