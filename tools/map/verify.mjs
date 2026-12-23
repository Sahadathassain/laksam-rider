// Checks the game map against the OpenStreetMap extract it was built from, and writes docs/MAP_VERIFICATION.md.
// Usage: npm run map:verify [-- --live]   (--live also asks openstreetmap.org whether each place still exists)
import fs from 'node:fs';
import { Layout } from '../../src/game/world/Layout.ts';
import { fromGeo, GEO, HX, HZ, PLACES, SETTLEMENTS, SIGNALS, toGeo } from '../../src/game/world/mapData.ts';
import { OSM_BUILDINGS, OSM_PONDS } from '../../src/game/world/osmData.ts';

const root = new URL('../../', import.meta.url);
const node = new Map();
const way = new Map();
const rel = new Map();
let newest = '';
for (const f of ['sw', 'se', 'nw', 'ne']) {
  const file = new URL(`tools/map/raw/${f}.json`, root);
  if (!fs.existsSync(file)) { console.error('No extract found. Run tools/map/fetch.sh first.'); process.exit(2); }
  for (const e of JSON.parse(fs.readFileSync(file, 'utf8')).elements) {
    ({ node, way, relation: rel })[e.type].set(e.id, e);
    if (e.timestamp > newest) newest = e.timestamp;
  }
}
const xy = (id) => { const n = node.get(id); return n && fromGeo(n.lat, n.lon); };
const line = (w) => w.nodes.map(xy).filter(Boolean);
const seg = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
};
const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

/** Metres from a game position to the mapped object: 0 inside its outline. */
function gap(p) {
  const [type, id] = p.osm.split(' ');
  const parts = type === 'node' ? [[xy(+id)]] : type === 'way' ? [way.get(+id)] : rel.get(+id)?.members.filter((m) => m.type === 'way').map((m) => way.get(m.ref));
  const lines = (parts ?? []).filter(Boolean).map((w) => (Array.isArray(w) ? w : line(w))).filter((l) => l.length && l[0]);
  if (!lines.length) return null;
  let d = 1e9;
  for (const l of lines) {
    if (l.length === 1) d = Math.min(d, Math.hypot(l[0][0] - p.x, l[0][1] - p.z));
    if (l.length > 3 && l[0][0] === l.at(-1)[0] && l[0][1] === l.at(-1)[1] && inside(p.x, p.z, l)) d = 0;
    for (let i = 1; i < l.length; i++) d = Math.min(d, seg(p.x, p.z, l[i - 1], l[i]));
  }
  return d;
}
const tags = (p) => { const [t, id] = p.osm.split(' '); return ({ node, way, relation: rel })[t].get(+id)?.tags ?? {}; };

const live = new Map();
if (process.argv.includes('--live')) {
  for (const [t, plural] of [['node', 'nodes'], ['way', 'ways'], ['relation', 'relations']]) {
    const ids = PLACES.filter((p) => p.osm?.startsWith(`${t} `)).map((p) => p.osm.split(' ')[1]);
    if (!ids.length) continue;
    const r = await fetch(`https://api.openstreetmap.org/api/0.6/${plural}.json?${plural}=${ids}`, { headers: { 'User-Agent': 'map-verify/1.0' } });
    if (!r.ok) { console.log(`live check: ${plural} answered ${r.status}`); continue; }
    for (const e of (await r.json()).elements) live.set(`${t} ${e.id}`, { ok: e.visible !== false, same: e.version === ({ node, way, relation: rel })[t].get(e.id)?.version });
  }
}

const bad = [];
const rows = PLACES.map((p) => {
  const [lat, lon] = toGeo(p.x, p.z);
  const at = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  if (!p.osm) return `| ${p.name} | ${at} | Approximate | none | |`;
  const d = gap(p);
  const t = tags(p);
  if (d === null) bad.push(`${p.id}: ${p.osm} is not in the extract`);
  else if (d > 60) bad.push(`${p.id}: ${d.toFixed(0)} m from ${p.osm}`);
  const l = live.get(p.osm);
  if (l && !l.ok) bad.push(`${p.id}: ${p.osm} has been deleted from OpenStreetMap`);
  const [k, id] = p.osm.split(' ');
  return `| ${p.name} | ${at} | [${p.osm}](https://www.openstreetmap.org/${k}/${id}) | ${t['name:en'] ?? t.name ?? '(unnamed)'} | ${d === null ? '?' : d < 1 ? 'on it' : `${d.toFixed(0)} m`}${l ? (l.same ? '' : ', edited since') : ''} |`;
});

// How far do the roads and rails that you ride and see stray from the surveyed lines?
const L = new Layout();
const cell = 60;
const index = (ok) => {
  const m = new Map();
  for (const w of way.values()) {
    if (!w.tags || !ok(w.tags)) continue;
    const l = line(w);
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]];
      for (let x = Math.floor((Math.min(a[0], b[0]) - cell) / cell); x <= Math.floor((Math.max(a[0], b[0]) + cell) / cell); x++) for (let z = Math.floor((Math.min(a[1], b[1]) - cell) / cell); z <= Math.floor((Math.max(a[1], b[1]) + cell) / cell); z++) { const k = `${x},${z}`; if (!m.has(k)) m.set(k, []); m.get(k).push([a, b]); }
    }
  }
  return (x, z) => Math.min(99, ...(m.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) ?? []).map(([a, b]) => seg(x, z, a, b)));
};
const stat = (label, paths, near) => {
  const d = [];
  for (const p of paths) for (let i = 0; i < p.count; i += 4) if (Math.abs(p.px[i]) < HX && Math.abs(p.pz[i]) < HZ) d.push(near(p.px[i], p.pz[i]));
  d.sort((a, b) => a - b);
  const q = (f) => d[Math.min(d.length - 1, Math.floor(d.length * f))];
  if (q(0.95) > 20) bad.push(`${label}: 95% within ${q(0.95).toFixed(0)} m only`);
  return `| ${label} | ${(paths.reduce((s, p) => s + p.length, 0) / 1000).toFixed(1)} km | ${q(0.5).toFixed(1)} m | ${q(0.95).toFixed(1)} m | ${q(1).toFixed(1)} m |`;
};
const road = index((t) => t.highway);
const lines = [
  ...['highway', 'town', 'rural', 'lane'].map((k) => stat({ highway: 'Highway', town: 'Town streets', rural: 'Village roads', lane: 'Lanes' }[k], L.edges.filter((e) => e.type === k).map((e) => e.path), road)),
  stat('Railway (main tracks)', L.rails.filter((r) => r.main).map((r) => r.path), index((t) => t.railway)),
  stat('River and canals', L.waters.map((w) => w.path), index((t) => t.waterway || t.natural === 'water' || t.landuse === 'basin')),
];

const named = [...way.values(), ...node.values()].filter((e) => { const t = e.tags; if (!t) return false; const p = e.type === 'node' ? xy(e.id) : line(e)[0]; return p && Math.abs(p[0]) < HX && Math.abs(p[1]) < HZ; });
const count = (f) => named.filter((e) => f(e.tags)).length;
const md = `# Map verification

Generated by \`npm run map:verify\`. Do not edit by hand.

**Source:** OpenStreetMap extract, newest object in it edited ${newest.slice(0, 10)}. © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). No Google data or screenshots were used.
${live.size ? `**Live check:** ${[...live.values()].filter((l) => l.ok).length} of ${PLACES.filter((p) => p.osm).length} mapped places still exist on openstreetmap.org.\n` : ''}
"Verified" here means *agrees with OpenStreetMap*. Nobody has checked these positions on the ground, and OpenStreetMap itself can be wrong or out of date.

- Map origin: ${GEO.lat}, ${GEO.lon}. Scale 1:1, ${(HX * 2) / 1000} km by ${(HZ * 2) / 1000} km.
- One place was also compared with an independent source: Nawab Faizunnesa Government College is within 150 m of its Wikipedia coordinate (\`npm test\` checks this).

## Places

| Place | Latitude, longitude | OpenStreetMap object | Name there | Distance |
| --- | --- | --- | --- | --- |
${rows.join('\n')}

Distance is from the marker to the object's outline or line.

## Roads, railway and water

How far the lines in the game stray from the mapped lines, sampled every few metres.

| | Length | Median | 95% within | Largest |
| --- | --- | --- | --- | --- |
${lines.join('\n')}

Roads move where a playable width needs room: parallel roads closer than their widths, junctions beside bridges and crossings.

## What is mapped and what is modelled

| Thing | From OpenStreetMap | Modelled |
| --- | --- | --- |
| Roads, junctions (${Object.keys(L.nodes).length}), ${L.bridges.length} bridges, ${L.crossings.length} level crossings | Position and connection | Width, surface, signs, kerbs, lights |
| Railway | Track lines, station building, platforms | Trains, timetable, signals, gates |
| River, canals, named dighi, ${OSM_PONDS.length} ponds | Outline | Depth, steps, boats; small homestead ponds |
| Buildings | ${OSM_BUILDINGS.length} footprints | Height, colour, use, shop names; every other building |
| Built-up areas (${SETTLEMENTS.length}) | | Extent and name are our approximation |
| Traffic lights (${SIGNALS.length}) | Junctions are real | The lights are a game feature |
| Trees, crops, animals, people, vehicles | | All of it |

## Not in the data

- **Schools:** ${count((t) => t.amenity === 'school')} are tagged inside the map, so none is marked. The college is mapped.
- **Mosques:** ${count((t) => t.amenity === 'place_of_worship')} places of worship are mapped, and both stand on their own footprints. Other mosques in the game are scenery and are not marked on the map.
- **Laksam Bazaar** has no outline or point, so its marker is approximate and is drawn as a dashed square.
`;
fs.writeFileSync(new URL('docs/MAP_VERIFICATION.md', root), md);
console.log(md.split('\n').filter((l) => l.startsWith('|') || l.startsWith('**') || l.startsWith('- **')).join('\n'));
if (bad.length) { console.error(`\nPROBLEMS\n${bad.join('\n')}`); process.exit(1); }
console.log('\nOK');
