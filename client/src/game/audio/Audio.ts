import { ABILITIES, type AbilityId, type School } from '@echoes/shared';
import ambienceFile from '../../assets/ambience.mp3';
import soundsFile from '../../assets/sounds.mp3';
import { decode, fetchSound } from './files';
import { Jukebox } from './music';
import type { Track } from './score';
import list from './sounds.json';

type Effect = keyof typeof list.effects; type Around = 'day' | 'night' | 'crypt'; type Spot = { x: number; z: number };
interface How { /** Loudness. */ v?: number; /** Speed, which also makes it higher or deeper. */ rate?: number; /** Seconds to wait. */ after?: number; /** Echo, from 0 to 1. */ echo?: number }
const EFFECTS = list.effects as unknown as Record<Effect, [at: number, long: number][]>, AROUND = list.ambience as unknown as Record<Around | 'water', [at: number, long: number]>;
/** The most sounds at once. Later ones are left out, because nobody can tell thirty apart. */
const MOST = 30;

/** What each spell sounds like. Spells that are missing here use the sound of their school, and ultimates its great version. */
const CAST: Partial<Record<AbilityId, Effect[]>> = {
  holy_strike: ['blade', 'holy'], shield_bash: ['clang', 'physical'], divine_shield: ['ward'], consecration: ['holy_great'], healing_light: ['heal'], verdict: ['holy_great'], answering_shield: ['ward'], road_of_light: ['holy', 'blink'],
  frost_nova: ['frost_great'], lightning_strike: ['storm_great'], arcane_shield: ['ward'], mirror_page: ['ward'], final_sentence: ['arcane_great'], rift_step: ['blink'], arcane_nova: ['arcane_great'],
  swift_shot: ['bow'], venom_arrow: ['bow', 'nature'], winds_grace: ['dodge', 'heal'], rain_of_arrows: ['arrows'], forty_first_arrow: ['bow', 'arcane'], fox_step: ['dodge'], wild_hunt: ['howl', 'nature_great'],
  cleave: ['heavy', 'blade'], rend: ['blade', 'blood'], blood_howl: ['warcry'], crimson_feast: ['blade', 'blood'], whirlwind: ['whirl'], red_reckoning: ['heavy', 'blood'], open_guard: ['ward'], shared_debt: ['chains', 'blood'], final_account: ['heavy', 'blood_great'],
  shadow_strike: ['blade', 'shadow'], umbral_daggers: ['blade', 'vanish'], crippling_cut: ['blade'], veil_of_shadows: ['vanish'], deaths_embrace: ['blade', 'shadow_great'], crimson_chains: ['chains', 'blood'],
  quiet_work: ['blade', 'whisper'], other_side: ['vanish'], two_places: ['vanish', 'blade'], boiling_point: ['blood_great'], red_cup: ['ward', 'blood'], even_trade: ['chains', 'blood_great'],
  closing_hedge: ['heavy', 'nature_great'], standing_stone: ['ward', 'nature'], hold_ground: ['heavy', 'nature_great'], true_name: ['whisper', 'shadow_great'], stand_in: ['ward', 'whisper'], quiet_field: ['whisper', 'shadow_great'],
  wild_cleave: ['heavy', 'blade'], natures_embrace: ['heal', 'nature'], spirit_companion: ['summon', 'nature'], wraithcall: ['summon', 'whisper'], spirit_ward: ['ward'], soul_chains: ['chains', 'shadow'],
};

/** Plays recorded effects, the sounds of the surroundings and the music. `scripts/make-sounds.py` and `scripts/compose-music.py` make the files. */
export class AudioEngine {
  private ctx: AudioContext | null = null; private master!: GainNode; private sfx!: GainNode; private echo!: GainNode; private amb!: GainNode; private music: Jukebox | null = null;
  private vol = { master: 0.7, sfx: 0.8, music: 0.5 }; private sounds: AudioBuffer | null = null; private around: AudioBuffer | null = null; private skip = { sounds: 0, around: 0 };
  private loops = new Map<Around | 'water', GainNode>(); private wet = 0; private here: Around | null = null; private track: Track = 'title'; private playing = 0; private last = new Map<Effect, number>(); private recent = new Map<Effect, number>();
  private ear = { x: 0, z: 0, rx: 1, rz: 0 };

  /** Fetches the effects early, so that the first click can already be heard. The page is silent while it is hidden. */
  prepare() {
    const first = () => this.unlock(); for (const e of ['pointerdown', 'pointerup', 'click', 'keydown']) window.addEventListener(e, first, { capture: true });
    document.addEventListener('visibilitychange', () => this.suspend(document.hidden));
    const start = (b: AudioBuffer) => { const d = b.getChannelData(0); for (let i = 0; i < 8000; i++) if (Math.abs(d[i]) > 0.3) return i / b.sampleRate; return 0; };
    void fetchSound(soundsFile).then(decode).then((b) => { this.sounds = b; this.skip.sounds = start(b); }).catch(() => {});
    void fetchSound(ambienceFile).then(decode).then((b) => { this.around = b; this.skip.around = start(b); this.surround(); }).catch(() => {});
  }
  /** Browsers only allow sound after a click or key press. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx, limit = c.createDynamicsCompressor(); limit.threshold.value = -9; limit.ratio.value = 8; limit.attack.value = 0.004; limit.release.value = 0.2;
    this.master = c.createGain(); this.master.gain.value = this.vol.master; this.master.connect(limit).connect(c.destination); this.sfx = c.createGain(); this.sfx.connect(this.master); this.amb = c.createGain(); this.amb.connect(this.master);
    const hall = c.createConvolver(), long = Math.floor(c.sampleRate * 2.4), ir = c.createBuffer(2, long, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let low = 0; for (let i = 0; i < long; i++) { const t = i / long; low += (Math.random() * 2 - 1 - low) * (0.5 - 0.4 * t); d[i] = low * (1 - t) ** 3; } }
    hall.buffer = ir; this.echo = c.createGain(); this.echo.connect(hall).connect(this.sfx);
    this.music = new Jukebox(c, this.master); this.music.play(this.track); this.applyVolume(); this.surround();
  }
  setVolume(master: number, sfx: number, music: number) { this.vol = { master, sfx, music }; this.applyVolume(); }
  private applyVolume() { if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.vol.master, t, 0.05); this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.05); this.amb.gain.setTargetAtTime(this.vol.sfx, t, 0.05); this.music!.volume = this.vol.music; }
  /** Which piece plays, and what can be heard all around. Menus have no surroundings. */
  setScene(track: Track, place: Around | null) { if (track !== this.track) { this.track = track; this.music?.play(track); } if (place !== this.here) { this.here = place; this.surround(); } }
  /** How loud the nearest water is, from 0 to 1. */
  setWater(v: number) { if (Math.abs(v - this.wet) < 0.01 && v !== 0) return; if (v !== this.wet) { this.wet = v; this.surround(); } }
  private surround() {
    const c = this.ctx; if (!c || !this.around) return;
    for (const k of Object.keys(AROUND) as (Around | 'water')[]) {
      const want = k === 'water' ? this.wet * 0.8 : k === this.here ? 1 : 0; let g = this.loops.get(k); if (!g && !want) continue;
      if (!g) { const s = c.createBufferSource(), [at, long] = AROUND[k]; g = c.createGain(); g.gain.value = 0; s.buffer = this.around; s.loop = true; s.loopStart = at + this.skip.around; s.loopEnd = s.loopStart + long; s.connect(g).connect(this.amb); s.start(0, s.loopStart + Math.random() * long); this.loops.set(k, g); }
      g.gain.setTargetAtTime(want, c.currentTime, k === 'water' ? 0.4 : 1.2);
    }
  }
  /** Where the camera stands, and which way is right. */
  setListener(x: number, z: number, rx: number, rz: number) { const l = Math.hypot(rx, rz) || 1; this.ear = { x, z, rx: rx / l, rz: rz / l }; }
  suspend(on: boolean) { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()); }

  private play(name: Effect, at?: Spot, { v = 1, rate = 1, after = 0, echo = 0 }: How = {}) {
    const c = this.ctx; if (!c || !this.sounds || c.state !== 'running' || this.playing >= MOST) return;
    let pan = 0; if (at) { const dx = at.x - this.ear.x, dz = at.z - this.ear.z, d = Math.hypot(dx, dz); v *= Math.max(0, 1 - d / 38) ** 1.6; if (v < 0.02) return; pan = Math.min(1, d / 5) * 0.65 * ((dx * this.ear.rx + dz * this.ear.rz) / (d || 1)); }
    // Ten wolves bitten by one spell are not ten times as loud
    const t = c.currentTime + after, before = this.recent.get(name) ?? -1; if (Math.abs(t - before) < 0.035) return; this.recent.set(name, t);
    const takes = EFFECTS[name]; let i = Math.floor(Math.random() * takes.length); if (takes.length > 1 && i === this.last.get(name)) i = (i + 1) % takes.length; this.last.set(name, i);
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.sounds; s.playbackRate.value = rate * (takes.length > 1 ? 0.95 + Math.random() * 0.1 : 1); g.gain.value = v; p.pan.value = pan; s.connect(g).connect(p).connect(this.sfx);
    const wet = Math.max(echo, this.here === 'crypt' ? 0.4 : 0); let w: GainNode | null = null; if (wet) { w = c.createGain(); w.gain.value = wet; p.connect(w).connect(this.echo); }
    this.playing++; s.onended = () => { this.playing--; p.disconnect(); w?.disconnect(); }; s.start(t, takes[i][0] + this.skip.sounds, takes[i][1]);
  }

  swing(at?: Spot, heavy = false) { this.play(heavy ? 'heavy' : 'swing', at); }
  hit(at: Spot, crit = false, bone = false) { this.play(bone ? 'bone' : 'hit', at); if (crit) this.play('crit', at); }
  hurt() { this.play('hurt'); }
  bow(at: Spot) { this.play('bow', at); }
  growl(at: Spot) { this.play('growl', at); }
  rattle(at: Spot) { this.play('rattle', at); }
  /** A creature dies. */
  fall(at: Spot, kind: 'beast' | 'bones' | 'body', boss = false) { this.play(({ beast: 'yelp', bones: 'collapse', body: 'fall' } as const)[kind], at, { rate: boss ? 0.65 : 1 }); if (boss) this.play('boom', at, { after: 0.4, echo: 0.6 }); }
  boss() { this.play('boss', undefined, { echo: 0.4 }); }
  /** A blow that a shield turned, or one that was expected. */
  clang(at: Spot, dull = false) { this.play(dull ? 'thud' : 'clang', at); }
  whisper(at: Spot) { this.play('whisper', at); }
  song(at: Spot) { this.play('song', at, { echo: 0.5 }); }
  /** Stone closing behind the player. */
  door() { this.play('door'); }
  boom(at: Spot) { this.play('boom', at); }
  footstep(surface: 'soft' | 'stone', v = 1) { this.play(surface === 'stone' ? 'stonestep' : 'step', undefined, { v: Math.min(1, v * 0.8) }); if (v > 1.5) this.play('land', undefined, { v: 0.8 }); }
  wings(at: Spot) { this.play('crow', at); }
  splash(at: Spot) { this.play('splash', at); }
  /** Somebody else's day, heard from a long way off. */
  memory() { this.play('memory', undefined, { echo: 0.4 }); }
  /** A place found for the first time. */
  place() { this.play('place'); }
  stone() { this.play('waystone', undefined, { echo: 0.3 }); }
  jump() { this.play('jump'); }
  dodge() { this.play('dodge'); }
  /** Echo powers, miracles and curses. Deeper than a spell of the same school. */
  power(school: School, at: Spot) { this.play(school, at, { rate: 0.82, echo: 0.35 }); }
  ability(id: AbilityId, at: Spot) { const a = ABILITIES[id]; (CAST[id] ?? [a.kind === 'ultimate' ? (`${a.school}_great` as Effect) : a.school]).forEach((n, i) => this.play(n, at, { v: i ? 0.8 : 1, after: i * 0.05 })); }
  /** A deep spell went well, or did not. */
  outcome(well: boolean) { this.play(well ? 'good' : 'bad'); }
    ui(kind: 'open' | 'close' | 'click' | 'coin' | 'item' | 'equip' | 'potion' | 'error' | 'accept' | 'progress' | 'complete' | 'level' | 'death') { this.play(kind, undefined, { rate: kind === 'close' ? 0.95 : 1 }); }
  dispose() { this.music?.stop(); void this.ctx?.close(); this.ctx = null; }
}
export const audio = new AudioEngine();
