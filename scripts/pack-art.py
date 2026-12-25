#!/usr/bin/env python3
"""Pack the campaign's pictures from their PNG masters and measure them once.

    python3 scripts/pack-art.py

Writes public/art/mission/*-v215.webp at the size the screen can show, and src/frontline/atlas.js
with the opaque box of every figure. The page used to measure those boxes pixel by pixel on every
visit, which took most of a second on a phone. Needs Pillow; the game itself needs nothing.
"""
import hashlib
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / 'public/art/mission'
# name: (master, width, quality)
PACK = {
    'enemies-v215': ('enemies', 1000, 85),
    'environment-v215': ('environment-v014', 1000, 82),
    'fronts-v215': ('fronts-v213', 1000, 85),
    'coast-armor-v215': ('coast-armor-v192', 1000, 84),
    'field-kit-v215': ('field-kit-v018', 960, 86),
    'shotgun-v215': ('shotgun-v193', 543, 88),
    'hangar-v215': ('hangar-v014', 1672, 78),
}
# Sheets of four figures a row, and pictures that hold one thing.
SHEETS = {'operators-v214': 6, 'enemies-v215': 4, 'environment-v215': 4, 'fronts-v215': 4}
SINGLES = ['shotgun-v215', 'rail-boxcar-v120', 'rail-artillery-v120', 'port-command-v120']


def pack():
    for name, (master, width, quality) in PACK.items():
        im = Image.open(ART / f'{master}.png')
        im = im.convert('RGB' if im.mode == 'RGB' or im.getextrema()[-1][0] == 255 else 'RGBA')
        if width != im.width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        im.save(ART / f'{name}.webp', 'WEBP', quality=quality, method=6, alpha_quality=92)


def alpha(name):
    return Image.open(ART / f'{name}.webp').convert('RGBA').getchannel('A')


def sheet(name, rows):
    im = alpha(name)
    cell = im.width // 4
    toe = max(4, round(10 * cell / 313))
    out = []
    for row in range(rows):
        cells = []
        for col in range(4):
            box = im.crop((col * cell, row * cell, (col + 1) * cell, (row + 1) * cell)).point(lambda a: 255 if a > 70 else 0)
            left, top, right, bottom = box.getbbox()
            foot = box.crop((left, max(top, bottom - 1 - toe), right, bottom))
            spots = [i % foot.width for i, a in enumerate(foot.getdata()) if a]
            cells.append(dict(sx=col * cell + left, sy=row * cell + top, w=right - left, h=bottom - top, left=left, top=top,
                              bottom=bottom - 1, footX=round(left + sum(spots) / len(spots), 1)))
        out.append(dict(cells=cells, ground=max(c['bottom'] for c in cells), anchor=sorted(c['footX'] for c in cells)[2],
                        height=max(c['h'] for c in cells)))
    return dict(cell=cell, rows=out)


def single(name):
    left, top, right, bottom = alpha(name).point(lambda a: 255 if a > 80 else 0).getbbox()
    return dict(x=left, y=top, w=right - left, h=bottom - top)


def shelf(name):
    # Three guns side by side in the top row.
    im = alpha(name)
    cell = im.width // 3
    out = []
    for col in range(3):
        left, top, right, bottom = im.crop((col * cell, 0, (col + 1) * cell, cell)).point(lambda a: 255 if a > 80 else 0).getbbox()
        out.append(dict(x=col * cell + left, y=top, w=right - left, h=bottom - top))
    return out


def main():
    pack()
    names = [*SHEETS, *SINGLES, 'field-kit-v215']
    data = {
        'SHEETS': {n: sheet(n, r) for n, r in SHEETS.items()},
        'BOXES': {n: single(n) for n in SINGLES},
        'GUN_BOXES': dict(zip('HRF', shelf('field-kit-v215'))),
        # Checked by scripts/frontline.test.mjs: a redrawn picture must be measured again.
        'MEASURED': {n: hashlib.sha256((ART / f'{n}.webp').read_bytes()).hexdigest()[:16] for n in names},
    }
    lines = ['// Written by scripts/pack-art.py. The opaque box of every figure, in pixels of its own picture.']
    for key, value in data.items():
        body = ',\n'.join(f'  {json.dumps(n)}: {json.dumps(v, separators=(",", ":"))}' for n, v in value.items())
        lines.append(f'export const {key} = {{\n{body},\n}};')
    (ROOT / 'src/frontline/atlas.js').write_text('\n'.join(lines) + '\n')
    for name in PACK:
        print(name, (ART / f'{name}.webp').stat().st_size // 1024, 'KB')


main()
