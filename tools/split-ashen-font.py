#!/usr/bin/env python3
"""Build the offline Ashen WOFF2 ranges with fontTools and Brotli or Node.js."""
import argparse
from io import BytesIO
import json
from pathlib import Path
import re
from subprocess import check_output

from fontTools import subset
from fontTools.pens.recordingPen import RecordingPen
from fontTools.ttLib import TTFont, woff2

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'assets/ashen-serif.woff'
DEST = ROOT / 'assets/fonts'
CSS = ROOT / 'src/ui/ashen-fonts.css'

# Some offline copies of fontTools omit the Python Brotli extension.
# The project's existing Node binary provides the same codec.
class NodeBrotli:
    MODE_FONT = 2
    MODE_TEXT = 1

    @staticmethod
    def compress(raw, mode):
        return check_output(['node', '-e', """
          const z=require('node:zlib');
          const params={[z.constants.BROTLI_PARAM_MODE]:Number(process.argv[1])};
          process.stdout.write(z.brotliCompressSync(require('node:fs').readFileSync(0),{params}));
        """, str(mode)], input=raw)

    @staticmethod
    def decompress(raw):
        return check_output(['node', '-e', """
          process.stdout.write(require('node:zlib').brotliDecompressSync(require('node:fs').readFileSync(0)));
        """], input=raw)


def read(path):
    return (ROOT / 'src' / path).read_text(encoding='utf-8')


def text_groups():
    # The hall renders plain names in Ashen. Skill labels and descriptions
    # use system-ui. Including entire TSX files would fetch unused glyphs.
    company = re.findall(r"name:'([^']+)',vow:'([^']+)'", read('data/company.ts'))
    classes = json.loads(read('data/combat-content.json'))['classes']
    world = json.loads(read('data/world-content.json'))
    yield 'hall', (
        ' 　·，。→烬誓无王之环点燃余火巡烬者导入旧地窟战利品'
        '序章上次停留上次探索远征结算途中林径劫灯继续旅程开始旅程暮灯地窟演武场选择角色'
        + ''.join(name for name, _ in company)
        + company[0][1] + classes['swordsman']['name']
        + ''.join(t['name'] for t in world['towns'].values())
    )
    yield 'crew', (
        ''.join(vow for _, vow in company) + classes['mage']['name']
        + ''.join(re.findall(r"define\('[a-z]+','([^']+)'", read('data/professions.ts')))
    )
    yield 'depart', (
        '「」正在进入归城城镇远征舆图战报标题下一场景救下小禾闭灯回廊无尽地窟'
        + ''.join(re.findall(r"return '([^']+)'", read('ui/SceneTransfer.tsx')))
        + ''.join(d['name'] for d in world['dungeons'].values())
    )
    story = read('data/v7Narrative.ts')
    yield 'opening', (
        story.split('export function prologueOpeningScene(')[1].split('\n}')[0]
        + story.split('const answerTheKnocks:')[1].split('\n}')[0]
        + read('ui/StoryStage.tsx') + read('data/prologue.ts')
    )
    yield 'routes', (
        ''.join(room['name'] for d in world['dungeons'].values() for room in d['rooms'])
        + ''.join(re.findall(r"(?:field|room)\('[^']+','([^']+)'", read('data/crossings.ts')))
        + ''.join(re.findall(r"(?:name:|arena\()'([^']+)'", read('data/crossings.ts')))
    )
    for category, sources in (
        ('combat', ['ui/CombatHotbar.tsx', 'ui/PortraitBattle.tsx', 'ui/TouchControls.tsx',
                    'game/vfx/impactNumberFont.ts']),
        ('hud', ['ui/HUD.tsx', 'ui/Results.tsx']),
        ('forge', ['ui/Gear.tsx', 'ui/BuildForge.tsx', 'data/gearConfig.ts']),
    ):
        yield category, ''.join(read(path) for path in sources)


def pages(cmap):
    remaining = set(cmap)
    for group, text in text_groups():
        wanted = {ord(ch) for ch in text}
        # Keep the Latin shaping runs together even when a component has
        # embedded TypeScript. Basic punctuation used by the hall is shared.
        if group != 'hall':
            wanted = {u for u in wanted if u >= 0x3000}
        if group == 'opening':
            wanted.update(map(ord, '“”‘’…'))
        points = remaining & wanted
        remaining -= points
        if points:
            yield group, points
        if group == 'depart':
            latin = {u for u in remaining if u < 0x3000 and chr(u) not in '“”‘’…'}
            yield 'latin', latin
            remaining -= latin
    # Include the entire source repertoire, even for words no longer present
    # in the current build. A new translation must not silently lose coverage.
    ordered = sorted(remaining)
    for start in range(0, len(ordered), 240):
        yield 'extra-' + str(start // 240), set(ordered[start:start + 240])


def ranges(points):
    spans = []
    for u in sorted(points):
        if spans and u == spans[-1][1] + 1:
            spans[-1][1] = u
        else:
            spans.append([u, u])
    return ','.join(f'U+{lo:X}-{hi:X}' if lo != hi else f'U+{lo:X}' for lo, hi in spans)


def generate(points):
    font = TTFont(SOURCE, recalcTimestamp=False)
    options = subset.Options()
    options.layout_features = ['*']
    options.name_IDs = ['*']
    options.name_languages = ['*']
    options.name_legacy = True
    options.notdef_outline = True
    # Repeated contours compress better under Brotli than many tiny CFF calls.
    options.desubroutinize = True
    worker = subset.Subsetter(options=options)
    worker.populate(unicodes=points)
    worker.subset(font)
    font.flavor = 'woff2'
    data = BytesIO()
    font.save(data)
    return data.getvalue()


def outline(font, name):
    pen = RecordingPen()
    font.getGlyphSet()[name].draw(pen)
    return pen.value


def verify(source, data, expected):
    face = TTFont(BytesIO(data))
    if face.flavor != 'woff2' or set(face.getBestCmap()) != expected:
        raise ValueError('Incorrect encoding or character map')
    for code, glyph in face.getBestCmap().items():
        original = source.getBestCmap()[code]
        if (source['hmtx'][original] != face['hmtx'][glyph] or
                source['vmtx'][original] != face['vmtx'][glyph] or
                outline(source, original) != outline(face, glyph)):
            raise ValueError(f'Glyph changed at U+{code:04X}')
    for name_id in (0, 13, 14):
        if face['name'].getDebugName(name_id) != source['name'].getDebugName(name_id):
            raise ValueError(f'Copyright or license metadata lost at name ID {name_id}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='verify previously generated files')
    args = parser.parse_args()
    if not woff2.haveBrotli:
        woff2.brotli, woff2.haveBrotli = NodeBrotli, True
    source = TTFont(SOURCE)
    covered = set()
    css = '/* Generated by tools/split-ashen-font.py from assets/ashen-serif.woff */\n'
    if not args.check:
        DEST.mkdir(exist_ok=True)
    for group, points in pages(source.getBestCmap()):
        path = DEST / f'ashen-{group}.woff2'
        data = path.read_bytes() if args.check else generate(points)
        verify(source, data, points)
        if not args.check:
            path.write_bytes(data)
        covered.update(points)
        css += (
            '@font-face{font-family:Ashen;font-display:swap;\n'
            f"  src:url('/assets/fonts/{path.name}') format('woff2'),"
            "url('/assets/ashen-serif.woff') format('woff');\n"
            f'  unicode-range:{ranges(points)};\n}}\n'
        )
        print(f'{group:10s} {len(points):4d} glyphs   {len(data):7d} B')
    if covered != set(source.getBestCmap()):
        raise ValueError('The WOFF2 ranges do not cover the source typeface')
    if args.check:
        if css != CSS.read_text(encoding='utf-8'):
            raise ValueError('Regenerate the font CSS with tools/split-ashen-font.py')
    else:
        CSS.write_text(css, encoding='utf-8')


if __name__ == '__main__':
    main()
