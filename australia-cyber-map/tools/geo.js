// Makes assets/australia.json (lon/lat rings) from Natural Earth 1:10m country shapes (public domain, via world-atlas).
//   node tools/geo.js
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const topo = require('world-atlas/countries-10m.json');
const { feature } = require('topojson-client');
const au = feature(topo, topo.objects.countries).features.find((f) => f.properties.name === 'Australia');
const polys = au.geometry.type === 'MultiPolygon' ? au.geometry.coordinates : [au.geometry.coordinates];
const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
// keep the mainland, Tasmania and islands big enough to see on a phone (> 0.02 square degrees), mainland area only (no far-off territories)
const rings = polys.map((p) => p[0]).filter((r) => area(r) > 0.02 && r.every(([x, y]) => x > 112 && x < 155 && y < -9 && y > -45));
const round = (r) => r.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
fs.writeFileSync('assets/australia.json', JSON.stringify(rings.map(round)));
console.log(rings.length, 'rings,', rings.reduce((s, r) => s + r.length, 0), 'points');
