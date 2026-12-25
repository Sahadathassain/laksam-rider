// Checks the game map against the OpenStreetMap extract and footprints it was built from, and writes docs/MAP_VERIFICATION.md.
// Usage: npm run map:verify [-- --live]   (--live also asks openstreetmap.org whether each place still exists)
import fs from 'node:fs';
import zlib from 'node:zlib';
import { BUILT, MODEL_PONDS, SITES } from '../../src/game/world/derived.ts';
import { INFO } from '../../src/game/world/institutions.ts';
import { Layout } from '../../src/game/world/Layout.ts';
import { fromGeo, GEO, outsideBy, PLACES, SIGNALS, toGeo, unionAt, UNIONS } from '../../src/game/world/mapData.ts';
import { OSM_PONDS } from '../../src/game/world/osmData.ts';

const root = new URL('../../', import.meta.url);
const gz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(`tools/map/raw/${f}`, root))));
const X = gz('osm.json.gz');
// Objects the first extract left out, read later.
const more = JSON.parse(fs.readFileSync(new URL('tools/map/raw/extra.json', root)));
X.nodes.push(...more.nodes);
X.ways.push(...more.ways);
const node = new Map(X.nodes.map(([id, lon, lat, tags]) => [id, { id, lon, lat, tags }]));
const way = new Map(X.ways.map(([id, nodes, tags]) => [id, { id, nodes, tags }]));
const rel = new Map(X.relations.map(([id, members, tags]) => [id, { id, members, tags }]));
const footprints = gz('footprints.json.gz').length;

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
    for (const e of (await r.json()).elements) live.set(`${t} ${e.id}`, e.visible !== false);
  }
}

const bad = [];
const row = (p) => {
  const [lat, lon] = toGeo(p.x, p.z);
  const at = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  if (p.ov) return `| ${p.name} | ${at} | Overture place ${p.ov} | (listing) | within tens of metres |`;
  if (p.wd) return `| ${p.name} | ${at} | Wikidata ${p.wd} | (coordinate without a source) | |`;
  if (!p.osm && INFO[p.id]?.conf === 'surveyed') return `| ${p.name} | ${at} | Government GPS survey | see INSTITUTION_QA.md | |`;
  if (!p.osm) return `| ${p.name} | ${at} | **${INFO[p.id]?.conf === 'village' ? 'Village only' : 'Approximate'}** | ${INFO[p.id] ? 'see INSTITUTION_QA.md' : 'none'} | |`;
  const d = gap(p), t = tags(p), [k, id] = p.osm.split(' ');
  if (d === null) bad.push(`${p.id}: ${p.osm} is not in the extract`);
  else if (d > 60) bad.push(`${p.id}: ${d.toFixed(0)} m from ${p.osm}`);
  if (live.size && !live.get(p.osm)) bad.push(`${p.id}: ${p.osm} was not found on openstreetmap.org`);
  return `| ${p.name} | ${at} | [${p.osm}](https://www.openstreetmap.org/${k}/${id}) | ${t['name:en'] ?? t.name ?? '(unnamed)'} | ${d === null ? '?' : d < 1 ? 'on it' : `${d.toFixed(0)} m`} |`;
};
const home = (p) => p.union ?? unionAt(p.x, p.z)?.id ?? 'municipality';
const places = UNIONS.map((u) => `### ${u.name} (${u.bn})\n\n| Place | Latitude, longitude | Source | Name there | Distance |\n| --- | --- | --- | --- | --- |\n${PLACES.filter((p) => home(p) === u.id).map(row).join('\n')}`).join('\n\n');

// How far do the roads and rails that you ride and see stray from the mapped lines?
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
  let km = 0;
  for (const p of paths) for (let i = 0; i < p.count; i += 4) if (outsideBy(p.px[i], p.pz[i]) === 0) { km += (4 * p.step) / 1000; d.push(near(p.px[i], p.pz[i])); }
  d.sort((a, b) => a - b);
  const q = (f) => d[Math.min(d.length - 1, Math.floor(d.length * f))];
  if (q(0.95) > 20) bad.push(`${label}: 95% within ${q(0.95).toFixed(0)} m only`);
  return `| ${label} | ${km.toFixed(1)} km | ${q(0.5).toFixed(1)} m | ${q(0.95).toFixed(1)} m | ${q(1).toFixed(1)} m |`;
};
const road = index((t) => t.highway);
const lines = [
  ...['highway', 'town', 'rural', 'lane'].map((k) => stat({ highway: 'Highway', town: 'Town streets', rural: 'Village roads', lane: 'Lanes' }[k], L.edges.filter((e) => e.type === k).map((e) => e.path), road)),
  stat('Railway (main tracks)', L.rails.filter((r) => r.main).map((r) => r.path), index((t) => t.railway)),
  stat('River and canals', L.waters.map((w) => w.path), index((t) => t.waterway || t.natural === 'water' || t.landuse === 'basin')),
];

// Share of every mapped road for vehicles that has a rideable road on it. Two carriageways drawn as one road both count.
const got = {}, all = {}, holes = {};
for (const w of way.values()) {
  if (!/^(trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|track)(_link)?$/.test(w.tags.highway ?? '')) continue;
  const l = line(w);
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / 8));
    for (let k = 0; k < n; k++) {
      const x = a[0] + ((b[0] - a[0]) * (k + 0.5)) / n, z = a[1] + ((b[1] - a[1]) * (k + 0.5)) / n, u = unionAt(x, z)?.id;
      if (!u) continue;
      all[u] = (all[u] ?? 0) + d / n;
      const r = L.road(x, z, 20);
      if (r) got[u] = (got[u] ?? 0) + d / n;
      else holes[w.id] = (holes[w.id] ?? 0) + d / n;
      if (/^(trunk|primary)$/.test(w.tags.highway) && !r) bad.push(`highway missing at ${x.toFixed(0)},${z.toFixed(0)}`);
    }
  }
}
console.log('longest mapped roads without a road in the game:', Object.entries(holes).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, m]) => `way ${id} ${m.toFixed(0)} m`).join(', '));
const share = (u) => `${((all[u] ?? 0) / 1000).toFixed(1)} | ${((100 * (got[u] ?? 0)) / all[u]).toFixed(1)}%`;
const total = (o) => Object.values(o).reduce((s, v) => s + v, 0);

const sum = (f) => UNIONS.reduce((s, u) => s + f(u), 0);
const pct = (a, b) => `${((a / b) * 100).toFixed(1)}%`;
const kept = Object.values(BUILT).reduce((s, b) => s + b[0], 0), known = Object.values(BUILT).reduce((s, b) => s + b[1], 0);
const cover = UNIONS.map((u) => `| ${u.name} (${u.bn}) | ${u.km2} | ${share(u.id)} | ${BUILT[u.id][0].toLocaleString('en')} of ${BUILT[u.id][1].toLocaleString('en')} (${pct(...BUILT[u.id])}) | ${PLACES.filter((p) => home(p) === u.id).length} |`);
const by = (f) => PLACES.filter(f).length;
const md = `# Map verification

Generated by \`npm run map:verify\`. Do not edit by hand.

"Verified" here means *agrees with the source data*. Nobody has checked these positions on the ground, and the sources can be wrong, incomplete or out of date.

## Sources

| Used for | Source | Licence |
| --- | --- | --- |
| Roads, railway, water, named places | OpenStreetMap contributors, fetched ${X.fetched} | [ODbL 1.0](https://www.openstreetmap.org/copyright) |
| Building footprints (${footprints.toLocaleString('en')}, including a margin round the upazila) | Overture Maps Foundation: OpenStreetMap, Google Open Buildings and Microsoft footprints | ODbL 1.0 |
| Some named places | Overture Maps places | CDLA-Permissive 2.0 |
| Storeys of shops, blocks and named buildings | Google Open Buildings 2.5D Temporal, 2023 | CC BY 4.0 |
| Position and height of trees | High Resolution Canopy Height Maps, Meta and World Resources Institute | CC BY 4.0 |
| Union boundaries | Bangladesh Bureau of Statistics and OCHA, through geoBoundaries | CC BY 3.0 IGO |
| Tulagaon | GeoNames | CC BY 4.0 |

Google Maps and Street View were not used: its terms do not allow copying its map content into a game. No screenshots were traced.
${live.size ? `\n**Live check:** ${[...live.values()].filter(Boolean).length} of ${by((p) => p.osm)} OpenStreetMap places still exist on openstreetmap.org.\n` : ''}
## Coverage by union

Laksam Upazila is one municipality and eight unions: 1 Bakoi, 2 Mudaffarganj North, 3 Mudaffarganj South, 4 Kandirpar, 5 Gobindapur, 6 Uttarda, 7 Azgara, 8 Laksam East.

| Area | km² | Mapped road, km | In the game | Known buildings standing in the game | Named places |
| --- | --- | --- | --- | --- | --- |
${cover.join('\n')}
| **Total** | ${sum((u) => u.km2).toFixed(1)} | ${(total(all) / 1000).toFixed(1)} | ${((100 * total(got)) / total(all)).toFixed(1)}% | ${kept.toLocaleString('en')} of ${known.toLocaleString('en')} (${pct(kept, known)}) | ${PLACES.length} |

What this table does **not** say:

- "Mapped" is what OpenStreetMap contains. Footpaths and tracks that nobody has mapped are missing here too, and more of them are likely in the villages than in town.
- Mapped road means every class a vehicle can use, counted along each carriageway. "In the game" means a road that can be ridden runs within 20 m. The dual highway is drawn as one road.
- The few roads left out are very short yard entrances, or pieces that OpenStreetMap does not connect to any other road. No connecting road was invented for them.
- The buildings left out stand on a road, in water or on another building in the source data. Many are the same house recorded twice.
- Mudaffarganj North and South are one area in the boundary data, so the line between them is not shown.
- The Bakoi outline is the older one. It still includes Bakoi North, which is now in Lalmai Upazila.
- The outlines add up to more than the official 141.74 km², probably for that reason.
- Villages have many more names than the ${by((p) => p.kind === 'village')} marked. A village is only named where a source gives its position.

## Places

${by((p) => p.osm)} from OpenStreetMap, ${by((p) => p.ov)} from Overture listings, ${by((p) => p.wd)} from Wikidata, ${by((p) => !p.osm && !p.ov && INFO[p.id]?.conf === 'surveyed')} from the government GPS survey of schools, ${by((p) => !p.osm && !p.ov && !p.wd && !['village', 'surveyed'].includes(INFO[p.id]?.conf))} approximate, ${by((p) => INFO[p.id]?.conf === 'village')} marking only a village or compound. Distance is from the marker to the object's outline or line. Map origin ${GEO.lat}, ${GEO.lon}; scale 1:1.

One place was also compared with an independent source: Nawab Faizunnesa Government College is within 150 m of its Wikipedia coordinate (\`npm test\` checks this).

${places}

## Roads, railway and water

How far the lines in the game stray from the mapped lines inside the upazila, sampled every few metres.

| | Length | Median | 95% within | Largest |
| --- | --- | --- | --- | --- |
${lines.join('\n')}

Roads move where a playable width needs room: parallel roads closer than their widths, junctions beside bridges and crossings.

## What is mapped and what is modelled

| Thing | From the data | Modelled |
| --- | --- | --- |
| Roads, junctions (${Object.keys(L.nodes).length}), ${L.bridges.length} road bridges, ${L.culverts.length} culverts, ${L.railBridges.length} railway bridges, ${L.crossings.length} level crossings | Position and connection | Width, surface, signs, kerbs, lights; bridges where a mapped road meets mapped water |
| Railway | Track lines, station buildings, platforms | Trains, timetable, signals, gates |
| River, canals, ${OSM_PONDS.length} ponds | Outline | Depth, steps, boats |
| ${MODEL_PONDS.length} small homestead ponds | Nothing | All of it: decoration, not real ponds |
| Buildings | Position, size and direction; storeys from the measured height where one exists (an estimate from satellite pictures, low for tall buildings) | Material, colour, use, shop names; storeys where nothing was measured |
| Named buildings (${SITES.length}) | Position; nearly all stand on a real footprint | How they look |
| Village mosques without a name | A real footprint | That this building is the mosque: our choice |
| Traffic lights (${SIGNALS.length}) | Junctions are real | The lights are a game feature |
| High-voltage lines | Position of every tower | Height and shape of the towers |
| Trees | A tree stands in each 10 m cell where one was measured, about as tall as measured | Kind of tree, exact spot within the cell, single garden trees and undergrowth |
| Crops, animals, people, vehicles, fuel stations, roadside poles | Nothing | All of it |
| Ground | Nothing | Flat with raised roads and dug water: the area is a flood plain, and no ground height data was used |
`;
fs.writeFileSync(new URL('docs/MAP_VERIFICATION.md', root), md);
console.log(md.split('\n').filter((l) => l.startsWith('|') || l.startsWith('**')).join('\n'));
if (bad.length) { console.error(`\nPROBLEMS\n${bad.join('\n')}`); process.exit(1); }
console.log('\nOK');
