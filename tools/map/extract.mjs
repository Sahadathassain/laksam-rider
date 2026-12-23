// Packs downloaded OpenStreetMap tiles into one small file holding only what the map builder reads.
//   node tools/map/extract.mjs <folder with OSM API tiles (*.json)> <geoBoundaries ADM4 GeoJSON>
import fs from 'node:fs';
import zlib from 'node:zlib';
const [, , tiles, adm] = process.argv;
const N = new Map(), W = new Map(), R = new Map();
for (const f of fs.readdirSync(tiles)) for (const e of JSON.parse(fs.readFileSync(`${tiles}/${f}`)).elements) (e.type === 'node' ? N : e.type === 'way' ? W : R).set(e.id, e);
const want = (t) => t && (t.highway || t.railway || t.waterway || t.natural === 'water' || t.building || t.amenity || t.leisure || t.historic || t.tourism || t.office || t.shop || t.place || t.landuse);
const rel = R.get(18521559);
const parts = new Set(rel?.members.map((m) => m.ref) ?? []);
const ways = [...W.values()].filter((w) => want(w.tags) || parts.has(w.id));
const used = new Set(ways.flatMap((w) => w.nodes));
const nodes = [...N.values()].filter((n) => used.has(n.id) || (n.tags && (n.tags.name || n.tags['name:en'])));
const out = {
  source: 'OpenStreetMap contributors, ODbL 1.0', fetched: new Date().toISOString().slice(0, 10),
  nodes: nodes.map((n) => (n.tags ? [n.id, +n.lon.toFixed(7), +n.lat.toFixed(7), n.tags] : [n.id, +n.lon.toFixed(7), +n.lat.toFixed(7)])),
  ways: ways.map((w) => [w.id, w.nodes, w.tags ?? {}]), relations: rel ? [[rel.id, rel.members, rel.tags]] : [],
};
const raw = new URL('./raw/', import.meta.url);
fs.writeFileSync(new URL('osm.json.gz', raw), zlib.gzipSync(JSON.stringify(out), { level: 9 }));
console.log(`${nodes.length} nodes, ${ways.length} ways`);

// Union outlines: Bangladesh Bureau of Statistics / OCHA through geoBoundaries (CC BY 3.0 IGO).
const names = ['Laksam Paurashava', 'Laksam', 'Bakai', 'Mudafarganj', 'Kandirpar', 'Gobindapur', 'Uttardah', 'Ajgara'];
const area = (r) => Math.abs(r.reduce((s, p, i) => (i ? s + r[i - 1][0] * p[1] - p[0] * r[i - 1][1] : 0), 0) / 2);
const U = {};
for (const f of JSON.parse(fs.readFileSync(adm)).features) {
  const n = f.properties.shapeName;
  if (!names.includes(n)) continue;
  const ring = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((p) => p[0]).sort((a, b) => area(b) - area(a))[0];
  const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
  if (Math.min(...xs) > 91 && Math.max(...xs) < 91.21 && Math.min(...ys) > 23.14 && Math.max(...ys) < 23.35) U[n] = ring.map((p) => p.map((v) => +v.toFixed(6)));
}
fs.writeFileSync(new URL('unions.json', raw), JSON.stringify(U));
console.log(Object.entries(U).map(([k, r]) => `${k} ${r.length}`).join(', '));
