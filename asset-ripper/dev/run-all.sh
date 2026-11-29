#!/usr/bin/env bash
# Runs the whole regression suite. Needs: node 20+, python3, Playwright + Chromium (pre-installed in Claude Code
# cloud sessions), unzip, lsof; the app tests (23, 24) also need `npm install` in ../app and xvfb-run.
cd "$(dirname "$0")"; D="$PWD"
cleanup() { for p in 8765 8766 8770 8771 8773 8774 8775 8776 8778; do kill $(lsof -t -i:$p) 2>/dev/null; done; }
trap cleanup EXIT; cleanup
(cd sites/site2 && python3 -m http.server 8765 >/dev/null 2>&1 &)
(cd sites/site4 && python3 -m http.server 8771 >/dev/null 2>&1 &)
(cd sites/site8 && python3 -m http.server 8778 >/dev/null 2>&1 &)
(node mpserver.js "$D/sites/site3" >/dev/null 2>&1 &)
(node ghserve.js "$D/sites/site6" >/dev/null 2>&1 &)
(node ghserve2.js "$D/sites/site7" 8775 >/dev/null 2>&1 &)
(node h2serve.js "$D/sites/site5" 60 "$D" >/dev/null 2>&1 &)
sleep 1
n() { printf "%-28s %s\n" "$1" "$(timeout 300 node "$2" "$D" ${3:-} 2>&1 | grep -cE '^PASS')"; }
echo "== PASS counts (expected in brackets)"
n "AI chat [28]" test17.js; n "AI agent [20]" test18.js; n "deep flags [38]" test19.js; n "rename [18]" test20.js
n "tree map [12]" test21.js; n "formal report [10]" test22.js; n "play page standalone [8]" test25.js; n "unity bundles [11]" test26.js; n "engine helpers [15]" test27.js; n "gallery [13]" test28.js; n "source maps [10]" test29.js; n "addressables [8]" test30.js; n "playcanvas [6]" test31.js; n "gpu capture [12]" test32.js; n "auto-play bot [13]" test35.js; n "memory dump [11]" test36.js; n "wayback [8]" test37.js; n "record + replay [9]" test38.js; n "publish-ready [8]" test39.js; n "stalled downloads [7]" test40.js; n "anti-piracy warning [13]" test41.js
echo "== output checks"
echo "-- deep fixture";  timeout 120 node test12.js "$D" 2>&1 | grep -E "^NEW|hard ones" | tail -2
echo "-- explore";       timeout 120 node test14.js "$D" 2>&1 | grep -E "after explore|never visited"
echo "-- zip/standalone"; rm -f rip.zip rip64.zip; timeout 120 node test3.js "$D" 2>&1 | grep -E "PAGEERR|Error|thumbs"; unzip -tq rip.zip && unzip -tq rip64.zip
echo "-- unity";         timeout 120 node test5.js "$D" 2>&1 | grep -E "unity-|Error"
echo "-- live feed";     timeout 120 node test6.js "$D" 1 2>&1 | grep -E "PAGEERR|STATS"
echo "-- stripper";      timeout 120 node test8.js "$D" 2>&1 | grep -E "standalone:|Error"
echo "-- session";       timeout 120 node test10.js 2>&1 | grep -E "^A players|PAGEERR"
echo "-- keep-alive";    timeout 120 node test11.js 2>&1 | grep -E "after F5|assets now"
echo "-- split zip";     timeout 120 node test16.js "$D" 2>&1 | head -1
echo "-- advanced search"; timeout 120 node test15.js "$D" 2>&1 | grep -E "^NEW|^OLD" | head -2
echo "-- offline server (serve.py + standalone, net off)"
rm -rf ex && mkdir ex && (cd ex && unzip -q ../rip.zip); kill $(lsof -t -i:8765) 2>/dev/null; (cd ex && python3 serve.py 8766 >/dev/null 2>&1 &); sleep 1; timeout 60 node test4.js "$D" 2>&1 | head -2
if [ -d ../app/node_modules/electron/dist ] && command -v xvfb-run >/dev/null; then
  echo "-- desktop app (classic [11] needs ui=classic in ~/.config/Asset Ripper/settings.json; cockpit [44])"
  (cd ../app && npm run sync >/dev/null && timeout 300 xvfb-run -a -s "-screen 0 1700x1060x24" node "$D/test24.js" "$D" 2>&1 | grep -cE '^PASS')
  echo "-- desktop app mobile mode + bot input [13]"
  (cd ../app && timeout 300 xvfb-run -a -s "-screen 0 1700x1060x24" node "$D/test33.js" "$D" 2>&1 | grep -cE '^PASS')
  echo "-- desktop app cross-origin frames [8]"
  (cd ../app && timeout 300 xvfb-run -a -s "-screen 0 1700x1060x24" node "$D/test34.js" "$D" 2>&1 | grep -cE '^PASS')
fi
