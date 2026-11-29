# Unity Addressables fixture (output committed):  python3 fixtures/mkaa.py sites/site14 sites/site11
# StreamingAssets/aa/settings.json + catalog.json (base64 key / bucket / entry tables) + two local bundles.
import sys, os, json, base64, struct, shutil
OUT, U = sys.argv[1], sys.argv[2]
AA = os.path.join(OUT, 'StreamingAssets', 'aa'); os.makedirs(os.path.join(AA, 'WebGL'), exist_ok=True)
RT = '{UnityEngine.AddressableAssets.Addressables.RuntimePath}'
B0 = 'defaultlocalgroup_assets_all_0123456789abcdef0123456789abcdef.bundle'
B1 = 'levels_assets_all_fedcba9876543210fedcba9876543210.bundle'
B2 = 'remote_assets_all_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.bundle'
ids = [RT + '/WebGL/' + B0, RT + '/WebGL/' + B1, '{MyCDN.RemoteLoadPath}/' + B2, 'Assets/Prefabs/Player.prefab', 'Assets/Levels/Level1.asset', 'Assets/Remote/Boss.prefab']
keys = [(0, B0), (0, B1), (0, B2), (0, 'Player'), (0, 'Level1'), (0, 'Boss'), (1, 'level'), (3, 12345), (3, 67890), (3, 13579)]
buckets = [[0], [1], [2], [3], [4], [5], [4], [0], [1], [2]]
# id, provider, depKey, depHash, data, primary, type
entries = [(0, 0, -1, 0, -1, 0, 0), (1, 0, -1, 0, -1, 1, 0), (2, 0, -1, 0, -1, 2, 0), (3, 1, 7, 0, -1, 3, 1), (4, 1, 8, 0, -1, 4, 2), (5, 1, 9, 0, -1, 5, 1)]
kd, offs = bytearray(struct.pack('<i', len(keys))), []
for t, v in keys:
    offs.append(len(kd)); kd.append(t)
    if t == 0: b = v.encode(); kd += struct.pack('<i', len(b)) + b
    elif t == 1: b = v.encode('utf-16-le'); kd += struct.pack('<i', len(b)) + b
    elif t == 3: kd += struct.pack('<I', v)
bd = bytearray(struct.pack('<i', len(buckets)))
for i, ents in enumerate(buckets): bd += struct.pack('<ii', offs[i], len(ents)) + b''.join(struct.pack('<i', e) for e in ents)
ed = bytearray(struct.pack('<i', len(entries)))
for e in entries: ed += struct.pack('<7i', *e)
cat = {"m_LocatorId": "AddressablesMainContentCatalog", "m_BuildResultHash": "f00dfeed", "m_InstanceProviderData": {}, "m_SceneProviderData": {},
       "m_ResourceProviderData": [], "m_ProviderIds": ["UnityEngine.ResourceManagement.ResourceProviders.AssetBundleProvider", "UnityEngine.ResourceManagement.ResourceProviders.BundledAssetProvider"],
       "m_InternalIds": ids, "m_KeyDataString": base64.b64encode(kd).decode(), "m_BucketDataString": base64.b64encode(bd).decode(), "m_EntryDataString": base64.b64encode(ed).decode(),
       "m_ExtraDataString": "", "m_resourceTypes": [{"m_AssemblyName": "Unity.ResourceManager", "m_ClassName": "UnityEngine.ResourceManagement.ResourceProviders.IAssetBundleResource"},
       {"m_AssemblyName": "UnityEngine.CoreModule", "m_ClassName": "UnityEngine.GameObject"}, {"m_AssemblyName": "UnityEngine.CoreModule", "m_ClassName": "UnityEngine.ScriptableObject"}], "m_InternalIdPrefixes": []}
open(os.path.join(AA, 'catalog.json'), 'w').write(json.dumps(cat))
open(os.path.join(AA, 'settings.json'), 'w').write(json.dumps({"m_buildTarget": "WebGL", "m_SettingsHash": "abc", "m_CatalogLocations": [{"m_Keys": ["AddressablesMainContentCatalog"], "m_InternalId": RT + "/catalog.json", "m_Provider": "UnityEngine.AddressableAssets.ResourceProviders.ContentCatalogProvider", "m_Dependencies": [], "m_ResourceType": {}}]}))
shutil.copy(os.path.join(U, 'bundle_lz4.unity3d'), os.path.join(AA, 'WebGL', B0))
shutil.copy(os.path.join(U, 'bundle_lzma.unity3d'), os.path.join(AA, 'WebGL', B1))
os.makedirs(os.path.join(OUT, 'Build'), exist_ok=True)
open(os.path.join(OUT, 'Build', 'game.loader.js'), 'w').write('window.createUnityInstance = function () {};\n')
open(os.path.join(OUT, 'index.html'), 'w').write('<!doctype html><html><head><meta charset="utf-8"><title>Addressables fixture</title><script src="Build/game.loader.js"></script></head><body><p>aa</p><script>\n'
  'fetch("StreamingAssets/aa/settings.json").then(() => fetch("StreamingAssets/aa/catalog.json")).then(() => fetch("StreamingAssets/aa/WebGL/' + B0 + '"));\n</script></body></html>\n')
open(os.path.join(OUT, 'quiet.html'), 'w').write('<!doctype html><html><head><meta charset="utf-8"><title>Unity build that has not loaded its catalog yet</title><script src="Build/game.loader.js"></script></head><body><p>quiet</p></body></html>\n')
print('ok')
