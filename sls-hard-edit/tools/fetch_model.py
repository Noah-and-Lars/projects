"""Downloads NASA's public Saturn V model into assets/model/ (works on Windows, macOS and Linux).

    blender -b -P tools/fetch_model.py      (uses the Python that comes with Blender)
    python tools/fetch_model.py             (or any Python 3)
"""
import os, urllib.request

BASE = "https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/Saturn%20V/"
DEST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "model")
os.makedirs(DEST, exist_ok=True)
for remote, local in (("Saturn%20V.glb", "saturn-v.glb"), ("Saturn%20V.png", "saturn-v-preview.png")):
    path = os.path.join(DEST, local)
    urllib.request.urlretrieve(BASE + remote, path)
    print("saved", os.path.normpath(path), os.path.getsize(path), "bytes")
