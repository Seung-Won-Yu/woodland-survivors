#!/usr/bin/env python3
"""Cut Galmuri down to the letters the campaign and the training ground really print.

    python3 scripts/pack-fonts.py

Run it after adding text with a new syllable: scripts/frontline.test.mjs names what is missing.
Needs fontTools and brotli; the game itself needs nothing.
"""
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / 'public/fonts/woodland'
LIST = ROOT / 'scripts/rift-glyphs.txt'


def printed():
    files = [ROOT / 'index.html', ROOT / 'training.html', *sorted((ROOT / 'src/frontline').rglob('*.js')), *sorted((ROOT / 'src/frontline').rglob('*.css'))]
    text = ''.join(p.read_text() for p in files)
    return ''.join(sorted(set(text) | {chr(n) for n in range(32, 127)} | set('·×−–—…“”‘’₩%'))).replace('\n', '')


def main():
    letters = printed()
    for name in ('Galmuri11', 'Galmuri11-Bold'):
        out = FONTS / f'{name}-rift.woff2'
        subset.main([str(FONTS / f'{name}.woff2'), f'--text={letters}', '--flavor=woff2', f'--output-file={out}', '--layout-features=*', '--no-hinting'])
        print(out.name, out.stat().st_size, 'bytes')
    LIST.write_text(letters + '\n')
    print(len(letters), 'letters')


main()
