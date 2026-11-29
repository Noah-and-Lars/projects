# Fixtures for the engine helpers (output committed):  python3 fixtures/mkengines.py sites/site12
# RPG Maker MV encrypted files + System.json, sprite sheets (TexturePacker hash/array, Phaser multiatlas, Spine .atlas,
# Cocos .plist), a Godot .pck and a Construct 3-style data.json.
import sys, os, struct, zlib, json
OUT = sys.argv[1]
def w(p, b):
    f = os.path.join(OUT, p); os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'wb').write(b if isinstance(b, bytes) else b.encode())
def png(wd, ht, px):
    raw = b''.join(b'\x00' + b''.join(bytes(px(x, y)) for x in range(wd)) for y in range(ht))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', wd, ht, 8, 6, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
R, G, B, N = (255, 0, 0, 255), (0, 255, 0, 255), (0, 0, 255, 255), (0, 0, 0, 0)

# ── RPG Maker MV ──
KEY = bytes.fromhex('d41d8cd98f00b204e9800998ecf8427e')
HDR = bytes.fromhex('5250474d560000000003010000000000')
def rpg(b): return HDR + bytes(b[i] ^ KEY[i] for i in range(16)) + b[16:]
w('data/System.json', json.dumps({"gameTitle": "Hero Quest", "hasEncryptedImages": True, "hasEncryptedAudio": True, "encryptionKey": KEY.hex()}))
w('img/pictures/hero.rpgmvp', rpg(png(8, 8, lambda x, y: (200, 30, 120, 255))))
ogg = b'OggS' + bytes(range(4, 64)) + b'vorbis-ish body'
w('audio/bgm/theme.rpgmvo', rpg(ogg))
w('nokey/face.png_', rpg(png(4, 4, lambda x, y: (10, 220, 30, 255))))

# ── sprite sheets ──
# sheet.png 16×16: a_plain at (0,0) 4×2 (left red, right green); b_rot at (6,0) stored 90° clockwise (2×4: top red, bottom green);
# c_trim at (0,6) 2×2 blue, trimmed out of a 4×4 sprite at (1,1)
def sheet(x, y):
    if y < 2 and x < 4: return R if x < 2 else G
    if 6 <= x < 8 and y < 4: return R if y < 2 else G
    if x < 2 and 6 <= y < 8: return B
    return N
w('sheet.png', png(16, 16, sheet))
tp = {"frames": {
    "a_plain.png": {"frame": {"x": 0, "y": 0, "w": 4, "h": 2}, "rotated": False, "trimmed": False, "spriteSourceSize": {"x": 0, "y": 0, "w": 4, "h": 2}, "sourceSize": {"w": 4, "h": 2}},
    "b_rot.png": {"frame": {"x": 6, "y": 0, "w": 4, "h": 2}, "rotated": True, "trimmed": False, "spriteSourceSize": {"x": 0, "y": 0, "w": 4, "h": 2}, "sourceSize": {"w": 4, "h": 2}},
    "c_trim.png": {"frame": {"x": 0, "y": 6, "w": 2, "h": 2}, "rotated": False, "trimmed": True, "spriteSourceSize": {"x": 1, "y": 1, "w": 2, "h": 2}, "sourceSize": {"w": 4, "h": 4}}},
    "meta": {"app": "https://www.codeandweb.com/texturepacker", "image": "sheet.png", "size": {"w": 16, "h": 16}, "scale": "1"}}
w('atlas-tp.json', json.dumps(tp))
w('atlas-arr.json', json.dumps({"frames": [dict(filename=k, **v) for k, v in tp["frames"].items()], "meta": tp["meta"]}))
# spine page hero.png: spine_rot stored 90° counter-clockwise at (0,0) as 2×4 (top green, bottom red); spine_plain at (4,0) 4×2
def hero(x, y):
    if x < 2 and y < 4: return G if y < 2 else R
    if 4 <= x < 8 and y < 2: return R if x < 6 else G
    return N
w('hero.png', png(16, 16, hero))
w('hero.atlas', "\nhero.png\nsize: 16,16\nformat: RGBA8888\nfilter: Linear,Linear\nrepeat: none\nspine_rot\n  rotate: true\n  xy: 0, 0\n  size: 4, 2\n  orig: 4, 2\n  offset: 0, 0\n  index: -1\nspine_plain\n  rotate: false\n  xy: 4, 0\n  size: 4, 2\n  orig: 4, 2\n  offset: 0, 0\n  index: -1\n")
w('multi.json', json.dumps({"textures": [{"image": "sheet.png", "format": "RGBA8888", "size": {"w": 16, "h": 16}, "frames": [dict(filename="m_" + k, **v) for k, v in list(tp["frames"].items())[:1]]},
                                          {"image": "hero.png", "format": "RGBA8888", "size": {"w": 16, "h": 16}, "frames": [{"filename": "m_hero_plain.png", "frame": {"x": 4, "y": 0, "w": 4, "h": 2}, "rotated": False, "trimmed": False, "spriteSourceSize": {"x": 0, "y": 0, "w": 4, "h": 2}, "sourceSize": {"w": 4, "h": 2}}]}],
                          "meta": {"app": "https://www.codeandweb.com/texturepacker", "version": "3.0"}}))
w('sprites.png', png(16, 16, sheet))
w('sprites.plist', """<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>frames</key><dict>
<key>a_plain.png</key><dict><key>frame</key><string>{{0,0},{4,2}}</string><key>offset</key><string>{0,0}</string><key>rotated</key><false/><key>sourceColorRect</key><string>{{0,0},{4,2}}</string><key>sourceSize</key><string>{4,2}</string></dict>
<key>b_rot.png</key><dict><key>frame</key><string>{{6,0},{4,2}}</string><key>offset</key><string>{0,0}</string><key>rotated</key><true/><key>sourceColorRect</key><string>{{0,0},{4,2}}</string><key>sourceSize</key><string>{4,2}</string></dict>
</dict>
<key>metadata</key><dict><key>format</key><integer>2</integer><key>textureFileName</key><string>sprites.png</string><key>size</key><string>{16,16}</string></dict>
</dict></plist>
""")

# ── Godot .pck (format 2) ──
files = [("res://scenes/main.tscn", b'[gd_scene format=3]\n[node name="Main" type="Node2D"]\n'), ("res://icon.png", png(2, 2, lambda x, y: B))]
entries = b''
for name, d in files:
    nb = name.encode(); nb += b'\0' * ((4 - len(nb) % 4) % 4)
    entries += struct.pack('<I', len(nb)) + nb + struct.pack('<QQ', 0, len(d)) + b'\0' * 16 + struct.pack('<I', 0)
head_len = 4 + 4 * 4 + 4 + 8 + 16 * 4 + 4
base = head_len + len(entries)
entries, off = b'', 0
for name, d in files:
    nb = name.encode(); nb += b'\0' * ((4 - len(nb) % 4) % 4)
    entries += struct.pack('<I', len(nb)) + nb + struct.pack('<QQ', off, len(d)) + b'\0' * 16 + struct.pack('<I', 0); off += len(d)
pck = b'GDPC' + struct.pack('<IIIIIQ', 2, 4, 2, 1, 0, base) + b'\0' * 64 + struct.pack('<I', len(files)) + entries
assert len(pck) == base
w('game.pck', pck + b''.join(d for _, d in files))

# ── Construct 3-style data.json ──
w('data.json', json.dumps({"project": ["Demo Game", None, "Layout 1", [
    ["Player", 1, False, [["Default", 5, False, 1, 0, False, 1, [["images/player-sheet0.png", 1024, 0, 0, 32, 32, 1, 0.5, 0.5, [], [], 0]]]]],
    ["Enemy", 2, False, [["Walk", 8, True, 1, 0, False, 2, [["images/enemy-sheet0.png", 2048, 0, 0, 32, 32, 1, 0.5, 0.5, [], [], 0]]]]],
    ["Score", 3, False, []]], [["media/theme.webm", 30000]], "icons/icon-128.png"]}))
w('images/player-sheet0.png', png(4, 4, lambda x, y: R))
w('images/enemy-sheet0.png', png(4, 4, lambda x, y: G))
w('media/theme.webm', b'\x1aE\xdf\xa3fake-webm')
print('ok')
