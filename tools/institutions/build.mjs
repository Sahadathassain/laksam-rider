// Turns list.mjs into data/*.json, data/laksam-institutions-master.csv, src/game/world/institutions.ts and docs/INSTITUTION_QA.md.
// Usage: node tools/institutions/build.mjs
import fs from 'node:fs';
import { MAUZA } from './evidence.mjs';
import { SURVEY } from './survey.mjs';
import { CAMERAS, DOUBTS, WIKIDATA } from './crosscheck.mjs';
import { WORSHIP, BAKOI_NOTE, COLLEGE, GOVERNMENT, HIGH, LANDMARK_IDS, MADRASA, NEIGHBOURS, PRIMARY, UNLISTED } from './list.mjs';
const root = new URL('../../', import.meta.url), out = new URL('src/game/world/institutions.ts', root);
if (!fs.existsSync(out)) fs.writeFileSync(out, 'export const INST_PLACES: never[] = [];\nexport const INFO = {};\n');
const { Layout } = await import('../../src/game/world/Layout.ts');
const { fromGeo, PLACES, toGeo, unionAt, UNIONS } = await import('../../src/game/world/mapData.ts');
const L = new Layout(), U = Object.fromEntries(UNIONS.map((u) => [u.id, u])), had = new Map(PLACES.map((p) => [p.id, p]));
const ROSTER = 'Laksam Upazila portal, list of educational institutions (laksam.comilla.gov.bd/pages/static-pages/699124d1516a96d4de404135)';
const BOARD = 'Cumilla Board SSC 2027 centre list', BLOG = '2013 directory blog (homnacomilla.blogspot.com), unconfirmed';
const boardEiin = new Set([105837, 105847, 105854, 105855, 105856, 105857, 105864, 105867, 105868, 105869, 105870, 105875, 105876, 105878, 105880, 105887, 105889, 105890, 105892, 105894, 105898, 105899, 105962, 105963, 105964, 105836, 105871, 105863]);
/** How sure a position is, and how far off it may be (metres). */
const STATUS = { exact: 'Exact: mapped on OpenStreetMap', surveyed: 'Surveyed: GPS reading at the school, government survey of 2006', listed: 'Listed: position of a public listing, usually within tens of metres', approximate: 'Approximate', village: 'Village only: the marker shows the village or compound, not the building', unknown: 'Position not known' };

function surveyed(id) {
  const [la, lo, no, gap] = SURVEY[id], [x, z] = fromGeo(la, lo);
  return { x, z, ...(gap ? { conf: 'approximate', acc: gap } : { conf: 'surveyed', acc: 60 }), src: `LGED GPS survey 2006, point ${no}${gap ? `; its two readings lie ${gap} m apart` : ''}` };
}
function locate(i) {
  const p = i.pos;
  if (!p) return { conf: 'unknown', src: '' };
  const [k, a, b, c] = p;
  if (k === 'survey') return surveyed(a);
  if (k === 'place') {
    const q = had.get(a); if (!q) throw new Error(`no place ${a}`);
    const o = { x: q.x, z: q.z, place: a, osm: q.osm, ov: q.ov };
    if (a === 'aushpara') return { ...o, ...surveyed(a), x: q.x, z: q.z };
    if (a === 'mohara') return { ...o, conf: 'approximate', acc: 500, src: 'Overture Maps listing on a rounded coordinate' };
    return q.osm ? { ...o, conf: 'exact', acc: 30, src: `OpenStreetMap ${q.osm}` } : q.ov ? { ...o, conf: 'listed', acc: 80, src: `Overture Maps place ${q.ov}` } : { ...o, conf: 'approximate', acc: 200, src: 'earlier project estimate' };
  }
  if (k === 'osm') { const [x, z] = fromGeo(b, c); return { x, z, osm: a, conf: 'exact', acc: 30, src: `OpenStreetMap ${a}` }; }
  if (k === 'ov') { const [x, z] = fromGeo(b, c); return { x, z, ov: a, conf: 'listed', acc: 80, src: `Overture Maps place ${a}` }; }
  if (k === 'lged') { const m = MAUZA[p[3]]; if (!m) throw new Error(`no label ${p[3]}`); return { x: a, z: b, conf: 'approximate', acc: 150, src: `LGED upazila map school symbol, ${Math.round(Math.hypot(m[0] - a, m[1] - b))} m from the ${p[3]} village label of the BBS Small Area Atlas` }; }
  if (k === 'at') return { x: a, z: b, conf: p[4] ?? 'village', acc: p[5] ?? 400, src: c };
  const m = MAUZA[a]; if (!m) throw new Error(`no label ${a}`);
  return { x: m[0], z: m[1], conf: 'village', acc: 700, src: `Village label ${a}, BBS Small Area Atlas 2017` };
}
const ids = new Set();
function record(i, source, listed) {
  const at = locate(i), id = at.place ?? i.id;
  if (ids.has(id)) throw new Error(`twice: ${id}`); ids.add(id);
  const g = at.x === undefined ? [null, null] : toGeo(at.x, at.z).map((v) => +v.toFixed(5));
  const u = at.x === undefined ? null : unionAt(at.x, at.z)?.id;
  if (at.conf !== 'unknown' && u !== i.union) console.log(`note: ${id} stands in ${u ?? 'no union'}, listed under ${i.union}`);
  return {
    id, officialBengaliName: i.bn, englishName: i.en, englishNameSource: i.type === 'primary' ? 'romanised by this project' : boardEiin.has(i.eiin) ? BOARD : 'romanised or from listing',
    type: i.type, eiin: i.eiin || null, eiinSource: i.eiin ? (boardEiin.has(i.eiin) ? BOARD : BLOG) : null, rosterNo: i.no ?? null,
    union: U[i.union].name, unionBn: U[i.union].bn, village: i.village || null, established: i.est || null, latitude: g[0], longitude: g[1],
    locationStatus: at.conf, accuracyMetres: at.acc ?? null, locationSource: at.src || null, nameSource: source, verificationStatus: listed ? 'name verified against the official list' : 'not on the official list',
    notes: [i.note, i.union === 'bakoi' && listed ? BAKOI_NOTE : ''].filter(Boolean).join(' ') || null, _: { at, i },
  };
}
const primary = PRIMARY.map((i) => record(i, ROSTER, true)), high = HIGH.map((i) => record(i, ROSTER, true)), college = COLLEGE.map((i) => record(i, ROSTER, true)), madrasa = MADRASA.map((i) => record(i, ROSTER, true));
const extra = UNLISTED.map((i) => record(i, 'OpenStreetMap or Overture Maps', false));
const govt = GOVERNMENT.map((i) => ({ ...record(i, 'Laksam Upazila portal, OpenStreetMap or Overture Maps', true), verificationStatus: i.pos ? 'verified in the named source' : 'known to exist, position not found' }));
for (const g of govt) if (g.id === 'health' || g.id === 'parishad') g.officialBengaliName = had.get(g.id).bn;
const all = [...primary, ...high, ...college, ...madrasa, ...extra, ...govt];

// --- Data files ---------------------------------------------------------------------------
const clean = ({ _, ...r }) => r, write = (f, d) => fs.writeFileSync(new URL(f, root), `${JSON.stringify(d, null, 2)}\n`);
const head = { area: 'Laksam Upazila, Cumilla District, Bangladesh', coordinates: 'WGS 84', locationStatusMeaning: STATUS, licence: 'Positions from OpenStreetMap are ODbL 1.0, © OpenStreetMap contributors; from Overture Maps places CDLA Permissive 2.0. See LAKSAM_INSTITUTION_MAPPING_PROGRESS.md.' };
write('data/laksam-primary-schools.json', { ...head, count: primary.length, institutions: primary.map(clean) });
write('data/laksam-secondary-schools.json', { ...head, count: high.length, note: 'High schools that also run a college are in laksam-colleges.json.', institutions: high.map(clean), madrasas: madrasa.map(clean), notOnOfficialList: extra.filter((e) => e.type !== 'college').map(clean), neighbouringUpazilas: NEIGHBOURS });
write('data/laksam-colleges.json', { ...head, count: college.length, institutions: college.map(clean), notOnOfficialList: extra.filter((e) => e.type === 'college').map(clean) });
const marks = LANDMARK_IDS.filter((k) => !ids.has(k)).map((k) => { const p = had.get(k), [la, lo] = toGeo(p.x, p.z), u = U[p.union ?? 'municipality']; return { id: k, officialBengaliName: p.bn, englishName: p.name, type: 'landmark', union: u.name, unionBn: u.bn, latitude: +la.toFixed(5), longitude: +lo.toFixed(5), locationStatus: WORSHIP[k]?.conf ?? (p.osm ? 'exact' : p.ov || p.wd ? 'listed' : 'approximate'), locationSource: p.osm ? `OpenStreetMap ${p.osm}` : p.ov ? `Overture Maps place ${p.ov}` : p.wd ? `Wikidata ${p.wd}` : WORSHIP[k]?.src ?? 'project estimate', verificationStatus: p.osm || p.ov || p.wd ? 'verified in the named source' : 'approximate', notes: p.note }; });
const cols = ['id', 'type', 'officialBengaliName', 'englishName', 'eiin', 'eiinSource', 'union', 'village', 'established', 'latitude', 'longitude', 'locationStatus', 'accuracyMetres', 'locationSource', 'nameSource', 'verificationStatus', 'notes'];
const cell = (v) => (v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
fs.writeFileSync(new URL('data/laksam-institutions-master.csv', root), `\uFEFF${[cols, ...[...all, ...marks].map((r) => cols.map((c) => r[c]))].map((r) => r.map(cell).join(',')).join('\n')}\n`);

// --- For the game --------------------------------------------------------------------------
const rows = [], info = {}, lost = [];
for (const r of all) {
  const { at, i } = r._, note = [i.note].filter(Boolean).join(' ');
  if (at.conf === 'unknown') { lost.push({ id: r.id, name: i.en, bn: i.bn, kind: i.type, union: i.union, note: note || 'Only the name is known.', ...(i.eiin ? { eiin: i.eiin } : {}) }); continue; }
  info[r.id] = { conf: at.conf, acc: at.acc, ...(i.eiin ? { eiin: i.eiin } : {}), ...(i.est ? { est: i.est } : {}), ...(i.village ? { loc: i.village } : {}), ...(note ? { note } : {}) };
  if (at.place) continue;
  const road = L.road(at.x, at.z, 900); if (!road) throw new Error(`no road near ${r.id}`);
  const reach = Math.ceil(Math.max(at.conf === 'village' ? 160 : i.type === 'government' ? 45 : 70, road.d + 14));
  const what = { primary: 'Government primary school', high: 'High school', college: 'College', madrasa: 'Madrasah', government: 'Government office' }[i.type];
  rows.push({ id: r.id, name: i.en, bn: i.bn, x: Math.round(at.x), z: Math.round(at.z), r: reach, ...(at.osm ? { osm: at.osm } : {}), ...(at.ov ? { ov: at.ov } : {}), note: `${what}${i.village ? `, ${i.village}` : ''}.`, kind: i.type, union: i.union });
}
for (const [k, { src, ...v }] of Object.entries(WORSHIP)) info[k] = v;
// --- Verified or not -------------------------------------------------------------------------
// Verified: a mapped object still on OpenStreetMap, a named reading of the government GPS survey, two separately published points
// within 60 m of each other, or several camera positions round the place. A lone public listing is not enough.
const OSM = JSON.parse(fs.readFileSync(new URL('osm-check.json', import.meta.url))), check = {}, places = [...PLACES.filter((p) => !rows.some((r) => r.id === p.id) && !lost.some((l) => l.id === p.id)), ...rows];
for (const p of places) {
  const s = SURVEY[p.id], [sx, sz] = s ? fromGeo(s[0], s[1]) : [], d = s ? Math.round(Math.hypot(sx - p.x, sz - p.z)) : null;
  if (p.osm && p.id in OSM.metresFromCentre) check[p.id] = `on OpenStreetMap${s && !s[3] && d <= 100 ? `, and ${d} m from the government GPS survey` : ''}`;
  else if (s && !s[3] && d <= 100) check[p.id] = p.ov ? `a public listing and the government GPS survey agree within ${Math.max(d, 1)} m` : 'government GPS survey at the school, 2006';
  const w = WIKIDATA[p.id], cams = CAMERAS[p.id], off = (g) => { const [x, z] = fromGeo(...g); return Math.round(Math.hypot(x - p.x, z - p.z)); };
  if (w && !check[p.id]) {
    const [x, z] = fromGeo(...w.at), gap = Math.round(Math.hypot(x - w.listing[0], z - w.listing[1]));
    if (gap <= 65 && off(w.at) <= 60) check[p.id] = `Wikidata ${w.q} and a public listing lie ${gap} m apart${w.track === undefined ? '' : w.track ? `; ${w.track} m from the mapped railway` : '; on the mapped railway'}`;
  }
  if (cams && !check[p.id]) { const l = cams.map(off).sort((a, b) => a - b); if (l.length >= 3 && l.at(-1) <= 80) check[p.id] = `${l.length} photographs of it, from 2022 and 2026, were taken ${l[0]} to ${l.at(-1)} m from here, by their GPS tags; which outline is the shrine is our reading`; }
}
fs.writeFileSync(out, `// GENERATED by tools/institutions/build.mjs from tools/institutions/list.mjs. Do not edit by hand.
import type { Place, PlaceKind } from './places.ts';

/** How sure a position is. 'village' marks the village or compound only, never the building. */
export type Conf = 'exact' | 'surveyed' | 'listed' | 'approximate' | 'village';
export interface Info { conf: Conf; acc?: number; eiin?: number; est?: number; loc?: string; note?: string }
/** Institutions added from the official list; the others were on the map before. */
export const INST_PLACES: Place[] = [
${rows.map((r) => `  ${JSON.stringify(r)},`).join('\n')}
];
/** What is known about each institution, by place id. */
export const INFO: Record<string, Info> = {
${Object.entries(info).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n')}
};
/** Institutions that exist but whose position no open source gives. They are listed, never put on the map. */
/** Places whose position was checked against a reliable reference, and which. All others are not verified. */
export const CHECK: Record<string, string> = ${JSON.stringify(check, null, 1)};
export const UNPLACED: { id: string; name: string; bn: string; kind: PlaceKind; union: string; note: string; eiin?: number }[] = [
${lost.map((r) => `  ${JSON.stringify(r)},`).join('\n')}
];
`);

// --- Report --------------------------------------------------------------------------------
let photos = []; try { photos = JSON.parse(fs.readFileSync(new URL('assets/reference/laksam/index.json', root))).references; } catch { /* library not made yet */ }
const seen = new Set(photos.flatMap((p) => p.subjects ?? [])), n = (l, c) => l.filter((r) => r.locationStatus === c).length;
const line = (t, l) => `| ${t} | ${l.length} | ${['exact', 'surveyed', 'listed', 'approximate', 'village', 'unknown'].map((c) => n(l, c)).join(' | ')} | ${l.filter((r) => seen.has(r.id)).length} |`;
const off = [...primary, ...high, ...college, ...madrasa], ruled = [...off, ...govt, ...marks];
fs.writeFileSync(new URL('docs/INSTITUTION_QA.md', root), `# Institutions of Laksam Upazila: what is verified

Written by \`node tools/institutions/build.mjs\`. Every count below is counted from \`tools/institutions/list.mjs\`; nothing is estimated.

| Group | Names verified | Exact | Surveyed | Listed | Approximate | Village only | Not known | With a photo |
|---|---|---|---|---|---|---|---|---|
${line('Government primary schools', primary)}
${line('High schools', high)}
${line('Colleges, and schools with a college', college)}
${line('Madrasahs', madrasa)}
${line('Government buildings', govt)}
${line('Stations, markets and landmarks', marks)}

- **Exact**: a mapped object on OpenStreetMap. ${n(ruled, 'exact')} in all.
- **Surveyed**: a GPS reading taken at the school by the Local Government Engineering Department in 2006. ${n(ruled, 'surveyed')}.
- **Listed**: a public listing in Overture Maps, usually within tens of metres. ${n(ruled, 'listed')}.
- **Approximate**: a survey point whose two readings disagree, a published address, or an earlier estimate. ${n(ruled, 'approximate')}.
- **Village only**: the marker shows the village or compound. ${n(ruled, 'village')}. No building is drawn as the school, except for the few whose note says that a plot was chosen for it.
- **Not known**: name kept and searchable in the game, no marker. ${n(ruled, 'unknown')}.

## Cross-checks

- The official list has 77 government primary schools. The LGED map also shows 77 primary school symbols. We take the list as complete for government schools; private kindergartens and other non-government primary schools have no open official list and are not counted.
- The national school database (IPEMIS) did not answer during this work, so primary schools have no EMIS code here.
- EIINs: ${off.filter((r) => r.eiinSource === BOARD).length} confirmed by the Cumilla Board SSC 2027 centre list, ${off.filter((r) => r.eiinSource === BLOG).length} from a 2013 blog only.
- ${BAKOI_NOTE} Which of the ${primary.filter((r) => r.union === U.bakoi.name).length} Bakoi primary schools moved is not settled here.
- Left out as belonging to a neighbour: ${NEIGHBOURS.map((r) => r.en).join(', ')}. They stay on the map as places, with a note.
- Shown but not on the official list: ${extra.map((r) => r.englishName).join(', ')}.

## Missing visual references

Openly licensed photographs were found for ${photos.length ? `${[...seen].length} subjects (${photos.length} pictures)` : 'none'}. **No openly licensed photograph of any of the ${off.length} schools, colleges or madrasahs was found.** Their buildings in the game stand on real footprints where one is mapped, but colour, height, windows, gate and yard are modelled on the usual style of such schools and are not a likeness. The same is true of every government building except the Upazila Parishad gate.

## Position not known

${[...off, ...govt].filter((r) => r.locationStatus === 'unknown').map((r) => `- ${r.englishName} (${r.officialBengaliName}), ${r.union}. ${r._.i.note ?? 'No open source gives its position.'}`).join('\n')}

## Village only

${[...off, ...govt].filter((r) => r.locationStatus === 'village').map((r) => `- ${r.englishName}: ${r.locationSource}${r._.i.note ? ` ${r._.i.note}` : ''}`).join('\n')}
`);
console.log(`${rows.length} new places, ${lost.length} without a position`); console.table(Object.fromEntries(Object.entries({ primary, high, college, madrasa, govt, marks }).map(([k, l]) => [k, { total: l.length, exact: n(l, 'exact'), listed: n(l, 'listed'), approximate: n(l, 'approximate'), village: n(l, 'village'), unknown: n(l, 'unknown') }])));

// --- Position check ---------------------------------------------------------------------------
const recs = new Map([...all, ...marks].map((r) => [r.id, r])), good = places.filter((p) => check[p.id]), bad = places.filter((p) => !check[p.id]), both = good.filter((p) => /survey/.test(check[p.id]) && /OpenStreetMap|listing/.test(check[p.id]));
const why = (p) => recs.get(p.id)?.locationSource ?? (p.ov ? `Overture Maps place ${p.ov}` : p.wd ? `Wikidata ${p.wd}` : p.note);
const cellOf = (s) => String(s ?? '').replaceAll('|', '/');
fs.writeFileSync(new URL('LAKSAM_POSITION_CHECK.md', root), `# Laksam Rider: position check

Written by \`node tools/institutions/build.mjs\`. ${places.length} places on the map: **${good.length} verified, ${bad.length} not verified**. ${lost.length} more are known by name only and have no marker.

**Google Maps was not used.** Its terms (27 January 2026) bar copying its content and making a new product based on it, so no position here was taken from it or corrected to it. The references are open ones:

- **OpenStreetMap**, read again on ${OSM.read}. Every marker of this kind was compared with the live object.
- **GPS survey of schools by the Local Government Engineering Department (LGED)**, May 2006, from the UN's data exchange (data.humdata.org, "Bangladesh - Education facilities by LGED"). The licence there is "HDX legacy terms of use"; that page would not open for us, so have it read before any commercial use. Only names and coordinates are used.
- **Wikidata** (CC0), where its point and a separate listing lie within 65 m of each other. Wikidata does not say where its points come from, so this is weaker than the two above. For the stations the mapped track is a third check.
- **Camera positions** in several photographs of the place itself.
- **Overture Maps listings** alone do not count as proof. Tested on 26 December 2026 against places verified here, some were within 10 m and others more than 1 km off.

The survey file gives two positions for each school. The GPS reading agrees with schools on OpenStreetMap; the other is shifted by about 210 m and is not used. ${both.length} places have both the survey and another source, and there the two are ${Math.min(...both.map((p) => +(check[p.id].match(/(\d+) m/)?.[1] ?? 0)))} to ${Math.max(...both.map((p) => +(check[p.id].match(/(\d+) m/)?.[1] ?? 0)))} m apart.

## Not verified

| Place | Union | Where the marker comes from | Could be off by |
|---|---|---|---|
${bad.map((p) => `| ${cellOf(p.name)} | ${U[p.union ?? 'municipality'].name} | ${cellOf(why(p))} | ${info[p.id]?.acc ? `about ${info[p.id].acc} m` : 'not known'} |`).join('\n')}

## Verified

| Place | Union | Latitude, longitude | Checked against |
|---|---|---|---|
${good.map((p) => { const [la, lo] = toGeo(p.x, p.z); return `| ${cellOf(p.name)} | ${U[p.union ?? 'municipality'].name} | ${la.toFixed(5)}, ${lo.toFixed(5)} | ${check[p.id]} |`; }).join('\n')}

## Doubts found while checking

Left as they are, because no open source settles them.

${Object.entries(DOUBTS).map(([k, t]) => `- **${places.find((p) => p.id === k)?.name ?? k}**: ${t}`).join('\n')}

## No position

${lost.map((l) => `- ${l.name} (${l.bn}), ${U[l.union].name}`).join('\n')}
`);
console.log(`positions: ${good.length} verified, ${bad.length} not verified, ${lost.length} without a marker`);
