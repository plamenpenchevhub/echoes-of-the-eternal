#!/usr/bin/env python3
"""Plays the game's own score with a free sampled orchestra and writes client/src/assets/music/*.mp3.

Every tune below was written for this game. The orchestra is MuseScore_General (MIT, partly CC0).
Needs numpy, scipy, ffmpeg and fluidsynth, and the sound font (Debian and Ubuntu: fluidsynth, musescore-general-soundfont-lossless).
Each file holds one pass and the echo after it. LOOPS in client/src/game/audio/music.ts says where the next pass starts.

  python3 scripts/compose-music.py [name ...]
"""
import re, struct, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

FONT = '/usr/share/sounds/sf2/MuseScore_General_Full.sf2'
OUT = Path(__file__).resolve().parent.parent / 'client/src/assets/music'
RATE, TAIL = 44100, 4.5
STEP = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def pitch(n):
    m = re.fullmatch(r'([A-G])([#b]?)(-?\d)', n); return STEP[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]] + 12 * (int(m[3]) + 1)

# name: (bank, program, place from left 0 to right 127, loudness, share of hall)
BAND = dict(
    violins=(20, 48, 38, 104, .5), violins2=(25, 49, 50, 80, .5), violas=(30, 49, 74, 100, .5), celli=(40, 49, 88, 92, .45), basses=(50, 49, 96, 96, .4),
    violinsFast=(20, 48, 38, 104, .4), celliFast=(40, 48, 86, 104, .3), bassesFast=(50, 48, 96, 100, .3), violasFast=(30, 48, 72, 96, .35), trem=(20, 44, 40, 100, .55), celliTrem=(40, 44, 88, 84, .5),
    pizz=(0, 45, 70, 100, .4), harp=(0, 46, 30, 118, .5), harpsi=(0, 6, 46, 122, .3), flute=(0, 73, 54, 86, .45), recorder=(0, 74, 56, 92, .4), oboe=(0, 68, 62, 86, .45), clarinet=(0, 71, 70, 84, .45), 
    horns=(0, 60, 44, 92, .55), trumpets=(0, 56, 78, 74, .5), trombones=(0, 57, 84, 86, .45), choir=(0, 52, 64, 112, .65), oohs=(0, 53, 64, 96, .7), organ=(0, 19, 64, 82, .6),
    timpani=(0, 47, 76, 104, .45), taiko=(0, 116, 60, 112, .35), drum=(8, 116, 64, 112, .4), toms=(0, 117, 44, 126, .4), bells=(0, 14, 30, 100, .7), church=(8, 14, 64, 70, .7), celesta=(0, 8, 34, 80, .6), cymbal=(0, 119, 64, 70, .5), kit=(128, 48, 64, 88, .45),
    guitar=(8, 25, 42, 122, .32), guitar2=(8, 25, 88, 112, .45), shaku=(0, 77, 70, 84, .75), pan=(0, 75, 56, 84, .65), kalimba=(0, 108, 34, 84, .6), pad=(0, 89, 64, 84, .5), glass=(0, 92, 64, 92, .7), fog=(0, 97, 64, 84, .6), piano=(8, 0, 58, 92, .7), solo=(0, 42, 72, 78, .5), fiddle=(8, 40, 46, 108, .55),
)

class Score:
    """Notes in beats. A tune is written as 'D4:1.5 E4 -:2': pitch, then length (the last one is kept), '-' for a rest, '+' joins pitches."""
    def __init__(s, bpm, bar, bars): s.bpm, s.bar, s.bars, s.notes, s.fades = bpm, bar, bars, {}, {}; s.rng = np.random.default_rng(7)
    def note(s, who, at, length, pitches, loud=.7, loose=1.):
        for p in pitches: s.notes.setdefault(who, []).append((at + s.rng.normal(0, .009) * loose, length, p, int(np.clip(127 * loud * (1 + s.rng.normal(0, .045)), 8, 127))))
    def tune(s, who, bar, text, loud=.7, up=0, hold=.97):
        """Leans on the first beat of a bar and lets phrases breathe."""
        at, n = (bar - 1) * s.bar, 1.
        for w in text.replace('|', ' ').split():
            name, _, d = w.partition(':'); n = float(d) if d else n
            if name != '-': s.note(who, at, n * hold, [pitch(x) + up for x in name.split('+')], loud * (1.07 if at % s.bar < .01 else 1 if at % 1 < .01 else .93))
            at += n
        return s
    def chords(s, who, bar, text, loud=.6, length=None):
        """One chord a bar unless `length` says otherwise."""
        d = length or s.bar
        for i, c in enumerate(text.split()):
            if c != '-': s.note(who, (bar - 1) * s.bar + i * d, d * 1.02, [pitch(x) for x in c.split('+')], loud, 1.5)
        return s
    def pick(s, who, bar, text, order, step=.5, loud=.55, hold=2.2):
        """Breaks chords up: `order` numbers the notes of each chord, '.' rests. Strings are damped when the chord changes."""
        for i, c in enumerate(text.split()):
            ps = [pitch(x) for x in c.split('+')]
            for j, o in enumerate(order.split()):
                if o != '.': s.note(who, (bar - 1 + i) * s.bar + j * step, min(step * hold, s.bar - j * step), [ps[int(o) % len(ps)] + 12 * (int(o) // len(ps))], loud * (1.12 if j == 0 else 1))
        return s
    def beat(s, who, bar, bars, note, pattern, step=.5, loud=.8):
        """'X' strong, 'x' normal, 'o' soft."""
        cells = pattern.replace(' ', '')
        for b in range(bars):
            for j in range(int(s.bar / step)):
                k = {'X': 1.15, 'x': .85, 'o': .5}.get(cells[(b * int(s.bar / step) + j) % len(cells)])
                if k: s.note(who, (bar - 1 + b) * s.bar + j * step, step, [pitch(note)], loud * k)
        return s
    def swell(s, who, *points):
        """Loudness from 0 to 1 at a bar number, joined by straight lines."""
        s.fades.setdefault(who, []).extend(points); return s

def midi(score, parts):
    """A file with up to sixteen players. Player ten is the drum kit."""
    ev, chan = [], [c for c in range(16) if c != 9]; tick = 480
    for who in parts:
        bank, prog, place, loud, _ = BAND[who]; c = 9 if bank == 128 else chan.pop(0)
        ev += [(0, 0, bytes([0xB0 | c, 0, bank & 127])), (0, 1, bytes([0xC0 | c, prog])), (0, 2, bytes([0xB0 | c, 10, place])), (0, 2, bytes([0xB0 | c, 7, loud])), (0, 2, bytes([0xB0 | c, 91, 0])), (0, 2, bytes([0xB0 | c, 93, 0]))]
        pts = sorted(score.fades.get(who, []))
        if pts:
            for q in np.arange(0, score.bars * score.bar + .1, .25): ev.append((int(q * tick), 3, bytes([0xB0 | c, 11, int(127 * np.clip(np.interp(q / score.bar + 1, [p[0] for p in pts], [p[1] for p in pts]), 0, 1))])))
        for at, d, p, v in score.notes[who]: a = max(0, int(at * tick)); ev += [(a, 5, bytes([0x90 | c, p, v])), (max(a + 20, int((at + d) * tick)), 4, bytes([0x80 | c, p, 0]))]
    ev.sort(key=lambda e: (e[0], e[1]))
    def var(n):
        out = [n & 127]; n >>= 7
        while n: out.insert(0, n & 127 | 128); n >>= 7
        return bytes(out)
    us = int(6e7 / score.bpm); data, last = b'\0\xff\x51\x03' + us.to_bytes(3, 'big'), 0
    for t, _, m in ev: data += var(t - last) + m; last = t
    data += var(tick * 12) + b'\xff\x2f\0'; return b'MThd' + struct.pack('>IHHH', 6, 0, 1, tick) + b'MTrk' + struct.pack('>I', len(data)) + data

def perform(score, parts, length):
    with tempfile.TemporaryDirectory() as d:
        Path(d, 'a.mid').write_bytes(midi(score, parts))
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.35', '-R', '0', '-C', '0', '-r', str(RATE), '-o', 'synth.midi-bank-select=gs', '-o', 'synth.polyphony=512', '-O', 'float', '-T', 'raw', '-F', f'{d}/a.raw', FONT, f'{d}/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        x = np.fromfile(f'{d}/a.raw', np.float32).reshape(-1, 2)
    out = np.zeros((length, 2), np.float32); n = min(length, len(x)); out[:n] = x[:n]; return out

def hall(seconds, dark, seed=3):
    """The echo of a room: a few early walls, then a tail that loses its high notes first."""
    n = int(seconds * RATE); t = np.arange(n) / RATE; rng = np.random.default_rng(seed); out = np.zeros((n, 2), np.float32)
    for ch in range(2):
        x = rng.normal(size=n); low = sosfilt(butter(1, dark, 'low', fs=RATE, output='sos'), x); out[:, ch] = (x * .16 * np.exp(-t * 13.8 / seconds) + low * np.exp(-t * 6.9 / seconds)) * np.minimum(1, t / .03)
        for at, k in zip(rng.uniform(.011, .07, 7), rng.uniform(.25, .7, 7)): out[int(at * RATE), ch] += k * 6
    out = sosfilt(butter(2, 130, 'high', fs=RATE, output='sos'), out, axis=0); return out / np.sqrt((out ** 2).sum(0)).mean()

def loudness(x):
    """Rough loudness: high-passed power of the louder three quarters of the piece, in decibels."""
    y = sosfilt(butter(2, 90, 'high', fs=RATE, output='sos'), x.mean(1)); n = RATE // 2; p = np.sort([(y[i:i + n] ** 2).mean() for i in range(0, len(y) - n, n)]); return 10 * np.log10(p[len(p) // 4:].mean() + 1e-9)

def mix(score, room, target=-19., tail=TAIL):
    """Players share microphones by how far away they sit, and each group gets its own share of the room."""
    length = int((score.bars * score.bar * 60 / score.bpm + tail) * RATE); groups = {}
    for who in score.notes: groups.setdefault(round(BAND[who][4] * 5), []).append(who)
    jobs = [(k, g[i:i + 14]) for k, g in groups.items() for i in range(0, len(g), 14)]
    with ThreadPoolExecutor(4) as pool: takes = list(pool.map(lambda j: perform(score, j[1], length), jobs))
    dry, wet = np.zeros((length, 2), np.float32), np.zeros((length, 2), np.float32)
    for (k, _), x in zip(jobs, takes): dry += x * (1 - k / 5 * .45); wet += x * (k / 5)
    ir = hall(*room); echo = np.stack([fftconvolve(wet[:, c] * .8 + wet[:, 1 - c] * .2, ir[:, c])[:length] for c in range(2)], 1)
    x = sosfilt(butter(2, 32, 'high', fs=RATE, output='sos'), dry + echo * .62, axis=0)
    x *= 10 ** ((target - loudness(x)) / 20)
    peak = np.abs(x).max(1); env = np.maximum.reduceat(peak, np.arange(0, length, 256)); need = np.minimum(1, .82 / np.maximum(env, 1e-6)); need = np.minimum.reduce([np.roll(need, k) for k in range(-6, 7)]); need = np.convolve(np.pad(need, 8, 'edge'), np.hanning(17) / 8, 'valid')
    x *= np.interp(np.arange(length), np.arange(len(need)) * 256 + 128, need)[:, None]; end = int(1.2 * RATE); x[-end:] *= np.linspace(1, 0, end)[:, None] ** 2; return np.clip(x, -.97, .97).astype(np.float32)

def save(x, path, rate='96k', mono=False):
    path.parent.mkdir(parents=True, exist_ok=True); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', *(['-ac', '1'] if mono else []), '-codec:a', 'libmp3lame', '-b:a', rate, str(path)], input=x.astype(np.float32).tobytes(), check=True)

# ---------- The pieces ----------
def title():
    """The Eternal: a horn call over low strings, taken up by the whole orchestra."""
    s = Score(76, 4, 28); A = 'D4:1.5 E4:.5 F4:1 A4 | Bb4:2 A4:1 F4 | C5:1.5 Bb4:.5 A4:1 F4 | G4:3 E4:1 | Bb4:1.5 A4:.5 G4:1 D4 | A4:2 F4:1 D4 | E4:1.5 F4:.5 G4:1 E4 | C#4:2 E4:2'
    s.chords('basses', 1, 'D2 D2 D2 A1', .6).chords('celli', 1, 'D3+A3 D3+A3 D3+Bb3 C#3+A3', .5); s.beat('timpani', 1, 4, 'D2', 'X...o.x. x...oxxx', loud=.6); s.pick('harp', 1, 'D3+A3+D4+F4+A4 D3+A3+D4+F4+A4 D3+Bb3+D4+G4+Bb4 C#3+A3+C#4+E4+A4', '0 1 2 3 4 3 2 1', loud=.5); s.tune('oohs', 3, 'D4+F4+Bb4:4 E4+A4:4', .5); s.tune('bells', 1, 'D4:8 D4:4 A3', .4)
    bass, mid = 'D2 Bb1 F2 C2 G2 F2 A1 A1', 'A3+D4+F4 Bb3+D4+F4 A3+C4+F4 G3+C4+E4 Bb3+D4+G4 A3+D4+F4 A3+C#4+E4 A3+C#4+G4'
    for at, full in ((5, 0), (13, 1)):
        s.chords('basses', at, bass, .62 + .15 * full).chords('celli', at, 'D3+A3 Bb2+F3 F3+C4 C3+G3 G3+D4 F3+A3 A2+E3 A2+E3', .55 + .15 * full).chords('violas', at, mid, .5 + .15 * full); s.pick('harp', at, 'D3+A3+D4+F4+A4 Bb2+F3+Bb3+D4+F4 F3+C4+F4+A4+C5 C3+G3+C4+E4+G4 G3+D4+G4+Bb4+D5 F3+A3+D4+F4+A4 A2+E3+A3+C#4+E4 A2+E3+A3+C#4+G4', '0 1 2 3 4 3 2 1', loud=.42)
    s.tune('horns', 5, A, .66).tune('oboe', 9, 'D5:2 Bb4:2 | C5:2 A4:2 | C#5:2 E5:2 | E5:3 -:1', .45)
    s.tune('violins', 13, A, .82, 12).tune('horns', 13, A, .7).tune('choir', 13, 'D4+F4+A4:4 D4+F4+Bb4:4 C4+F4+A4:4 C4+E4+G4:4 D4+G4+Bb4:4 D4+F4+A4:4 C#4+E4+A4:4 C#4+E4+G4:4', .62); s.beat('timpani', 13, 8, 'D2', 'X.....x. x...x.xx', loud=.7); s.tune('trombones', 13, 'D3:4 Bb2 F3 C3 G3 F3 A2:3 A2:1 A2:2 A2:1 A2', .6)
    # Bridge: the hope in the middle
    s.chords('basses', 21, 'Bb1 C2 D2 A1 Bb1 G1 A1 D2', .66).chords('celli', 21, 'Bb2+F3 C3+G3 D3+A3 A2+E3 Bb2+F3 G2+D3 A2+E3 D3+A3', .6).chords('violas', 21, 'D4+F4 E4+G4 F4+A4 E4+A4 D4+F4 D4+G4 C#4+E4 D4+F4', .55).chords('choir', 21, 'D4+F4+Bb4 E4+G4+C5 F4+A4+D5 E4+A4+C5 D4+F4+Bb4 D4+G4+Bb4 C#4+E4+A4 D4+F4+A4', .6)
    s.tune('violins', 21, 'F5:2 D5:1 F5 | G5:1.5 F5:.5 E5:1 G5 | A5:3 F5:1 | E5:2 C5:2 | D5:1.5 E5:.5 F5:1 D5 | Bb4:1.5 C5:.5 D5:1 G5 | E5:2 C#5:2 | D5:4', .74); s.tune('trumpets', 23, 'A4:1.5 A4:.5 D5:2 | C5:2 A4:2 | F4:2 Bb4:2', .55); s.pick('harp', 21, 'Bb2+F3+Bb3+D4+F4 C3+G3+C4+E4+G4 D3+A3+D4+F4+A4 A2+E3+A3+C4+E4 Bb2+F3+Bb3+D4+F4 G2+D3+G3+Bb3+D4 A2+E3+A3+C#4+E4 D3+A3+D4+F4+A4', '0 1 2 3 4 3 2 1', loud=.45); s.beat('timpani', 21, 8, 'D2', 'x.....o. o...x.xo', loud=.6); s.note('kit', 48, 3, [49], .6); s.note('kit', 80, 3, [49], .55); s.tune('bells', 28, 'D4:4', .5)
    return s.swell('choir', (1, .5), (13, .55), (17, .9), (20, 1), (21, .7), (24, 1), (27, .85), (29, .4)).swell('violins', (13, .8), (20, 1), (28, .9), (29, .5)).swell('horns', (5, .7), (8, 1), (12, .75), (13, 1)), (3.4, 2600)

def village():
    """Eldoria at peace: a court dance for harpsichord, recorder and plucked strings."""
    s = Score(104, 3, 48); A = 'B4:1 D5 G5 | F#5:1.5 E5:.5 D5:1 | E5 G5 B5 | E5:1.5 D5:.5 C5:1 |'; A1 = A + 'D5 B4 G4 | C5:1.5 B4:.5 A4:1 | A4 B4:.5 C5 D5 E5 | F#5:2 D5:1'; A2 = A + 'D5 G5 D5 | C5:.5 B4 A4:1 F#4 | G4:3 | G4:2 -:1'; B = 'E5:1.5 F#5:.5 G5:1 | F#5:2 D#5:1 | E5 B4 G4 | A4 C5 E5 | G5:1.5 F#5:.5 E5:1 | D5:2 B4:1 | C#5 E5 A5 | F#5:2 D5:1'
    CA1 = 'G3+B3+D4+G4 F#3+A3+D4+F#4 E3+B3+E4+G4 C3+G3+C4+E4 B2+G3+B3+D4 A2+E3+A3+C4 D3+A3+C4+F#4 D3+A3+C4+D4'; CA2 = 'G3+B3+D4+G4 F#3+A3+D4+F#4 E3+B3+E4+G4 C3+G3+C4+E4 B2+G3+B3+D4 D3+A3+C4+F#4 G2+D3+G3+B3 G2+D3+G3+B3'; CB = 'E3+B3+E4+G4 B2+F#3+B3+D#4 E3+B3+E4+G4 A2+E3+A3+C4 C3+G3+C4+E4 G2+D3+G3+B3 A2+E3+A3+C#4 D3+A3+C4+F#4'
    low = {CA1: 'G2 F#2 E2 C2 B1 A1 D2 D2', CA2: 'G2 F#2 E2 C2 B1 D2 G2 G2', CB: 'E2 B1 E2 A1 C2 G1 A1 D2'}
    for i, (c, m) in enumerate([(CA1, A1), (CA2, A2), (CB, B), (CA2, A2), (CB, B), (CA2, A2)]):
        at = 1 + i * 8; rich = i >= 3; s.pick('harpsi', at, c, '0 2 1 3 2 1', loud=.6 if i < 4 else .5, hold=1.3)
        for k, n in enumerate(low[c].split()): p = pitch(n); s.note('pizz', (at - 1 + k) * 3, .8, [p + 12], .7); s.note('pizz', (at - 1 + k) * 3 + 2, .6, [pitch(c.split()[k].split('+')[1])], .4); s.note('basses', (at - 1 + k) * 3, 2.6, [p], .42 if i else .3)
        s.tune({0: 'recorder', 1: 'flute', 2: 'oboe', 3: 'violins', 4: 'solo', 5: 'flute'}[i], at, m, .68, -12 if i == 4 else 0)
        if rich: s.chords('violas', at, ' '.join('+'.join(x.split('+')[1:3]) for x in c.split()), .42).chords('celli', at, ' '.join(x.split('+')[0] for x in c.split()), .45)
        if i in (1, 5): s.tune('clarinet', at, 'G4:3 F#4 G4 G4 G4 F#4 D4 D4', .42)
        if i == 3: s.tune('flute', at, 'D5:3 A5 G5 G5 -:3 -:3 B5:1 A5 G5 G5:2 -:1', .4)
        if i == 5: s.tune('violins', at, m, .5); s.pick('harp', at, c, '. . 3 . . 2', loud=.4)
        if i in (3, 5): s.beat('kit', at, 8, 'F#3', 'o...x.', loud=.22)
    return s.swell('violas', (25, .7), (33, .85), (49, .8)), (1.9, 3400)

def wilds():
    """The open road: harp, oboe and distant horns."""
    s = Score(88, 4, 28); ca = 'D3+A3+D4+F4 C3+G3+C4+E4 B2+G3+B3+D4 D3+A3+D4+F4 F3+C4+F4+A4 C3+G3+C4+E4 G2+D3+G3+B3 A2+E3+A3+C4'; cb = 'Bb2+F3+Bb3+D4 F3+C4+F4+A4 C3+G3+C4+E4 D3+A3+D4+F4 Bb2+F3+Bb3+D4 F3+C4+F4+A4 G2+D3+G3+Bb3 A2+E3+A3+C#4'
    A = 'A4:1.5 D5:.5 E5:1 F5 | E5:1.5 D5:.5 C5:2 | D5:1 B4 G4 B4 | A4:3 -:1 | C5:1.5 D5:.5 F5:1 A5 | G5:1.5 F5:.5 E5:2 | D5:1 E5:.5 D5 B4:1 G4 | A4:4'; B = 'D5:2 F5 | A5:1.5 G5:.5 F5:2 | E5:1 G5 C6 G5 | F5:2 D5 | D5:1 F5 Bb5:2 | A5:1.5 G5:.5 F5:1 C5 | Bb4 D5 G5 F5 | E5:3 C#5:1'
    s.pick('harp', 1, 'D3+A3+D4+F4 D3+A3+C4+E4', '0 1 2 3 4 3 2 1', loud=.5); s.tune('pan', 1, 'A5:3 G5:.5 E5 D5:4', .4)
    for at, c in ((3, ca), (11, cb), (19, ca)):
        s.pick('harp', at, c, '0 1 2 3 4 3 2 1' if at != 11 else '0 2 1 3 2 4 3 2', loud=.46); roots = [x.split('+') for x in c.split()]
        s.chords('celli', at, ' '.join('+'.join(r[:2]) for r in roots), .42).chords('violas', at, ' '.join('+'.join(r[2:]) for r in roots), .4); s.chords('basses', at, ' '.join(r[0][:-1] + str(int(r[0][-1]) - 1) for r in roots), .45)
    s.tune('oboe', 3, A, .66).tune('horns', 6, 'F3+A3:2 G3+C4:2', .4).tune('horns', 9, 'D4:2 B3:2 | C4:4', .42)
    s.tune('violins', 11, B, .7).tune('solo', 11, 'F3:4 A3 G3 A3 | D3:2 F3 | F3:4 | G3:2 Bb3 | A3:4', .55); s.beat('timpani', 11, 8, 'D2', '........ ......xo', loud=.35); s.tune('horns', 15, 'D4:2 F4 | F4 C4 | Bb3 D4 | C#4:4', .5)
    s.tune('flute', 19, A, .66).tune('violins2', 19, 'F4:4 G4 G4 F4 A4 G4 G4 E4', .45).tune('clarinet', 19, 'D4:2 F4 | G4 E4 | D4:4 | F4 | A4:2 F4 | E4 G4 | D4:4 | E4', .42); s.tune('horns', 23, 'A3+C4:4 G3+C4 G3+B3 A3+C4', .45); s.tune('oboe', 26, '-:2 E5:1 C5 | D5:4 | -:4', .4)
    s.pick('harp', 27, 'D3+A3+D4+F4 D3+A3+C4+E4', '0 1 2 3 4 3 2 1', loud=.42); s.chords('celli', 27, 'D3+A3 D3+A3', .35)
    return s.swell('violins', (11, .7), (15, 1), (18, .8), (19, .5)).swell('horns', (3, .6), (15, .9), (19, .7), (27, .7)), (2.8, 3000)

def dark():
    """Lands gone wrong: a twelve-string guitar, hand drums and something breathing far away."""
    s = Score(70, 4, 28)
    riffs = ['E2:.5 B2 E3 F#3 G3:1 B2:.5 E3', 'E2:.5 C3 E3 G3 B3:1 F#3:.5 E3', 'E2:.5 B2 F3 A3 G3:1 F3:.5 B2', 'E2:.5 B2 E3:1.5 D3:.5 B2 G2']; high = ['-:2 E4:.25 F#4 G4:1.5', '-:3 B3:.5 C4', '-:1.5 F4:.5 E4:2', '-:4']
    for i in range(7):
        for k in range(4):
            if i == 3 and k < 3: continue
            s.tune('guitar', 1 + i * 4 + k, riffs[(k + (i == 5)) % 4], .7 - .08 * (i in (0, 6)), hold=2.6)
            if i in (1, 2, 4, 5): s.tune('guitar2', 1 + i * 4 + k, high[k], .5, hold=3)
    # In the middle the guitar falls silent and only slow strings are left
    s.tune('solo', 13, 'E3:3 F3:1 | G3:2 F3:1 D3 | E3:4 | B2:4', .62).chords('basses', 13, 'E2 D2 C2 B1', .5).chords('oohs', 13, 'E3+B3 F3+B3 E3+C4 D#3+B3', .45)
    for i in range(7): s.note('pad', i * 16, 16.4, [pitch('E2'), pitch('B2')], .5); s.note('fog', i * 16 + 8, 9, [pitch('E3') + (1 if i % 2 else 0)], .4)
    s.tune('shaku', 7, 'B4:1 C5:.5 B4:2.5 | G4:1 F#4 E4:2', .55).tune('shaku', 19, 'E5:2 F5:.5 E5:1.5 | D5:1 B4:3', .5).tune('shaku', 23, 'B4:1.5 G4:.5 F4:2 | E4:4', .5); s.tune('fiddle', 21, 'E4:4 F4 | G4:2 F4 | D#4:4', .42)
    for at, n in ((5, 8), (17, 8)): s.beat('taiko', at, n, 'C2', 'X.....o. ..x...o.', loud=.62); s.beat('toms', at, n, 'E3', '...o..x. .o....xo', loud=.5); s.beat('toms', at, n, 'B3', '.......o ...o.o..', loud=.38); s.beat('kit', at, n, 'F#3', '..o...o. ..o...oo', loud=.18)
    s.beat('drum', 25, 4, 'C2', 'X....... ........', loud=.5); s.tune('kalimba', 9, '-:2 E5:.5 B4 G4 F4 | -:4 | -:1 B4:.5 C5 E5:2 | -:4', .4); s.tune('church', 13, 'E3:16', .4).tune('church', 25, 'E3:16', .35); s.chords('glass', 21, 'E4+B4 F4+B4 E4+G4 D#4+B4', .35)
    return s.swell('pad', (1, .6), (13, 1), (17, .7), (29, .6)).swell('fog', (1, .7), (29, .7)).swell('fiddle', (21, .4), (23, 1), (25, .3)).swell('oohs', (13, .3), (15, 1), (17, .3)), (4.2, 1700)

def crypt():
    """Below ground: no beat, only stone, bells and voices that never quite make a chord."""
    s = Score(56, 4, 18)
    for i in range(0, 18, 3): s.note('basses', i * 4, 12.3, [pitch('C2')], .55); s.note('pad', i * 4, 12.3, [pitch('C2'), pitch('G2')], .5)
    s.chords('oohs', 1, '- C3+G3+Db4 - C3+Eb3+Ab3 - B2+G3+C4 - C3+G3+Db4 B2+F3+D4 - Ab2+Eb3+C4 G2+Db3+B3 - C3+G3+Db4 - F3+Ab3+B3 E3+G3+C4 -', .55); s.chords('choir', 9, 'B3+F4 - C4+Eb4 B3+Db4', .4)
    for b, n in ((1, 'C4'), (4, 'G3'), (7, 'Db4'), (10, 'C4'), (13, 'Ab3'), (16, 'B3')): s.note('bells', (b - 1) * 4, 8, [pitch(n)], .45)
    for b, n in ((2, 'C1+C2'), (6, 'Db1+Ab1'), (11, 'C1+G1'), (15, 'B1+F2')): s.note('piano', (b - 1) * 4 + 1, 8, [pitch(x) for x in n.split('+')], .55)
    s.tune('harp', 3, '-:1 C4:.5 Db4 G4:2 | -:4 | -:2 Ab4:.5 G4 Db4:1', .42).tune('harp', 12, 'C5:.5 B4 G4 Eb4 Db4:2 | -:4 | -:1 G3:.5 Ab3 Db4 C4:1.5', .4); s.tune('solo', 5, 'C3:3 Db3:1 | G3:2 F3 | Eb3:1.5 Db3:.5 C3:2 | B2:4', .5).tune('solo', 14, 'G3:3 Ab3:1 | F3:2 Db3 | C3:4', .48); s.tune('celesta', 8, '-:1 G5 -:1 Db5 | -:4 | C5:1 -:3', .3).tune('celesta', 17, '-:2 Ab5:1 G5', .28)
    s.chords('trem', 9, 'C5+Db5 B4+C5 C5+Eb5 B4+Db5', .35).chords('celliTrem', 9, 'C3+Db3 B2+C3 C3+Eb3 G2+Db3', .45); s.note('drum', 32, 2, [pitch('C2')], .55); s.note('drum', 47, 1, [pitch('C2')], .4); s.note('drum', 48, 2, [pitch('C2')], .7); s.chords('glass', 4, 'G4+Ab4 - - G4+C5 - - - - Db4+G4 - - B3+C4', .3)
    return s.swell('trem', (9, .1), (11, .7), (12.8, 1), (13, 0)).swell('celliTrem', (9, .2), (12.9, 1), (13, 0)).swell('oohs', (1, .5), (2, .4), (2.6, 1), (4, .5), (9, .8), (12, 1), (15, .6), (17, .9), (19, .3)).swell('choir', (9, .3), (12, 1), (13, .2)), (5.2, 1500)

def fight():
    """Steel: driving low strings and drums with a horn theme over them."""
    s = Score(146, 4, 32); os = {'D': 'D3 D3 F3 D3 D3 G3 D3 A3', 'Bb': 'Bb2 Bb2 D3 Bb2 Bb2 F3 Bb2 D3', 'C': 'C3 C3 E3 C3 C3 G3 C3 E3', 'G': 'G2 G2 Bb2 G2 G2 D3 G2 Bb2', 'A': 'A2 A2 C#3 A2 A2 E3 A2 G3'}
    form = 'D D Bb C D D G A  D D Bb C D D G A  Bb C D D Bb C A A  D Bb G A D Bb A A'.split()
    for i, c in enumerate(form):
        t = os[c].split(); s.tune('celliFast', i + 1, ' '.join(f'{n}:.5' for n in t), .82, hold=.7); s.note('bassesFast', i * 4, .8, [pitch(t[0]) - 12], .85); s.note('bassesFast', i * 4 + 1.5, .8, [pitch(t[0]) - 12], .7); s.note('bassesFast', i * 4 + 3, .8, [pitch(t[0]) - 12], .75)
        if i >= 8: s.tune('violasFast', i + 1, ' '.join(f'{n}:.5' for n in t), .6, 12, hold=.6)
    s.beat('taiko', 1, 32, 'C2', 'X..x..x. X..x..xx', loud=.82); s.beat('drum', 1, 32, 'C2', 'X....... x.....x.', loud=.75); s.beat('toms', 9, 24, 'G3', '..o.o..o .oo.oxox', loud=.55); s.beat('kit', 9, 24, 'D2', '..o...o. ..o..xoo', loud=.35)
    T = 'D4:1.5 A3:.5 D4:1 E4 | F4:1.5 E4:.5 D4:2 | D4:1.5 F4:.5 Bb4:2 | A4:1 G4 E4:2 | D4:1.5 A3:.5 D4:1 F4 | A4:3 F4:1 | G4:1.5 F4:.5 D4:1 Bb3 | C#4:2 E4'
    s.tune('horns', 9, T, .85).tune('trombones', 9, T, .6, -12); s.tune('trombones', 1, '-:4 | -:3 A2:.5 A2 | D3:1 -:3 | -:2 C3:.5 C3 E3:1 | D3 -:3 | -:3 A2:.5 A2 | Bb2:1.5 Bb2:.5 G2:2 | A2:1 A2 A2 A2', .7)
    s.tune('violinsFast', 17, 'F5:1.5 D5:.5 F5:2 | G5:1.5 E5:.5 G5:2 | A5:1 G5:.5 F5 E5:1 F5 | D5:4 | F5:1.5 D5:.5 Bb5:2 | G5:1.5 C6:.5 G5:2 | A5:3 G5:1 | E5:2 C#5', .8).tune('choir', 17, 'D4+F4+Bb4:4 E4+G4+C5 D4+F4+A4 D4+F4+A4 D4+F4+Bb4 E4+G4+C5 E4+A4+C#5 E4+A4+C#5', .7).tune('trumpets', 17, 'Bb4:2 F4 | C5 G4 | D5:3 A4:1 | D5:4 | Bb4:2 D5 | C5 E5 | C#5:4 | A4:1 A4 A4 A4', .55)
    s.tune('violinsFast', 25, 'D5:.5 E5 F5 G5 A5:2 | Bb5:.5 A5 G5 F5 D5:2 | G5:.5 F5 E5 D5 Bb4:2 | A4:.5 B4 C#5 D5 E5 F5 G5 E5 | D5 E5 F5 G5 A5:2 | Bb5:.5 A5 G5 F5 D5:2 | C#5:.5 E5 A5 E5 C#5 E5 A5 E5 | A5:1 G5 E5 C#5', .78).tune('horns', 25, 'A3+D4:4 Bb3+D4 G3+Bb3 A3+C#4 D4+F4 D4+F4 A3+E4:2 C#4+E4 | A3:1 A3 C#4 E4', .78).tune('choir', 25, 'D4+A4:4 D4+Bb4 D4+G4 E4+A4 F4+A4+D5 F4+Bb4+D5 E4+A4+C#5 E4+A4+C#5', .7)
    for b in (9, 17, 25): s.note('kit', (b - 1) * 4, 3, [49], .7)
    return s, (1.7, 3000)

def boss():
    """The hour of judgement: a choir that spits its words, an organ and war drums."""
    s = Score(126, 4, 28); prog = 'C3+G3+C4+Eb4 C3+G3+C4+Eb4 Db3+Ab3+Db4+F4 C3+G3+C4+Eb4 Ab2+Eb3+Ab3+C4 F3+C4+F4+Ab4 Db3+Ab3+Db4+F4 G2+D3+G3+B3'.split()
    s.note('organ', 0, 16, [pitch(x) for x in 'C2+C3+G3'.split('+')], .7); s.tune('bells', 1, 'C4:8 G3:8', .6); s.beat('timpani', 1, 4, 'C2', 'X...x... x..xx.xx', loud=.8); s.beat('taiko', 1, 4, 'C2', 'X..x..x. X..xX.xx', loud=.8); s.tune('celliFast', 1, 'C3:.5 C3 C3 Db3 C3 C3 Eb3 C3 | C3 C3 C3 Db3 C3 G3 F#3 G3 | C3 C3 C3 Db3 C3 C3 Eb3 C3 | F3 Eb3 Db3 C3 B2 D3 F3 G3', .8, hold=.7)
    for r in range(3):
        at = 5 + r * 8
        for i, c in enumerate(prog):
            p = [pitch(x) for x in c.split('+')]; b = (at - 1 + i) * 4; low = p[0] - 12
            s.note('bassesFast', b, 1.4, [low], .85); s.note('bassesFast', b + 1.5, 1.2, [low], .75); s.note('bassesFast', b + 3, .9, [low], .75)
            for j, o in enumerate((0, 0, 1, 0, 0, 2, 1, 0)): s.note('celliFast', b + j * .5, .35, [p[o]], .8 if j in (0, 3, 6) else .65)
            if r != 1:  # The words: long, short short, long
                for t, d in ((0, .9), (1, .4), (1.5, .4), (2, 1.6)): s.note('choir', b + t, d, p[1:], .82); s.note('trombones', b + t, d * .8, [p[0], p[1]], .7)
                s.note('organ', b, 4, [low, p[0]] + p[2:], .55)
            else: s.note('oohs', b, 4.1, p[1:], .7); s.note('trem', b, 4.1, [p[2] + 12, p[3] + 12], .5); s.note('organ', b, 4, [low], .5)
    M = 'C5:1.5 D5:.5 Eb5:1 G5 | F5:.5 Eb5 D5:1 C5:2 | Db5:1.5 Eb5:.5 F5:1 Ab5 | G5:3 Eb5:1 | C6:1.5 Bb5:.5 Ab5:1 Eb5 | F5:1.5 G5:.5 Ab5:2 | F5:1 Db5 Ab4 Db5 | D5:2 B4'
    s.tune('horns', 13, M, .85, -12).tune('solo', 13, M, .6, -12); s.tune('violinsFast', 21, M, .85).tune('trumpets', 21, M, .62, -12).tune('horns', 21, M, .75, -12)
    s.beat('taiko', 5, 24, 'C2', 'X..x..x. X.xx..xx', loud=.85); s.beat('drum', 5, 24, 'C2', 'X....... X.....X.', loud=.8); s.beat('timpani', 5, 8, 'C2', 'X......x X..x.xxx', loud=.65); s.beat('timpani', 21, 8, 'C2', 'X......x X..x.xxx', loud=.7); s.beat('toms', 13, 16, 'G3', '..o.o..o oxo.oxox', loud=.5)
    for b in (5, 13, 21): s.note('kit', (b - 1) * 4, 3, [49], .75); s.note('church', (b - 1) * 4, 6, [pitch('C3')], .55)
    return s, (2.8, 2400)

PIECES = dict(title=title, village=village, wilds=wilds, dark=dark, crypt=crypt, fight=fight, boss=boss)
if __name__ == '__main__':
    for name in sys.argv[1:] or PIECES:
        s, room = PIECES[name](); over = [(w, max(n[0] + n[1] for n in l)) for w, l in s.notes.items() if max(n[0] for n in l) >= s.bars * s.bar]
        x = mix(s, room, -20 if name in ('dark', 'crypt') else -18.5 if name in ('fight', 'boss') else -19); save(x, OUT / f'{name}.mp3')
        print(f"{name}: next pass after {s.bars * s.bar * 60 / s.bpm:.4f} s, {len(x) / RATE:.1f} s long, {sum(map(len, s.notes.values()))} notes, loudness {loudness(x):.1f} dB, peak {np.abs(x).max():.2f}{', too long: ' + str(over) if over else ''}")
