"""Letter outlines for the SVG export (lib/text-svg.ts): app/fonts/*.woff2 -> public/font-outlines/<id>.json.

pip install fonttools brotli skia-pathops; python3 scripts/gen-font-outlines.py
Ids match lib/text-fonts.ts. Units: 1000 per em, y down. {"A": [advance, "M..."]}
"""
import json, os
from fontTools.ttLib import TTFont
from fontTools.ttLib.removeOverlaps import removeOverlaps
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FONTS = {
    "inter": "inter-latin-wght-normal", "anton": "anton-latin-400-normal", "bebas": "bebas-neue-latin-400-normal",
    "oswald": "oswald-latin-600-normal", "montserrat": "montserrat-latin-800-normal", "playfair": "playfair-display-latin-700-normal",
    "abril": "abril-fatface-latin-400-normal", "alfa": "alfa-slab-one-latin-400-normal", "graduate": "graduate-latin-400-normal",
    "courier": "courier-prime-latin-700-normal", "caveat": "caveat-latin-700-normal", "dancing": "dancing-script-latin-700-normal",
    "pacifico": "pacifico-latin-400-normal", "lobster": "lobster-latin-400-normal", "bangers": "bangers-latin-400-normal",
    "monoton": "monoton-latin-400-normal",
}
os.makedirs("public/font-outlines", exist_ok=True)
for fid, name in FONTS.items():
    font = TTFont(f"app/fonts/{name}.woff2")
    if "fvar" in font:
        font = instancer.instantiateVariableFont(font, {"wght": 700})
    # One clean contour per shape: cutting machines follow every line they find.
    removeOverlaps(font, ignoreErrors=True)
    k = 1000 / font["head"].unitsPerEm
    glyphs, out = font.getGlyphSet(), {}
    for code, g in sorted(font.getBestCmap().items()):
        if code < 32 or 0x300 <= code < 0x370:
            continue
        pen = SVGPathPen(glyphs, ntos=lambda v: str(round(v)))
        glyphs[g].draw(TransformPen(pen, (k, 0, 0, -k, 0, 0)))
        out[chr(code)] = [round(glyphs[g].width * k), pen.getCommands()]
    path = f"public/font-outlines/{fid}.json"
    with open(path, "w") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(fid, len(out), os.path.getsize(path) // 1024, "KB")
