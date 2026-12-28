import type { AbilityId, School } from '@echoes/shared';

type Env = { a?: number; d: number; v: number };
/** Every sound is synthesised at run time with the Web Audio API. There are no audio files. */
export class AudioEngine {
  private ctx: AudioContext | null = null; private master!: GainNode; private sfx!: GainNode; private music!: GainNode; private amb!: GainNode; private noise!: AudioBuffer; private verb!: ConvolverNode;
  private vol = { master: 0.7, sfx: 0.8, music: 0.5 }; private nextNote = 0; private step = 0; private mood: 'calm' | 'crypt' | 'fight' = 'calm'; private windFilter: BiquadFilterNode | null = null; private water: GainNode | null = null; private wet = 0;
  private listener = { x: 0, z: 0 }; private world = false;

  /** The wind belongs to the world, so menus fade it out. */
  setWorld(on: boolean) { this.world = on; this.applyVolume(); }

  /** Browsers only allow sound after a click or key press. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx; this.master = c.createGain(); const comp = c.createDynamicsCompressor(); this.master.connect(comp).connect(c.destination);
    this.sfx = c.createGain(); this.music = c.createGain(); this.amb = c.createGain(); this.sfx.connect(this.master); this.music.connect(this.master); this.amb.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.verb = c.createConvolver(); const ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const b = ir.getChannelData(ch); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / b.length, 2.8); } this.verb.buffer = ir;
    const wet = c.createGain(); wet.gain.value = 0.5; this.verb.connect(wet); wet.connect(this.master);
    const wind = c.createBufferSource(); wind.buffer = this.noise; wind.loop = true; this.windFilter = c.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 320; this.windFilter.Q.value = 0.8; const wg = c.createGain(); wg.gain.value = 0.05; wind.connect(this.windFilter).connect(wg).connect(this.amb); wind.start();
    const fall = c.createBufferSource(); fall.buffer = this.noise; fall.loop = true; fall.playbackRate.value = 0.7; const ff = c.createBiquadFilter(); ff.type = 'lowpass'; ff.frequency.value = 1500; this.water = c.createGain(); this.water.gain.value = this.wet * 0.34; fall.connect(ff).connect(this.water).connect(this.amb); fall.start();
    this.nextNote = c.currentTime + 0.5; this.applyVolume();
  }
  setVolume(master: number, sfx: number, music: number) { this.vol = { master, sfx, music }; this.applyVolume(); }
  private applyVolume() { if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.vol.master, t, 0.05); this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.05); this.music.gain.setTargetAtTime(this.vol.music * 0.5, t, 0.05); this.amb.gain.setTargetAtTime(this.world ? this.vol.sfx : 0, t, 0.4); }
  /** How loud the nearest water is, from 0 to 1. */
  setWater(v: number) { if (Math.abs(v - this.wet) < 0.01 && v !== 0) return; this.wet = v; if (this.ctx && this.water) this.water.gain.setTargetAtTime(v * 0.34, this.ctx.currentTime, 0.4); }
  setListener(x: number, z: number) { this.listener = { x, z }; }
  setMood(m: 'calm' | 'crypt' | 'fight') { this.mood = m; }
  suspend(on: boolean) { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()); }

  private out(at?: { x: number; z: number }, wet = 0): GainNode | null {
    if (!this.ctx) return null; const g = this.ctx.createGain(); let v = 1; if (at) { const d = Math.hypot(at.x - this.listener.x, at.z - this.listener.z); v = Math.max(0, 1 - d / 38) ** 1.6; if (v < 0.02) return null; } g.gain.value = v; g.connect(this.sfx); if (wet) { const w = this.ctx.createGain(); w.gain.value = wet; g.connect(w).connect(this.verb); } return g;
  }
  private tone(to: AudioNode, type: OscillatorType, f0: number, f1: number, e: Env, delay = 0) { const c = this.ctx!, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + e.d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(e.v, t + (e.a ?? 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + e.d); o.connect(g).connect(to); o.start(t); o.stop(t + e.d + 0.05); }
  private hiss(to: AudioNode, type: BiquadFilterType, f0: number, f1: number, q: number, e: Env, delay = 0) { const c = this.ctx!, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + e.d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(e.v, t + (e.a ?? 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + e.d); s.connect(f).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + e.d + 0.05); }

  swing(at?: { x: number; z: number }) { const o = this.out(at); if (o) this.hiss(o, 'bandpass', 700, 2600, 1.4, { a: 0.05, d: 0.2, v: 0.35 }); }
  hit(at: { x: number; z: number }, crit = false, bone = false) { const o = this.out(at); if (!o) return; this.tone(o, 'sine', 170, 55, { d: 0.14, v: 0.5 }); this.hiss(o, bone ? 'highpass' : 'lowpass', bone ? 2200 : 1500, bone ? 900 : 280, 1, { d: 0.12, v: 0.4 }); if (crit) this.tone(o, 'square', 1300, 420, { d: 0.12, v: 0.09 }); }
  hurt() { const o = this.out(); if (!o) return; this.tone(o, 'sawtooth', 190, 80, { d: 0.18, v: 0.2 }); this.hiss(o, 'lowpass', 900, 200, 1, { d: 0.16, v: 0.5 }); }
  bow(at: { x: number; z: number }) { const o = this.out(at); if (o) { this.tone(o, 'triangle', 420, 120, { d: 0.12, v: 0.3 }); this.hiss(o, 'bandpass', 1800, 3600, 3, { d: 0.25, v: 0.18 }); } }
  growl(at: { x: number; z: number }) { const o = this.out(at); if (o) { this.tone(o, 'sawtooth', 96, 62, { a: 0.08, d: 0.55, v: 0.2 }); this.tone(o, 'sawtooth', 101, 70, { a: 0.08, d: 0.5, v: 0.14 }); } }
  rattle(at: { x: number; z: number }) { const o = this.out(at, 0.3); if (o) for (let i = 0; i < 5; i++) this.hiss(o, 'bandpass', 1500 + Math.random() * 1500, 1200, 8, { d: 0.05, v: 0.4 }, i * 0.055 + Math.random() * 0.02); }
  boss() { const o = this.out(undefined, 0.9); if (o) { this.tone(o, 'sawtooth', 58, 34, { a: 0.2, d: 2, v: 0.4 }); this.tone(o, 'square', 87, 41, { a: 0.3, d: 1.7, v: 0.13 }); this.hiss(o, 'lowpass', 400, 80, 1, { a: 0.2, d: 1.6, v: 0.5 }); } }
  /** A blow that a shield turned, or one that was expected. */
  clang(at: { x: number; z: number }, dull = false) { const o = this.out(at, 0.25); if (!o) return; for (const [f, v] of dull ? [[210, 0.2], [318, 0.12]] : [[1180, 0.12], [1790, 0.08], [2630, 0.05]]) this.tone(o, 'triangle', f, f * 0.97, { d: dull ? 0.16 : 0.32, v }); this.hiss(o, 'highpass', 3200, 1800, 1, { d: 0.05, v: 0.22 }); }
  whisper(at: { x: number; z: number }) { const o = this.out(at, 0.8); if (o) for (let i = 0; i < 3; i++) this.hiss(o, 'bandpass', 2600 - i * 500, 1500, 5, { a: 0.05, d: 0.16, v: 0.3 }, i * 0.11); }
  song(at: { x: number; z: number }) { const o = this.out(at, 0.8); if (o) [440, 523, 494, 392].forEach((f, i) => this.tone(o, 'sine', f, f * 1.01, { a: 0.12, d: 0.6, v: 0.13 }, i * 0.4)); }
  /** Stone closing behind the player. */
  door() { const o = this.out(undefined, 0.8); if (o) { this.hiss(o, 'lowpass', 260, 120, 1, { a: 0.15, d: 0.8, v: 0.7 }); this.tone(o, 'sine', 70, 30, { d: 0.5, v: 0.5 }, 0.55); } }
  boom(at: { x: number; z: number }) { const o = this.out(at, 0.5); if (o) { this.tone(o, 'sine', 120, 32, { d: 0.5, v: 0.8 }); this.hiss(o, 'lowpass', 1100, 90, 1, { d: 0.45, v: 0.6 }); } }
  footstep(surface: 'soft' | 'stone', v = 1) { const o = this.out(undefined, surface === 'stone' ? 0.12 : 0); if (o) this.hiss(o, 'bandpass', surface === 'stone' ? 1400 : 560, surface === 'stone' ? 700 : 260, 1.1, { d: 0.075, v: 0.14 * v }); }
  wings(at: { x: number; z: number }) { const o = this.out(at); if (!o) return; for (let i = 0; i < 9; i++) this.hiss(o, 'bandpass', 700 + Math.random() * 500, 380, 1.4, { a: 0.02, d: 0.09, v: 0.26 }, i * 0.075 + Math.random() * 0.03); for (const t of [0.1, 0.55]) this.tone(o, 'sawtooth', 620, 430, { a: 0.02, d: 0.2, v: 0.05 }, t); }
  splash(at: { x: number; z: number }) { const o = this.out(at, 0.2); if (o) { this.hiss(o, 'bandpass', 900, 380, 1, { d: 0.3, v: 0.3 }); this.tone(o, 'sine', 320, 720, { d: 0.12, v: 0.08 }, 0.08); } }
  /** Somebody else's day, heard from a long way off. */
  memory() { const o = this.out(undefined, 0.9); if (!o) return; [587, 698, 880, 1175].forEach((f, i) => { this.tone(o, 'sine', f, f * 0.995, { a: 0.3, d: 2.4, v: 0.07 }, i * 0.32); this.tone(o, 'triangle', f / 2, f / 2, { a: 0.4, d: 2, v: 0.03 }, i * 0.32); }); this.hiss(o, 'bandpass', 500, 1500, 3, { a: 0.8, d: 2.6, v: 0.1 }); }
  place() { const o = this.out(undefined, 0.8); if (o) [[196, 0], [294, 0.16], [392, 0.34], [440, 0.7]].forEach(([f, t]) => this.tone(o, 'triangle', f, f, { a: 0.08, d: 1.8, v: 0.1 }, t)); }
  stone() { const o = this.out(undefined, 0.8); if (o) { this.tone(o, 'sine', 110, 220, { a: 0.2, d: 1.4, v: 0.2 }); [659, 988, 1319].forEach((f, i) => this.tone(o, 'sine', f, f, { a: 0.05, d: 1.2, v: 0.07 }, 0.2 + i * 0.14)); } }
  jump() { const o = this.out(); if (o) this.hiss(o, 'bandpass', 420, 900, 1, { a: 0.03, d: 0.14, v: 0.2 }); }
  dodge() { const o = this.out(); if (o) this.hiss(o, 'bandpass', 500, 2100, 1.2, { a: 0.08, d: 0.32, v: 0.4 }); }
  /** Echo powers, miracles and curses: a low swell with a colour for each kind of damage. */
  power(school: School, at: { x: number; z: number }) {
    const o = this.out(at, 0.45); if (!o) return; const [f, type] = ({ physical: [92, 'sawtooth'], holy: [330, 'triangle'], arcane: [220, 'triangle'], fire: [110, 'sawtooth'], frost: [523, 'sine'], storm: [74, 'sawtooth'], shadow: [98, 'triangle'], nature: [165, 'triangle'], blood: [82, 'sawtooth'] } as const)[school];
    this.hiss(o, 'bandpass', f * 3, f * 14, 0.9, { a: 0.1, d: 0.5, v: 0.35 }); this.tone(o, type, f, f * 1.5, { a: 0.06, d: 0.7, v: 0.16 }); this.tone(o, 'sine', f * 2, f * 3, { a: 0.08, d: 0.8, v: 0.1 }, 0.05);
  }
  ability(id: AbilityId, at: { x: number; z: number }) {
    const o = this.out(at, 0.35); if (!o) return;
    switch (id) {
      case 'holy_strike': this.hiss(o, 'bandpass', 900, 3200, 1.5, { a: 0.03, d: 0.2, v: 0.4 }); this.tone(o, 'triangle', 660, 990, { d: 0.35, v: 0.2 }); this.tone(o, 'sine', 1320, 1980, { d: 0.4, v: 0.08 }, 0.03); break;
      case 'shield_bash': this.tone(o, 'square', 230, 90, { d: 0.16, v: 0.25 }); this.tone(o, 'triangle', 860, 500, { d: 0.5, v: 0.2 }); this.hiss(o, 'lowpass', 2000, 200, 1, { d: 0.18, v: 0.5 }); break;
      case 'divine_shield': case 'healing_light': [523, 659, 784, 1046].forEach((f, i) => this.tone(o, 'sine', f, f, { a: 0.04, d: 0.8, v: 0.13 }, i * 0.07)); break;
      case 'consecration': [196, 294, 392, 587].forEach((f, i) => this.tone(o, 'triangle', f, f, { a: 0.05, d: 1.2, v: 0.15 }, i * 0.03)); this.hiss(o, 'lowpass', 500, 1800, 1, { a: 0.2, d: 0.8, v: 0.25 }); break;
      case 'arcane_bolt': this.tone(o, 'sawtooth', 880, 220, { d: 0.2, v: 0.1 }); this.tone(o, 'sine', 1500, 500, { d: 0.25, v: 0.16 }); break;
      case 'fireball': this.hiss(o, 'lowpass', 400, 2200, 1, { a: 0.06, d: 0.5, v: 0.6 }); this.tone(o, 'sawtooth', 130, 65, { d: 0.4, v: 0.16 }); break;
      case 'frost_nova': this.hiss(o, 'highpass', 2500, 6500, 1, { d: 0.6, v: 0.24 }); [1568, 2093, 2637, 3136].forEach((f, i) => this.tone(o, 'sine', f, f * 0.97, { d: 0.5, v: 0.07 }, i * 0.04)); break;
      case 'lightning_strike': this.hiss(o, 'highpass', 5000, 700, 1, { d: 0.3, v: 0.7 }); this.tone(o, 'sawtooth', 90, 28, { d: 1, v: 0.5 }); this.hiss(o, 'lowpass', 900, 60, 1, { d: 1.4, v: 0.6 }, 0.06); break;
      case 'arcane_shield': [330, 495, 742].forEach((f, i) => this.tone(o, 'triangle', f, f * 1.5, { a: 0.05, d: 0.6, v: 0.13 }, i * 0.05)); break;
      case 'swift_shot': this.bow(at); break;
      case 'venom_arrow': this.bow(at); this.hiss(o, 'highpass', 3000, 1200, 2, { a: 0.05, d: 0.5, v: 0.14 }); break;
      case 'bramble_snare': for (let i = 0; i < 6; i++) this.hiss(o, 'bandpass', 500 + i * 180, 260, 5, { d: 0.09, v: 0.5 }, i * 0.045); this.tone(o, 'triangle', 90, 60, { d: 0.4, v: 0.35 }); break;
      case 'winds_grace': this.hiss(o, 'bandpass', 400, 2600, 1.4, { a: 0.25, d: 0.9, v: 0.4 }); [587, 880].forEach((f, i) => this.tone(o, 'sine', f, f * 1.12, { a: 0.1, d: 0.7, v: 0.08 }, i * 0.1)); break;
      case 'rain_of_arrows': for (let i = 0; i < 12; i++) this.hiss(o, 'bandpass', 3400, 900, 3, { d: 0.14, v: 0.24 }, i * 0.3 + Math.random() * 0.12); break;
      case 'cleave': this.hiss(o, 'bandpass', 500, 2200, 1.2, { a: 0.04, d: 0.24, v: 0.55 }); this.tone(o, 'triangle', 300, 140, { d: 0.18, v: 0.2 }); break;
      case 'rend': this.hiss(o, 'bandpass', 2600, 700, 2, { d: 0.22, v: 0.5 }); this.tone(o, 'sawtooth', 170, 80, { d: 0.2, v: 0.14 }); break;
      case 'blood_howl': this.tone(o, 'sawtooth', 190, 330, { a: 0.18, d: 0.9, v: 0.18 }); this.tone(o, 'sawtooth', 194, 322, { a: 0.2, d: 0.9, v: 0.14 }); this.hiss(o, 'bandpass', 700, 1100, 2, { a: 0.2, d: 0.7, v: 0.2 }); break;
      case 'crimson_feast': this.tone(o, 'sine', 90, 45, { d: 0.35, v: 0.5 }); this.hiss(o, 'lowpass', 1500, 200, 1, { d: 0.3, v: 0.5 }); [262, 311, 392].forEach((f, i) => this.tone(o, 'triangle', f, f, { a: 0.05, d: 0.6, v: 0.09 }, 0.08 + i * 0.05)); break;
      case 'whirlwind': for (let i = 0; i < 6; i++) this.hiss(o, 'bandpass', 420, 1700, 1.3, { a: 0.1, d: 0.3, v: 0.4 }, i * 0.45); break;
      case 'forty_first_arrow': this.bow(at); this.tone(o, 'triangle', 1320, 440, { d: 0.5, v: 0.14 }); this.hiss(o, 'bandpass', 4200, 900, 3, { d: 0.45, v: 0.4 }); break;
      case 'verdict': [262, 392, 523].forEach((f, i) => this.tone(o, 'triangle', f, f, { a: 0.02, d: 1.4, v: 0.16 }, i * 0.09)); break;
      case 'final_sentence': [440, 554, 659, 880].forEach((f, i) => this.tone(o, 'sawtooth', f, f * 0.5, { a: 0.02, d: 0.4, v: 0.06 }, i * 0.06)); this.hiss(o, 'bandpass', 600, 3000, 2, { a: 0.1, d: 0.4, v: 0.3 }); break;
      case 'red_reckoning': this.tone(o, 'sawtooth', 110, 46, { d: 0.5, v: 0.3 }); this.hiss(o, 'bandpass', 2400, 500, 1.5, { d: 0.35, v: 0.6 }); break;
      case 'answering_shield': case 'mirror_page': case 'fox_step': case 'open_guard': this.tone(o, 'sine', 740, 740, { a: 0.03, d: 0.8, v: 0.12 }); this.hiss(o, 'bandpass', 1800, 700, 3, { a: 0.02, d: 0.25, v: 0.25 }); break;
      case 'falling_star': this.tone(o, 'sine', 1400, 180, { a: 0.4, d: 2.2, v: 0.12 }); this.hiss(o, 'bandpass', 3000, 300, 1, { a: 1.2, d: 1.4, v: 0.4 }); break;
      case 'road_of_light': [294, 440, 587, 880].forEach((f, i) => this.tone(o, 'triangle', f, f, { a: 0.02, d: 0.9, v: 0.13 }, i * 0.05)); break;
      case 'briar_line': for (let i = 0; i < 5; i++) this.hiss(o, 'bandpass', 420 + i * 160, 240, 5, { d: 0.1, v: 0.45 }, i * 0.05); break;
      case 'shadow_strike': for (const t of [0, 0.09]) { this.hiss(o, 'bandpass', 2800, 900, 2.2, { a: 0.01, d: 0.13, v: 0.42 }, t); this.tone(o, 'triangle', 520, 190, { d: 0.1, v: 0.12 }, t); } break;
      case 'umbral_daggers': for (let i = 0; i < 3; i++) this.hiss(o, 'bandpass', 3600, 1300, 3, { a: 0.01, d: 0.12, v: 0.34 }, i * 0.05); this.tone(o, 'sine', 196, 98, { d: 0.35, v: 0.14 }); break;
      case 'crippling_cut': this.hiss(o, 'bandpass', 1900, 420, 1.8, { a: 0.02, d: 0.26, v: 0.5 }); this.tone(o, 'sawtooth', 140, 66, { d: 0.26, v: 0.13 }); break;
      case 'veil_of_shadows': this.hiss(o, 'lowpass', 1800, 160, 1, { a: 0.02, d: 0.8, v: 0.5 }); [294, 349, 415].forEach((f, i) => this.tone(o, 'sine', f, f * 0.5, { a: 0.03, d: 0.9, v: 0.09 }, i * 0.04)); break;
      case 'deaths_embrace': this.hiss(o, 'lowpass', 300, 2600, 1, { a: 0.16, d: 0.12, v: 0.5 }); this.tone(o, 'sine', 70, 34, { d: 0.9, v: 0.5 }, 0.16); for (const t of [0.16, 0.24]) this.hiss(o, 'bandpass', 3200, 700, 2, { d: 0.18, v: 0.5 }, t); break;
      case 'sanguine_bolt': this.tone(o, 'sine', 420, 130, { d: 0.22, v: 0.2 }); this.hiss(o, 'bandpass', 1300, 480, 3, { d: 0.18, v: 0.22 }); break;
      case 'siphon_life': for (let i = 0; i < 4; i++) this.tone(o, 'sine', 62, 46, { a: 0.02, d: 0.2, v: 0.4 }, i * 0.42 + (i % 2) * -0.24); this.tone(o, 'triangle', 233, 349, { a: 0.4, d: 1.2, v: 0.08 }); break;
      case 'crimson_chains': case 'soul_chains': for (let i = 0; i < 7; i++) this.tone(o, 'square', 1500 + (i % 3) * 320, 1050, { d: 0.05, v: 0.05 }, i * 0.05); this.tone(o, 'triangle', id === 'soul_chains' ? 175 : 116, 70, { d: 0.6, v: 0.26 }, 0.1); break;
      case 'blood_pact': this.tone(o, 'sine', 58, 42, { d: 0.24, v: 0.55 }); this.tone(o, 'sine', 58, 42, { d: 0.3, v: 0.55 }, 0.26); [208, 247, 311].forEach((f, i) => this.tone(o, 'triangle', f, f, { a: 0.1, d: 0.8, v: 0.08 }, 0.2 + i * 0.04)); break;
      case 'crimson_dominion': this.tone(o, 'sawtooth', 52, 104, { a: 0.4, d: 1.8, v: 0.24 }); [156, 185, 233, 311].forEach((f, i) => this.tone(o, 'triangle', f, f * 1.01, { a: 0.3, d: 1.9, v: 0.1 }, i * 0.08)); this.hiss(o, 'lowpass', 300, 1500, 1, { a: 0.5, d: 1, v: 0.35 }); break;
      case 'wild_cleave': this.hiss(o, 'bandpass', 420, 1500, 1.2, { a: 0.05, d: 0.24, v: 0.55 }); this.tone(o, 'triangle', 210, 150, { d: 0.2, v: 0.18 }); break;
      case 'thornbind': for (let i = 0; i < 9; i++) this.hiss(o, 'bandpass', 380 + i * 130, 220, 5, { d: 0.08, v: 0.5 }, i * 0.035); this.tone(o, 'triangle', 82, 52, { d: 0.5, v: 0.38 }); break;
      case 'natures_embrace': [294, 370, 440, 587].forEach((f, i) => this.tone(o, 'sine', f, f, { a: 0.12, d: 1.3, v: 0.1 }, i * 0.11)); this.hiss(o, 'highpass', 4200, 2600, 1, { a: 0.4, d: 1.2, v: 0.07 }); break;
      case 'spirit_companion': this.tone(o, 'triangle', 330, 660, { a: 0.24, d: 0.8, v: 0.16 }); this.tone(o, 'sine', 333, 640, { a: 0.28, d: 0.9, v: 0.1 }, 0.03); break;
      case 'wrath_of_the_ancients': this.tone(o, 'sawtooth', 41, 62, { a: 0.3, d: 1.9, v: 0.42 }); this.tone(o, 'sawtooth', 82, 110, { a: 0.35, d: 1.6, v: 0.18 }); this.hiss(o, 'lowpass', 260, 900, 1, { a: 0.4, d: 1.3, v: 0.6 }); break;
      case 'soul_lance': this.tone(o, 'triangle', 700, 350, { a: 0.02, d: 0.3, v: 0.14 }); this.tone(o, 'sine', 1050, 525, { a: 0.03, d: 0.36, v: 0.08 }); break;
      case 'wraithcall': [220, 262, 330].forEach((f, i) => this.tone(o, 'sine', f, f * 1.06, { a: 0.22, d: 1, v: 0.1 }, i * 0.12)); this.hiss(o, 'bandpass', 700, 1700, 4, { a: 0.3, d: 0.8, v: 0.2 }); break;
      case 'spirit_ward': [196, 294, 392].forEach((f, i) => this.tone(o, 'triangle', f, f, { a: 0.08, d: 1.1, v: 0.12 }, i * 0.05)); this.hiss(o, 'bandpass', 1100, 600, 4, { a: 0.1, d: 0.7, v: 0.16 }); break;
      case 'army_of_the_forgotten': [110, 131, 165, 220, 262].forEach((f, i) => this.tone(o, 'sine', f, f * 1.03, { a: 0.4, d: 2.2, v: 0.13 }, i * 0.16)); this.tone(o, 'sine', 55, 55, { a: 0.02, d: 2.6, v: 0.4 }); this.hiss(o, 'bandpass', 500, 1500, 3, { a: 0.8, d: 1.4, v: 0.28 }); break;
      case 'divine_reckoning': [262, 392, 523, 659, 784].forEach((f, i) => this.tone(o, 'triangle', f, f, { a: 0.02, d: 1.9, v: 0.15 }, i * 0.04)); this.hiss(o, 'highpass', 5000, 900, 1, { d: 0.5, v: 0.5 }, 0.05); this.tone(o, 'sine', 72, 36, { d: 1.1, v: 0.5 }); break;
      case 'cataclysm': this.tone(o, 'sawtooth', 55, 220, { a: 0.5, d: 0.5, v: 0.2 }); this.hiss(o, 'lowpass', 300, 2600, 1, { a: 0.5, d: 0.6, v: 0.5 }); break;
      case 'rift_step': this.hiss(o, 'bandpass', 3400, 500, 2, { d: 0.22, v: 0.4 }); this.tone(o, 'sine', 990, 330, { d: 0.2, v: 0.14 }); break;
      case 'arcane_nova': this.tone(o, 'sine', 130, 48, { d: 0.7, v: 0.5 }); this.hiss(o, 'bandpass', 700, 3400, 1, { a: 0.02, d: 0.5, v: 0.5 }); [554, 831].forEach((f) => this.tone(o, 'triangle', f, f * 0.7, { d: 0.5, v: 0.1 })); break;
      case 'wild_hunt': [196, 294, 392].forEach((f, i) => this.tone(o, 'sawtooth', f, f * 1.01, { a: 0.12, d: 1.1, v: 0.08 }, i * 0.18)); this.tone(o, 'triangle', 98, 98, { a: 0.1, d: 1.6, v: 0.26 }); break;
      case 'final_account': this.hiss(o, 'bandpass', 380, 2600, 1, { a: 0.1, d: 0.5, v: 0.7 }); this.tone(o, 'sawtooth', 98, 36, { d: 0.9, v: 0.34 }, 0.08); this.tone(o, 'square', 1700, 1200, { d: 0.07, v: 0.05 }, 0.3); break;
      case 'shared_debt': this.tone(o, 'sawtooth', 147, 98, { a: 0.05, d: 0.8, v: 0.2 }); for (let i = 0; i < 4; i++) this.tone(o, 'square', 1200 + i * 90, 900, { d: 0.06, v: 0.05 }, i * 0.09); break;
    }
  }
  /** A deep spell went well, or did not. */
  outcome(well: boolean) { const o = this.out(undefined, well ? 0.6 : 0.1); if (!o) return; if (well) [523, 784, 1175].forEach((f, i) => this.tone(o, 'triangle', f, f, { a: 0.01, d: 0.7, v: 0.13 }, i * 0.05)); else this.tone(o, 'sine', 196, 147, { d: 0.25, v: 0.14 }); }
  ui(kind: 'open' | 'close' | 'click' | 'coin' | 'item' | 'equip' | 'potion' | 'error' | 'accept' | 'progress' | 'complete' | 'level' | 'death') {
    const o = this.out(undefined, kind === 'complete' || kind === 'level' || kind === 'death' ? 0.5 : 0); if (!o) return; const seq = (n: number[], gap: number, d: number, v: number, type: OscillatorType = 'triangle') => n.forEach((f, i) => this.tone(o, type, f, f, { a: 0.01, d, v }, i * gap));
    switch (kind) {
      case 'open': this.hiss(o, 'bandpass', 900, 1700, 1, { d: 0.12, v: 0.14 }); break; case 'close': this.hiss(o, 'bandpass', 1500, 700, 1, { d: 0.12, v: 0.12 }); break; case 'click': this.tone(o, 'triangle', 700, 520, { d: 0.05, v: 0.12 }); break;
      case 'coin': seq([1760, 2349, 2093], 0.05, 0.16, 0.09, 'sine'); break; case 'item': seq([587, 880], 0.06, 0.2, 0.12); break; case 'equip': this.tone(o, 'square', 320, 180, { d: 0.09, v: 0.1 }); this.hiss(o, 'highpass', 3200, 1800, 1, { d: 0.12, v: 0.16 }); break; case 'potion': [300, 420, 360, 520].forEach((f, i) => this.tone(o, 'sine', f, f * 1.5, { d: 0.09, v: 0.2 }, i * 0.08)); break;
      case 'error': seq([220, 185], 0.08, 0.12, 0.1, 'square'); break; case 'accept': seq([392, 523, 659], 0.09, 0.4, 0.15); break; case 'progress': seq([784, 988], 0.07, 0.25, 0.1); break; case 'complete': seq([392, 523, 659, 784, 1046], 0.1, 0.9, 0.15); break; case 'level': seq([262, 392, 523, 659, 784, 1046, 1318], 0.075, 1.3, 0.16); break; case 'death': seq([330, 262, 220, 165], 0.26, 1.2, 0.18); break;
    }
  }
  /** Slow modal score: D dorian outside, phrygian in the crypt, with drums while fighting. */
  update() {
    const c = this.ctx; if (!c || c.state !== 'running') return; if (this.windFilter) this.windFilter.frequency.setTargetAtTime(this.mood === 'crypt' ? 140 : 300 + Math.sin(c.currentTime * 0.23) * 140, c.currentTime, 0.6);
    if (this.nextNote < c.currentTime - 1) this.nextNote = c.currentTime + 0.05;
    while (this.nextNote < c.currentTime + 0.25) { this.compose(this.nextNote - c.currentTime); this.nextNote += this.mood === 'fight' ? 0.27 : 0.46; this.step++; }
  }
  private compose(at: number) {
    const s = this.step % 32, bar = Math.floor(this.step / 32) % 4, root = this.mood === 'crypt' ? [73.4, 77.8, 69.3, 73.4][bar] : [73.4, 87.3, 65.4, 98][bar], scale = this.mood === 'crypt' ? [1, 1.059, 1.189, 1.335, 1.498, 1.587] : [1, 1.122, 1.189, 1.335, 1.498, 1.682, 1.782];
    const g = this.ctx!.createGain(); g.gain.value = 0.55; g.connect(this.music); const w = this.ctx!.createGain(); w.gain.value = 0.5; g.connect(w).connect(this.verb);
    if (s % 16 === 0) for (const [m, v] of [[1, 0.16], [1.498, 0.09], [2, 0.08], [this.mood === 'crypt' ? 2.12 : 2.378, 0.05]]) this.tone(g, 'sawtooth', root * m, root * m, { a: 1.6, d: this.mood === 'fight' ? 4.6 : 7.6, v: v * 0.42 }, at);
    if (this.mood === 'fight') { if (s % 8 === 0 || s % 8 === 3 || s % 8 === 6) this.tone(g, 'sine', 95, 42, { d: 0.28, v: 0.6 }, at); if (s % 4 === 2) this.hiss(g, 'bandpass', 1300, 800, 1, { d: 0.09, v: 0.18 }, at); if (s % 2 === 0) this.tone(g, 'sawtooth', root * [1, 1, 1.189, 1, 1.335, 1, 1.189, 0.89][(s / 2) % 8], root, { d: 0.2, v: 0.12 }, at); return; }
    const pat = [0, 4, 2, -1, 3, -1, 1, -1, 4, 2, -1, 0, -1, 5, -1, 2], n = pat[(s + bar * 3) % 16];
    if (n >= 0 && (s % 2 === 0 || Math.random() < 0.45)) { const f = root * 4 * scale[n % scale.length]; this.tone(g, 'triangle', f, f, { a: 0.008, d: 1.7, v: 0.085 }, at); this.tone(g, 'sine', f * 2.01, f * 2, { a: 0.005, d: 0.7, v: 0.025 }, at); }
  }
  dispose() { void this.ctx?.close(); this.ctx = null; }
}
export const audio = new AudioEngine();
