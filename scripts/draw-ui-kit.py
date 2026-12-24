"""Draws the RIFT interface kit: riveted frames, buttons and the 24 px item icons.
Everything is placed pixel by pixel in code, so there is no source image to license.
Usage: python3 scripts/draw-ui-kit.py   (needs Pillow, writes public/art/ui/*.png)"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'public/art/ui'
OUT.mkdir(parents=True, exist_ok=True)
INK = (13, 20, 26, 255)


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


# light, face, shade
MATERIAL = {k: tuple(map(rgb, v.split())) for k, v in {
    'steel': 'd7e0dc 8c9ea3 566870', 'iron': '8d9ba0 4f5f68 303d45', 'brass': 'ffe9a3 e2a944 95632a',
    'olive': 'a9b06f 6f7a48 474f31', 'red': 'ff9b7d d2452f 852420', 'cyan': 'dcfff8 5fd0cb 2b7f8a',
    'white': 'fffdf0 dcd9c4 a29f8e', 'green': 'c5f08c 62a844 356b34', 'wood': 'd2a267 96683b 5f3f28',
    'leather': 'c98d57 8a5533 53321f', 'copper': 'ffc392 cb7440 7f4025', 'violet': 'e3cbff 9c74d6 5d4192',
    'fire': 'fff3a6 ff9a35 d64a22', 'blue': 'a9d2f5 4c82b5 2c4e78', 'sand': 'f4dfae c9a768 8d6d40',
}.items()}


class Art:
    """Parts are stacked back to front. Each part gets its own lit and shaded edge."""

    def __init__(self, w=24, h=24):
        self.im = Image.new('RGBA', (w, h))

    def part(self, material, draw):
        w, h = self.im.size
        mask = Image.new('1', (w, h))
        draw(ImageDraw.Draw(mask))
        on = lambda x, y: 0 <= x < w and 0 <= y < h and mask.getpixel((x, y))
        light, face, shade = MATERIAL[material]
        px = self.im.load()
        for y in range(h):
            for x in range(w):
                if on(x, y):
                    lit, low = not on(x, y - 1) or not on(x - 1, y), not on(x, y + 1) or not on(x + 1, y)
                    px[x, y] = shade if low and not (lit and not on(x, y - 1)) else light if lit else face
                elif px[x, y][3] and (on(x, y - 1) or on(x - 1, y) or on(x + 1, y) or on(x, y + 1)):
                    px[x, y] = INK
        return self

    def box(self, m, x, y, w, h): return self.part(m, lambda d: d.rectangle((x, y, x + w - 1, y + h - 1), fill=1))
    def poly(self, m, *p): return self.part(m, lambda d: d.polygon(list(zip(p[::2], p[1::2])), fill=1, outline=1))
    def disc(self, m, x, y, w, h): return self.part(m, lambda d: d.ellipse((x, y, x + w - 1, y + h - 1), fill=1))
    def line(self, m, width, *p): return self.part(m, lambda d: d.line(list(zip(p[::2], p[1::2])), fill=1, width=width))

    def dots(self, color, *p):
        for x, y in zip(p[::2], p[1::2]):
            self.im.putpixel((x, y), rgb(color))
        return self

    def outlined(self):
        w, h = self.im.size
        src, out = self.im.load(), self.im.copy()
        for y in range(h):
            for x in range(w):
                near = ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
                if not src[x, y][3] and any(0 <= a < w and 0 <= b < h and src[a, b][3] for a, b in near):
                    out.putpixel((x, y), INK)
        return out


def round_(a, x, y, h=12):  # one cartridge
    return a.box('brass', x, y + 5, 3, h - 5).poly('copper', x + 1, y, x, y + 3, x, y + 4, x + 2, y + 4, x + 2, y + 3)


def bolt(a, x, y): return a.poly('cyan', x + 3, y, x, y + 4, x + 2, y + 4, x + 1, y + 8, x + 5, y + 3, x + 3, y + 3)


def shell(a, x, y):  # one falling round, fins up
    return a.poly('iron', x, y, x + 3, y, x + 5, y + 3, x + 7, y, x + 10, y, x + 8, y + 6, x + 2, y + 6).poly('red', x + 2, y + 5, x + 8, y + 5, x + 9, y + 10, x + 5, y + 16, x + 1, y + 10)


def cross(a, m, x, y):  # first-aid cross, never red on white: that emblem is protected
    return a.part(m, lambda d: (d.rectangle((x + 3, y, x + 5, y + 8), fill=1), d.rectangle((x, y + 3, x + 8, y + 5), fill=1)))


def manual(cover, emblem):  # the field manuals share one binding
    a = Art().box('white', 5, 4, 16, 18).box(cover, 3, 2, 16, 18).box('brass', 3, 2, 3, 18)
    return emblem(a)


def feed_link():
    a = Art()
    for i, x in enumerate((3, 8, 13, 18)): round_(a, x, 4 + i % 2, 15)
    return a.box('iron', 2, 12, 20, 3)


ICONS = {
    'feed_link': feed_link,
    'reinforced_casing': lambda: Art().box('brass', 7, 9, 10, 12).poly('copper', 11, 1, 8, 6, 8, 8, 15, 8, 15, 6, 12, 1).box('steel', 6, 12, 12, 3).box('brass', 6, 19, 12, 3),
    'expanding_warhead': lambda: Art().poly('iron', 3, 21, 8, 13, 8, 19).poly('iron', 20, 21, 15, 13, 15, 19).box('steel', 8, 9, 8, 11).poly('red', 11, 1, 8, 6, 8, 9, 15, 9, 15, 6, 12, 1).poly('fire', 10, 20, 13, 20, 12, 22, 11, 22),
    'magnetic_ring': lambda: Art().part('red', lambda d: d.arc((3, 3, 20, 20), 180, 360, fill=1, width=6)).box('red', 3, 11, 6, 5).box('red', 15, 11, 6, 5).box('steel', 3, 16, 6, 5).box('steel', 15, 16, 6, 5),
    'reinforced_armor': lambda: Art().poly('steel', 3, 3, 11, 1, 12, 1, 20, 3, 20, 13, 12, 22, 11, 22, 3, 13).poly('olive', 6, 6, 11, 4, 12, 4, 17, 6, 17, 12, 12, 18, 11, 18, 6, 12).dots('fff6d8', 5, 5, 18, 5, 11, 20),
    'luck_patch': lambda: Art().box('olive', 2, 2, 20, 20).disc('green', 5, 5, 7, 7).disc('green', 12, 5, 7, 7).disc('green', 5, 12, 7, 7).disc('green', 12, 12, 7, 7).dots('e6cf86', 3, 3, 6, 3, 9, 3, 12, 3, 15, 3, 18, 3, 3, 20, 6, 20, 9, 20, 12, 20, 15, 20, 18, 20),
    'orbital_shards': lambda: Art().poly('cyan', 11, 1, 15, 7, 11, 9, 8, 6).poly('cyan', 2, 13, 8, 12, 9, 17, 4, 20).poly('cyan', 15, 12, 21, 13, 20, 20, 14, 17).disc('brass', 9, 9, 6, 6),
    'conduction_coil': lambda: Art().box('iron', 9, 1, 6, 21).box('copper', 5, 4, 14, 3).box('copper', 5, 9, 14, 3).box('copper', 5, 14, 14, 3).box('steel', 6, 19, 12, 3).dots('dcfff8', 3, 3, 2, 2, 20, 8, 21, 7, 3, 13, 2, 14),
    'carbon_catalyst': lambda: Art().box('steel', 9, 1, 6, 4).box('iron', 5, 5, 14, 17).poly('fire', 12, 7, 8, 14, 9, 18, 14, 18, 15, 14, 13, 12).dots('fff8c8', 11, 15, 12, 15, 11, 16, 12, 16),
    'split_fuse': lambda: Art().line('sand', 2, 12, 22, 12, 14, 6, 9).line('sand', 2, 12, 14, 17, 9).box('red', 2, 2, 7, 8).box('red', 15, 2, 7, 8).box('brass', 2, 5, 7, 2).box('brass', 15, 5, 7, 2),
    'pickup_drone': lambda: Art().box('steel', 1, 5, 9, 2).box('steel', 14, 5, 9, 2).box('iron', 5, 7, 2, 4).box('iron', 17, 7, 2, 4).box('olive', 5, 10, 14, 8).disc('cyan', 9, 11, 6, 6).box('brass', 7, 19, 3, 3).box('brass', 14, 19, 3, 3),
    'combat_bandage': lambda: cross(Art().box('iron', 8, 2, 8, 4).box('white', 2, 5, 20, 16).box('sand', 2, 18, 20, 3), 'green', 8, 7),
    'thermobaric_heart': lambda: Art().poly('red', 11, 7, 7, 3, 3, 5, 2, 10, 11, 21, 12, 21, 21, 10, 20, 5, 16, 3, 12, 7).disc('fire', 7, 8, 10, 8).box('steel', 2, 11, 4, 3).box('steel', 18, 11, 4, 3).box('steel', 10, 1, 4, 4),
    'storm_relay': lambda: bolt(bolt(Art().poly('iron', 11, 6, 12, 6, 18, 22, 14, 22, 12, 16, 11, 16, 9, 22, 5, 22).box('steel', 8, 13, 8, 2).disc('brass', 9, 2, 6, 6), 1, 3), 17, 3),
    'medical_generator': lambda: cross(Art().box('iron', 2, 3, 5, 5).box('iron', 17, 3, 5, 5).box('brass', 9, 1, 6, 4).box('green', 2, 5, 20, 16).box('iron', 2, 19, 20, 3), 'white', 8, 8),
    'growth_wrench': lambda: Art().line('steel', 5, 5, 19, 14, 10).disc('steel', 11, 1, 12, 12).part('iron', lambda d: d.polygon([(17, 1), (22, 1), (22, 6), (17, 7)], fill=1)).disc('brass', 2, 15, 7, 7),
    'barrage_generator': lambda: Art().poly('red', 5, 1, 3, 5, 3, 13, 7, 13, 7, 5).poly('red', 12, 0, 10, 4, 10, 13, 14, 13, 14, 4).poly('red', 19, 1, 17, 5, 17, 13, 21, 13, 21, 5).box('olive', 2, 11, 20, 10).box('brass', 4, 14, 16, 2),
    'reversal_beacon': lambda: Art().line('iron', 2, 11, 16, 5, 22).line('iron', 2, 12, 16, 18, 22).box('steel', 7, 13, 10, 4).disc('red', 6, 3, 12, 11).box('white', 9, 5, 3, 3),
    'recycling_belt': lambda: round_(round_(round_(Art().part('iron', lambda d: d.rounded_rectangle((1, 9, 22, 20), 5, fill=1)).disc('steel', 4, 12, 6, 6).disc('steel', 14, 12, 6, 6), 4, 1, 9), 10, 1, 9), 16, 1, 9),
    'speed_boots': lambda: Art().poly('leather', 5, 2, 13, 2, 13, 12, 20, 14, 21, 18, 5, 18).box('iron', 4, 18, 18, 3).box('sand', 5, 2, 9, 3).dots('f4dfae', 11, 8, 12, 8, 11, 11, 12, 11, 14, 14, 15, 14).dots('5fd0cb', 1, 8, 2, 8, 0, 12, 1, 12, 2, 12, 1, 16, 2, 16),
    'precision_scope': lambda: Art().box('iron', 5, 7, 14, 9).box('iron', 1, 5, 6, 13).box('steel', 18, 6, 4, 11).box('brass', 10, 3, 5, 4).box('cyan', 2, 7, 3, 9).box('iron', 7, 16, 3, 4).box('iron', 14, 16, 3, 4),
    'heavy_weight': lambda: Art().part('steel', lambda d: d.arc((7, 1, 16, 11), 180, 360, fill=1, width=3)).box('steel', 7, 6, 3, 3).box('steel', 14, 6, 3, 3).poly('iron', 5, 9, 18, 9, 21, 21, 2, 21).box('brass', 8, 13, 8, 5),
    'capture_lens': lambda: Art().poly('brass', 7, 2, 16, 2, 22, 11, 16, 21, 7, 21, 1, 11).disc('violet', 6, 6, 12, 11).box('white', 9, 8, 3, 2),
    'resonance_transmitter': lambda: Art().poly('steel', 4, 5, 13, 1, 13, 17, 4, 13).box('iron', 2, 7, 4, 5).box('iron', 8, 16, 4, 6).part('cyan', lambda d: d.arc((8, 3, 18, 15), -55, 55, fill=1, width=2)).part('cyan', lambda d: d.arc((8, 0, 23, 18), -50, 50, fill=1, width=2)),
    # doctrines
    'power': lambda: manual('red', lambda a: a.poly('white', 12, 5, 8, 10, 11, 10, 11, 16, 13, 16, 13, 10, 16, 10)),
    'tempo': lambda: manual('brass', lambda a: a.poly('white', 8, 6, 12, 11, 8, 16, 10, 16, 14, 11, 10, 6)),
    'coverage': lambda: manual('green', lambda a: a.poly('white', 12, 16, 7, 8, 12, 5, 17, 8)),
    'pickup': lambda: manual('blue', lambda a: a.part('white', lambda d: d.arc((8, 6, 16, 14), 180, 360, fill=1, width=3)).box('white', 8, 10, 3, 6).box('white', 14, 10, 3, 6)),
    'learning': lambda: manual('violet', lambda a: a.box('white', 8, 6, 9, 2).box('white', 8, 10, 9, 2).box('white', 8, 14, 6, 2)),
    'luck': lambda: manual('olive', lambda a: a.disc('white', 8, 6, 5, 5).disc('white', 12, 6, 5, 5).disc('white', 8, 11, 5, 5).disc('white', 12, 11, 5, 5)),
    'armor': lambda: manual('iron', lambda a: a.poly('white', 8, 6, 16, 6, 16, 11, 12, 16, 8, 11)),
    'precision': lambda: manual('copper', lambda a: a.part('white', lambda d: d.ellipse((8, 6, 16, 14), outline=1, width=2)).box('white', 11, 4, 2, 4).box('white', 11, 13, 2, 4)),
    # choices at the gate
    'advance': lambda: Art().box('wood', 10, 9, 3, 13).poly('brass', 2, 3, 15, 3, 21, 7, 15, 12, 2, 12).poly('iron', 5, 6, 12, 6, 12, 4, 17, 7, 12, 10, 12, 8, 5, 8),
    'extract': lambda: Art().box('steel', 1, 3, 20, 2).box('iron', 10, 5, 2, 3).poly('olive', 5, 8, 15, 8, 18, 12, 16, 17, 5, 17, 3, 13).box('olive', 16, 10, 7, 3).box('steel', 21, 6, 2, 6).poly('cyan', 4, 9, 8, 9, 8, 13, 4, 13).box('iron', 4, 19, 13, 2),
    'stay': lambda: Art().box('wood', 11, 1, 2, 13).poly('red', 13, 2, 21, 4, 13, 8).disc('sand', 1, 15, 9, 6).disc('sand', 8, 15, 9, 6).disc('sand', 15, 15, 8, 6).disc('sand', 5, 11, 8, 6).disc('sand', 12, 11, 8, 6),
    # lobby and currency
    'medal': lambda: Art().poly('blue', 5, 1, 10, 1, 14, 10, 9, 10).poly('red', 14, 1, 19, 1, 15, 10, 10, 10).disc('brass', 5, 8, 14, 14).poly('sand', 12, 10, 14, 14, 16, 14, 14, 16, 15, 19, 12, 17, 9, 19, 10, 16, 8, 14, 10, 14),
    'target': lambda: Art().box('wood', 5, 15, 2, 8).box('wood', 17, 15, 2, 8).disc('white', 2, 1, 20, 20).disc('red', 4, 3, 16, 16).disc('white', 7, 6, 10, 10).disc('red', 9, 8, 6, 6),
    'rifle': lambda: Art().poly('leather', 1, 14, 6, 12, 7, 17, 2, 20).box('iron', 6, 10, 10, 5).box('steel', 15, 11, 8, 2).poly('brass', 10, 15, 13, 15, 14, 21, 11, 21).box('iron', 8, 7, 6, 2),
    'gold': lambda: Art().disc('brass', 3, 3, 18, 18).disc('brass', 7, 7, 10, 10).box('brass', 11, 9, 2, 6),
    'credit': lambda: Art().poly('brass', 5, 3, 18, 3, 21, 8, 21, 15, 18, 20, 5, 20, 2, 15, 2, 8).poly('iron', 7, 7, 16, 7, 18, 11, 16, 16, 7, 16, 5, 11).poly('fire', 12, 8, 13, 10, 15, 11, 13, 13, 12, 15, 11, 13, 9, 11, 11, 10),
    'decline': lambda: Art().box('wood', 2, 8, 20, 13).box('wood', 1, 4, 22, 5).box('iron', 5, 4, 3, 17).box('iron', 16, 4, 3, 17).box('brass', 10, 10, 4, 5),
    # Tactics, then the weather over a front, then the standing orders.
    'mine': lambda: Art().line('iron', 2, 5, 11, 2, 7).line('iron', 2, 18, 11, 21, 7).disc('olive', 1, 10, 22, 11).disc('iron', 5, 9, 14, 8).disc('red', 9, 6, 6, 6),
    'ram': lambda: Art().line('sand', 2, 0, 6, 7, 6).line('sand', 2, 0, 12, 9, 12).line('sand', 2, 0, 18, 7, 18).poly('steel', 8, 2, 16, 2, 22, 11, 22, 13, 16, 22, 8, 22, 12, 12).box('brass', 13, 6, 2, 2).box('brass', 13, 16, 2, 2),
    'dig': lambda: Art().box('iron', 11, 5, 12, 3).box('steel', 5, 4, 8, 6).disc('sand', 7, 8, 10, 7).disc('sand', 1, 13, 10, 7).disc('sand', 13, 13, 10, 7).disc('sand', 7, 17, 10, 6),
    'run': lambda: Art().line('sand', 2, 0, 7, 6, 7).line('sand', 2, 2, 12, 6, 12).line('sand', 2, 0, 17, 6, 17).box('brass', 8, 6, 8, 12).poly('copper', 16, 6, 19, 7, 22, 11, 22, 12, 19, 16, 16, 17).box('wood', 8, 6, 2, 12),
    'counter': lambda: Art().poly('blue', 1, 2, 15, 2, 15, 11, 8, 20, 1, 11).poly('steel', 5, 5, 11, 5, 11, 10, 8, 14, 5, 10).line('fire', 3, 9, 21, 18, 12).poly('fire', 13, 8, 22, 7, 21, 16),
    'close': lambda: Art().poly('steel', 21, 1, 22, 5, 11, 17, 7, 13).line('leather', 4, 8, 16, 3, 21).line('brass', 3, 6, 11, 13, 18),
    'barrage': lambda: shell(shell(Art(), 1, 1), 12, 5),
    'last': lambda: Art().part('red', lambda d: (d.ellipse((1, 3, 12, 14), fill=1), d.ellipse((11, 3, 22, 14), fill=1), d.polygon([(2, 11), (21, 11), (12, 22), (11, 22)], fill=1))).dots('0d141a', 12, 3, 12, 4, 11, 5, 11, 6, 10, 7, 10, 8, 11, 9, 12, 9, 13, 10, 13, 11, 12, 12, 11, 13, 11, 14, 12, 15, 12, 16, 13, 4, 12, 5, 12, 6, 11, 7, 11, 8, 12, 10, 14, 10, 14, 11, 13, 12, 12, 13, 12, 14, 13, 15).dots('fff3a6', 5, 6, 6, 5, 5, 7),
    'hunter': lambda: Art().part('olive', lambda d: (d.pieslice((4, 5, 19, 20), 180, 360, fill=1), d.rectangle((2, 12, 21, 14), fill=1))).poly('red', 12, 7, 14, 10, 12, 12, 10, 10).box('sand', 7, 15, 10, 4).line('cyan', 2, 1, 6, 1, 1, 6, 1).line('cyan', 2, 17, 1, 22, 1, 22, 6).line('cyan', 2, 1, 17, 1, 22, 6, 22).line('cyan', 2, 17, 22, 22, 22, 22, 17),
    'clear': lambda: Art().line('brass', 2, 12, 0, 12, 23).line('brass', 2, 0, 12, 23, 12).line('brass', 2, 4, 4, 20, 20).line('brass', 2, 4, 20, 20, 4).disc('fire', 5, 5, 14, 14),
    'night': lambda: Art().part('brass', lambda d: (d.ellipse((2, 2, 20, 20), fill=1), d.ellipse((9, 0, 24, 15), fill=0))).box('white', 16, 4, 2, 2).box('white', 20, 10, 2, 2).box('white', 13, 9, 1, 1),
    'rain': lambda: Art().line('blue', 2, 6, 16, 4, 22).line('blue', 2, 12, 16, 10, 22).line('blue', 2, 18, 16, 16, 22).part('steel', lambda d: (d.ellipse((1, 6, 11, 15), fill=1), d.ellipse((6, 1, 17, 14), fill=1), d.ellipse((13, 5, 22, 15), fill=1), d.rectangle((5, 10, 18, 15), fill=1))),
    'storm': lambda: Art().line('sand', 3, 1, 9, 15, 9, 18, 7, 18, 4, 15, 2, 12, 3).line('steel', 3, 1, 14, 20, 14).line('sand', 3, 3, 19, 12, 19, 15, 20, 15, 22),
    'order': lambda: Art().box('wood', 3, 3, 18, 20).box('white', 5, 6, 14, 15).box('steel', 8, 1, 8, 5).line('red', 2, 7, 13, 10, 17, 16, 9),
}
COLUMNS = 8
rows = -(-len(ICONS) // COLUMNS)
atlas = Image.new('RGBA', (24 * COLUMNS, 24 * rows))
for i, make in enumerate(ICONS.values()):
    atlas.paste(make().outlined(), (24 * (i % COLUMNS), 24 * (i // COLUMNS)))
atlas.save(OUT / 'icons.png', optimize=True)

# The two researched guns, 40 x 32 each.
drone = Art(40, 32).box('steel', 2, 7, 14, 2).box('steel', 24, 7, 14, 2).box('iron', 8, 9, 2, 5).box('iron', 30, 9, 2, 5).poly('olive', 9, 13, 30, 13, 33, 17, 30, 22, 9, 22, 6, 17).disc('cyan', 15, 14, 10, 8).box('iron', 11, 23, 3, 5).box('iron', 26, 23, 3, 5).box('brass', 18, 22, 4, 6)
laser = Art(40, 32).box('steel', 3, 11, 26, 9).box('cyan', 7, 13, 3, 5).box('cyan', 13, 13, 3, 5).box('cyan', 19, 13, 3, 5).box('iron', 27, 9, 7, 13).box('cyan', 34, 12, 4, 7).box('iron', 1, 13, 4, 7).poly('leather', 9, 20, 16, 20, 14, 28, 8, 28).box('brass', 12, 7, 9, 3)
sheet = Image.new('RGBA', (80, 32))
sheet.paste(drone.outlined(), (0, 0))
sheet.paste(laser.outlined(), (40, 0))
sheet.save(OUT / 'gadgets.png', optimize=True)


def frame(size, rings, corner=1, rivets=None, face=None, brackets=None):
    """rings: (light, shade) from the outside in. face: (upper, lower) or None for an open middle."""
    im = Image.new('RGBA', (size, size))
    px = im.load()
    n = len(rings)
    for y in range(size):
        for x in range(size):
            d = min(x, y, size - 1 - x, size - 1 - y)
            if min(x, size - 1 - x) + min(y, size - 1 - y) < corner:
                continue
            if d < n:
                upper = y == d or (x == d and y != size - 1 - d)
                px[x, y] = rgb(rings[d][0 if upper else 1])
            elif face:
                px[x, y] = rgb(face[0 if y < size // 2 else 1])
    if brackets:
        length, light, mid, dark = brackets
        for fx in (0, 1):
            for fy in (0, 1):
                for a in range(length):
                    for b in range(4):
                        for u, v in ((a, b), (b, a)):
                            if u + v < corner: continue
                            x, y = (size - 1 - u if fx else u), (size - 1 - v if fy else v)
                            edge = u == 0 or v == 0 or max(u, v) == length - 1 or (b == 3 and min(u, v) == 3)
                            px[x, y] = INK if edge else rgb(light if (u == 1 or v == 1) and not fy else dark if fy and v == 1 else mid)
    if rivets:
        at, light, dark = rivets
        for x in (at, size - 2 - at):
            for y in (at, size - 2 - at):
                for u, v, c in ((0, 0, light), (1, 0, dark), (0, 1, dark), (1, 1, dark)):
                    px[x + u, y + v] = rgb(c)
    return im


K = '0d141a'
STEEL = [(K, K), ('9fb0b3', '3c4b53'), ('5f727a', '4d5f67'), ('5f727a', '4d5f67'), ('2d3b43', '74868c'), (K, K)]
frame(28, STEEL, 2, (2, 'dbe5e1', '2a363d')).save(OUT / 'plate.png', optimize=True)
frame(12, [(K, K), ('93a6aa', '3c4b53'), (K, K)], 1).save(OUT / 'trim.png', optimize=True)
SLOT = [(K, K), ('26333a', '71838a'), ('16212a', '16212a')]
frame(12, SLOT, 1, face=('1c2932', '23323b')).save(OUT / 'slot.png', optimize=True)
# Card brackets carry the rarity of what is inside.
CRATE = [(K, K), ('8d9868', '3f472c'), ('626d45', '555f3b'), (K, K)]
for i, (light, mid, dark) in enumerate((('c9d3d0', '8c9ea3', '56666d'), ('b5dcff', '5a9bd8', '2f5f92'), ('e4cbff', 'a578e0', '633f9c'), ('fff0ae', 'f0b03c', 'a0641f'))):
    frame(32, CRATE, 2, (2, 'fffbe8', dark), brackets=(10, light, mid, dark)).save(OUT / f'card-{i}.png', optimize=True)
# A lamp over the recess: darkness with a stepped, dithered hole. The colour comes from CSS behind it.
lamp = Image.new('RGBA', (140, 100))
for y in range(100):
    for x in range(140):
        reach = (((x - 69.5) / 1.35) ** 2 + (y - 49.5) ** 2) ** 0.5 + (1.6 if (x + y) % 2 else 0)
        lamp.putpixel((x, y), (18, 28, 35, 120 if reach < 13 else 165 if reach < 22 else 204 if reach < 32 else 235))
lamp.save(OUT / 'lamp.png', optimize=True)
# Buttons are 16 x 18 with a three-pixel lip that reads as thickness.
for name, light, shade, lip, face in (
    ('steel', 'b3c2c3', '3f525b', '26343c', ('5b6f78', '4c606a')),
    ('dark', '6b7f87', '26343c', '18232a', ('2f3f48', '273640')),
    ('brass', 'fff0b4', 'b87c2e', '7f4c1b', ('f7c55f', 'e8a942')),
    ('paper', 'fffdf0', 'c2b78f', '7f7658', ('f1ead0', 'e2d8b6')),
    ('picked', 'ffdf8d', 'b87c2e', '7f4c1b', ('4a5a4e', '3a4a46')),
):
    im = Image.new('RGBA', (16, 18))
    d = ImageDraw.Draw(im)
    d.rectangle((1, 0, 14, 17), fill=INK)
    d.rectangle((0, 1, 15, 16), fill=INK)
    d.rectangle((1, 1, 14, 7), fill=rgb(face[0]))
    d.rectangle((1, 8, 14, 13), fill=rgb(face[1]))
    d.rectangle((1, 1, 14, 1), fill=rgb(light))
    d.rectangle((1, 1, 1, 13), fill=rgb(light))
    d.rectangle((14, 2, 14, 13), fill=rgb(shade))
    d.rectangle((1, 14, 14, 16), fill=rgb(lip))
    im.save(OUT / f'button-{name}.png', optimize=True)
print('icons', len(ICONS), {p.name: p.stat().st_size for p in sorted(OUT.glob('*.png'))})
