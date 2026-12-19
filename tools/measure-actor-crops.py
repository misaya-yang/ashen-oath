"""Measure shipped sprite frames without editing the images (Python + Pillow).
After re-exporting assets, regenerate the manifest first, then these rectangles.
"""
import argparse
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/game/animation/actor-crops.json'
PREFIXES = (
    'actor:mage:', 'actor:shield:', 'actor:ranged:', 'actor:melee:', 'actor:charger:',
    'actor:v3_hero_sword:', 'actor:v3_rootwarden:', 'actor:rootwarden:',
    'actor:discipline:', 'role-ink:', 'vault:', 'spell:',
)


def pack(cuts):
    # Try horizontal and vertical shelves. Never rotate the art. Leave a
    # transparent texel around each cut to protect bilinear sampling.
    best = None
    for vertical in (False, True):
        sizes = [(h+2, w+2) if vertical else (w+2, h+2) for _, _, w, h in cuts]
        order = sorted(range(len(cuts)), key=lambda n: sizes[n][::-1], reverse=True)
        minimum = max(w for w, _ in sizes)
        for limit in range(minimum, 2049, 8):
            shelves = []
            height = width = 0
            cells = [None] * len(cuts)
            for n in order:
                w, h = sizes[n]
                shelf = max((s for s in shelves if s[0]+w <= limit), key=lambda s: s[0], default=None)
                if shelf is None:
                    shelf = [0, height]
                    shelves.append(shelf)
                    height += h
                x, y = reversed(shelf) if vertical else shelf
                cells[n] = [*cuts[n], x+1, y+1]
                shelf[0] += w
                width = max(width, shelf[0])
            if height <= 2048 and (best is None or width * height < best[0] * best[1]):
                best = (height, width, cells) if vertical else (width, height, cells)
    return best


def measure(entry):
    fw, fh = entry['frameWidth'], entry['frameHeight']
    cuts = []
    with Image.open(ROOT / entry.get('delivery', entry['path'])) as image:
        if 'A' not in image.getbands():
            return
        alpha = image.getchannel('A')
        columns = image.width // fw
        for n in range(entry['frames']):
            x, y = n % columns * fw, n // columns * fh
            box = alpha.crop((x, y, x+fw, y+fh)).getbbox()
            if not box:
                return
            a, b, c, d = box
            a, b = max(0, a-1), max(0, b-1)
            cuts.append([a, b, min(fw, c+1)-a, min(fh, d+1)-b])
        page = pack(cuts)
        if page and page[0] * page[1] < image.width * image.height * .87:
            w, h, cells = page
            return dict(hash=entry['sha256'][:16], w=w, h=h, cells=cells)


def check(entry, page):
    # Verify the actual alpha outside the saved cut and disjoint destinations.
    fw, fh = entry['frameWidth'], entry['frameHeight']
    assert entry['sha256'].startswith(page['hash']) and len(page['cells']) == entry['frames']
    with Image.open(ROOT / entry.get('delivery', entry['path'])) as image:
        alpha = image.getchannel('A')
        columns = image.width // fw
        used = []
        for n, (a, b, w, h, x, y) in enumerate(page['cells']):
            sx, sy = n % columns * fw, n // columns * fh
            frame = alpha.crop((sx, sy, sx+fw, sy+fh))
            assert 0 <= a < a+w <= fw and 0 <= b < b+h <= fh
            assert 0 < x < x+w < page['w'] and 0 < y < y+h < page['h']
            assert frame.histogram()[1:] == frame.crop((a, b, a+w, b+h)).histogram()[1:]
            for l, t, r, bottom in used:
                assert x+w < l or x > r or y+h < t or y > bottom
            used.append((x, y, x+w, y+h))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    entries = json.loads((ROOT / 'assets/manifest-v2.json').read_text())['files']
    if args.check:
        pages = json.loads(OUT.read_text())
        by_key = {entry['key']: entry for entry in entries}
        for key, page in pages.items():
            check(by_key[key], page)
    else:
        pages = {}
        for entry in entries:
            if entry['key'].startswith(PREFIXES) and entry['kind'] == 'spritesheet':
                page = measure(entry)
                if page:
                    pages[entry['key']] = page
        lines = ['  ' + json.dumps(k) + ':' + json.dumps(v, separators=(',', ':')) for k, v in sorted(pages.items())]
        OUT.write_text('{\n' + ',\n'.join(lines) + '\n}\n')
    print(len(pages), 'sheets,', sum(len(v['cells']) for v in pages.values()), 'frames')
