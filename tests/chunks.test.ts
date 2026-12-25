// Builds squares of the world in Node, exactly as the background worker does, and checks what comes out.
// Usage: node tests/chunks.test.ts [part] [parts]   (every part covers different squares; run them side by side)
import fs from 'node:fs';
import { Generator, TAGS } from '../src/game/world/gen.ts';
import { CHUNK, outsideBy, PLACES, unionAt, UNIONS, X0, X1, Z0, Z1 } from '../src/game/world/mapData.ts';
import { BUILT, SITES } from '../src/game/world/derived.ts';
import type { AtlasInfo } from '../src/game/world/buildings.ts';

const part = Number(process.argv[2] ?? 0);
const parts = Number(process.argv[3] ?? 1);
globalThis.fetch = (async (u: string) => {
  const f = new URL(`../public/map/${String(u).split('/').pop()}`, import.meta.url);
  return { ok: fs.existsSync(f), arrayBuffer: async () => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } };
}) as unknown as typeof fetch;
let fails = 0;
const check = (name: string, ok: boolean, d: string | number = '') => {
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${d !== '' ? `  (${d})` : ''}`);
};
const uv = new Proxy({}, { get: () => [0, 0, 1, 1] }) as AtlasInfo['uv'];
let t = performance.now();
const G = new Generator({ uv, shopSigns: ['a', 'b'], trade: { a: 'a', b: 'b' } }, 'x/');
const L = G.L;
const base = G.resident();
// A shape with a surface nobody made stops the whole game at the loading screen.
const kit = fs.readFileSync(new URL('../src/game/world/materials.ts', import.meta.url), 'utf8');
const surfaces = new Set([...kit.slice(kit.indexOf('function createMaterials')).matchAll(/^    (\w+): /gm)].map((m) => m[1]));
const unknown = new Set(base.batches.map((b) => b.mat).filter((m) => !surfaces.has(m)));
if (!part) console.log(`network, terrain and landmarks in ${((performance.now() - t) / 1000).toFixed(1)} s; ${base.batches.reduce((a, b) => a + b.f.length, 0)} floats`);

const squares: [number, number][] = [];
for (let i = Math.floor(X0 / CHUNK); i < X1 / CHUNK; i++) for (let j = Math.floor(Z0 / CHUNK); j < Z1 / CHUNK; j++) if (outsideBy((i + 0.5) * CHUNK, (j + 0.5) * CHUNK) < 390) squares.push([i, j]);
const mine = squares.filter((_, n) => n % parts === part);
const times: number[] = [];
const bad: string[] = [];
const built: Record<string, number> = {};
let tris = 0;
let trisFar = 0;
let most = 0;
for (const [i, j] of mine) {
  t = performance.now();
  const p = await G.chunk(i, j, 'near');
  times.push(performance.now() - t);
  let near = 0;
  for (const b of p.batches) {
    if (!surfaces.has(b.mat)) unknown.add(b.mat);
    for (const v of b.f) if (!Number.isFinite(v)) { bad.push(`${i},${j} not a number in ${b.mat}`); break; }
    const n = b.f.length;
    if (b.lvl === 'F' || b.lvl === 'A') trisFar += n;
    if (b.lvl !== 'F') near += n;
  }
  tris += near;
  most = Math.max(most, near);
  // Solid things must keep off the carriageway.
  for (let k = 0; k < p.boxes.length; k += 8) {
    const [x, z, w, d, rot, y0] = p.boxes.subarray(k, k + 8);
    const tag = TAGS[p.boxes[k + 7]];
    if (tag === 'rail' || tag === 'gate' || tag === 'platform' || y0 > 2.5) continue;
    if (w > 5 && d > 5) { const u = unionAt(x, z); if (u) built[u.id] = (built[u.id] ?? 0) + 1; }
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const px = x + (a * w * c) / 2 + (b * d * s) / 2;
      const pz = z - (a * w * s) / 2 + (b * d * c) / 2;
      const r = L.road(px, pz, 12);
      if (r && r.d < r.ref.hw - 0.05 && !L.onBridge(r.ref, r.s, 6)) { bad.push(`${tag} ${w.toFixed(1)}x${d.toFixed(1)} on ${r.ref.type} road at ${px.toFixed(0)},${pz.toFixed(0)}`); break; }
    }
  }
}
times.sort((a, b) => a - b);
const q = (k: number) => times[Math.floor((times.length - 1) * k)].toFixed(0);
check(`${mine.length} of ${squares.length} squares build without broken numbers or anything solid on a road`, !bad.length, bad.length ? `${bad.length}: ${bad.slice(0, 8).join('; ')}` : 'none');
check('every surface used exists', surfaces.size > 20 && !unknown.size, [...unknown].join(', ') || `${surfaces.size} surfaces`);
check('a square builds quickly', Number(q(0.95)) < 900, `median ${q(0.5)} ms, 95% ${q(0.95)} ms, slowest ${q(1)} ms`);
console.log(`floats per square: near ${(tris / mine.length / 1000).toFixed(0)}k (most ${(most / 1000).toFixed(0)}k), far ${(trisFar / mine.length / 1000).toFixed(0)}k`);
if (!part) {
  for (const u of UNIONS) {
    const n = PLACES.filter((p) => (p.union ?? 'municipality') === u.id);
    check(`${u.name}: roads, buildings and places`, u.roadKm > 20 && BUILT[u.id][0] / BUILT[u.id][1] > 0.95 && u.roadKm / u.osmKm > 0.92 && n.length > 2, `${u.roadKm.toFixed(1)} of ${u.osmKm.toFixed(1)} km mapped road, ${BUILT[u.id][0]} of ${BUILT[u.id][1]} footprints, ${n.length} places`);
  }
  check('named buildings stand', SITES.length > 100, SITES.length);
}
process.exit(fails ? 1 : 0);
