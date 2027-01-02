#!/opt/homebrew/opt/python@3.14/bin/python3.14
"""Writes src/assets/icons.woff and src/sulfur/icons.ts.

The icon fonts of Sulfur are large. This script extracts the icons used by the
page. Needs the fonttools of Homebrew. Usage: make-icons.py <Silicium folder>
"""
import array, pathlib, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates
from fontTools.ttLib.tables.ttProgram import Program

names = ['list', 'power', 'arrows-clockwise', 'play-circle', 'pause-circle', 'check', 'mouse-simple', 'joystick',
         'prohibit', 'corners-out', 'corners-in', 'floppy-disk', 'folder-open', 'speaker-slash', 'warning-circle',
         'caret-up-down', 'caret-left', 'caret-right', 'caret-down', 'info', 'lock', 'plus', 'house', 'sidebar-simple',
         'gear', 'memory', 'circuitry', 'stack', 'trash', 'warning', 'x-circle',
         'app-window', 'question', 'tree-structure', 'gauge', 'sliders-horizontal', 'music-note', 'monitor', 'camera',
         'download-simple', 'upload-simple', 'flag-checkered', 'circle-half', 'keyboard', 'arrow-left', 'arrow-up',
         'arrow-down', 'arrow-right', 'arrow-fat-up', 'arrow-fat-line-up', 'arrow-line-right', 'hand-tap',
         'squares-four', 'file-arrow-down', 'terminal-window', 'game-controller', 'arrows-out-cardinal', 'desktop-tower', 'bug', 'hash',
         'arrow-elbow-down-right', 'arrow-bend-right-down', 'pulse', 'arrow-line-down', 'columns', 'rows', 'minus', 'arrow-line-left', 'lock-open', 'eye', 'eye-slash',
         'speaker-high', 'arrow-square-out', 'play', 'pause', 'arrow-counter-clockwise', 'circle-notch']

here = pathlib.Path(__file__).resolve().parent.parent
source = pathlib.Path(sys.argv[1]) / 'Sulfur/resources/fonts/Phosphor.ttf'
font = TTFont(source)

# The names are only stored as ligatures ("p" + "o" + "w" + "e" + "r" = power icon)
chars = {glyph: chr(code) for code, glyph in font.getBestCmap().items() if code < 0x80}
codes = {glyph: code for code, glyph in font.getBestCmap().items() if code >= 0xe000}
glyphs = {}
for lookup in font['GSUB'].table.LookupList.Lookup:
    for table in lookup.SubTable:
        table = getattr(table, 'ExtSubTable', table)
        for first, ligatures in getattr(table, 'ligatures', {}).items():
            for l in ligatures:
                if l.LigGlyph in codes: glyphs[''.join(chars.get(c, '?') for c in [first] + l.Component)] = codes[l.LigGlyph]
missing = [n for n in names if n not in glyphs]
if missing: sys.exit(f'Unknown icons: {missing}')

options = subset.Options(layout_features=[], flavor='woff2')
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=[glyphs[n] for n in names])
subsetter.subset(font)

# Subsetting removes the invisible points at the left edge of the icons. Without them, the left margins of the font
# are wrong, and the icons aren't centered.
for name, (width, _) in list(font['hmtx'].metrics.items()):
    glyph = font['glyf'][name]
    glyph.recalcBounds(font['glyf'])
    font['hmtx'][name] = (width, getattr(glyph, 'xMin', 0))

# The font has no icons for two columns with a split one. They are made from the four squares by stretching an upper square
# over both rows. The squares consist of two outlines each: top left, top right, bottom left, bottom right.
def split(name, code, stretched):
    squares, source = font['glyf'][font.getBestCmap()[glyphs['squares-four']]], []
    points, ends, flags = squares.getCoordinates(font['glyf'])
    for start, end in zip([0] + [e + 1 for e in ends], [e + 1 for e in ends]): source.append((list(points[start:end]), flags[start:end]))
    top, bottom = (min(y for _, y in source[i][0]) for i in (stretched, stretched + 4))
    middle = sum(y for _, y in source[stretched][0]) / len(source[stretched][0])
    tall = [([(x, y if y > middle else y - top + bottom) for x, y in outline], on) for outline, on in source[stretched:stretched + 2]]
    kept = [outline for i, outline in enumerate(source) if i % 4 // 2 != stretched // 2]

    glyph = Glyph()
    outlines = kept + tall
    glyph.numberOfContours = len(outlines)
    glyph.coordinates = GlyphCoordinates([point for outline, _ in outlines for point in outline])
    glyph.flags = array.array('B', [flag for _, on in outlines for flag in on])
    glyph.endPtsOfContours = [sum(len(outline) for outline, _ in outlines[:i + 1]) - 1 for i in range(len(outlines))]
    glyph.program = Program()
    glyph.program.fromBytecode(b'')
    glyph.recalcBounds(font['glyf'])
    font['glyf'][name] = glyph
    font['hmtx'][name] = (font['hmtx'][font.getBestCmap()[glyphs['squares-four']]][0], glyph.xMin)
    for table in font['cmap'].tables:
        if table.isUnicode(): table.cmap[code] = name
    glyphs[name] = code
    names.append(name)

split('split-left', 0xf8f0, 2)
split('split-right', 0xf8f1, 0)

try:
    import brotli
    font.flavor, target = 'woff2', 'icons.woff2'
except ImportError:
    font.flavor, target = 'woff', 'icons.woff'
font.save(here / 'src/assets' / target)
rows = ''.join(f"    '{n}': '\\u{glyphs[n]:04x}',\n" for n in names)
(here / 'src/sulfur/icons.ts').write_text(
    '// Generated by tools/make-icons.py\n\n// The Phosphor icons used by the page\nexport const icons = {\n'
    + rows + '};\n\nexport type Icon = keyof typeof icons;\n')
print(target, (here / 'src/assets' / target).stat().st_size)
