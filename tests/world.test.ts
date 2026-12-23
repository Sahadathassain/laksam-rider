// Headless checks of the map: connectivity, bridges, crossings, routes, and agreement with real coordinates.
import assert from 'node:assert/strict';
import { intersectPaths } from '../src/game/core/Path.ts';
import { Layout } from '../src/game/world/Layout.ts';
import { fromGeo, ROUTES, PLACES, SETTLEMENTS, toGeo } from '../src/game/world/mapData.ts';

const t0 = performance.now();
const L = new Layout();
const bad: string[] = [];
const check = (ok: unknown, msg: string) => { if (!ok) bad.push(msg); };
console.log(`layout ${Math.round(performance.now() - t0)} ms; edges ${L.edges.length}, lanes ${L.lanes.length}, connectors ${L.connectors.length}, bridges ${L.bridges.length}, crossings ${L.crossings.length}`);
console.log(`road length ${(L.edges.reduce((a, e) => a + e.path.length, 0) / 1000).toFixed(1)} km`);
const at = (e: any) => `${e.a.id}-${e.b.id} (${e.type})`;

for (const l of L.lanes) {
  if (!l.to.exit) check(l.next.length > 0, `dead-end lane ${at(l.edge)}`);
  check(l.path.length > 15, `short lane ${at(l.edge)} ${l.path.length.toFixed(0)}`);
}
const seen = new Set([Object.values(L.nodes)[0]]);
const q = [...seen];
while (q.length) for (const e of q.pop()!.edges) for (const n of [e.a, e.b]) if (!seen.has(n)) { seen.add(n); q.push(n); }
check(seen.size === Object.keys(L.nodes).length, 'graph is connected');
for (const b of L.bridges) check(b.room > 0, `bridge ${at(b.edge)} over ${b.water.id} has no room (${b.room.toFixed(0)}) @${b.x.toFixed()},${b.z.toFixed()}`);
for (const c of L.crossings) {
  const w = `crossing ${at(c.edge)} @${c.x.toFixed()},${c.z.toFixed()}`;
  check(c.sin > 0.3, `${w} too oblique ${c.sin.toFixed(2)}`);
  check(c.edge.path.at(c.s).y < 0.05, `${w} not at grade`);
  const lo = c.s - c.edge.a.R - c.clear, hi = c.edge.path.length - c.edge.b.R - c.clear - c.s;
  check(Math.min(lo, hi) > 0, `${w} overlaps junction by ${(-Math.min(lo, hi)).toFixed(1)} clear ${c.clear.toFixed(1)}`);
}
for (let i = 0; i < L.edges.length; i++) for (let j = i + 1; j < L.edges.length; j++) {
  const a = L.edges[i], b = L.edges[j];
  for (const c of intersectPaths(a.path, b.path)) check([a.a, a.b].some((n) => Math.hypot(n.x - c.x, n.z - c.z) < 15), `roads ${at(a)} x ${at(b)} @${c.x.toFixed()},${c.z.toFixed()}`);
}
for (const [k, r] of Object.entries(ROUTES)) {
  const p = L.chain(r);
  let sharp = 0;
  for (let s = 8; s < p.length - 8; s += 2) sharp = Math.max(sharp, Math.abs(Math.atan2(Math.sin(p.at(s + 6).heading - p.at(s - 6).heading), Math.cos(p.at(s + 6).heading - p.at(s - 6).heading))));
  if (sharp > 2.4) bad.push(`route ${k} doubles back on itself`);
  console.log(`route ${k}: ${(p.length / 1000).toFixed(2)} km`);
}
for (const p of PLACES) check(L.road(p.x, p.z, p.r), `place ${p.id} is not reachable by road`);
for (const s of SETTLEMENTS) check(L.road(s.x, s.z, s.r), `zone ${s.id} has no road`);
const r = L.route(330, -1450, -640, 1290);
check(r.length > 20, 'route found');
for (let i = 1; i < r.length; i++) check(Math.hypot(r[i].x - r[i - 1].x, r[i].z - r[i - 1].z) < 15, 'route is continuous');
check(L.trainRoutes.length >= 3, 'train routes for all three lines');
for (const tr of L.trainRoutes) for (let i = 1; i < tr.path.count; i++) check(tr.path.tx[i] * tr.path.tx[i - 1] + tr.path.tz[i] * tr.path.tz[i - 1] > 0.97, `kink in ${tr.id} at ${tr.path.px[i].toFixed()},${tr.path.pz[i].toFixed()}`);
// Independent reference: Wikipedia gives Nawab Faizunnesa Government College as 23°13'45"N 91°06'47"E.
const [cx, cz] = fromGeo(23 + 13 / 60 + 45 / 3600, 91 + 6 / 60 + 47 / 3600);
const col = PLACES.find((p) => p.id === 'college')!;
console.log(`college is ${Math.hypot(cx - col.x, cz - col.z).toFixed(0)} m from its Wikipedia coordinate`);
check(Math.hypot(cx - col.x, cz - col.z) < 150, 'college agrees with an independent coordinate');
const g = toGeo(...fromGeo(23.25, 91.12));
check(Math.abs(g[0] - 23.25) < 1e-9 && Math.abs(g[1] - 91.12) < 1e-9, 'coordinate conversion round-trips');
console.log(bad.join('\n'));
assert.equal(bad.length, 0, `${bad.length} map problems`);
console.log('OK');
