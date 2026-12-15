#!/usr/bin/env bash
# Downloads NASA's public Saturn V model (NASA 3D Resources, mirrored on GitHub).
# The model is kept out of git; run this once in a fresh copy.
set -euo pipefail
cd "$(dirname "$0")/../assets/model"
BASE="https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/Saturn%20V"
curl -sSfL -o saturn-v.glb "$BASE/Saturn%20V.glb"
curl -sSfL -o saturn-v-preview.png "$BASE/Saturn%20V.png"
ls -la saturn-v.glb
