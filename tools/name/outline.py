"""Writes assets/js/name.json: the outlines of the name on the home page.

The home page redraws them with rotating circles. Run this again if the name
or the font changes (needs: pip install fonttools brotli):

    python3 outline.py "Harvey Mortimore"
"""
import json
import math
import sys
from pathlib import Path

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ASSETS = Path(__file__).resolve().parents[2] / "assets"
POINTS = 160  # per contour, evenly spaced along it
WEIGHT = 680
TIGHTEN = -22  # units taken off the space between letters

font = instantiateVariableFont(TTFont(ASSETS / "fonts" / "geist.woff2"), {"wght": WEIGHT})
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()


def flatten(pen):
    """Turns a glyph's curves into closed lists of points."""
    contours, now = [], None
    for step, args in pen.value:
        if step == "moveTo":
            now = [args[0]]
        elif step == "lineTo":
            now.append(args[0])
        elif step == "qCurveTo":
            start, points = now[-1], list(args)
            while len(points) > 1:
                control = points.pop(0)
                end = points[0] if len(points) == 1 else tuple((a + b) / 2 for a, b in zip(control, points[0]))
                now += [tuple((1 - t) ** 2 * s + 2 * t * (1 - t) * c + t * t * e for s, c, e in zip(start, control, end)) for t in (i / 12 for i in range(1, 13))]
                start = end
                if len(points) == 1:
                    break
        elif step == "curveTo":
            start, (one, two, end) = now[-1], args
            now += [tuple((1 - t) ** 3 * s + 3 * t * (1 - t) ** 2 * a + 3 * t * t * (1 - t) * b + t ** 3 * e for s, a, b, e in zip(start, one, two, end)) for t in (i / 16 for i in range(1, 17))]
        elif step in ("closePath", "endPath"):
            contours.append(now)
    return contours


def space_out(points):
    """The same outline as POINTS evenly spaced points."""
    loop = points + [points[0]]
    lengths = [math.dist(a, b) for a, b in zip(loop, loop[1:])]
    step, out, at, i = sum(lengths) / POINTS, [], 0, 0
    for n in range(POINTS):
        while at + lengths[i] < n * step:
            at += lengths[i]
            i += 1
        t = (n * step - at) / lengths[i] if lengths[i] else 0
        out += [round(loop[i][k] + (loop[i + 1][k] - loop[i][k]) * t) * (1, -1)[k] for k in (0, 1)]
    return out


words = []
for word in sys.argv[1].split():
    x, letters = 0, []
    for letter in word:
        glyph = glyphs[cmap[ord(letter)]]
        pen = DecomposingRecordingPen(glyphs)
        glyph.draw(pen)
        letters.append([space_out([(px + x, py) for px, py in contour]) for contour in flatten(pen)])
        x += glyph.width + TIGHTEN
    words.append({"width": x - TIGHTEN, "letters": letters})
units = font["head"].unitsPerEm
(ASSETS / "js" / "name.json").write_text(json.dumps({"units": units, "top": font["OS/2"].sCapHeight, "words": words}, separators=(",", ":")))
print(units, [w["width"] for w in words], sum(len(l) for w in words for l in w["letters"]), "contours")
