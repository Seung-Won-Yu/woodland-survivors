"""Draws the three RIFT operators from the shared walk sheet.

Input  public/art/mission/operators.png   (the untouched source, four rows)
Output public/art/mission/operators-v214.png (six rows), then cwebp for the runtime copy.

Hajin: dark hair, raised goggles, blue vest, no trailing headband.
Daon:  teal cap, work goggles, yellow vest.
Maru:  red steel helmet with a white stripe, grey plate vest. Same source rows as Hajin.
Poses, feet and cell positions stay the same, so hit boxes and pivots do not move.
Usage: python3 scripts/restyle-operators.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

ART = Path(__file__).resolve().parent.parent / "public/art/mission"
INK = np.array([22, 18, 24.0])
P = 3  # one drawn pixel of the source art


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


def grow(mask, n):
    for _ in range(n):
        m = mask.copy()
        m[1:] |= mask[:-1]
        m[:-1] |= mask[1:]
        m[:, 1:] |= mask[:, :-1]
        m[:, :-1] |= mask[:, 1:]
        mask = m
    return mask


def parts(mask):
    """Connected areas, largest first."""
    left, out = mask.copy(), []
    height, width = mask.shape
    while left.any():
        y, x = np.argwhere(left)[0]
        area, todo = np.zeros_like(left), [(y, x)]
        left[y, x] = False
        while todo:
            y, x = todo.pop()
            area[y, x] = True
            for j, i in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= j < height and 0 <= i < width and left[j, i]:
                    left[j, i] = False
                    todo.append((j, i))
        out.append(area)
    return sorted(out, key=lambda m: -m.sum())


def block(px, x, y, w, h, color):
    px[y : y + h, x : x + w, :3] = color
    px[y : y + h, x : x + w, 3] = 255


def goggles(px, x, y, w, h):
    block(px, x + P, y, w - 2 * P, h, INK)
    block(px, x, y + P, w, h - 2 * P, INK)
    block(px, x + P, y + P, w - 2 * P, h - 2 * P, [38, 120, 128])
    block(px, x + P, y + P, w - 2 * P, P, [104, 206, 198])
    block(px, x + 2 * P, y + P, 2 * P, P, [232, 255, 246])
    if h > 5 * P:
        block(px, x + 2 * P, y + 2 * P, P, P, [168, 240, 226])


def sweep(px):
    """Drop the faint crumbs an erased shape leaves behind."""
    body = np.zeros(px.shape[:2], bool)
    for m in parts(px[..., 3] > 120):
        if m.sum() > 260:
            body |= m
    px[~grow(body, 2)] = 0


def skin(h, s, v):
    return (h > 18) & (h < 36) & (s > 0.3) & (s < 0.72) & (v > 185)


def helmet(px, x0, x1, brow, back):
    """A round shell over the head, drawn on the source's own pixel grid."""
    x0, x1, brow = (int(round(n / P)) * P for n in (x0, x1, brow))
    wide, tall = (x1 - x0) / 2, 13 * P
    cx = (x0 + x1) / 2
    inside = lambda x, y: ((x + P / 2 - cx) / wide) ** 2 + ((brow - y - P / 2) / tall) ** 2 <= 1
    red, white = ([124, 30, 30], [204, 58, 44], [255, 142, 108]), ([150, 148, 140], [226, 224, 212], [255, 255, 248])
    for y in range(brow - tall - P, brow, P):
        for x in range(x0 - P, x1 + P, P):
            if inside(x, y):
                u, v = (x + P / 2 - cx) / wide, (brow - y) / tall
                tones = white if abs(u - (0 if back else 0.12)) < 0.15 else red
                block(px, x, y, P, P, tones[2 if v > 0.62 and u < 0.35 else 0 if u > 0.6 or v < 0.2 else 1])
            elif any(inside(x + i, y + j) for i, j in ((P, 0), (-P, 0), (0, P))):
                block(px, x, y, P, P, INK)
    # The brim runs a little further out over the eyes than over the neck.
    a, b = x0 - 2 * P, x1 + (P if back else 3 * P)
    block(px, a, brow, b - a, 3 * P, INK)
    block(px, a + P, brow, b - a - 2 * P, P, [255, 142, 108])
    block(px, a + P, brow + P, b - a - 2 * P, P, [140, 36, 34])


def hajin(px, back, look="hajin"):
    h, s, v = hsv(px)
    solid = px[..., 3] > 128
    yy, xx = np.indices(solid.shape)
    top = np.argwhere(solid)[:, 0].min()
    red = ((h < 15) | (h > 348)) & (s > 0.55) & (v > 70) & solid
    blond = (h > 30) & (h < 62) & (s > 0.5) & solid & (yy < top + 62)
    band_zone = red & (yy < top + 78)
    for x in range(px.shape[1]):
        ys = np.where(band_zone[:, x])[0]
        if len(ys):
            blond[ys.max() :, x] = False
    edge = xx[blond & (v > 150)].min()
    # Pale glints belong to the hair too. Skin only begins under the band.
    hair = grow(blond, 3) & solid & (v > 70) & ~red & (yy < top + 56)
    hair &= ~(skin(h, s, v) & (yy > top + 44))
    band, tails, vest = (np.zeros_like(solid) for _ in range(3))
    for m in parts(red & (yy < top + 170)):
        if yy[m].mean() > top + 84 and (xx[m].max() > edge + 4 or yy[m].mean() > top + 104):
            vest |= m
        else:
            band |= m & (xx >= edge - 1) & (yy < top + 80)
            tails |= m & ((xx < edge - 1) | (yy >= top + 80))
    body = vest | ((h > 36) & (h < 75) & (s > 0.3) & (v > 60) & solid & (yy > top + 74)) | (
        skin(h, s, v) & (yy > top + 74)
    )
    body = np.logical_or.reduce([m for m in parts(body & (xx < edge + 40)) if m.sum() > 60])
    shoulder = yy[body & (xx < edge - 2)].min() if (body & (xx < edge - 2)).any() else top + 92
    loose = (xx < edge - 3) & (yy < shoulder - 4) & (yy > top + 16)
    gone = loose | (grow(tails, 5) & ~grow(body, 4) & (xx < edge + 14) & (yy > top + 60))
    gone &= ~grow(blond & (xx >= edge), 3)
    mark = (s < 0.35) & (v > 170) & solid & (yy < top + 60) & (xx > edge + 30) & grow(band, 8)
    ramp(px, hair, [[17, 20, 32], [36, 44, 66], [86, 106, 140]], 80, 262)
    ramp(px, band | (tails & ~gone), [[34, 36, 42], [78, 84, 92], [136, 144, 150]], 70, 215)
    if look == "maru":
        ramp(px, vest, [[34, 40, 50], [86, 98, 112], [168, 182, 192]], 70, 215)
        strap = np.argwhere(band)
        line, right = np.median(strap[:, 0]), xx[band].max()
        # Everything the shell replaces goes first: spikes, their ink, then the crumbs.
        px[grow(hair, 6) & (yy < line) & ~(skin(h, s, v) & (yy > top + 44))] = 0
    else:
        ramp(px, vest, [[18, 40, 88], [40, 94, 168], [96, 160, 224]], 70, 215)
    px[gone] = 0
    sweep(px)
    # Close the head where the knot used to be.
    rim = (px[..., 3] > 60) & grow(gone, 3) & (xx < edge + 16) & (yy < shoulder + 2)
    px[rim, :3] = INK
    if look == "maru":
        helmet(px, edge - 3 * P, right + P, line - P / 2, back)
    elif not back:
        ys, xs = np.where(mark)
        cx, cy = int(np.median(xs)), int(np.median(ys))
        goggles(px, cx - 7 * P, cy - 3 * P, 12 * P, 6 * P)


def daon(px, back):
    h, s, v = hsv(px)
    solid = px[..., 3] > 128
    yy, xx = np.indices(solid.shape)
    top = np.argwhere(solid)[:, 0].min()
    cloth = parts((h > 6) & (h < 32) & (s > 0.66) & (v > 95) & solid & (yy < top + 62))
    crown = cloth[0]
    left = xx[crown].min()
    cap = np.logical_or.reduce([m for m in cloth if xx[m].min() >= left - 2 and yy[m].min() < top + 46])
    glint = grow(cap, 5) & solid & (h < 60) & (s > 0.22) & (v > 95) & (yy < top + 46)
    cap |= glint & ~((xx > left + 40) & (yy > top + 34))
    hair = ((h < 36) | (h > 340)) & (s > 0.28) & (v > 40) & (v < 200) & solid & (yy < top + 94) & ~cap
    hair &= (xx < left + 34) | (v < 150)
    hair &= ~(skin(h, s, v))
    hair &= ~((yy > top + 74) & (xx > left + 8))
    hair &= ~((xx > left + 34) & (yy > top + 58))
    tail = (xx < left + 6) & (yy > top + 30) & (yy < top + 96) & (h < 36) & (s > 0.28) & (v > 40) & solid & ~cap
    hair |= tail
    olive = (h > 34) & (h < 80) & (s > 0.4) & (v > 42) & solid & (yy > top + 68)
    olive &= (yy < top + 131) | ((xx < left - 14) & (yy < top + 152))
    olive &= xx < left + (90 if back else 46)
    vest = np.logical_or.reduce([m for m in parts(olive) if m.sum() > 12]) & ~skin(h, s, v) & ~hair
    if back:
        lens = (s < 0.3) & (v > 150) & solid & (yy > top + 40) & (yy < top + 74) & (xx > left + 50) & (xx < left + 68)
        px[lens, :3] = [60, 150, 152]
    else:
        ys, xs = np.where((s < 0.15) & (v > 215) & solid & (yy > top + 44) & (yy < top + 72))
        x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
        hair &= ~((xx > x0 - 10) & (yy > y0 - 14))
        flesh = skin(h, s, v) & (xx > x0 - 14) & (xx < x1) & (yy > y0 - 6) & (yy < y1 + 30)
        tone = np.median(px[flesh][:, :3], 0)
        rims = (xx > x0 - 10) & (xx < x1 + 12) & (yy > y0 - 9) & (yy < y1 + 10) & solid & ~cap & ~skin(h, s, v)
        front = x1 + 2
        brow = (xx > x0 - 6) & (xx < front) & (yy >= y0 - P - 9) & (yy < y0 - P) & (v > 90)
        cap &= ~brow
        hair &= ~brow
        px[brow, :3] = tone
        px[rims & (xx < front), :3] = tone
        px[(xx >= front + P) & (yy > y0 - 8) & (yy < y1 + 9) & ~cap & (xx < x1 + 16)] = 0
        px[rims & (xx >= front) & (xx < front + P), :3] = INK
    sweep(px)
    ramp(px, cap, [[10, 66, 76], [30, 132, 138], [126, 216, 204]], 95, 250)
    ramp(px, hair, [[30, 26, 42], [62, 52, 80], [120, 106, 144]], 40, 175)
    ramp(px, vest, [[120, 72, 18], [228, 160, 44], [255, 222, 124]], 45, 175)
    if not back:
        block(px, x0 - 8 * P, y0 + P, 6 * P, 2 * P, INK)
        goggles(px, x0 - 3 * P, y0 - P, front - x0 + 4 * P, 6 * P)


def main():
    source = np.array(Image.open(ART / "operators.png").convert("RGBA")).astype(float)
    size, cell = source.shape[0], source.shape[0] / 4
    sheet = np.concatenate([source, source[: int(2 * cell)]])
    for row in range(6):
        for col in range(4):
            ys = slice(int(row * cell), min(sheet.shape[0], int((row + 1) * cell)))
            xs = slice(int(col * cell), min(size, int((col + 1) * cell)))
            px, back = sheet[ys, xs], row % 2 == 1
            if row in (2, 3):
                daon(px, back)
            else:
                hajin(px, back, "maru" if row > 3 else "hajin")
    Image.fromarray(np.clip(sheet, 0, 255).astype("uint8")).save(ART / "operators-v214.png", optimize=True)


main()
