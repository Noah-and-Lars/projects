// Small geometry helpers shared by the maps.

// Makes every triangle of a flat strip face up (counter-clockwise seen from above), then
// recomputes normals. Lighting depends on which way a triangle faces, not just its normal.
export function faceUp(geo) {
  const idx = geo.index.array;
  const p = geo.attributes.position;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i];
    const b = idx[i + 1];
    const c = idx[i + 2];
    const abx = p.getX(b) - p.getX(a);
    const abz = p.getZ(b) - p.getZ(a);
    const acx = p.getX(c) - p.getX(a);
    const acz = p.getZ(c) - p.getZ(a);
    // y of (b - a) x (c - a): negative means the triangle faces down.
    if (abz * acx - abx * acz < 0) {
      idx[i + 1] = c;
      idx[i + 2] = b;
    }
  }
  geo.index.needsUpdate = true;
  geo.computeVertexNormals();
}
