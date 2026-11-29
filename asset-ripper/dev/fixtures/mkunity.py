# Builds tiny but real Unity asset bundles for the unpacker tests (output is committed).
#   python3 fixtures/mkunity.py sites/site11
# bundle_lz4.unity3d  UnityFS v7, LZ4 block info, LZ4 blocks
# bundle_lzma.unity3d UnityFS v6, LZMA blocks
# Build/game.data     UnityWebData with data.unity3d (= the LZ4 bundle) inside
# Each bundle: CAB-test (SerializedFile v22 + type trees), CAB-test.resS (streamed texture), CAB-test.resource (FSB5 audio).
import sys, os, struct, lzma

OUT = sys.argv[1]
os.makedirs(os.path.join(OUT, 'Build'), exist_ok=True)

COMMON = ["AABB", "AnimationClip", "AnimationCurve", "AnimationState", "Array", "Base", "BitField", "bitset", "bool", "char", "ColorRGBA", "Component", "data", "deque", "double", "dynamic_array", "FastPropertyName", "first", "float", "Font", "GameObject", "Generic Mono", "GradientNEW", "GUID", "GUIStyle", "int", "list", "long long", "map", "Matrix4x4f", "MdFour", "MonoBehaviour", "MonoScript", "m_ByteSize", "m_Curve", "m_EditorClassIdentifier", "m_EditorHideFlags", "m_Enabled", "m_ExtensionPtr", "m_GameObject", "m_Index", "m_IsArray", "m_IsStatic", "m_MetaFlag", "m_Name", "m_ObjectHideFlags", "m_PrefabInternal", "m_PrefabParentObject", "m_Script", "m_StaticEditorFlags", "m_Type", "m_Version", "Object", "pair", "PPtr<Component>", "PPtr<GameObject>", "PPtr<Material>", "PPtr<MonoBehaviour>", "PPtr<MonoScript>", "PPtr<Object>", "PPtr<Prefab>", "PPtr<Sprite>", "PPtr<TextAsset>", "PPtr<Texture>", "PPtr<Texture2D>", "PPtr<Transform>", "Prefab", "Quaternionf", "Rectf", "RectInt", "RectOffset", "second", "set", "short", "size", "SInt16", "SInt32", "SInt64", "SInt8", "staticvector", "string", "TextAsset", "TextMesh", "Texture", "Texture2D", "Transform", "TypelessData", "UInt16", "UInt32", "UInt64", "UInt8", "unsigned int", "unsigned long long", "unsigned short", "vector", "Vector2f", "Vector3f", "Vector4f"]
COFF = {}
o = 0
for s in COMMON: COFF[s] = o; o += len(s) + 1

ALIGN = 0x4000

class Tree:
    """type tree in blob form; common strings use the built-in table, others the local buffer"""
    def __init__(self): self.nodes = []; self.sb = bytearray(); self.local = {}
    def s(self, x):
        if x in COFF and x not in ("Texture2D",): return 0x80000000 | COFF[x]  # exercise the common table…
        if x not in self.local: self.local[x] = len(self.sb); self.sb += x.encode() + b'\0'   # …and the local buffer
        return self.local[x]
    def add(self, typ, name, level, size=-1, flags=0, meta=0):
        self.nodes.append((typ, name, level, size, flags, meta)); return self
    def string(self, name, level):
        return self.add('string', name, level, -1, 0, 0).add('Array', 'Array', level + 1, -1, 1, ALIGN).add('int', 'size', level + 2, 4).add('char', 'data', level + 2, 1)
    def blob(self):
        out = struct.pack('<ii', len(self.nodes), 0)
        body = b''
        for i, (t, n, lv, sz, fl, mt) in enumerate(self.nodes):
            body += struct.pack('<HBBIIiiiQ', 1, lv, fl, self.s(t), self.s(n), sz, i, mt, 0)
        return struct.pack('<ii', len(self.nodes), len(self.sb)) + body + bytes(self.sb)

def W_str(s):
    b = s.encode() if isinstance(s, str) else s
    out = struct.pack('<i', len(b)) + b
    while len(out) % 4: out += b'\0'
    return out

# ── type trees ──
tex = Tree().add('Texture2D', 'Base', 0)
tex.string('m_Name', 1)
tex.add('int', 'm_Width', 1, 4).add('int', 'm_Height', 1, 4).add('int', 'm_TextureFormat', 1, 4).add('bool', 'm_IsReadable', 1, 1, 0, ALIGN)
tex.add('TypelessData', 'image data', 1, -1, 0, ALIGN).add('int', 'size', 2, 4).add('UInt8', 'data', 2, 1)
tex.add('StreamingInfo', 'm_StreamData', 1).add('UInt64', 'offset', 2, 8).add('unsigned int', 'size', 2, 4)
tex.string('path', 2)

aud = Tree().add('AudioClip', 'Base', 0)
aud.string('m_Name', 1)
aud.add('int', 'm_Channels', 1, 4).add('int', 'm_Frequency', 1, 4)
aud.add('StreamedResource', 'm_Resource', 1).string('m_Source', 2)
aud.add('UInt64', 'm_Offset', 2, 8).add('UInt64', 'm_Size', 2, 8).add('int', 'm_CompressionFormat', 1, 4)

txt = Tree().add('TextAsset', 'Base', 0)
txt.string('m_Name', 1); txt.string('m_Script', 1)

go = Tree().add('GameObject', 'Base', 0)
go.add('vector', 'm_Component', 1).add('Array', 'Array', 2, -1, 1, ALIGN).add('int', 'size', 3, 4).add('ComponentPair', 'data', 3).add('PPtr<Component>', 'component', 4).add('int', 'm_FileID', 5, 4).add('SInt64', 'm_PathID', 5, 8)
go.string('m_Name', 1)

def texobj(name, w, h, fmt, img, stream=None):
    b = W_str(name) + struct.pack('<iiiB', w, h, fmt, 1) + b'\0\0\0'
    b += struct.pack('<i', len(img)) + img
    while len(b) % 4: b += b'\0'
    off, size, path = stream or (0, 0, '')
    return b + struct.pack('<QI', off, size) + W_str(path)

# RGBA32 4x2: bottom row red, top row green (Unity stores rows bottom-up)
rgba = bytes([255, 0, 0, 255] * 4 + [0, 255, 0, 255] * 4)
# RGB24 2x2 streamed from .resS: all yellow
resS = b'\0' * 16 + bytes([255, 255, 0] * 4)
# DXT1 4x4 single block, both endpoints pure blue (565: 0x001F), all indices 0
dxt1 = struct.pack('<HHI', 0x001F, 0x001F, 0)
# FSB5 PCM16 mono 22050 Hz, 100 samples (a small ramp)
pcm = b''.join(struct.pack('<h', (i * 300) - 15000) for i in range(100))
sample = 0 | (5 << 1) | (0 << 5) | (0 << 6) | (100 << 34)
fsb = b'FSB5' + struct.pack('<IIIIII', 1, 1, 8, 0, len(pcm), 2) + b'\0' * 32 + struct.pack('<Q', sample) + pcm
assert len(b'FSB5') + 24 + 32 == 60
resource = b'\0' * 32 + fsb

objs = [
    (28, tex, texobj('red_green', 4, 2, 4, rgba)),
    (28, tex, texobj('streamed', 2, 2, 3, b'', (16, 12, 'archive:/CAB-test/CAB-test.resS'))),
    (28, tex, texobj('blue_dxt', 4, 4, 10, dxt1)),
    (83, aud, W_str('beep') + struct.pack('<ii', 1, 22050) + W_str('archive:/CAB-test/CAB-test.resource') + struct.pack('<QQi', 32, len(fsb), 0)),
    (49, txt, W_str('config.json') + W_str('{"level":3,"name":"Ice Cave"}')),
    (1, go, struct.pack('<i', 0) + W_str('Player')),
]

def serialized():
    types = []
    for cid, tr, _ in objs:
        if cid not in [t[0] for t in types]: types.append((cid, tr))
    meta = b'2021.3.5f1\0' + struct.pack('<i', 20) + b'\x01' + struct.pack('<i', len(types))
    for cid, tr in types:
        meta += struct.pack('<iBh', cid, 0, -1) + b'\x11' * 16 + tr.blob() + struct.pack('<i', 0)
    meta += struct.pack('<i', len(objs))
    HEAD = 48
    datas, start = [], 0
    for _, _, d in objs:
        while start % 8: start += 1
        datas.append((start, d)); start += len(d)
    entries = b''
    pos = HEAD + len(meta)
    for i, (cid, tr, d) in enumerate(objs):
        while (pos + len(entries)) % 4: entries += b'\0'
        tid = [t[0] for t in types].index(cid)
        entries += struct.pack('<qqIi', i + 1, datas[i][0], len(d), tid)
    meta += entries + struct.pack('<iii', 0, 0, 0) + b'\0'
    data_off = HEAD + len(meta)
    while data_off % 16: data_off += 1
    body = bytearray(start)
    for (s, d) in datas: body[s:s + len(d)] = d
    total = data_off + len(body)
    head = struct.pack('>IIII', 0, 0, 22, 0) + b'\0\0\0\0' + struct.pack('>Iqqq', len(meta), total, data_off, 0)
    assert len(head) == HEAD
    f = head + meta
    f += b'\0' * (data_off - len(f))
    return f + bytes(body)

def lz4(data):
    out = bytearray(); i = anchor = 0; n = len(data); table = {}
    def emit(lit, off=None, ml=0):
        L = len(lit); M = ml - 4 if off else 0
        out.append((min(L, 15) << 4) | (min(M, 15) if off else 0))
        if L >= 15:
            r = L - 15
            while r >= 255: out.append(255); r -= 255
            out.append(r)
        out.extend(lit)
        if off:
            out.extend(struct.pack('<H', off))
            if M >= 15:
                r = M - 15
                while r >= 255: out.append(255); r -= 255
                out.append(r)
    while i < n - 12:
        k = bytes(data[i:i + 4]); c = table.get(k); table[k] = i
        if c is not None and i - c < 65535:
            m = 4
            while i + m < n - 5 and data[c + m] == data[i + m]: m += 1
            emit(data[anchor:i], i - c, m); i += m; anchor = i
        else: i += 1
    emit(data[anchor:])
    return bytes(out)

def lzma1(data):
    raw = lzma.compress(data, format=lzma.FORMAT_RAW, filters=[{"id": lzma.FILTER_LZMA1, "dict_size": 1 << 16, "lc": 3, "lp": 0, "pb": 2}])
    return bytes([(2 * 5 + 0) * 9 + 3]) + struct.pack('<I', 1 << 16) + raw

def unityfs(ver, comp, info_comp):
    sf = serialized()
    nodes = [('CAB-test', sf), ('CAB-test.resS', resS), ('CAB-test.resource', resource)]
    stream = b''.join(d for _, d in nodes)
    blocks, raw = [], b''
    for k in range(0, len(stream), 700):
        chunk = stream[k:k + 700]
        c = lz4(chunk) if comp in (2, 3) else lzma1(chunk) if comp == 1 else chunk
        blocks.append((len(chunk), len(c), comp)); raw += c
    info = b'\0' * 16 + struct.pack('>i', len(blocks)) + b''.join(struct.pack('>IIH', *b) for b in blocks)
    info += struct.pack('>i', len(nodes))
    off = 0
    for name, d in nodes: info += struct.pack('>qqI', off, len(d), 4 if name == 'CAB-test' else 0) + name.encode() + b'\0'; off += len(d)
    cinfo = lz4(info) if info_comp == 2 else lzma1(info) if info_comp == 1 else info
    head = b'UnityFS\0' + struct.pack('>I', ver) + b'5.x.x\0' + b'2021.3.5f1\0'
    rest_len = 8 + 12
    pre = head + struct.pack('>q', 0) + struct.pack('>III', len(cinfo), len(info), info_comp | 0x40)
    if ver >= 7:
        while len(pre) % 16: pre += b'\0'
    f = pre + cinfo + raw
    f = f[:len(head)] + struct.pack('>q', len(f)) + f[len(head) + 8:]
    return f

b1 = unityfs(7, 2, 2)
b2 = unityfs(6, 1, 0)
open(os.path.join(OUT, 'bundle_lz4.unity3d'), 'wb').write(b1)
open(os.path.join(OUT, 'bundle_lzma.unity3d'), 'wb').write(b2)
# UnityWebData container (a WebGL build's .data)
files = [('data.unity3d', b1), ('globalgamemanagers', b'\0' * 64)]
hdr_len = 16 + 4 + sum(12 + len(n.encode()) for n, _ in files)
head, off, body = b'', hdr_len, b''
for n, d in files: head += struct.pack('<III', off, len(d), len(n.encode())) + n.encode(); off += len(d); body += d
open(os.path.join(OUT, 'Build', 'game.data'), 'wb').write(b'UnityWebData1.0\0' + struct.pack('<I', hdr_len) + head + body)
print('ok', len(b1), len(b2))
