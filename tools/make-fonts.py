#!/opt/homebrew/opt/python@3.14/bin/python3.14
"""Writes the fonts of the showcases to src/assets.

Only keeps the Latin characters. Needs the fonttools of Homebrew.
Usage: make-fonts.py <Silicium folder>
"""
import pathlib, sys
from fontTools import subset
from fontTools.ttLib import TTFont

fonts = {'SofiaSansExtraCondensed-VariableFont_wght.ttf': 'sofia-extra.woff',
         'SofiaSansSemiCondensed-VariableFont_wght.ttf': 'sofia-semi.woff'}
chars = [*range(0x20, 0x7f), *range(0xa0, 0x180), 0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2026]

for source, target in fonts.items():
    font = TTFont(pathlib.Path(sys.argv[1]) / 'Sulfur/resources/fonts' / source)
    subsetter = subset.Subsetter(subset.Options())
    subsetter.populate(unicodes=chars)
    subsetter.subset(font)
    font.flavor = 'woff'
    path = pathlib.Path(__file__).resolve().parent.parent / 'src/assets' / target
    font.save(path)
    print(target, path.stat().st_size)
