#!/usr/bin/env python3
"""Layers free recordings into the game's sound effects, and plays the short fanfares with the orchestra of compose-music.py.

Reads two npm packages, unpacked side by side in one folder: game-sound-effects 0.2.6 (CC0 sounds) and @nice2dev/assets-audio 1.x (CC0 sounds).
Writes client/src/assets/sounds.mp3 and ambience.mp3, and the list of what is where, client/src/game/audio/sounds.json.

  mkdir -p /tmp/s && cd /tmp/s && npm pack game-sound-effects @nice2dev/assets-audio   # then unpack each into its own folder
  python3 scripts/make-sounds.py /tmp/s/<folder of the first>/package /tmp/s/<folder of the second>/package
"""
import importlib.util, json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
import numpy as np
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

HERE = Path(__file__).resolve().parent; spec = importlib.util.spec_from_file_location('music', HERE / 'compose-music.py'); music = importlib.util.module_from_spec(spec); spec.loader.exec_module(music)
RATE, Score = music.RATE, music.Score; ROOT = HERE.parent / 'client/src'
G, N = (Path(p) for p in sys.argv[1:3]); G, N = G / 'public/sounds', N / 'files/sfx'; rng = np.random.default_rng(11)
SHORT = {'o': G / 'opengameart', 'r': G / 'rpg-audio', 'i': G / 'impact-sounds', 's': G / 'sci-fi-sounds', 'f': G / 'freesound', 'u': G / 'interface-sounds', 'c': G / 'casino-audio', 'n': N / 'foley', 'w': N / 'weapons', 'm': N / 'magic', 'a': N / 'ambience'}

@lru_cache(None)
def raw(name):
    k, f = name.split('/'); p = SHORT[k] / f'{f}.mp3'
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-f', 'f32le', '-ac', '1', '-ar', str(RATE), '-'], capture_output=True, check=True).stdout, np.float32)
    loud = np.flatnonzero(np.abs(x) > .02 * np.abs(x).max()); return x[max(0, loud[0] - 60):loud[-1] + 1] / np.abs(x).max()
def take(name, v=1., rate=1., low=None, high=None, cut=None, skip=0., back=False, rise=0.):
    """One recording: volume, speed (below 1 is slower and deeper), filters, length, start."""
    x = raw(name)[int(skip * RATE):]
    if rate != 1: x = resample_poly(x, 1000, int(round(1000 * rate)))
    if cut: x = x[:int(cut * RATE)].copy(); n = min(len(x), int(min(.25, cut * .4) * RATE)); x[-n:] *= np.linspace(1, 0, n) ** 1.5
    if back: x = x[::-1]
    if low: x = sosfilt(butter(2, low, 'low', fs=RATE, output='sos'), x)
    if high: x = sosfilt(butter(2, high, 'high', fs=RATE, output='sos'), x)
    x = x / (np.abs(x).max() + 1e-9) * v
    if rise: n = min(len(x), int(rise * RATE)); x[:n] *= np.linspace(0, 1, n) ** 2
    return x.astype(np.float32)
def thump(f0, f1, d, v=1.):
    """A deep blow that recordings of small things lack."""
    t = np.arange(int(d * RATE)) / RATE; f = f1 + (f0 - f1) * np.exp(-t * 18); return (np.sin(2 * np.pi * np.cumsum(f) / RATE) * np.exp(-t * 5 / d) * np.minimum(1, t / .003) * v).astype(np.float32)
def rush(f0, f1, d, v=1., q=.5, peak=.4):
    """Moving air: noise swept from one pitch to another."""
    n = int(d * RATE); t = np.linspace(0, 1, n); x = rng.normal(size=n); out = np.zeros(n); k = 24
    for i in range(k):
        c = f0 * (f1 / f0) ** ((i + .5) / k); band = sosfilt(butter(1, [c * (1 - q * .6), min(c * (1 + q), RATE * .45)], 'band', fs=RATE, output='sos'), x); out += band * np.maximum(0, 1 - np.abs(t * k - i - .5)) / np.sqrt(c)
    env = np.minimum(t / peak, (1 - t) / (1 - peak)) ** 1.5; out *= env; return (out / np.abs(out).max() * v).astype(np.float32)
def layer(*parts):
    """Plays things on top of each other. A pair is (seconds, sound)."""
    ps = [p if isinstance(p, tuple) else (0, p) for p in parts]; out = np.zeros(max(int(a * RATE) + len(x) for a, x in ps), np.float32)
    for a, x in ps: out[int(a * RATE):int(a * RATE) + len(x)] += x
    return out
def room(x, seconds=1.2, dark=2500, k=.35):
    ir = music.hall(seconds, dark)[:, 0]; y = np.concatenate([x, np.zeros(int(seconds * RATE * .8), np.float32)]); return (y + fftconvolve(y, ir)[:len(y)] * k * 1.6).astype(np.float32)
def grit(x, k=2.): return np.tanh(x / np.abs(x).max() * k).astype(np.float32)
def play(bpm, bars, write, hall=(2., 3000), tail=1.6, bar=4):
    s = Score(bpm, bar, bars); write(s); return music.mix(s, hall, -18, tail).mean(1)

def effects():
    E = {}; put = lambda name, v, *xs: E.setdefault(name, []).extend((v, x) for x in xs)
    # Steel and arrows
    put('swing', .5, *(layer(rush(500, 2600, .24, .8, .5, .55), take(f'r/{k}', .28, r, high=900)) for k, r in (('knifeSlice', .8), ('knifeSlice2', .85), ('knifeSlice', 1.), ('knifeSlice2', .7))))
    put('heavy', .62, *(layer(rush(260, 1500, .36, 1, .6, .6), take(f'r/{k}', .3, .55), (.05, thump(110, 60, .25, .3))) for k in ('knifeSlice', 'knifeSlice2')))
    put('hit', .8, *(layer(take(f'i/impactPunch_{p}', .9, r), take(f'o/squish-{q}', .32, .8, low=5000), take(f'r/{k}', .35, .9), thump(150, 55, .16, .7)) for p, q, k, r in (('heavy_000', 1, 'knifeSlice', .9), ('heavy_002', 3, 'knifeSlice2', .85), ('medium_001', 4, 'knifeSlice', .8), ('heavy_003', 5, 'chop', .95), ('medium_004', 2, 'chop', .75))))
    put('bone', .75, *(layer(take(f'i/impactWood_{p}', .8, r), take(f'o/twig_snap-{q}', .4, .8, cut=.3), take(f'n/plates-hit-{j}', .18, 1.2), thump(170, 80, .1, .4)) for p, q, j, r in (('heavy_000', 1, 2, 1.1), ('medium_002', 2, 4, .9), ('heavy_003', 1, 6, .95), ('medium_004', 2, 7, 1.05))))
    put('crit', .9, *(layer(take(f'i/impactPunch_{p}', 1, .7), take(f'n/sword-{s}', .5, .8), take('o/squish-2', .4, .7), thump(130, 38, .38, 1), (.02, take('i/impactPlate_heavy_001', .4, .6))) for p, s in (('heavy_001', 3), ('heavy_004', 8))))
    put('clang', .7, *(room(layer(take(f'n/sword-metal-{a}', .9, .9), take(f'i/impactMetal_heavy_00{b}', .6, .8), thump(180, 90, .1, .5)), .7, 4000, .2) for a, b in ((1, 0), (4, 2), (6, 4))))
    put('thud', .7, *(layer(take(f'i/impactPlate_heavy_00{a}', .9, .7, low=2600), take('i/impactWood_heavy_002', .5, .7), thump(120, 60, .2, .7)) for a in (0, 3)))
    put('hurt', .75, *(layer(take(f'i/impactPunch_heavy_00{a}', 1, .72), take(f'r/clothBelt{b}', .4, .9), take('n/hit-helmet-2', .3, .8), thump(120, 45, .22, .8), (.03, take(f'o/breath-{c}', .35, .7))) for a, b, c in ((0, '', 1), (1, '2', 2), (4, '', 2))))
    put('bow', .6, *(layer(take('w/bow-release', .9, r), take('r/handleSmallLeather', .22, 1.3, cut=.2), (.05, take('w/arrow-whoosh', .7, r)), (.03, rush(2600, 900, .3, .3, .3, .2))) for r in (1., .92, 1.08)))
    put('arrows', .6, layer(*((.08 + i * .3 + float(rng.uniform(0, .12)), layer(take('w/arrow-whoosh', .5, float(rng.uniform(.85, 1.2))), (.26, take('w/arrow-hit', .8, float(rng.uniform(.8, 1.1)))))) for i in range(10))))
    # Bodies
    put('step', .3, *(layer(take(f'i/footstep_grass_00{i}', .8, .85), take(f'i/impactSoft_medium_00{i}', .25, .8, low=900), rush(2600, 1100, .13, .3, .8, .3), take(f'o/leaves-{i % 3 + 1}', .14, 1.1, cut=.14, skip=.2)) for i in range(5)))
    put('stonestep', .5, *(room(layer(take(f'i/footstep_concrete_00{i}', .9, .85), take(f'r/clothBelt', .1, 1.4, cut=.12)), .5, 2200, .14) for i in range(5)))
    put('land', .55, layer(take('i/impactSoft_heavy_001', .9, .75), take('r/dropLeather', .6, .8), take('i/footstep_grass_002', .5, .7), thump(100, 50, .18, .6)))
    put('jump', .34, layer(take('r/cloth2', .8, .9), rush(300, 1000, .22, .4)), layer(take('r/cloth3', .8, .85), rush(280, 900, .24, .4)))
    put('dodge', .5, layer(rush(300, 1700, .32, .8, .6, .35), take('r/cloth4', .6, .8), (.2, take('i/impactSoft_medium_003', .5, .8))), layer(rush(260, 1500, .34, .8, .6, .35), take('r/cloth1', .6, .8), (.22, take('i/impactSoft_heavy_003', .45, .9))))
    # Creatures
    put('growl', .7, layer(take('o/roar-4', .8, 1.25), take('o/dog-3', .7, .62)), layer(take('o/roar-5', .8, 1.4), take('o/dog-4', .6, .55)), layer(take('o/dog-1', .8, .6), (.2, take('o/dog-3', .8, .7)), take('o/roar-5', .4, 1.7)))
    put('yelp', .6, layer(take('o/dog-5', .8, .8), (.12, take('o/roar-5', .6, 1.6, low=2500)), (.35, take('i/impactSoft_heavy_002', .5, .7))), layer(take('o/dog-2', .8, .75), (.3, take('i/impactSoft_heavy_000', .5, .7))))
    put('howl', .6, room(take('f/wolf_howl-1', 1, .92, low=4000, cut=3.6), 2, 1800, .4))
    bones = lambda n, spread, seed: layer(*((float(a), take(f"{['i/impactWood_light_00', 'c/dice-throw-', 'i/impactWood_medium_00'][i % 3]}{[i % 5, i % 3 + 1, i % 5][i % 3]}", .35 + .4 * (i % 2), .8 + .1 * (i % 4), cut=.4)) for i, a in enumerate(np.sort(np.random.default_rng(seed).uniform(0, spread, n)))))
    put('rattle', .55, *(room(layer(bones(6, .4, k), take(f'o/zombie-{z}', .28, .75, low=1500, cut=.8)), .9, 2000, .25) for k, z in ((1, 5), (2, 4), (3, 3))))
    put('collapse', .7, *(room(layer(take('i/impactWood_heavy_001', .6, .8), (.05, bones(11, .75, k)), (.5, take('i/impactPlate_medium_001', .3, .8)), take(f'o/zombie-{z}', .4, .7, low=1800, cut=1)), 1, 2000, .25) for k, z in ((4, 2), (5, 4))))
    put('fall', .5, *(layer(take(f'o/zombie-{z}', .7, r, low=3000, cut=.9), (.42, take('r/dropLeather', .6, .7)), (.45, take('i/impactSoft_heavy_004', .9, .65)), (.5, take(f'n/plates-hit-{p}', .4, .8))) for z, r, p in ((5, 1.05, 5), (4, .95, 3), (2, 1.15, 1), (3, 1., 9))))
    put('crow', .5, layer(take('o/crow-1', .8, .95), (.5, take('o/crow-1', .6, .82)), take('o/wing_flap-2', .6, .9), (.3, take('o/wing_flap-2', .5, 1.)), (.62, take('o/wing_flap-2', .4, 1.05))))
    put('splash', .6, take('o/splash-4', 1, .85), take('o/splash-1', 1, .8))
    put('whisper', .45, room(layer(take('o/breath-3', .8, .8, high=500), (.25, take('o/hiss-1', .3, .6, back=True, rise=.4)), (.6, take('o/breath-1', .5, .7))), 2, 2400, .7))
    # Places and things
    put('door', .9, room(layer(take('n/stone-drag-hit-1', .9, .6), take('f/gate-2', .3, .6, low=2500, cut=1.4), (.9, thump(80, 34, .7, 1)), (.88, take('i/impactPlate_heavy_002', .5, .45, low=1500))), 2.2, 1500, .5))
    put('boom', .9, *(room(layer(take(f's/explosionCrunch_00{a}', .8, .62, low=3500), take(f'o/ground_slam-{b}', .7, .6), thump(100, 30, .6, 1), (.12, take('n/stones-hit-1', .4, .7))), 1.2, 1500, .3) for a, b in ((0, 1), (3, 4))))
    put('click', .28, take('i/impactWood_light_002', 1, 1.25, cut=.12), take('i/impactWood_light_003', 1, 1.15, cut=.12))
    put('open', .4, layer(take('r/bookOpen', 1, .95), take('r/handleSmallLeather2', .3, 1))); put('close', .4, layer(take('r/bookClose', 1, .95)))
    put('page', .4, take('r/bookFlip1', 1, .95, skip=.2), take('r/bookFlip2', 1, .95), take('r/bookFlip3', 1, 1.))
    put('coin', .5, take('r/handleCoins', 1, .95), take('r/handleCoins2', 1, .95), layer(take('r/handleCoins', .7, 1.1), (.05, take('c/chips-stack-2', .3, .8))))
    put('item', .5, layer(take('r/dropLeather', .7, 1.1), (.04, take('r/metalClick', .5, .8)), (.05, take('n/sword-metal-3', .25, 1.5, high=1500))), layer(take('r/clothBelt', .8, 1), (.05, take('r/metalLatch', .4, 1.))))
    put('equip', .55, layer(take('r/drawKnife2', .8, .85), (.12, take('r/beltHandle1', .5, 1)), (.22, take('r/metalLatch', .6, .8))), layer(take('n/plates-slide-2', .7, 1), (.12, take('r/beltHandle2', .6, .9)), (.25, take('n/helmet-set-down-1', .5, .9))))
    put('potion', .6, layer(take('o/pop-2', .6, .8), (.12, take('o/drink-2', .9, .9)), (.45, take('o/drink-4', .9, .85)), (.75, take('o/breath-2', .35, .7))), layer(take('o/pop-4', .6, .8), (.12, take('o/drink-4', .9, .95)), (.42, take('o/drink-2', .9, .85)), (.72, take('o/breath-1', .3, .75))))
    put('error', .4, layer(take('i/impactWood_medium_001', .8, .6, low=1200), (.09, take('i/impactWood_medium_003', .7, .5, low=1000))))
    # Spells: one small and one great sound for every kind of power, and a few of their own
    air = lambda f0, f1, d, v=.5: rush(f0, f1, d, v, .6, .35); choir = lambda ch, bpm=70, who='choir', v=.8: play(bpm, 1, lambda s: (s.note(who, 0, 2.2, [music.pitch(p) for p in ch.split('+')], v), s.swell(who, (1, .5), (1.2, 1), (1.6, .2))), (2, 2600), 1.)
    glow = lambda *ns: play(110, 1, lambda s: [s.note(w, i * .22, 2, [music.pitch(n)], .7) for i, n in enumerate(ns) for w in ('harp', 'celesta')], (2, 4200), 1.)
    put('holy', .6, layer(glow('D5', 'A5', 'D6') * .9, take('n/sword-5', .3, 1.1), air(700, 3000, .4, .3)), layer(glow('A4', 'E5', 'A5') * .9, take('n/sword-7', .3, 1.), air(600, 2800, .4, .3)))
    put('holy_great', .85, layer(choir('D4+F#4+A4+D5') * 1.4, glow('D5', 'F#5', 'A5', 'D6') * .7, (.05, take('i/impactBell_heavy_001', .5, .6)), air(300, 4000, .9, .4), thump(90, 40, .7, .7)))
    put('heal', .55, layer(glow('G4', 'B4', 'D5', 'G5') * .9, choir('G4+B4+D5', 80, 'oohs') * .7, take('m/sparkle', .15, .7)))
    put('ward', .6, layer(take('s/forceField_001', .5, .6, low=3000, cut=.9), take('i/impactBell_heavy_003', .5, .5, cut=1.2), choir('D4+A4', 80, 'oohs') * .6, air(300, 1600, .6, .4)))
    put('arcane', .55, layer(take('o/magic-2', .7, .8), take('o/portal-2', .5, .7), air(1600, 400, .4, .35), thump(200, 70, .2, .4)), layer(take('o/magic-3', .7, .75), take('o/portal-4', .5, .8), air(1800, 500, .4, .35), thump(190, 70, .2, .4)))
    put('arcane_great', .85, layer(take('o/magic-4', .7, .6), (.1, take('o/portal-1', .6, .5)), take('s/forceField_004', .35, .5, low=2500, cut=1.4), (.25, thump(120, 32, .8, 1)), (.25, take('s/lowFrequency_explosion_000', .6, .8, low=1600, cut=1.4))))
    put('fire', .65, layer(take('s/thrusterFire_002', .5, .75, low=2600, cut=.8), air(300, 1800, .6, .8), take('o/campfire-3', .5, 1.1, cut=.7), thump(120, 50, .3, .6)), layer(take('s/thrusterFire_000', .5, .8, low=2600, cut=.8), air(260, 1600, .65, .8), take('o/campfire-2', .5, 1.2, cut=.7), thump(110, 45, .3, .6)))
    put('fire_great', .95, room(layer(air(200, 1500, .7, .6), (.35, take('s/explosionCrunch_002', .9, .5, low=3500)), (.35, thump(110, 28, 1, 1)), (.4, take('o/campfire-1', .5, .9, cut=1.5)), (.4, take('s/lowFrequency_explosion_001', .7, .7, low=1200, cut=1.8))), 1.4, 1600, .3))
    put('frost', .55, layer(take('o/ice-4', .8, .9), take('i/impactGlass_medium_001', .4, .8), air(3500, 1200, .5, .35)), layer(take('o/ice-3', .8, 1), take('i/impactGlass_light_003', .4, .8), air(3500, 1300, .5, .35)))
    put('frost_great', .8, room(layer(take('o/ice-2', .9, .75), (.1, take('i/impactGlass_heavy_002', .6, .6)), (.2, take('o/ice-1', .7, .8)), air(5000, 900, .9, .5), thump(100, 40, .5, .7)), 1.4, 5000, .3))
    put('storm', .7, layer(take('o/electric-1', .6, .9, cut=.6, skip=1.), take('s/laserLarge_002', .15, .4, low=3000), air(4000, 600, .3, .6), thump(110, 40, .5, .7)), layer(take('o/electric-1', .6, .8, cut=.6, skip=2.6), air(4500, 700, .3, .6), thump(105, 40, .5, .7)))
    put('storm_great', .95, layer(take('o/electric-1', .5, .7, cut=.35, skip=1.), (.03, rush(7000, 500, .25, 1, .9, .06)), (.05, take('o/thunder-1', 1, .9, skip=.5, cut=2.8)), (.05, thump(90, 28, 1.1, 1))))
    put('shadow', .6, layer(take('o/whoosh-3', .5, .6, cut=.8, low=1800, back=True, rise=.3), take('o/hiss-2', .3, .5, low=3000), (.25, thump(130, 45, .4, .8)), choir('D3+Eb3', 90, 'oohs') * .5), layer(take('o/hiss-3', .35, .5, low=2800, back=True, rise=.3), air(1500, 200, .6, .5), (.3, thump(120, 42, .4, .8)), choir('C3+Db3', 90, 'oohs') * .5))
    put('shadow_great', .85, room(layer(choir('C3+G3+Db4+Gb4', 60) * 1.3, take('o/breath-3', .4, .5, low=1800, cut=2), (.1, take('o/zombie-1', .3, .5, low=1200)), (.5, thump(90, 30, 1, 1)), air(1200, 150, 1.4, .5)), 2, 1500, .4))
    put('nature', .55, layer(take('o/leaves-1', .7, .9), take('o/twig_snap-2', .4, .7), take('r/creak2', .35, .7, cut=.6), thump(110, 60, .25, .5)), layer(take('o/leaves-3', .7, .85), take('o/twig_snap-1', .4, .7), take('r/creak3', .35, .7, cut=.6), thump(105, 60, .25, .5)))
    put('nature_great', .85, room(layer(take('o/leaves-2', .6, .7), take('r/creak1', .5, .45), (.15, take('n/stone-drag-hit-3', .7, .5)), (.3, take('o/roar-2', .5, .8, low=1800, cut=1.8)), (.35, thump(80, 32, 1, 1))), 1.4, 1800, .35))
    put('blood', .6, layer(take('o/squish-4', .8, .6), take('o/bubbles-5', .4, .7), thump(75, 48, .28, 1), (.22, thump(70, 45, .3, .8)), air(900, 250, .4, .3)), layer(take('o/squish-1', .8, .6), take('o/bubbles-2', .4, .7), thump(75, 48, .28, 1), (.22, thump(70, 45, .3, .8)), air(1000, 280, .4, .3)))
    put('blood_great', .85, room(layer(choir('C3+Eb3+Gb3+C4', 66) * 1.1, take('o/squish-2', .6, .5), *((.05 + i * .42, thump(74, 42, .34, 1 if i % 2 == 0 else .7)) for i in range(4)), (.2, take('o/bubbles-1', .3, .6, cut=1.2, low=1500))), 1.4, 1600, .3))
    put('physical', .65, layer(rush(300, 1700, .3, .7, .6, .5), (.12, take('i/impactPlate_heavy_004', .6, .7)), (.12, thump(130, 50, .25, .8))), layer(rush(280, 1500, .3, .7, .6, .5), (.12, take('n/sword-metal-2', .6, .8)), (.12, thump(130, 50, .25, .8))))
    put('physical_great', .9, room(layer(take('o/ground_slam-2', .8, .6), take('i/impactMetal_heavy_001', .5, .5), take('n/stones-hit-2', .6, .7), thump(100, 30, .8, 1)), 1.2, 2000, .3))
    put('blade', .65, *(layer(rush(700, 3600, .22, .7, .5, .5), take(f'n/sword-{k}', .55, .95), take('r/knifeSlice2', .5, .9)) for k in (1, 6, 10)))
    put('whirl', .6, layer(*((i * .42, layer(rush(300, 1700, .4, .8, .6, .5), take(f'r/knifeSlice{["", "2"][i % 2]}', .25, .6))) for i in range(6))))
    put('chains', .6, layer(take('o/chain-3', .8, .7), (.12, take('o/chain-1', .9, .75)), (.2, take('i/impactMetal_medium_002', .4, .6)), thump(110, 50, .3, .6)))
    put('vanish', .55, layer(take('o/whoosh-4', .5, .55, low=2500), air(1800, 200, .7, .7), take('r/cloth4', .5, .7), take('o/hiss-4', .25, .5, low=2500)))
    put('warcry', .8, room(layer(take('o/roar-4', .9, .95), take('o/roar-1', .6, 1.1, cut=1.2), thump(100, 60, .4, .5)), 1.2, 2200, .3)); put('summon', .65, layer(take('o/portal-3', .4, .5), choir('E3+B3+E4', 70, 'oohs') * 1., air(200, 1200, 1.1, .5), (.5, thump(100, 45, .5, .7))))
    put('blink', .5, layer(take('o/portal-1', .7, 1.1), air(3000, 500, .25, .6)))
    # Fanfares
    P = music.pitch
    def level(s): s.tune('trumpets', 1, 'D4:.5 F#4 A4 D5:1.5 C#5:.5 D5:3', .85).tune('horns', 1, 'A3:.5 D4 F#4 F#4+A4:1.5 E4+A4:.5 F#4+A4:3', .85).tune('trombones', 1, 'D3:1.5 D3:1.5 A2:.5 D3:3', .8).tune('choir', 1, '-:1.5 D4+F#4+A4:1.5 C#4+E4+A4:.5 D4+F#4+A4+D5:3', .8).tune('timpani', 1, 'D2:.5 D2 D2 D2:1.5 A2:.5 D2:.25 D2 D2 D2 D2:2', .8).tune('bells', 1, '-:1.5 D5:2 D5:3', .6); s.note('kit', 1.5, 3, [49], .7); s.note('kit', 3.5, 3, [49], .6); s.tune('harp', 1, '-:3.5 D4:.125 E4 F#4 A4 B4 D5 E5 F#5 A5 B5 D6:1', .7)
    def complete(s): s.tune('horns', 1, 'G3+D4:1 C4+E4:.5 D4+F#4 D4+G4:3', .8).tune('trumpets', 1, '-:2 B4:3', .5).tune('violins', 1, 'B4:1 C5:.5 D5 G5:3', .7).tune('celli', 1, 'G2:1 C3:.5 D3 G2:3', .7).tune('harp', 1, '-:1.5 G4:.125 A4 B4 D5 G5 A5 B5 D6 G6:1', .7).tune('timpani', 1, 'G2:2 G2:2', .6).tune('bells', 1, '-:2 G4:3', .5)
    def accept(s): s.tune('horns', 1, 'D4:.75 A3:.25 D4+F4:2.5', .75).tune('celli', 1, 'D3:1 D3+A3:2.5', .55).tune('harp', 1, '-:1 D4:.25 F4 A4 D5:1.5', .7).tune('drum', 1, 'C2:1 C2:2', .5)
    def progress(s): s.tune('harp', 1, 'A4:.25 D5 F5:1.5', .75).tune('celesta', 1, '-:.5 F5:1.5', .4)
    def place(s): s.tune('horns', 1, 'G3+D4:1.5 A3+E4:.5 B3+F#4:3', .7).tune('violins', 1, '-:2 B4+D5+F#5:3', .5).tune('celli', 1, 'E3:2 G2+D3:3', .6).tune('harp', 1, '-:1 E4:.25 G4 B4 D5 F#5 G5 B5 D6:1.5', .65).tune('choir', 1, '-:2 B3+D4+F#4:3', .5); s.swell('violins', (1.4, .4), (1.8, 1), (2.2, .5))
    def waystone(s): s.tune('harp', 1, 'E4:.2 B4 E5 F#5 B5 E6:2', .65).tune('celesta', 1, '-:.4 B4:.2 E5 F#5 B5:2', .6).tune('oohs', 1, 'E4+B4:4', .7).tune('glass', 1, 'E4+B4:4', .7).tune('basses', 1, 'E2:4', .6)
    def memory(s): s.tune('celesta', 1, 'A5:1 F5:.5 G5 E5:1.5 D5:.5 | A4:1 C5:.5 D5:2.5', .55).tune('oohs', 1, 'D4+F4+A4:4 A3+D4+F4:4', .6).tune('harp', 1, 'D3:.5 A3 D4 F4 C3 G3 C4 E4 | Bb2 F3 Bb3 D4 D3+A3:2', .45).tune('glass', 1, 'D5+A5:8', .5)
    def death(s): s.tune('solo', 1, 'A3:1.5 G3:.5 F3:1 E3 | D3:4', .8).tune('oohs', 1, 'D3+A3+D4+F4:4 D3+G#3+B3+D4:1.5 D3+A3+D4:2.5', .8).tune('basses', 1, 'D2:4 D2:4', .7).tune('church', 1, 'D3:4 D3:4', .7).tune('timpani', 1, 'D2:.25 D2 D2 D2:3.25 D2:4', .6)
    def doom(s): s.tune('trombones', 1, 'C2+G2:1 Db2+Ab2:1 C2+Gb2:3', .95).tune('horns', 1, 'C3:1 Db3 C3+Gb3:3', .9).tune('choir', 1, 'C3+C4:1 Db3+Db4 C3+Gb3+C4+Gb4:3', .9).tune('taiko', 1, 'C2:.5 C2 C2 C2 C2:3', .9).tune('drum', 1, 'C2:2 C2:3', .9).tune('timpani', 1, '-:1 C2:.25 C2 C2 C2 C2:3', .8); s.note('kit', 2, 3, [49], .7)
    def song(s): s.tune('oohs', 1, 'E4:.75 G4:.25 F#4:.5 B4:1 A4:.5 E4:1.5', .8).tune('glass', 1, 'E4:4', .5)
    def good(s): s.tune('harp', 1, 'D5:.15 F#5 A5 D6:1.2', .75).tune('bells', 1, 'D5:1.5', .5).tune('horns', 1, 'D4+F#4+A4:1.2', .5)
    def bad(s): s.tune('pizz', 1, 'Eb3+A2:.5 D3+Ab2:1', .8).tune('bassesFast', 1, 'Eb2:.4 D2:.8', .6)
    for name, v, bpm, bars, f, hall in (('level', .9, 118, 2, level, (2.4, 3000)), ('complete', .75, 112, 2, complete, (2.2, 3000)), ('accept', .6, 100, 1, accept, (2, 2600)), ('progress', .5, 120, 1, progress, (1.8, 3400)), ('place', .7, 92, 2, place, (2.6, 3000)), ('waystone', .65, 100, 1, waystone, (3, 3400)), ('memory', .6, 72, 2, memory, (3.4, 2600)), ('death', .85, 66, 2, death, (3.4, 1800)), ('song', .5, 84, 1, song, (3, 2600)), ('good', .55, 110, 1, good, (2, 3400)), ('bad', .5, 110, 1, bad, (1, 1500))): put(name, v, play(bpm, bars, f, hall, 1.4))
    put('boss', .95, layer(play(76, 2, doom, (2.8, 1800), 1.2), (.1, take('o/roar-3', .55, .62, low=2200)), (1.55, take('o/roar-2', .5, .7, low=1800))))
    return E

def finish(v, x):
    x = sosfilt(butter(2, 35, 'high', fs=RATE, output='sos'), x); x = x / np.abs(x).max(); x = grit(x, 1.5); end = np.flatnonzero(np.abs(x) > .006)[-1] + 1; x = x[:end]; n = min(len(x), int(.03 * RATE)); x[-n:] *= np.linspace(1, 0, n); m = min(20, len(x)); x[:m] *= np.linspace(0, 1, m); return x / np.abs(x).max() * v
def loop(x, seconds, seam=1.5):
    """Lets the end melt into the start."""
    n, k = int(seconds * RATE), int(seam * RATE); x = np.tile(x, int(np.ceil((n + k) / len(x))))[:n + k]; w = np.linspace(0, 1, k); out = x[:n].copy(); out[:k] = x[:k] * np.sqrt(w) + x[n:n + k] * np.sqrt(1 - w); return out
def even(x, v): x = x / np.sqrt((x ** 2).mean()) * v; return np.tanh(x * 2) / 2
def surroundings():
    drips = layer(np.zeros(int(16 * RATE), np.float32), *((a, take(f'f/drip-{k}', .5, r, cut=2.4, high=500)) for a, k, r in ((1.2, 2, .8), (6.1, 4, .7), (11.3, 1, .75)))); d = lambda x: x[:int(17.5 * RATE)]
    return dict(day=even(loop(take('o/forest-5', 1, 1) * .8 + 0, 13.2), .07) + even(loop(take('o/wind-4', 1, .9, low=1200), 13.2), .035), night=even(loop(take('o/crickets-2', 1, .9), 13.2), .045) + even(loop(take('o/wind-4', 1, .7, low=900), 13.2), .035),
                crypt=even(loop(take('o/wind-1', 1, .5, low=500), 16), .09) + room(d(drips), 2.6, 2200, .8)[:16 * RATE] * .22, water=even(loop(take('o/water_flow-2', 1, .8), 7), .12))

def strip(items, path, rate):
    """One file with everything in a row. It starts with a click, so the game can measure how much silence its decoder adds."""
    gap = int(.07 * RATE); click = np.zeros(int(.12 * RATE), np.float32); click[:24] = .9; parts, at, where = [click], len(click), {}
    for name, x in items: where.setdefault(name, []).append([round(at / RATE, 4), round(len(x) / RATE, 4)]); parts += [x.astype(np.float32), np.zeros(gap, np.float32)]; at += len(x) + gap
    x = np.concatenate(parts); music.save(np.stack([x, x], 1), path, rate, mono=True); return where, at / RATE
if __name__ == '__main__':
    E = effects(); items = [(n, finish(v, x)) for n, l in E.items() for v, x in l]; where, long = strip(items, ROOT / 'assets/sounds.mp3', '80k'); amb, far = strip(surroundings().items(), ROOT / 'assets/ambience.mp3', '72k')
    (ROOT / 'game/audio/sounds.json').write_text(json.dumps({'effects': where, 'ambience': {k: v[0] for k, v in amb.items()}}, separators=(',', ':')) + '\n'); print(f'{len(where)} effects, {len(items)} takes, {long:.0f} s; surroundings {far:.0f} s')
