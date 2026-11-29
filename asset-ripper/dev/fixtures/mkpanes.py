# Fixtures for the cockpit's image / model / font panes (output is committed; needs fonttools only to regenerate).
#   python3 fixtures/mkpanes.py sites/site9
import sys, os, struct, json, zlib
out = sys.argv[1]
def w(p, b):
    os.makedirs(os.path.dirname(os.path.join(out, p)), exist_ok=True); open(os.path.join(out, p), 'wb').write(b)
# 32x24 RGBA png with a transparent half (checkerboard shows through)
def png(wd, ht, px):
    raw = b''.join(b'\x00' + b''.join(bytes(px(x, y)) for x in range(wd)) for y in range(ht))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', wd, ht, 8, 6, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
w('panes/sprite.png', png(32, 24, lambda x, y: (220, 60 + x * 5, 40, 255 if x < 16 else 0)))
# a cube glb: 24 verts, 12 triangles, 1 material
P = []; I = []
for ax in range(3):
    for s in (-1, 1):
        base = len(P)
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            v = [0, 0, 0]; v[ax] = s; v[(ax + 1) % 3] = a; v[(ax + 2) % 3] = b; P.append(v)
        I += [base, base + 1, base + 2, base, base + 2, base + 3] if s > 0 else [base, base + 2, base + 1, base, base + 3, base + 2]
pos = b''.join(struct.pack('<3f', *v) for v in P); idx = b''.join(struct.pack('<H', i) for i in I)
bin_ = pos + idx
while len(bin_) % 4: bin_ += b'\0'
g = {"asset": {"version": "2.0", "generator": "asset-ripper fixture"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": "box"}],
     "meshes": [{"name": "box", "primitives": [{"attributes": {"POSITION": 0}, "indices": 1, "material": 0}]}],
     "materials": [{"name": "paint", "pbrMetallicRoughness": {"baseColorFactor": [0.9, 0.4, 0.1, 1]}}],
     "buffers": [{"byteLength": len(bin_)}],
     "bufferViews": [{"buffer": 0, "byteOffset": 0, "byteLength": len(pos), "target": 34962}, {"buffer": 0, "byteOffset": len(pos), "byteLength": len(idx), "target": 34963}],
     "accessors": [{"bufferView": 0, "componentType": 5126, "count": 24, "type": "VEC3", "min": [-1, -1, -1], "max": [1, 1, 1]},
                   {"bufferView": 1, "componentType": 5123, "count": 36, "type": "SCALAR"}]}
j = json.dumps(g).encode()
while len(j) % 4: j += b' '
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(bin_)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(bin_), 0x004E4942) + bin_
w('panes/box.glb', glb)
# a tiny real font: blocky A B C + space
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
def rect(pen, x0, y0, x1, y1): pen.moveTo((x0, y0)); pen.lineTo((x0, y1)); pen.lineTo((x1, y1)); pen.lineTo((x1, y0)); pen.closePath()
def glyph(rects):
    p = TTGlyphPen(None)
    for r in rects: rect(p, *r)
    return p.glyph()
names = [".notdef", "space", "A", "B", "C"]
fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(names)
fb.setupCharacterMap({32: "space", 65: "A", 66: "B", 67: "C"})
fb.setupGlyf({".notdef": glyph([(50, 0, 550, 700)]), "space": glyph([]), "A": glyph([(50, 0, 150, 700), (450, 0, 550, 700), (50, 600, 550, 700), (50, 300, 550, 400)]),
              "B": glyph([(50, 0, 150, 700), (50, 0, 500, 100), (50, 300, 500, 400), (50, 600, 500, 700), (450, 0, 550, 700)]), "C": glyph([(50, 0, 150, 700), (50, 0, 550, 100), (50, 600, 550, 700)])})
fb.setupHorizontalMetrics({n: (600, 50) for n in names}); fb.setupHorizontalHeader(ascent=800, descent=-200)
fb.setupNameTable({"familyName": "Block Racer", "styleName": "Regular", "version": "Version 1.000", "psName": "BlockRacer-Regular", "manufacturer": "Fixture Foundry"})
fb.setupOS2(sTypoAscender=800, usWinAscent=800, usWinDescent=200); fb.setupPost()
fb.save(os.path.join(out, 'panes/block.ttf'))
