#!/usr/bin/env python3
"""Paints over the skin in heroes.webp, so that faces and muscles read from a distance like a miniature.

Reads client/src/assets/heroes.webp (made by scripts/bake-heroes.mjs) and writes heroes-painted.webp next to it, which is what the game loads.
Needs numpy, scipy and Pillow. Run it again after baking.
"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

ASSETS = Path(__file__).resolve().parent.parent / 'client/src/assets'
im = np.asarray(Image.open(ASSETS / 'heroes.webp').convert('RGB')).astype(np.float32) / 255
rng = np.random.default_rng(4)

def bolder(a, lum, chroma, detail):
    """Pushes light and dark apart around the middle. Shadows turn warm, lights lose their green."""
    log = np.log(np.maximum(a, 0.02)); mid = np.median(log.reshape(-1, 3), 0); d = log - mid
    grey = d.mean(2, keepdims=True); fine = grey - gaussian_filter(grey, (9, 9, 0))
    warm = np.minimum(grey, 0) * np.array([-0.32, 0.05, 0.22], np.float32) + np.maximum(grey, 0) * np.array([0.22, -0.1, -0.05], np.float32)
    return np.exp(mid + grey * lum + fine * detail + (d - grey) * chroma + warm)

def strokes(shape, long, wide, seed):
    """Soft brush strokes, a little lighter or darker."""
    n = np.random.default_rng(seed).normal(size=(shape[0] // 2 + 1, shape[1] // 2 + 1)).astype(np.float32); n = gaussian_filter(n, (long, wide)); n /= n.std()
    return zoom(n, 2, order=1)[:shape[0], :shape[1]]

for x0, seed in ((512, 1), (1536, 2)):
    t = bolder(im[0:1024, x0:x0 + 1024], 1.55, 0.95, 0.9)
    t *= (1 + 0.022 * strokes(t.shape, 5, 2, seed) + 0.007 * strokes(t.shape, 2, 5, seed + 9))[..., None] * np.array([1.075, 0.965, 0.955], np.float32)
    im[0:1024, x0:x0 + 1024] = t

yy, xx = np.mgrid[0:512, 0:2560].astype(np.float32)
def blob(x, y, rx, ry, turn=0.0, soft=1.0):
    c, s = np.cos(turn), np.sin(turn); u, v = (xx - x) * c + (yy - y) * s, -(xx - x) * s + (yy - y) * c
    return np.exp(-((u / rx) ** 2 + (v / ry) ** 2) * soft)
def tint(m, rgb): im[0:512] *= 1 + np.clip(m, 0, 1)[..., None] * (np.array(rgb, np.float32) - 1)

def face(cx, eyes, mouth, nose, eye, brow, lips, blush, stern):
    for s in (-1, 1):
        ex = cx + s * eye[0]
        tint(blob(ex + s * 2, eye[1] - 13, 27, 8, s * 0.12), brow)            # shadow under the brow
        tint(blob(ex + s * 6, eye[1] + 22, 24, 7, -s * 0.2), (1.16, 1.12, 1.06))  # light on the cheekbone
        tint(blob(cx + s * 78, mouth - 34, 34, 20, -s * 0.5), blush)
        tint(blob(cx + s * 70, mouth - 6, 40, 13, -s * 0.75), stern)           # hollow of the cheek
        tint(blob(cx + s * 13, nose - 24, 6, 30, s * 0.08), (0.8, 0.72, 0.7))  # sides of the nose
        tint(blob(cx + s * 25, nose + 14, 4.5, 20, -s * 0.55), stern)          # fold beside the mouth
    tint(blob(cx, nose - 32, 4.5, 28), (1.2, 1.16, 1.1)); tint(blob(cx, nose - 3, 7, 5), (1.18, 1.14, 1.1)); tint(blob(cx, 92, 58, 24), (1.09, 1.07, 1.04))
    tint(blob(cx, mouth + 1, lips[0], 7.5, 0, 1.3), lips[1]); tint(blob(cx, mouth + 0.5, lips[0] * 0.95, 1.7), (0.52, 0.42, 0.42)); tint(blob(cx, mouth + 6, 11, 2.4), (1.24, 1.2, 1.18))
    tint(blob(cx, mouth + 16, 20, 5), (0.78, 0.72, 0.72)); tint(blob(cx, mouth + 33, 20, 9), (1.13, 1.1, 1.06))
face(702, None, 272, 236, (49.5, 180), (0.7, 0.6, 0.6), (32, (0.95, 0.74, 0.72)), (1.06, 0.88, 0.84), (0.82, 0.76, 0.76))
face(1724, None, 271, 229, (53, 181), (0.84, 0.74, 0.78), (29, (1.02, 0.66, 0.68)), (1.12, 0.88, 0.86), (0.92, 0.88, 0.88))

# Clothes and leather get a little of the same treatment
for y0, y1, x0, x1 in ((1024, 2048, 512, 1536), (1024, 2048, 1536, 2560)):
    t = im[y0:y1, x0:x1]; g = np.log(np.maximum(t.mean(2, keepdims=True), 0.02)); im[y0:y1, x0:x1] = t * np.exp(0.6 * (g - gaussian_filter(g, (14, 14, 0))))
Image.fromarray((np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8)).save(ASSETS / 'heroes-painted.webp', quality=86, method=5)
