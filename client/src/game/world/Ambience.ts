import * as THREE from 'three';
import { homeOf, skinOf, type LandId, heightAt, placeAt, PLACES, TAU } from '@echoes/shared';
import type { Particles } from '../combat/Particles';
import { shared } from '../render/materials';
import { Birds } from './Birds';
import { chimneys, lightSources, type LightSource } from './Buildings';

/** What drifts through the air of a place: how many a second, colour, size, seconds, how it moves, and how high it starts. */
interface Drift { rate: number; rgb: [number, number, number]; size: number; life: number; v: [number, number, number]; from: number; to: number }
const DRIFT: Partial<Record<string, Drift>> = {
  mire: { rate: 12, rgb: [0.35, 0.62, 0.2], size: 0.13, life: 4, v: [0.1, 0.22, 0.05], from: 0.1, to: 2.4 }, heartwood: { rate: 13, rgb: [0.95, 0.52, 0.14], size: 0.12, life: 6, v: [0.45, -0.75, 0.3], from: 3, to: 9 },
  starfall: { rate: 14, rgb: [0.62, 0.4, 1], size: 0.13, life: 3.6, v: [0, 0.65, 0], from: 0, to: 2.5 }, camp: { rate: 9, rgb: [0.4, 0.15, 0.05], size: 0.09, life: 4, v: [0.8, 0.4, 0.3], from: 0.5, to: 4 },
  farm: { rate: 9, rgb: [0.55, 0.42, 0.18], size: 0.08, life: 4, v: [1.3, 0.05, 0.6], from: 0.3, to: 3 }, boneyard: { rate: 8, rgb: [0.42, 0.38, 0.3], size: 0.09, life: 5, v: [0.5, -0.1, 0.2], from: 0.5, to: 4 },
  choir: { rate: 7, rgb: [0.5, 0.45, 0.85], size: 0.1, life: 5, v: [0.05, 0.2, 0], from: 0.4, to: 6 }, falls: { rate: 9, rgb: [0.4, 0.5, 0.55], size: 0.1, life: 3, v: [0.1, 0.15, -0.6], from: 0.2, to: 4 },
};

const HOME_DRIFT: Record<LandId, Drift> = {
  reach: { rate: 20, rgb: [0.85, 0.55, 0.16], size: 0.12, life: 7, v: [0.4, -0.55, 0.2], from: 3, to: 10 }, marches: { rate: 12, rgb: [0.5, 0.28, 0.42], size: 0.18, life: 6, v: [0.3, 0.08, 0.15], from: 0.1, to: 2.4 }, run: { rate: 60, rgb: [0.72, 0.8, 0.94], size: 0.1, life: 5, v: [2.4, -1.3, 0.8], from: 3, to: 9 },
  human: { rate: 10, rgb: [0.62, 0.48, 0.18], size: 0.09, life: 5, v: [0.7, 0.05, 0.3], from: 0.4, to: 3.5 }, elf: { rate: 12, rgb: [0.45, 0.72, 0.25], size: 0.11, life: 6, v: [0.25, -0.5, 0.15], from: 3, to: 9 }, upir: { rate: 9, rgb: [0.4, 0.34, 0.5], size: 0.16, life: 5, v: [0.25, 0.08, 0.1], from: 0.1, to: 2 },
  vargr: { rate: 46, rgb: [0.72, 0.78, 0.88], size: 0.1, life: 5, v: [1.2, -1.5, 0.5], from: 3, to: 9 }, nephilim: { rate: 11, rgb: [0.8, 0.7, 0.4], size: 0.11, life: 5, v: [0.05, 0.4, 0.05], from: 0, to: 6 }, ashborn: { rate: 16, rgb: [0.95, 0.36, 0.1], size: 0.09, life: 4.5, v: [0.5, 0.7, 0.25], from: 0, to: 5 },
};

/** Flames, embers, fireflies and drifting souls, plus a small pool of moving point lights. */
export class Ambience {
  private lights: THREE.PointLight[] = []; private time = 0; private chosen: LightSource[] = []; private refresh = 0;
  private birds = new Birds();
  constructor(private scene: THREE.Scene) { scene.add(this.birds.mesh); }
  /** Looks for the nearest lamps at once, because the player is somewhere else now. */
  forget() { this.chosen = []; this.refresh = 0; }
  setLights(n: number) { while (this.lights.length > n) { const l = this.lights.pop()!; this.scene.remove(l); l.dispose(); } while (this.lights.length < n) { const l = new THREE.PointLight(0xffffff, 0, 17, 1.7); this.lights.push(l); this.scene.add(l); } this.chosen = []; }
  update(dt: number, focus: THREE.Vector3, inCrypt: boolean, fx: Particles) {
    this.time += dt; this.refresh -= dt; const d = (s: LightSource) => Math.hypot(s.x - focus.x, (s.y - focus.y) * 1.5, s.z - focus.z);
    if (this.refresh <= 0) { this.refresh = 0.35; const near = lightSources.filter((s) => !!s.indoor === inCrypt || (s.kind === 'soul' && focus.z < -95)).filter((s) => d(s) < 48).sort((a, b) => d(a) - d(b)).slice(0, this.lights.length); const keep = this.chosen.map((c) => (c && near.includes(c) ? c : undefined)); const rest = near.filter((n) => !keep.includes(n)); this.chosen = this.lights.map((_, i) => keep[i] ?? rest.shift()!) as LightSource[]; }
    const night = shared.uNight.value, home0 = homeOf(focus.x), cold = !!home0 && skinOf(home0) === 'vargr';
    this.lights.forEach((l, i) => { const s = this.chosen[i]; if (!s) { l.intensity = 0; return; } const flick = 0.86 + Math.sin(this.time * 9 + i * 2.1) * 0.07 + Math.sin(this.time * 23 + i) * 0.05, moved = l.position.x !== s.x || l.position.z !== s.z; if (moved) { l.position.set(s.x, s.y, s.z); l.color.setHex(s.color); l.intensity = 0; } const goal = s.power * flick * (s.kind === 'lamp' ? 0.12 + night * 1.15 : 0.6 + night * 0.7); l.intensity += (goal - l.intensity) * Math.min(1, dt * 5); });
    for (const s of lightSources) { if (s.kind === 'lamp') continue; const near = d(s); if (near > 42) continue; const soul = s.kind === 'soul' , rate = s.kind === 'fire' ? 26 : 9; if (Math.random() < dt * rate * fx.density) fx.emit(s.x + (Math.random() - 0.5) * 0.4, s.y - 0.2, s.z + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 1 + Math.random() * 1.3, (Math.random() - 0.5) * 0.4, ...(s.sparks ?? (soul ? [0.15, 0.9, 0.7] as const : [1, 0.42, 0.1] as const)), 0.22 + Math.random() * 0.14, 0.9, -0.3, 0.4); }
    this.birds.update(dt, focus, night, inCrypt);
    // Smoke leans with the wind and glows a little at dusk
    if (!inCrypt) for (const c of chimneys) { if (Math.random() >= dt * 6 * Math.max(0.55, fx.density) || Math.hypot(c.x - focus.x, c.z - focus.z) > 75) continue; const v = (fx.density > 0.5 ? 0.1 : 0.014) * (0.8 + Math.random() * 0.4); fx.emit(c.x + (Math.random() - 0.5) * 0.3, c.y, c.z + (Math.random() - 0.5) * 0.3, 0.35 + Math.random() * 0.35, 0.95 + Math.random() * 0.5, 0.15, v, v * 0.95, v * 1.05, 2.7 + Math.random() * 0.8, 4.5, -0.05); }
    if (!inCrypt && night > 0.25 && !cold && Math.random() < dt * 10 * fx.density) { const a = Math.random() * TAU, r = 5 + Math.random() * 20, x = focus.x + Math.sin(a) * r, z = focus.z + Math.cos(a) * r; fx.emit(x, heightAt(x, z) + 0.4 + Math.random() * 2, z, (Math.random() - 0.5) * 0.7, 0.12, (Math.random() - 0.5) * 0.7, 0.75, 1, 0.35, 0.13, 3.5); }
    const here = inCrypt ? null : placeAt(focus.x, focus.z), home = homeOf(focus.x), air = home ? HOME_DRIFT[home] : here && DRIFT[here.id]; if (air && Math.random() < dt * air.rate * fx.density) { const a = Math.random() * TAU, r = 2 + Math.random() * 17, x = focus.x + Math.sin(a) * r, z = focus.z + Math.cos(a) * r, j = () => 0.75 + Math.random() * 0.5; fx.emit(x, Math.max(home === 'nephilim' ? focus.y - 3 : 0, heightAt(x, z)) + air.from + Math.random() * (air.to - air.from), z, air.v[0] * j() + (Math.random() - 0.5) * 0.4, air.v[1] * j(), air.v[2] * j() + (Math.random() - 0.5) * 0.4, ...air.rgb, air.size * j(), air.life * j()); }
    const grave = Math.hypot(focus.x - PLACES.graveyard.x, focus.z - PLACES.graveyard.z) < 48; if ((grave || inCrypt) && Math.random() < dt * 11 * fx.density) { const a = Math.random() * TAU, r = 3 + Math.random() * 17, x = focus.x + Math.sin(a) * r, z = focus.z + Math.cos(a) * r; fx.emit(x, (inCrypt ? focus.y : heightAt(x, z)) + Math.random() * 1.2, z, 0, 0.55 + Math.random() * 0.4, 0, 0.12, 0.62, 0.5, 0.24, 3); }
    if (!inCrypt && night < 0.6 && !grave && !air && Math.random() < dt * 6 * fx.density) { const a = Math.random() * TAU, r = 4 + Math.random() * 16, x = focus.x + Math.sin(a) * r, z = focus.z + Math.cos(a) * r; fx.emit(x, focus.y + 2 + Math.random() * 4, z, 0.7, -0.25, 0.35, 0.5, 0.44, 0.25, 0.08, 5); }
  }
}
