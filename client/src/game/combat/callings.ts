import * as THREE from 'three';
import { ABILITIES, heightAt, TAU, type AbilityId, type PowerId, type SimEvent } from '@echoes/shared';
import type { Effects } from './Effects';
import { SCHOOL_COLOR } from './schools';

type Cast = Extract<SimEvent, { e: 'ability' }>;
/** Where a spell starts and lands: the caster's feet and chest, which way they face, and the middle of the target. */
export interface Spot { feet: THREE.Vector3; chest: THREE.Vector3; yaw: number; hit: THREE.Vector3 | null; shake: (n: number) => void }

/** Red light on green grass adds up to yellow, so blood and shadow cover what is behind them instead. */
const ink = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
const rnd = (n = 1) => (Math.random() - 0.5) * n;
/** Smoke that opens where a Nightblade was standing. */
function dusk(fx: Effects, at: THREE.Vector3, n = 40) {
  fx.particles.burst({ x: at.x, y: at.y + 0.9, z: at.z, n, color: '#3a2a5c', color2: '#8f7ad8', speed: 2.4, spread: 0.5, size: 0.6, life: 0.7, gravity: -0.8, drag: 3 }); fx.shockwave(at.x, at.y, at.z, 2, '#7a5cc0', 0.35);
}
/** A thread that runs from one body to another and back again, for as long as a drain lasts. */
function thread(fx: Effects, from: string, to: string | number, color: string, life: number) {
  const m = fx.mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5, 1, true).rotateX(Math.PI / 2), ink(color, 0.7), 4), c = new THREE.Color(color); let t = 0;
  fx.add(life, (k, dt) => {
    t += dt; const a = fx.locate(from, 0.62), b = fx.locate(to, 0.55), far = a && b ? a.distanceTo(b) : 99; m.visible = far < 34 && (typeof to !== 'number' || fx.alive(to)); if (!m.visible || !a || !b) return;
    m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); const w = 1 + Math.sin(t * 11) * 0.35; m.scale.set(w, w, far); (m.material as THREE.MeshBasicMaterial).opacity = 0.75 * Math.min(1, (1 - k) * 6);
    for (let i = 0; i < 46 * dt * fx.particles.density; i++) { const u = 1 - ((t * 0.9 + i * 0.31) % 1); fx.particles.emit(a.x + (b.x - a.x) * u + rnd(0.12), a.y + (b.y - a.y) * u + rnd(0.12), a.z + (b.z - a.z) * u + rnd(0.12), 0, 0.1, 0, c.r, c.g, c.b, 0.2, 0.3); }
  }, () => fx.drop(m));
}
/** Rings of chain that close around a body and lie down when the time is up. */
function chains(fx: Effects, id: string | number, color: string, life: number) {
  const rings = [0.5, 0.95, 1.4].map((h) => ({ h, m: fx.mesh(new THREE.TorusGeometry(0.62, 0.045, 5, 14).rotateX(Math.PI / 2), ink(color, 0.85), 4) }));
  fx.add(life, (k, dt) => { const p = fx.locate(id, 0), on = !!p && (typeof id !== 'number' || fx.alive(id)), shut = Math.min(1, (k * life) / 0.25); rings.forEach(({ h, m }, i) => { m.visible = on; if (!p) return; m.position.set(p.x, p.y + h, p.z); m.rotation.y += dt * (i % 2 ? 1.4 : -1.4); m.rotation.z = Math.sin(i * 2) * 0.3; m.scale.setScalar(2.4 - 1.4 * shut); (m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, (1 - k) * 5) * 0.8; }); }, () => rings.forEach((r) => fx.drop(r.m)));
}
/** Motes that circle a body and climb. */
function spiral(fx: Effects, id: string, color: string, color2: string, life: number, r = 1) {
  const a = new THREE.Color(color), b = new THREE.Color(color2); let t = 0;
  fx.add(life, (_k, dt) => { t += dt; const p = fx.locate(id, 0); if (!p) return; const n = 70 * dt * fx.particles.density; for (let i = 0; i < n; i++) { if (i + Math.random() > n) break; const h = Math.random() * 2, w = t * 5 + h * 3 + (Math.random() < 0.5 ? Math.PI : 0), c = Math.random() < 0.7 ? a : b; fx.particles.emit(p.x + Math.sin(w) * r, p.y + h, p.z + Math.cos(w) * r, Math.cos(w) * 0.8, 0.7, -Math.sin(w) * 0.8, c.r, c.g, c.b, 0.2, 0.7); } });
}
/** Pale shapes that stand up out of the ground. */
function risen(fx: Effects, at: THREE.Vector3, r: number, n: number) {
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r, y = Math.abs(heightAt(x, z) - at.y) < 3 ? heightAt(x, z) : at.y; fx.particles.burst({ x, y: y + 0.2, z, n: 18, color: '#3dffc4', color2: '#d8fff4', speed: 0.9, up: 3.2, spread: 0.3, size: 0.32, life: 1, gravity: -1.2 }); }
}

/**
 * How the spells of the younger callings look, and every ultimate and art. Returns false for spells that `Engine` draws itself.
 * What the simulation reports anyway (chains between enemies, blasts, moving ground) is not repeated here.
 */
export function castLook(fx: Effects, ev: Cast, s: Spot): boolean {
  const { feet: f, chest: p, hit: t, yaw } = s, color = SCHOOL_COLOR[ABILITIES[ev.id].school], me = ev.source, foe = ev.target;
  switch (ev.id as AbilityId) {
    case 'shadow_strike': fx.slash(p, yaw, '#9a7dff', 0.95, 0.7); setTimeout(() => fx.slash(p, yaw, '#5fe8d0', 0.95, -0.7), 90); if (t) fx.particles.burst({ x: t.x, y: t.y, z: t.z, n: 16, color: '#7a5cc0', color2: '#c8ffe8', speed: 4.5, size: 0.22, life: 0.35 }); return true;
    case 'umbral_daggers': fx.particles.burst({ x: p.x, y: p.y + 0.3, z: p.z, n: 18, color: '#4a3580', color2: '#8f7ad8', speed: 3, size: 0.35, life: 0.35 }); return true;
    case 'crippling_cut': fx.slash(p, yaw, '#5fe8d0', 1.1, 0.05); if (t) { fx.slash(t, yaw + Math.PI / 2, '#b8a0ff', 0.7, 0.2); fx.particles.burst({ x: t.x, y: t.y - 0.4, z: t.z, n: 20, color: '#2fbf9c', color2: '#3a2a5c', speed: 3, size: 0.26, life: 0.6, gravity: 7 }); } return true;
    case 'veil_of_shadows': dusk(fx, f, 70); return true;
    case 'deaths_embrace': dusk(fx, f, 60); if (t) { for (const tilt of [0.8, -0.8]) fx.slash(t, yaw, '#b8a0ff', 1.5, tilt); fx.flash(t.x, t.y + 0.6, t.z, '#8f7ad8', 70, 0.3); fx.particles.burst({ x: t.x, y: t.y, z: t.z, n: 46, color: '#6a4fd0', color2: '#c8ffe8', speed: 7, size: 0.3, life: 0.55 }); } s.shake(0.16); return true;
    case 'sanguine_bolt': fx.particles.burst({ x: p.x, y: p.y + 0.2, z: p.z, n: 8, color: '#ff3a4a', speed: 2, size: 0.18, life: 0.3 }); return true;
    case 'siphon_life': if (foe !== null) thread(fx, me, foe, '#ff3a4a', ABILITIES.siphon_life.duration); return true;
    case 'crimson_chains': if (foe !== null) chains(fx, foe, '#ff3a4a', 2.5); if (t) fx.particles.burst({ x: t.x, y: t.y - 0.6, z: t.z, n: 30, color: '#ff3a4a', color2: '#5a0c18', speed: 4, up: 2, size: 0.26, life: 0.5, gravity: 8 }); return true;
    case 'blood_pact': spiral(fx, me, '#ff3a4a', '#7a1020', 1.6, 0.8); fx.column(me, '#ff3a4a', '#5a0c18', 0.7); fx.particles.burst({ x: p.x, y: p.y, z: p.z, n: 30, color: '#c01828', color2: '#ff8a90', speed: 3, size: 0.24, life: 0.6, gravity: 9 }); return true;
    case 'crimson_dominion': fx.shockwave(f.x, f.y, f.z, 8, '#ff3a4a', 0.7); fx.flash(f.x, f.y + 2, f.z, '#ff2a3a', 90, 0.6); spiral(fx, me, '#ff3a4a', '#ffb0b8', ABILITIES.crimson_dominion.duration, 1.3); s.shake(0.18); return true;
    case 'wild_cleave': fx.slash(p, yaw, '#b8e88a', 1.4, 0.05); return true;
    case 'thornbind': fx.brambles(f.x, f.y, f.z, ABILITIES.thornbind.radius, 2.4); return true;
    case 'natures_embrace': fx.column(me, '#8ee06a', '#f0ffd0', 1); fx.shockwave(f.x, f.y, f.z, 5, '#8ee06a', 0.7); spiral(fx, me, '#8ee06a', '#fff3a0', ABILITIES.natures_embrace.duration, 0.9); return true;
    case 'spirit_companion': fx.shockwave(f.x, f.y, f.z, 3, '#bfe0ff', 0.5); fx.particles.burst({ x: f.x, y: f.y + 0.5, z: f.z, n: 50, color: '#a8c8ff', color2: '#ffffff', speed: 4, ring: true, size: 0.3, life: 0.7 }); return true;
    case 'wrath_of_the_ancients': fx.column(me, '#8ee06a', '#ffe0a0', 1.5); fx.brambles(f.x, f.y, f.z, 6, 2); fx.flash(f.x, f.y + 2, f.z, '#b8ff8a', 110, 0.7); spiral(fx, me, '#8ee06a', '#c8a060', ABILITIES.wrath_of_the_ancients.duration, 1.2); s.shake(0.3); return true;
    case 'soul_lance': fx.particles.burst({ x: p.x, y: p.y + 0.2, z: p.z, n: 8, color: '#3dffc4', speed: 2, size: 0.2, life: 0.3 }); return true;
    case 'wraithcall': risen(fx, f, 2, 1); fx.column(me, '#3dffc4', '#ffffff', 0.5); return true;
    case 'spirit_ward': fx.shockwave(f.x, f.y, f.z, 4, '#7dffe0', 0.6); risen(fx, f, 1.4, 5); return true;
    case 'soul_chains': if (foe !== null) chains(fx, foe, '#3dffc4', 5); return true;
    case 'army_of_the_forgotten': risen(fx, f, 2.2, 10); fx.shockwave(f.x, f.y, f.z, 9, '#3dffc4', 1); fx.flash(f.x, f.y + 2, f.z, '#3dffc4', 110, 0.8); s.shake(0.2); return true;
    case 'divine_reckoning': fx.column(me, '#ffd76a', '#ffffff', 1.4); fx.shockwave(f.x, f.y, f.z, 10, '#ffe08a', 0.8); fx.flash(f.x, f.y + 3, f.z, '#ffe08a', 160, 0.7); s.shake(0.28); return true;
    case 'cataclysm': fx.column(me, '#c08bff', '#ff9a4a', 0.8); s.shake(0.12); return true;
    case 'rift_step': fx.particles.burst({ x: ev.x, y: f.y + 1, z: ev.z, n: 40, color: '#a06bff', color2: '#d8c8ff', speed: 3.4, size: 0.3, life: 0.5 }); return true;
    case 'arcane_nova': fx.shockwave(f.x, f.y, f.z, 7, color, 0.45); fx.shockwave(f.x, f.y + 0.8, f.z, 6, '#8fd0ff', 0.6); fx.particles.burst({ x: f.x, y: f.y + 0.9, z: f.z, n: 90, color, color2: '#ffffff', speed: 13, ring: true, size: 0.36, life: 0.5, drag: 2.2 }); fx.flash(f.x, f.y + 1.5, f.z, color, 100, 0.4); s.shake(0.16); return true;
    case 'wild_hunt': fx.column(me, '#8ee06a', '#ffffff', 1.1); spiral(fx, me, '#c8f0a0', '#ffffff', ABILITIES.wild_hunt.duration, 1.4); fx.shockwave(f.x, f.y, f.z, 7, '#8ee06a', 0.7); return true;
    case 'final_account': for (let i = 0; i < 5; i++) setTimeout(() => fx.slash(p, yaw + (i * TAU) / 5, i % 2 ? '#ff3a4a' : '#ffb08a', 2.6, 0.06), i * 45); fx.shockwave(f.x, f.y, f.z, 7, '#ff3a4a', 0.5); fx.particles.burst({ x: f.x, y: f.y + 0.8, z: f.z, n: 70, color: '#ff3a4a', color2: '#5a0c18', speed: 10, ring: true, size: 0.3, life: 0.55, gravity: 5 }); s.shake(0.26); return true;
    default: return false;
  }
}

/** The gifts of birth. Two of them are drawn by the blast they send out. */
export function giftLook(fx: Effects, id: PowerId, me: string, target: string | number | null, feet: THREE.Vector3): boolean {
  switch (id) {
    case 'indomitable_will': fx.column(me, '#ffe0a0', '#ffffff', 1); fx.shockwave(feet.x, feet.y, feet.z, 3, '#ffd76a', 0.5); return true;
    case 'mortal_resolve': spiral(fx, me, '#ffb060', '#fff0d0', 1.6, 0.8); fx.shockwave(feet.x, feet.y, feet.z, 2.6, '#ffb060', 0.4); return true;
    case 'ancient_sight': fx.shockwave(feet.x, feet.y, feet.z, 20, '#c8b0ff', 1.1); fx.column(me, '#c08bff', '#ffffff', 0.7); return true;
    case 'elven_grace': spiral(fx, me, '#a8f0c8', '#ffffff', 5, 0.7); return true;
    case 'blood_essence': if (target !== null) thread(fx, me, target, '#ff3a4a', 0.8); return true;
    case 'blood_surge': spiral(fx, me, '#ff3a4a', '#ff9aa6', 8, 0.8); return true;
    case 'primal_instinct': fx.shockwave(feet.x, feet.y, feet.z, 12, '#d8c070', 0.8); spiral(fx, me, '#d8c070', '#8ee06a', 1.4, 0.8); return true;
    case 'feral_transformation': fx.particles.burst({ x: feet.x, y: feet.y + 1, z: feet.z, n: 60, color: '#7a6a5a', color2: '#c8d0e8', speed: 5, size: 0.4, life: 0.6, drag: 2 }); fx.shockwave(feet.x, feet.y, feet.z, 6, '#c8d0e8', 0.5); return true;
    case 'celestial_resistance': fx.column(me, '#fff0b0', '#ffffff', 1.3); spiral(fx, me, '#ffe8a0', '#ffffff', 6, 0.95); return true;
    case 'abyssal_resistance': fx.column(me, '#ff6a2a', '#5a1a10', 0.9); spiral(fx, me, '#ff7a2e', '#5a1a10', 8, 0.9); return true;
    case 'radiant_pulse': case 'infernal_surge': return true;
    default: return false;
  }
}
