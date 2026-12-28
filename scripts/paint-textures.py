#!/usr/bin/env python3
"""
Paints the hand-painted look of the world: client/src/assets/surfaces.webp and client/src/assets/leaves.webp.
Everything is original and made here from noise, shapes and brush strokes. The results are committed, so you only need this to change them.

    pip install numpy scipy pillow
    python3 scripts/paint-textures.py [name of one surface, to try it out]

surfaces.webp  One 512 px square per surface, stacked from top to bottom in the order of SURFACES. Keep in step with SURFACE in client/src/game/render/surfaces.ts.
               A pixel is a multiplier for the colour of the model, stored at half strength, so 0.5 (188 in sRGB) leaves a colour alone.
leaves.webp    Cut-out leaves, needles, grass and flowers in 4 x 2 cells, at the same half strength, with transparency.
"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates, uniform_filter
from scipy.spatial import cKDTree

N, OUT = 1024, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../client/src/assets')
Y, X = np.mgrid[0:N, 0:N].astype(np.float32)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lerp = lambda a, b, t: a + (b - a) * t
hash1 = lambda i, k=0: (np.sin(np.asarray(i, np.float64) * 127.1 + k * 311.7 + 7.7) * 43758.5453) % 1

def noise(seed, sx, sy=None):
    """Tiling noise with a mean of 0 and a spread of 1."""
    n = gaussian_filter(np.random.default_rng(seed).standard_normal((N, N)).astype(np.float32), (sy or sx, sx), mode='wrap'); return (n - n.mean()) / n.std()
def fractal(seed, s, octaves=4, gain=0.55): return sum(noise(seed + o, max(0.8, s / 2 ** o)) * gain ** o for o in range(octaves)) / sum(gain ** o for o in range(octaves))
def warp(a, dx, dy): return map_coordinates(a, [(Y + dy) % N, (X + dx) % N], order=1, mode='grid-wrap')
def brush(a, r):
    """Kuwahara filter: turns noise into flat dabs with crisp edges, like strokes of a wide brush."""
    m, s = uniform_filter(a, r, mode='wrap'), uniform_filter(a * a, r, mode='wrap'); v = s - m * m; h = r // 2
    ms, vs = [np.stack([np.roll(f, (dy, dx), (0, 1)) for dy in (-h, h) for dx in (-h, h)]) for f in (m, v)]
    return np.take_along_axis(ms, vs.argmin(0)[None], 0)[0]
def light(h, k=1.0):
    """Light from the upper left on a height field."""
    gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    return np.clip((gx * 0.55 + gy * 0.95) * k, -1, 1)
def cells(points, sx=1.0, sy=1.0, dx=0, dy=0):
    """Distance to the nearest and second nearest point, and which point it was. Tiles."""
    p = np.concatenate([points + [i * N, j * N] for i in (-1, 0, 1) for j in (-1, 0, 1)]) * [sx, sy]
    d, i = cKDTree(p).query(np.stack([(X + dx).ravel() * sx, (Y + dy).ravel() * sy], 1), k=2, workers=-1)
    return d[:, 0].reshape(N, N).astype(np.float32), d[:, 1].reshape(N, N).astype(np.float32), (i[:, 0] % len(points)).reshape(N, N)
def scatter(n, seed, jitter=0.42):
    """n x n points on a loose grid."""
    r = np.random.default_rng(seed); g = np.stack(np.meshgrid(np.arange(n), np.arange(n)), -1).reshape(-1, 2) + 0.5 + r.uniform(-jitter, jitter, (n * n, 2)); return g * N / n
def cracks(seed, n, length, width=2.2):
    im = Image.new('L', (N, N)); d = ImageDraw.Draw(im); r = np.random.default_rng(seed)
    for _ in range(n):
        x, y, a = r.uniform(0, N), r.uniform(0, N), r.uniform(0, 6.28); steps = int(r.uniform(0.5, 1) * length)
        for s in range(steps):
            nx, ny = x + math.cos(a) * 14, y + math.sin(a) * 14; w = max(1, round(width * 2 * (1 - s / steps)))
            for i in (-N, 0, N):
                for j in (-N, 0, N): d.line([(x + i, y + j), (nx + i, ny + j)], fill=255, width=w)
            x, y = nx, ny; a += r.normal(0, 0.55)
    return gaussian_filter(np.asarray(im, np.float32) / 255, 0.8, mode='wrap')
def tinted(t, cool=(0.9, 0.95, 1.12), warm=(1.07, 1.01, 0.9), a=0.55, b=1.35):
    """Painters shift shadows towards blue and light towards yellow."""
    k = smooth(a, b, t)[..., None]; return t[..., None] * lerp(np.array(cool, np.float32), np.array(warm, np.float32), k)

def plain():
    return tinted(1 + brush(fractal(1, 60), 27) * 0.09 + brush(fractal(5, 18), 11) * 0.045)
def masonry(rows, seed, wide, round_=26):
    """Rows of rough blocks: distance inside each block, its number, and the place within it."""
    r = np.random.default_rng(seed); x, y = X + noise(seed, 26) * 5 + noise(seed + 1, 7) * 1.6, Y + noise(seed + 2, 26) * 5 + noise(seed + 3, 7) * 1.6
    h = N / rows; row = np.floor(y / h).astype(int) % rows; v = (y % h) / h; d, ident, u = np.zeros((N, N), np.float32), np.zeros((N, N), int), np.zeros((N, N), np.float32)
    for k in range(rows):
        n = max(2, round(N / wide)); w = r.uniform(0.65, 1.4, n); edge = np.concatenate([[0], np.cumsum(w / w.sum())]) * N + r.uniform(0, N); m = row == k; xx = (x[m] - edge[0]) % N; i = np.clip(np.searchsorted(edge - edge[0], xx, 'right') - 1, 0, n - 1)
        a, b = (edge - edge[0])[i], (edge - edge[0])[i + 1]; cx, cy = np.abs(xx - (a + b) / 2) - (b - a) / 2 + round_, np.abs(v[m] - 0.5) * h - h / 2 + round_
        d[m] = round_ - (np.hypot(np.maximum(cx, 0), np.maximum(cy, 0)) + np.minimum(np.maximum(cx, cy), 0)); ident[m] = k * 50 + i; u[m] = (xx - a) / (b - a)
    return d, ident, u, v
def blocks():
    d, i, u, v = masonry(4, 11, 330); body = smooth(3, 13, d); tone = 0.86 + hash1(i) * 0.3
    face = brush(fractal(20, 34), 19) * 0.085 + brush(fractal(25, 9), 7) * 0.05; h = smooth(2, 26, d) * 20 + face * 26
    t = tone + face + (0.5 - v) * 0.2 + light(h, 0.34) * 0.42; t += smooth(20, 9, d) * body * smooth(0.55, 0.1, v) * 0.3; t -= smooth(34, 6, d) * smooth(0.5, 0.95, v) * 0.24
    c = cracks(4, 9, 14); t = t * (1 - c * 0.5) + np.roll(c, 3, 0) * 0.14; t = lerp(0.3 + face * 0.5, t, body)
    rgb = tinted(t); hue = (hash1(i, 3) - 0.5)[..., None] * body[..., None]; rgb *= 1 + hue * np.array([0.13, 0.02, -0.13]); moss = (smooth(0.5, 1.5, fractal(40, 60)) * smooth(26, 2, d))[..., None] * 0.55
    return lerp(rgb, rgb * np.array([0.82, 1.12, 0.62]), moss)
def cobble():
    dx, dy = noise(50, 20) * 7, noise(51, 20) * 7; a, b, i = cells(scatter(6, 52, 0.3), dx=dx, dy=dy); e = (b - a) / 2; body = smooth(4, 15, e); face = brush(fractal(53, 22), 13) * 0.08; h = np.sqrt(np.clip(e / 62, 0, 1)) * 46
    t = 0.8 + hash1(i) * 0.32 + face + light(h, 0.5) * 0.5 + smooth(12, 50, e) * 0.1; t = lerp(0.34 + face, t, body); c = cracks(5, 6, 9); t *= 1 - c * 0.4
    return tinted(t) * (1 + (hash1(i, 5) - 0.5)[..., None] * np.array([0.16, 0, -0.16]))
def rock():
    dx, dy = noise(60, 40) * 26 + noise(61, 9) * 4, noise(62, 40) * 26 + noise(63, 9) * 4; h = np.zeros((N, N), np.float32); t = np.ones((N, N), np.float32)
    for n, seed, k, sy in ((4, 64, 1.0, 1.35), (8, 65, 0.55, 1.2), (17, 66, 0.24, 1)):
        a, b, i = cells(scatter(n, seed), 1, sy, dx * (4 / n) ** 0.5, dy * (4 / n) ** 0.5); e = b - a; t += (hash1(i) - 0.5) * 0.46 * k; t += smooth(15 * k + 3, 0, e) * (hash1(i, 2) - 0.42) * 0.55 * k; h += hash1(i, 4) * 26 * k
    t = brush(t + light(gaussian_filter(h, 2.2, mode='wrap'), 0.5) * 0.3, 9) + brush(fractal(67, 12), 7) * 0.06; c = cracks(6, 12, 16, 2.6); t = t * (1 - c * 0.52) + np.roll(c, 4, 0) * 0.16
    return tinted(t, (0.88, 0.94, 1.14))
def slab():
    f = brush(fractal(70, 46), 25) * 0.11 + brush(fractal(74, 14), 9) * 0.07; pits = smooth(1.5, 2.3, fractal(78, 7, 2)); t = 1 + f + light(f * 30, 0.8) * 0.3 - pits * 0.24 + np.roll(pits, 4, 0) * 0.12; c = cracks(7, 7, 15); return tinted(t * (1 - c * 0.45) + np.roll(c, 3, 0) * 0.13)
def planks():
    n = 5; w = N / n; x = X + noise(80, 60) * 3; i = np.floor(x / w).astype(int) % n; u = (x % w) / w; e = np.minimum(u, 1 - u) * w; shift = hash1(i) * N; yy = (Y + shift) % N; t = np.zeros((N, N), np.float32)
    knots = [(k, r_u, r_y) for k, r_u, r_y in zip(range(n), hash1(np.arange(n), 8) * 0.4 + 0.3, hash1(np.arange(n), 9) * N)]; bend = np.zeros_like(t); ring = np.ones_like(t) * 9
    for k, ku, ky in knots:
        dy_ = (Y - ky + N / 2) % N - N / 2; dist = np.hypot((u - ku) * w, dy_ * 0.42); m = i == k; ring = np.where(m, np.minimum(ring, dist / 13), ring); bend += np.where(m, np.sign(u - ku) * 20 * np.exp(-((dist / 46) ** 2)), 0)
    xx = x + noise(81, 14, 90) * 5 - bend; grain = map_coordinates(noise(82, 3.2, 130), [yy, xx % N], order=1, mode='grid-wrap') * 0.09 + map_coordinates(noise(83, 9, 200), [yy, xx % N], order=1, mode='grid-wrap') * 0.1
    t = 0.86 + hash1(i, 4) * 0.28 + brush(grain, 5) + brush(fractal(84, 40), 21) * 0.05; split = smooth(1.75, 2.5, map_coordinates(noise(85, 2.4, 60), [yy, xx % N], order=1, mode='grid-wrap')); t -= split * 0.32
    t = lerp(t * 0.5, t, smooth(0.75, 1.5, ring)) + smooth(0.5, 0, np.abs(ring - 1.9)) * 0.1; t += smooth(20, 7, e) * np.where(u < 0.5, 0.26, -0.18); t = lerp(0.24, t, smooth(2, 7, e))
    for k in range(n):
        for y in (70, 70 + N / 2):
            for s in (0.22, 0.78): q = np.hypot((u - s) * w, (Y - y)); m = i == k; t = np.where(m, lerp(0.35, t, smooth(6, 9, q)), t); t = np.where(m & (np.hypot((u - s) * w + 2, Y - y + 2) < 3), 1.1, t)
    return tinted(t, (0.93, 0.92, 1.08), (1.08, 1.0, 0.86))
def plaster():
    f = brush(fractal(90, 70), 31) * 0.07 + brush(fractal(95, 20), 13) * 0.045; t = 1.02 + f + light(f * 60, 0.7) * 0.14; worn = smooth(1.3, 1.6, fractal(98, 60)); edge = worn * (1 - worn) * 4; t = t - worn * 0.15 - edge * 0.12; c = cracks(9, 7, 18, 1.8); t = t * (1 - c * 0.36) + np.roll(c, 3, 0) * 0.07
    return tinted(t, (0.96, 0.95, 1.02), (1.04, 1.01, 0.94)) * (1 + (smooth(0.4, 2, fractal(99, 90)))[..., None] * np.array([-0.05, -0.07, -0.13]))
def shingles():
    rows, n = 5, 5; h, w = N / rows, N / n; t = np.full((N, N), 0.3, np.float32); hue = np.zeros((N, N), np.float32); x, y = X + noise(100, 18) * 3, Y + noise(101, 18) * 3
    for r in range(rows + 1, -2, -1):
        # Each row hides the top of the one below it, so rows are painted from the eaves up
        off = (r % 2) * w / 2; i = np.floor((x + off) / w); ident = (i % n) + (r % rows) * 31; u = ((x + off) % w) / w; drop = hash1(ident, 1) * 24 - 8; top, low = r * h - 60, (r + 1) * h + drop; e = np.minimum(u, 1 - u) * w; curve = 34 * np.abs(u * 2 - 1) ** 2.6; d = low - curve - y; inside = (d > 0) & (y > top); body = smooth(1, 6, e)
        v = np.clip(1 - d / (h + 40), 0, 1); s = 0.66 + hash1(ident) * 0.3 + v * 0.42 + brush(noise(102, 5, 50), 7) * 0.05 + brush(fractal(103, 24), 13) * 0.05; s += smooth(16, 5, d) * 0.34; s = lerp(s * 0.62, s, smooth(0, 4, d)); s += smooth(16, 6, e) * np.where(u < 0.5, 0.12, -0.14); s = lerp(0.32, s, body)
        shadow = np.where((d <= 0) & (y > top), smooth(-34, 0, d) * 0.55, 0); t = np.where(inside, s, t * (1 - shadow)); hue = np.where(inside, hash1(ident, 6) - 0.5, hue)
    return tinted(t, (0.88, 0.92, 1.14)) * (1 + hue[..., None] * np.array([0.2, 0.02, -0.16]))
def bark():
    dx, dy = noise(110, 30, 90) * 16 + noise(111, 8, 20) * 4, noise(112, 40) * 20; a, b, i = cells(scatter(9, 113, 0.45), 1, 0.27, dx, dy); e = b - a; h = smooth(0, 26, e) * 22 + noise(114, 3, 40) * 1.4
    t = 0.92 + (hash1(i) - 0.5) * 0.24 + light(h, 0.42) * 0.5 + brush(noise(115, 3.5, 60), 5) * 0.07; t = lerp(0.36, t, smooth(0, 11, e)); rgb = tinted(t, (0.9, 0.92, 1.12)); return lerp(rgb, rgb * np.array([0.8, 1.1, 0.66]), (smooth(0.7, 1.8, fractal(116, 60)) * 0.55)[..., None])
def cloth():
    fold = noise(120, 34, 220); t = 1 + brush(fold, 9) * 0.11 + light(fold * 16, 0.5) * 0.16 + (np.sin(X * math.pi / 4) * np.sin(Y * math.pi / 4)) * 0.035 + brush(fractal(121, 30), 17) * 0.05; return tinted(t)
def metal():
    f = brush(fractal(130, 54), 29) * 0.14 + brush(fractal(134, 12), 9) * 0.06; s = smooth(2.2, 2.9, noise(135, 30, 0.9)) * 0.28 - smooth(2.3, 3, noise(136, 0.9, 24)) * 0.2; return tinted(1 + f + s + light(f * 30, 0.8) * 0.2, (0.86, 0.94, 1.18))
def strokes(seed, count, length, width, tone, spread=0.5, base=0.62):
    """Thousands of short curved dabs, dark ones first."""
    im = Image.new('RGB', (N, N), (int(base * 127),) * 3); d = ImageDraw.Draw(im); r = np.random.default_rng(seed); flow = noise(seed + 1, 90) * 1.3
    for k in range(count):
        x, y = r.uniform(0, N, 2); a = -math.pi / 2 + flow[int(y), int(x)] * spread + r.normal(0, 0.45); L = length * r.uniform(0.6, 1.25); bend = r.normal(0, 0.5); lift = k / count; c = tone(lift, r); pts = [(x + math.cos(a + bend * s) * L * s, y + math.sin(a + bend * s) * L * s) for s in (0, 0.34, 0.67, 1)]; side = (-math.sin(a) * width, math.cos(a) * width)
        poly = [(pts[0][0] - side[0], pts[0][1] - side[1]), (pts[1][0] - side[0], pts[1][1] - side[1]), (pts[2][0] - side[0] * 0.6, pts[2][1] - side[1] * 0.6), pts[3], (pts[2][0] + side[0] * 0.6, pts[2][1] + side[1] * 0.6), (pts[1][0] + side[0], pts[1][1] + side[1])]; f = tuple(int(np.clip(v, 0, 2) * 127) for v in c); g = tuple(int(np.clip(v * 1.16, 0, 2) * 127) for v in c)
        for i in ((0,) if L < x < N - L else (-N, 0, N)):
            for j in ((0,) if L < y < N - L else (-N, 0, N)): d.polygon([(px + i, py + j) for px, py in poly], fill=f); d.line([(px - side[0] * 0.5 + i, py - side[1] * 0.5 + j) for px, py in pts[1:]], fill=g, width=1)
    return np.asarray(im, np.float32) / 127
def grass():
    def tone(k, r): v = 0.66 + k * 0.52 + r.normal(0, 0.07); w = r.uniform(-1, 1); return v * (1 + 0.1 * w), v, v * (0.86 - 0.12 * w)
    return strokes(140, 9000, 62, 5.5, tone) * (1 + brush(fractal(142, 80), 31)[..., None] * 0.07)
def dirt():
    f = brush(fractal(150, 60), 27) * 0.1 + brush(fractal(155, 14), 9) * 0.06; t = 1 + f + light(f * 40, 0.7) * 0.22
    for n, seed, size, keep in ((9, 151, 30, 0.42), (22, 152, 14, 0.4)):
        a, _, i = cells(scatter(n, seed), dx=noise(seed, 12) * 4, dy=noise(seed + 9, 12) * 4); s = size * (0.5 + hash1(i, 2) * 0.6); on = hash1(i) < keep; e = np.where(on, s - a, -99); h = np.sqrt(np.clip(e / s, 0, 1)) * s * 0.6; t *= 1 - np.where(e < 0, smooth(-size * 0.4, 0, e), 0) * 0.28; t = lerp(t, 1.05 + hash1(i, 5) * 0.2 + light(h, 0.75) * 0.5, smooth(0, 3, e))
    return tinted(t, (0.95, 0.93, 1.04))
def litter():
    base = dirt() * 0.72; im = Image.fromarray((np.clip(base, 0, 2) * 127).astype(np.uint8)); r = np.random.default_rng(160)
    for k in range(420):
        x, y, a, L = *r.uniform(0, N, 2), r.uniform(0, 6.28), r.uniform(26, 48); v = 0.7 + k / 420 * 0.65; c = np.array([(1.25, 0.95, 0.6), (1.05, 1.1, 0.7), (1.3, 0.8, 0.55), (0.9, 1.05, 0.8)][r.integers(4)]) * v
        for i in ((0,) if L < x < N - L else (-N, 0, N)):
            for j in ((0,) if L < y < N - L else (-N, 0, N)): leaf(ImageDraw.Draw(im), x + i, y + j, a, L, L * 0.3, c)
    return np.asarray(im, np.float32) / 127
SURFACES = [plain, blocks, rock, planks, plaster, shingles, bark, cloth, metal, slab, grass, dirt, cobble, litter]

def leaf(d, x, y, a, L, w, c, alpha=None):
    """One leaf: a light half, a dark half and a rib."""
    ca, sa = math.cos(a), math.sin(a); at = lambda s, o: (x + ca * L * s - sa * w * o, y + sa * L * s + ca * w * o); rim = [(0, 0), (0.18, 0.62), (0.42, 1), (0.68, 0.74), (1, 0)]
    col = lambda k: tuple(int(v) for v in np.clip(np.array(c) * k, 0, 2) * 127) + ((alpha,) if alpha else ()); up = 1 if ca > 0 else -1
    for s in (-1, 1): d.polygon([at(t, o * s) for t, o in rim], fill=col(1.14 if s * up < 0 else 0.84))
    d.line([at(0, 0), at(0.9, 0)], fill=col(1.34), width=max(1, int(w * 0.13)))

C = 1024
def cell(): im = Image.new('RGBA', (C, C), (0, 0, 0, 0)); return im, ImageDraw.Draw(im)
def bough(seed, count, L, w, shape, warmth):
    """A thick clump of leaves that hang outwards from the middle. Deep ones are dark, the ones on top catch the light."""
    im, d = cell(); r = np.random.default_rng(seed)
    for k in range(count):
        z = k / count; q = (1 - z) ** 0.42 * r.uniform(0.55, 1) if z < 0.75 else r.uniform(0, 0.62); q = r.uniform(0, 0.4) if z < 0.12 else q; a = r.uniform(0, 6.283); px, py = C / 2 + math.cos(a) * q * shape[0] * C / 2, C / 2 + math.sin(a) * q * shape[1] * C / 2; out = math.atan2(py - C / 2 + 60, px - C / 2) + r.normal(0, 0.55)
        v = 0.3 + z ** 1.5 * 0.86 + (C / 2 - py) / C * 0.5 + r.normal(0, 0.09); h = r.uniform(-1, 1) * 0.09; s = r.uniform(0.75, 1.2); leaf(d, px, py, out, L * s, w * s, (v * (1 + warmth * z + h), v, v * (0.9 - warmth * z)), 255)
    return im
def needles():
    """A fir bough seen from above, tip at the bottom."""
    im, d = cell(); r = np.random.default_rng(210); twigs = []
    for i in range(8):
        t = i / 7; y = 30 + t * 740; reach = 440 * math.sin(min(1, 0.36 + (1 - t) * 0.95) * 1.571) * (1 - t * 0.5)
        for s in (-1, 1): twigs.append((C / 2, y, C / 2 + s * reach, y + 170 + 60 * (1 - t), t))
    twigs.append((C / 2, 10, C / 2, C - 70, 1.0))
    for layer in range(3):
        for x0, y0, x1, y1, t in twigs:
            n = int(math.hypot(x1 - x0, y1 - y0) / 7); a = math.atan2(y1 - y0, x1 - x0)
            for k in range(n):
                q = k / n; x, y = x0 + (x1 - x0) * q, y0 + (y1 - y0) * q + 30 * q * q; L = r.uniform(44, 70) * (1.05 - q * 0.55)
                for s in (-1, 1): b = a + s * r.uniform(0.35, 0.95); v = 0.32 + layer * 0.34 + q * 0.3 + r.normal(0, 0.06); d.line([(x, y), (x + math.cos(b) * L, y + math.sin(b) * L)], fill=tuple(int(np.clip(c * v, 0, 2) * 127) for c in (0.9 + 0.2 * q, 1, 0.98 - 0.2 * q)) + (255,), width=9 - layer * 2)
    return im
def fern():
    im, d = cell()
    for k, (a, L) in enumerate(((-0.95, 560), (0.95, 560), (-0.42, 760), (0.42, 760), (0, 900))):
        for i in range(26):
            t = i / 25; b = a * (0.55 + t * 0.95); x, y = C / 2 + math.sin(b) * L * t, C - 20 - math.cos(b) * L * t * 0.98; w = 120 * math.sin((0.16 + 0.84 * t) * 3.0) ** 0.7 + 14
            for s in (-1, 1): v = 0.55 + k * 0.08 + t * 0.4; leaf(d, x, y, b - math.pi / 2 + s * 1.12, w, w * 0.17 + 5, (v * 0.96, v, v * 0.8), 255)
    return im
def blades(seed, count, tall, ears=False):
    im, d = cell(); r = np.random.default_rng(seed)
    for k in range(count):
        z = k / count; x = C / 2 + np.clip(r.normal(0, 0.13), -0.27, 0.27) * C; lean = (x - C / 2) / C * 1.3 + r.normal(0, 0.16); L = C * tall * r.uniform(0.6, 1) * (1.02 - abs(x - C / 2) / C * 0.9); w = r.uniform(13, 23); pts = []
        for s in np.linspace(0, 1, 9): pts.append((x + np.clip(lean, -0.5, 0.5) * L * s ** 1.9 * 0.55, C - L * s * (1 - abs(lean) * 0.2 * s)))
        for i in range(8):
            s = i / 8; v = 0.4 + z * 0.3 + s * 0.62; w0, w1 = w * (1 - s ** 2.2), w * (1 - ((i + 1) / 8) ** 2.2); (ax, ay), (bx, by) = pts[i], pts[i + 1]; warm = s * 0.2
            for side, k2 in ((-1, 1.12), (1, 0.88)): d.polygon([(ax, ay), (ax + side * w0, ay), (bx + side * w1, by), (bx, by)], fill=tuple(int(np.clip(c, 0, 2) * 127) for c in (v * k2 * (1 + warm), v * k2, v * k2 * (0.86 - warm))) + (255,))
        if ears and k % 4 == 0:
            for i in range(7): leaf(d, pts[-1][0] + (i % 2 * 2 - 1) * 7, pts[-1][1] - i * 14 + 60, -1.57 + (i % 2 * 2 - 1) * 0.45, 40, 11, (1.5, 1.25, 0.75), 255)
    return im
def flowers():
    """The petals take the colour of the plant, so the stems are kept dark."""
    im, d = cell(); r = np.random.default_rng(230)
    for x, y, s in ((300, 330, 1), (560, 190, 1.15), (770, 400, 0.95), (450, 520, 0.8), (660, 620, 0.7)):
        d.line([(512 + (x - 512) * 0.25, C), (512 + (x - 512) * 0.7, (C + y) / 2), (x, y)], fill=(42, 64, 34, 255), width=15)
        for k in (0.35, 0.62): leaf(d, 512 + (x - 512) * (0.25 + k * 0.6), C - (C - y) * k, -1.57 + (1 if k > 0.5 else -1) * 0.9, 120, 25, (0.42, 0.62, 0.34), 255)
        for ring, (n, L) in enumerate(((9, 128), (7, 92))):
            for i in range(n): leaf(d, x, y, i / n * 6.283 + ring * 0.4 + r.normal(0, 0.08), L * s, 36 * s, np.array([1, 1, 1]) * (1.22 + ring * 0.34), 255)
        d.ellipse([x - 30 * s, y - 30 * s, x + 30 * s, y + 30 * s], fill=(255, 205, 70, 255)); d.ellipse([x - 20 * s, y - 22 * s, x + 6 * s, y + 4 * s], fill=(255, 240, 150, 255))
    return im
def ivy():
    """Hanging leaves for walls and old boughs. The upper left corner is solid, for bark and stone in the same mesh."""
    im, d = cell(); r = np.random.default_rng(240)
    for k in range(9):
        x = 200 + k * 82; L = r.uniform(0.5, 0.96) * C; n = int(L / 24)
        for i in range(n): t = i / n; v = 0.5 + r.uniform(0, 0.5) + (1 - t) * 0.12; leaf(d, x + math.sin(i * 0.5 + k) * 26, t * L, 1.57 + (i % 2 * 2 - 1) * r.uniform(0.3, 1.1), 88 * (1.1 - t * 0.5), 34 * (1.1 - t * 0.5), (v * 0.95, v, v * 0.8), 255)
    d.rectangle([0, 0, 140, 140], fill=(127, 127, 127, 255)); return im
LEAVES = [lambda: bough(200, 460, 158, 47, (0.8, 0.76), 0.12), lambda: bough(201, 640, 108, 38, (0.82, 0.78), 0.16), needles, fern, lambda: blades(220, 80, 0.94), lambda: blades(221, 46, 0.96, True), flowers, ivy]

def encode(m):
    """Multiplier to stored colour: half strength, then the sRGB curve."""
    v = np.clip(m / 2, 0, 1); return np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)
def shrink(a, k): h, w = a.shape[0] // k, a.shape[1] // k; return a.reshape(h, k, w, k, -1).mean((1, 3))
def paint_surface(f): m = np.asarray(f(), np.float32); m = m / m.mean() ; return (encode(shrink(np.clip(m, 0, 2), 2)) * 255 + 0.5).astype(np.uint8)
def paint_leaf(f):
    a = np.asarray(f(), np.float32); al = a[..., 3:] / 255; col = a[..., :3] / 127 * al; big = [(gaussian_filter(col, (s, s, 0)), gaussian_filter(al, (s, s, 0))) for s in (3, 12, 50)]
    # Colour bleeds out under the transparent parts, or distant leaves would get dark outlines
    rgb = np.where(al > 0.5, col / np.maximum(al, 1e-3), 0); done = al > 0.5
    for c, k in big: ok = ~done & (k > 0.02); rgb = np.where(ok, c / np.maximum(k, 1e-3), rgb); done |= ok
    rgb = np.where(done, rgb, 0.8); return (np.concatenate([encode(shrink(rgb, 2)), shrink(al, 2)], -1) * 255 + 0.5).astype(np.uint8)

if __name__ == '__main__':
    from concurrent.futures import ThreadPoolExecutor
    only = sys.argv[1] if len(sys.argv) > 1 else None
    if only: Image.fromarray(paint_surface(next(f for f in SURFACES if f.__name__ == only))).save(f'{only}.png'); sys.exit()
    with ThreadPoolExecutor(4) as pool: s, l = pool.map(paint_surface, SURFACES), pool.map(paint_leaf, LEAVES); s, l = list(s), list(l)
    Image.fromarray(np.concatenate(s)).save(os.path.join(OUT, 'surfaces.webp'), quality=80, method=6)
    Image.fromarray(np.concatenate([np.concatenate(l[:4], 1), np.concatenate(l[4:], 1)])).save(os.path.join(OUT, 'leaves.webp'), quality=82, method=6, exact=True)
