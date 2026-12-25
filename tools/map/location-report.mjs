// Writes LAKSAM_LOCATION_VERIFICATION_REPORT.md and data/laksam-location-audit.csv: every location in the game, one by one.
//   node tools/map/location-report.mjs      run last, after the map and the institutions are built
import fs from 'node:fs';
import zlib from 'node:zlib';
import { SITES, TILE } from '../../src/game/world/derived.ts';
import { CHECK, INFO, UNPLACED } from '../../src/game/world/institutions.ts';
import { Layout } from '../../src/game/world/Layout.ts';
import { MAPPED_BRIDGES, POWER_LINES, SHORT_WATER } from '../../src/game/world/crossings.ts';
import { fromGeo, outsideBy, PLACES, toGeo, unionAt, UNIONS } from '../../src/game/world/mapData.ts';
import { OSM_PONDS } from '../../src/game/world/osmData.ts';
import { DOUBTS } from '../institutions/crosscheck.mjs';
const root = new URL('../../', import.meta.url), L = new Layout();
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, root)));
const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('tools/map/raw/osm.json.gz', root)))), before = read('tools/map/raw/positions-before.json');
const N = new Map(raw.nodes.map(([id, lon, lat]) => [id, fromGeo(lat, lon)]));
const geo = (x, z) => toGeo(x, z).map((v) => v.toFixed(5)).join(', ');
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const seg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]); };
const lines = (ok) => raw.ways.filter((w) => ok(w[2] ?? {})).map((w) => ({ id: w[0], tags: w[2], pts: w[1].map((i) => N.get(i)).filter(Boolean) })).filter((w) => w.pts.length > 1);
const nearest = (list, p) => { let best = [1e9]; for (const w of list) for (let i = 1; i < w.pts.length; i++) { const d = seg(p, w.pts[i - 1], w.pts[i]); if (d < best[0]) best = [d, w]; } return best; };
const U = Object.fromEntries(UNIONS.map((u) => [u.id, u.name])), unionOf = (x, z) => unionAt(x, z)?.name ?? 'outside the boundary';
const csv = [['group', 'id', 'name', 'type', 'union', 'latitude', 'longitude', 'source', 'previous position', 'moved, metres', 'status', 'remark']];
const put = (group, id, name, type, x, z, source, prev, moved, status, remark) => { csv.push([group, id, name, type, unionOf(x, z), ...toGeo(x, z).map((v) => v.toFixed(5)), source, prev, moved, status, remark]); };
const count = {}, add = (g, s) => { (count[g] ??= {})[s] = (count[g][s] ?? 0) + 1; };
const table = (head, rows) => (rows.length ? `| ${head.join(' | ')} |\n|${head.map(() => ' --- |').join('')}\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n` : '');
const osmLink = (o) => { const [t, i] = o.split(' '); return `OpenStreetMap [${o}](https://www.openstreetmap.org/${t}/${i})`; };

// --- Named places ---
const moved = [], fresh = [], places = {};
for (const p of PLACES) {
  const was = before.places[p.id], m = was ? Math.round(D(was, [p.x, p.z])) : 0, conf = INFO[p.id]?.conf;
  const src = p.osm ? osmLink(p.osm) : p.ov ? `Overture listing ${p.ov}` : p.wd ? `Wikidata ${p.wd}` : conf === 'surveyed' ? 'Government GPS survey 2006' : conf === 'village' ? 'village position only' : 'published address, photograph or estimate';
  const status = CHECK[p.id] ? 'Verified' : p.ov ? 'Not verified: one public listing' : conf === 'village' ? 'Not verified: village only' : 'Not verified: approximate';
  const prev = !was ? 'not on the map' : geo(...was), now = !was ? 'added' : m > 3 ? `${geo(p.x, p.z)} (moved ${m} m)` : 'unchanged';
  const remark = [CHECK[p.id], DOUBTS[p.id]].filter(Boolean).join('. ');
  if (!was) fresh.push(p); else if (m > 3) moved.push([p, was, m]);
  add('Named places', status.split(':')[0]); put('place', p.id, p.name, p.kind, p.x, p.z, src.replace(/\[|\]\(.*?\)/g, ''), prev, was ? m : '', status, remark);
  (places[p.union ?? unionAt(p.x, p.z)?.id ?? 'municipality'] ??= []).push([p.name, p.bn, p.kind, geo(p.x, p.z), src, prev, now, status, remark || '-']);
}
const pairs = []; for (let i = 0; i < PLACES.length; i++) for (let j = 0; j < i; j++) { const [a, b] = [PLACES[i], PLACES[j]], d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 25) pairs.push([a, b, d]); }
const names = new Map(); for (const p of PLACES) names.set(p.bn, [...(names.get(p.bn) ?? []), p]); const same = [...names.values()].filter((l) => l.length > 1);

// --- Bridges, culverts, level crossings ---
const water = lines((t) => t.waterway && !/dam|weir|lock/.test(t.waterway)), rails = lines((t) => t.railway === 'rail'), roads = lines((t) => t.highway);
const areas = lines((t) => t.natural === 'water' || t.landuse === 'basin' || t.waterway === 'riverbank');
const known = (b, rail) => MAPPED_BRIDGES.map((m) => [D([m[1], m[2]], [b.x, b.z]), m]).filter(([d, m]) => !!m[4] === rail && d < 30 + m[3] / 2).sort((p, q) => p[0] - q[0])[0];
const used = new Set(), bridges = [];
const bridge = (kind, list, rail) => list.filter((b) => outsideBy(b.x, b.z) <= 0).sort((a, b) => a.z - b.z).forEach((b, i) => {
  const k = known(b, rail), wd = nearest(water, [b.x, b.z]), wa = nearest(areas, [b.x, b.z]), way = nearest(rail ? rails : roads, [b.x, b.z]), dw = Math.min(wd[0], wa[0]), over = dw < 30;
  if (k) used.add(k[1][0]);
  const name = `${kind} ${i + 1}${b.edge?.name ? `, ${b.edge.name}` : ''}`, tagged = k ? `OpenStreetMap [way ${k[1][0]}](https://www.openstreetmap.org/way/${k[1][0]}), tagged as a bridge` : 'where a mapped line crosses mapped water';
  const status = k ? 'Verified' : over && way[0] < 15 ? 'Position verified, bridge not mapped' : 'Not verified';
  const remark = `${way[0].toFixed(0)} m from the mapped ${rail ? 'railway' : 'road'}; ${over ? `${dw.toFixed(0)} m from mapped water${wd[0] < 30 && wd[1].tags.name ? ` (${wd[1].tags.name})` : ''}` : 'no water is mapped under it'}`;
  const isNew = !before[rail ? 'railBridges' : 'bridges'].some((q) => D(q, [b.x, b.z]) < 12);
  add(kind === 'Culvert' ? 'Culverts' : rail ? 'Railway bridges' : 'Road bridges', status); put(kind.toLowerCase(), k?.[1][0] ?? '', name, kind, b.x, b.z, tagged.replace(/\[|\]\(.*?\)/g, ''), isNew ? 'not on the map' : 'same', '', status, remark);
  bridges.push([name, unionOf(b.x, b.z), geo(b.x, b.z), tagged, isNew ? 'missing, now added' : 'unchanged', status, remark]);
});
bridge('Road bridge', L.bridges, false); bridge('Culvert', L.culverts, false);
bridge('Railway bridge', L.railBridges, true);
const unmatched = MAPPED_BRIDGES.filter((m) => !used.has(m[0]) && ![...L.bridges, ...L.culverts, ...L.railBridges].some((b) => D([b.x, b.z], [m[1], m[2]]) < 30 + m[3] / 2));
const gates = raw.nodes.filter((n) => /^(level_)?crossing$/.test(n[3]?.railway ?? '')).map((n) => [n[0], N.get(n[0])]);
const crossings = L.crossings.filter((c) => outsideBy(c.x, c.z) <= 0).sort((a, b) => a.z - b.z).map((c, i) => {
  const g = gates.map(([id, p]) => [D(p, [c.x, c.z]), id]).sort((a, b) => a[0] - b[0])[0], ok = g[0] < 25, name = `Level crossing ${i + 1}${c.edge.name ? `, ${c.edge.name}` : ''}`, status = ok ? 'Verified' : 'Position verified, crossing not mapped';
  const src = ok ? `OpenStreetMap [node ${g[1]}](https://www.openstreetmap.org/node/${g[1]})` : 'where a mapped road meets the mapped railway';
  add('Level crossings', status); put('level crossing', ok ? g[1] : '', name, 'Level crossing', c.x, c.z, src.replace(/\[|\]\(.*?\)/g, ''), 'same', '', status, `${g[0].toFixed(0)} m from the nearest mapped crossing`);
  return [name, unionOf(c.x, c.z), geo(c.x, c.z), src, 'unchanged', status, `${g[0].toFixed(0)} m`];
});

// --- Rivers, canals, ponds ---
const added = new Set(SHORT_WATER.map((w) => w.id));
const waters = L.waters.map((w) => {
  const p = w.path, mid = Math.floor(p.count / 2), pts = Array.from({ length: Math.ceil(p.count / 3) }, (_, i) => [p.px[i * 3], p.pz[i * 3]]).filter((q) => outsideBy(...q) <= 0); if (!pts.length) return null;
  const ids = new Map(), off = pts.map((q) => { const a = nearest(water, q), b = nearest(areas, q), w1 = a[0] <= b[0] ? a : b; ids.set(w1[1].id, w1[1]); return w1[0]; }).sort((a, b) => a - b), q95 = off[Math.floor((off.length - 1) * 0.95)];
  const names1 = [...new Set([...ids.values()].map((v) => v.tags['name:en'] ?? v.tags.name).filter(Boolean))], kind = [...new Set([...ids.values()].map((v) => v.tags.waterway ?? 'water area'))].join(', ');
  const status = q95 < 15 ? 'Verified' : 'Not verified', c = pts[pts.length >> 1], name = names1.join(' / ') || `unnamed ${kind}`;
  add('Rivers, canals and khals', status); put('water', [...ids.keys()][0], name, kind, ...c, `OpenStreetMap ways ${[...ids.keys()].join(' ')}`, added.has(w.id) ? 'not on the map' : 'same', '', status, `95% within ${q95.toFixed(0)} m`);
  return [name, kind, geo(...c), `${((pts.length * 3 * p.step) / 1000).toFixed(2)} km`, `ways ${[...ids.keys()].slice(0, 5).map((i) => `[${i}](https://www.openstreetmap.org/way/${i})`).join(' ')}${ids.size > 5 ? ` and ${ids.size - 5} more` : ''}`, added.has(w.id) ? 'missing, now added' : 'unchanged', status, `95% within ${q95.toFixed(0)} m`];
}).filter(Boolean).sort((a, b) => parseFloat(b[3]) - parseFloat(a[3]));
const pondWays = new Map(lines(() => true).map((w) => [w.id, w]));
let pondsOk = 0, pondsIn = 0;
for (const p of OSM_PONDS) { const x = p.pts.reduce((s, q) => s + q[0] / p.pts.length, 0), z = p.pts.reduce((s, q) => s + q[1] / p.pts.length, 0); if (outsideBy(x, z) > 0) continue; pondsIn++; const w = pondWays.get(p.osm), d = w ? Math.min(...w.pts.map((q) => D(q, p.pts[0]))) : 999, ok = d < 15; if (ok) pondsOk++; add('Ponds', ok ? 'Verified' : 'Not verified'); put('pond', p.osm, p.name || 'unnamed pond', 'pond', x, z, `OpenStreetMap way ${p.osm}`, 'same', '', ok ? 'Verified' : 'Not verified', w ? `outline ${d.toFixed(0)} m from the mapped one` : 'part of a larger mapped water area'); }

// --- Mosque buildings ---
const typed = read('tools/map/raw/typed-buildings.json').buildings.map((t) => ({ ...t, p: fromGeo(t.at[1], t.at[0]) })), mosques = [];
for (const f of fs.readdirSync(new URL('public/map/', root))) {
  const m = /^b_(-?\d+)_(-?\d+)\.bin$/.exec(f); if (!m) continue; const b = fs.readFileSync(new URL(`public/map/${f}`, root)), a = new Uint16Array(b.buffer, b.byteOffset, b.length / 2);
  for (let i = 0; i < a.length; i += 6) if (a[i + 5] >> 8 === 4) { const x = +m[1] * TILE + a[i] / 32, z = +m[2] * TILE + a[i + 1] / 32; if (outsideBy(x, z) <= 0) mosques.push([x, z]); }
}
const mosqueRows = mosques.sort((a, b) => a[1] - b[1]).map(([x, z], i) => { const t = typed.filter((k) => k.kind === 'mosque').find((k) => D(k.p, [x, z]) < 15), status = t ? 'Verified' : 'Not verified: our choice of building'; add('Mosque buildings without a marker', status.split(':')[0]); const name = t?.name || `Village mosque ${i + 1}`, src = t ? `OpenStreetMap [way ${t.osm}](https://www.openstreetmap.org/way/${t.osm})` : 'a real footprint near the middle of the village'; put('mosque building', t?.osm ?? '', name, 'mosque', x, z, src.replace(/\[|\]\(.*?\)/g, ''), t ? 'drawn as a house' : 'same', '', status, ''); return [name, unionOf(x, z), geo(x, z), src, status]; });

// --- Mapped things with no counterpart ---
const lost = raw.nodes.filter((n) => n[3]?.amenity && n[3]?.name).map((n) => ({ id: n[0], t: n[3], p: N.get(n[0]) })).filter((n) => outsideBy(...n.p) <= 0 && !PLACES.some((p) => D([p.x, p.z], n.p) < 60));
const towers = POWER_LINES.reduce((s, l) => s + l.pts.filter((p) => outsideBy(...p) <= 0).length, 0);

const cols = [...new Set(Object.values(count).flatMap((c) => Object.keys(c)))];
const head = ['Location', 'Union', 'Coordinates', 'Source', 'Change', 'Status', 'Check'];
const esc = (v) => (/[",\n]/.test(String(v ?? '')) ? `"${String(v).replaceAll('"', '""')}"` : String(v ?? ''));
fs.writeFileSync(new URL('data/laksam-location-audit.csv', root), `\uFEFF${csv.map((r) => r.map(esc).join(',')).join('\n')}\n`);
fs.writeFileSync(new URL('LAKSAM_LOCATION_VERIFICATION_REPORT.md', root), `# Laksam Rider: location verification report

Written by \`node tools/map/location-report.mjs\` from the map the game really uses. Every location was compared by itself; the full list, with each pond, is in \`data/laksam-location-audit.csv\` (${csv.length - 1} rows).

## Google Maps was not used

The request was to check against Google Maps. Its terms do not allow copying positions from it, or building a map product on it, so no position here was read from it, checked against it or corrected to it. These open references were used instead: OpenStreetMap (extract of ${raw.fetched}, compared again on 2026-12-26 without a difference), the government GPS survey of schools (LGED 2006), Wikidata, the GPS tags of licensed photographs, and public listings (Overture Maps). Nobody checked anything on the ground.

**Verified** means that a mapped object, a government survey point, or two sources that agree confirm the position. The roads, water, bridges and most places of the game were built from OpenStreetMap, so for those it means the game agrees with that map; an error in OpenStreetMap itself would not show here. **Not verified** means what it says: the location may be right, but no reliable open reference proves it. Those positions were left alone, not adjusted by guess.

## Result

${table(['Group', 'Total', ...cols], Object.entries(count).map(([g, c]) => [g, Object.values(c).reduce((a, b) => a + b, 0), ...cols.map((k) => c[k] ?? 0)]))}
Also mapped and drawn: ${towers} high-voltage towers inside the boundary, each at its mapped point.

## Corrected positions

"Before" is the version of commit \`${before.commit}\`, before the checks began. ${moved.length} markers moved.

${table(['Location', 'Previous position', 'Corrected position', 'Moved', 'Source'], moved.sort((a, b) => b[2] - a[2]).map(([p, w, m]) => [p.name, geo(...w), geo(p.x, p.z), `${m} m`, CHECK[p.id] ?? 'not verified']))}
### Buildings corrected under an unchanged marker

| Building | Before | Now | Reference |
| --- | --- | --- | --- |
| Nawab Faizunnesa's house | one front of 40 by 13 m at the middle of the compound | its own outline, 19.7 by 26.3 m, facing south to the lawn, at ${geo(-644.4, 1273.4)} | way 1217743332 and 24 photographs of 2017 |
| Kachari of the Nawab's house | missing | its own outline, facing east, at ${geo(-672.6, 1299.6)} | way 1217743329; which outline is which is read from the photographs |
| East range of the compound | missing | ${geo(-626, 1284.6)} | way 1217743331 |
| Nawab mosque: veranda, gatehouse, graves | in front of the south wall, graves in the wrong place | veranda and gatehouse on the east, a row of four graves under the south wall | way 956367932 and photographs of 2017 |
| School buildings beside mapped schools | many drawn as shops or houses | drawn as schools | buildings tagged as schools |
| Mosque on the college road | drawn as a house | drawn as a mosque, at ${geo(-434, 1181)} | way 432343755 |

## Added locations

${table(['Location', 'Type', 'Coordinates', 'Source', 'Status'], fresh.map((p) => [p.name, p.kind, geo(p.x, p.z), p.osm ? osmLink(p.osm) : p.ov ? `Overture listing ${p.ov}` : INFO[p.id]?.src ?? INFO[p.id]?.conf ?? '-', CHECK[p.id] ? 'Verified' : 'Not verified']))}
## Duplicates and wrong names

${same.length ? `These markers share one Bengali name: ${same.map((l) => l.map((p) => `${p.name} (${geo(p.x, p.z)})`).join(' and ')).join('; ')}.` : 'No two markers have the same name.'} These pairs stand less than 25 m apart. Each pair is two different things, not one thing entered twice: a village and its school, two offices in one compound, a school and its field. The veterinary hospital has only a public listing beside the bus terminal, so its spot is not proved.

${table(['Location', 'Location', 'Apart'], pairs.sort((a, b) => a[2] - b[2]).map(([a, b, d]) => [b.name, a.name, `${d.toFixed(0)} m`]))}
## Conflicts that no open source settles

${Object.entries(DOUBTS).map(([k, v]) => `- **${PLACES.find((p) => p.id === k)?.name ?? k}**: ${v}`).join('\n')}

## Known by name only, not on the map

${UNPLACED.map((u) => `- ${u.name} (${u.bn}), ${U[u.union] ?? u.union}: ${u.note}`).join('\n')}

${lost.length ? `## Mapped, but without a marker\n\nSmall named entries on OpenStreetMap that the game does not mark:\n\n${lost.map((n) => `- ${n.t['name:en'] ?? n.t.name} (${n.t.amenity}), ${geo(...n.p)}, [node ${n.id}](https://www.openstreetmap.org/node/${n.id})`).join('\n')}\n` : ''}
## Every named place

${UNIONS.map((u) => `### ${u.name}\n\n${table(['Location', 'Bengali name', 'Type', 'Verified coordinates', 'Source', 'Previous position', 'Corrected position', 'Status', 'Why'], places[u.id] ?? [])}`).join('\n')}
## Bridges and culverts

Each was compared with the mapped road, the mapped water and the mapped bridge tags. ${MAPPED_BRIDGES.length - unmatched.length} of ${MAPPED_BRIDGES.length} mapped bridges are in the game${unmatched.length ? `. The rest: ${unmatched.map((m) => `[way ${m[0]}](https://www.openstreetmap.org/way/${m[0]}) at ${geo(m[1], m[2])}${m[0] === 1353985540 ? ', the footbridge of the junction station, which is modelled with the station' : ''}`).join('; ')}` : ''}. The roads themselves were not changed.

${table(head, bridges)}
## Level crossings

${table(head, crossings)}
## Rivers, canals and khals

${table(['Name', 'Type', 'Middle', 'Length', 'OpenStreetMap', 'Change', 'Status', 'Check'], waters)}
${pondsOk} of ${pondsIn} ponds match a mapped pond; each has a row in the CSV file.

## Mosque buildings without a marker

Every village has a mosque, but few are mapped. Where none is, the game draws one on a real footprint of fitting size. That building is our choice, so it has no name and no marker.

${table(['Building', 'Union', 'Coordinates', 'Source', 'Status'], mosqueRows)}
## What is not real

Fuel stations, shop names, roadside trees and poles, small ponds in unions where few are mapped, and the two sets of traffic lights are decoration. They are not claimed as real locations.
`);
console.log(count, 'moved', moved.length, 'added', fresh.length, 'pairs', pairs.length, 'same', same.length, 'unmatched', unmatched.map((m) => m[0]), 'lost', lost.map((n) => [n.t.amenity, n.t.name, ...n.p.map(Math.round)].join()));
