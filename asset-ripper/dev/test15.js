const { chromium } = require('playwright'); const fs = require('fs');
const WANT = ['static/js/12.aaa111.chunk.js', 'static/js/34.bbb222.chunk.js', 'static/css/12.ccc333.chunk.css', 'assets/levels/deep.json', 'assets/levels/boss.png',
  'media/only-in-manifest.png', 'images/shared-0-sheet0.png', 'StreamingAssets/aa/WebGL/group_assets_all.bundle', 'spine/hero.png', 'spine/images/torso.png', 'spine/images/heads/a.png',
  'rpg/data/Map001.json', 'rpg/img/characters/Actor1.png', 'rpg/img/faces/Actor1.png', 'rpg/img/faces/People1.png', 'rpg/img/sv_actors/Actor1_1.png', 'rpg/img/pictures/Sign.png', 'rpg/img/titles1/Castle.png',
  'rpg/audio/bgm/Theme1.ogg', 'rpg/audio/bgm/Field1.ogg', 'rpg/audio/bgm/Field1.m4a', 'sounds/jump.m4a', 'sounds/coin.m4a', 'img/lazy.png', 'img/noscript.png', 'img/svgimg.png', 'img/og.png'];
const run = async (label, file, url) => {
  const SRC = fs.readFileSync(file, 'utf8');
  const b = await chromium.launch(); const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await new Promise(r => setTimeout(r, 2500)); await p.goto(url); await p.waitForTimeout(500); const title = await p.title();
  await p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } })));
  const t0 = Date.now(); p.evaluate(SRC);
  await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length > 0, null, { timeout: 120000 });
  const items = await p.evaluate(() => window.__assetRipper.state.items.map(i => i.path));
  const hit = WANT.filter(w => items.includes(w));
  console.log(`${label} [page: ${title}]: ${items.length} files, ${hit.length}/${WANT.length} hidden files found, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (label.startsWith('NEW')) {
    const miss = WANT.filter(w => !items.includes(w)); if (miss.length) console.log('  missed: ' + miss.join(', '));
    console.log('  ' + (await p.locator('#__gr_overlay .log .ln').allInnerTexts()).filter(t => /Crawl|slow down|ships|RPG/.test(t)).map(t => t.slice(8)).join('\n  '));
  }
  await b.close();
};
(async () => {
  const old = process.argv[2] + '/old-ripper.js';
  await run('OLD', old, 'http://localhost:8775/index.html');
  await run('NEW', require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'http://localhost:8775/index.html');
  console.log('\n--- server that rate-limits at 40 requests/second:');
  await run('OLD (rate-limited)', old, 'http://localhost:8776/index.html');
  const t1 = await (await fetch('http://localhost:8776/__stats')).text();
  await run('NEW (rate-limited)', require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'http://localhost:8776/index.html');
})();
