"""Gives each front its own uniform, from the shared enemy sheet.

Input  public/art/mission/enemies.png      (the untouched source)
Output public/art/mission/fronts-v213.png, then cwebp for the runtime copy.
Rows   coast infantry, rail infantry, harbor infantry, harbor shield bearer

Only cloth and packs change material. Poses, outlines and cell positions stay the same,
so hit boxes and pivots do not move.
Usage: python3 scripts/restyle-enemies.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

ART = Path(__file__).resolve().parent.parent / "public/art/mission"
CELL = 313


def hsv(px):
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    hi, lo = px[..., :3].max(-1), px[..., :3].min(-1)
    d = np.maximum(hi - lo, 1e-6)
    h = np.where(hi == r, ((g - b) / d) % 6, np.where(hi == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, np.where(hi > 0, d / np.maximum(hi, 1), 0), hi


def ramp(px, mask, stops, lo, hi):
    """Swap a material while keeping the painted light: dark, middle, light."""
    v = np.clip((px[..., :3].max(-1)[mask] - lo) / (hi - lo), 0, 1)
    c = np.array(stops, float)
    px[..., :3][mask] = np.stack([np.interp(v, [0, 0.55, 1], c[:, i]) for i in range(3)], -1)


def infantry(px, cloth, pack, helmet):
    h, s, v = hsv(px)
    solid = px[..., 3] > 100
    yy, xx = np.indices(solid.shape)
    ys, xs = np.where(solid)
    top, left = ys.min(), xs.min()
    # Olive runs from 38 to 80 degrees. Skin and leather sit below it, the rifle has no hue.
    olive = solid & (h > 38) & (h < 82) & (s > 0.2) & (v > 38)
    head = np.where(olive & (yy < top + 60))[1]
    crown = olive & (yy < top + 78) & (xx > head.min() - 4)
    bag = olive & ~crown & (xx < head.min() + 14) & (yy > top + 44) & (yy < top + 172)
    ramp(px, olive & ~crown & ~bag, cloth, 45, 176)
    ramp(px, bag, pack, 45, 176)
    ramp(px, crown, helmet, 45, 186)


def shield(px):
    """Dock guards: the plate turns hazard orange so a rush reads before it lands."""
    h, s, v = hsv(px)
    solid = px[..., 3] > 100
    yy, xx = np.indices(solid.shape)
    ys, xs = np.where(solid)
    top, bottom, right = ys.min(), ys.max(), xs.max()
    grey = solid & (s < 0.3) & (v > 40)
    plate = grey & (xx > right - 86) & (yy > top + 58) & (yy < bottom - 30)
    ramp(px, plate, [[70, 30, 16], [206, 104, 36], [255, 196, 104]], 45, 200)
    ramp(px, grey & ~plate & (h > 200) & (h < 270), [[16, 20, 28], [52, 60, 72], [134, 148, 160]], 40, 190)


SAND = [[20, 38, 26], [48, 92, 54], [122, 164, 92]]
SNOW = [[48, 56, 70], [140, 154, 168], [226, 234, 238]]
BLACK = [[14, 18, 24], [44, 52, 62], [104, 118, 130]]
FRONTS = [
    (0, lambda px: infantry(px, SAND, [[40, 30, 18], [112, 82, 44], [182, 146, 88]], [[22, 42, 30], [62, 106, 62], [146, 184, 108]])),
    (0, lambda px: infantry(px, SNOW, [[52, 26, 24], [140, 62, 48], [206, 118, 86]], [[42, 50, 64], [118, 134, 150], [206, 218, 226]])),
    (0, lambda px: infantry(px, BLACK, [[74, 32, 14], [214, 104, 34], [255, 190, 96]], [[16, 20, 26], [52, 60, 70], [122, 136, 148]])),
    (1, shield),
]

source = np.array(Image.open(ART / "enemies.png").convert("RGBA")).astype(float)
out = np.zeros_like(source)
for row, (origin, restyle) in enumerate(FRONTS):
    for col in range(4):
        cell = source[origin * CELL : (origin + 1) * CELL, col * CELL : (col + 1) * CELL].copy()
        restyle(cell)
        out[row * CELL : (row + 1) * CELL, col * CELL : (col + 1) * CELL] = cell
Image.fromarray(out.round().astype(np.uint8)).save(ART / "fronts-v213.png", optimize=True)
