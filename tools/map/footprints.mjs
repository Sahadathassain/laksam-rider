// Condenses an Overture Maps building export to one oriented box per building: [lon, lat, width, depth, rotation, source, class, floors].
// Usage: node tools/map/footprints.mjs <buildings.json>   (newline-delimited, geometry as GeoJSON in "g")
import fs from 'node:fs';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { KX, KZ, LAT0, LON0, obb, outside, toXZ } from './geo.mjs';
const out = [];
for await (const l of readline.createInterface({ input: fs.createReadStream(process.argv[2]) })) {
  if (!l) continue;
  const b = JSON.parse(l), g = typeof b.g === 'string' ? JSON.parse(b.g) : b.g;
  for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
    const p = poly[0].map((q) => toXZ(...q)); if (outside(p[0]) > 750) continue;
    const [x, z, w, d, rot] = obb(p), ds = b.sources[0].dataset, r = (v, k) => Math.round(v * k) / k;
    out.push([r(LON0 + x / KX, 1e6), r(LAT0 - z / KZ, 1e6), r(w, 10), r(d, 10), r(rot, 1000), ds[0], b.class && b.class !== 'yes' ? b.class : 0, b.num_floors ?? 0]);
  }
}
fs.writeFileSync(new URL('raw/footprints.json.gz', import.meta.url), zlib.gzipSync(JSON.stringify(out), { level: 9 }));
console.log(out.length, 'buildings;', Object.entries(out.reduce((m, b) => ((m[b[6]] = (m[b[6]] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 25).join(' '));
