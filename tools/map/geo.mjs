// Shared by the map tools: projection, polyline helpers, the coverage area and a segment grid for fast "what is near" questions.
import fs from 'node:fs';
import zlib from 'node:zlib';
export const LAT0 = 23.241503, LON0 = 91.120112, KX = 102290, KZ = 110718;
export const toXZ = (lon, lat) => [(lon - LON0) * KX, (LAT0 - lat) * KZ];
const raw = new URL('./raw/', import.meta.url);
export const readOsm = () => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('osm.json.gz', raw))));

export const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const len = (p) => { let s = 0; for (let i = 1; i < p.length; i++) s += D(p[i], p[i - 1]); return s; };
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export function dp(p, eps) {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p.at(-1)], L = D(a, b) || 1e-9; let m = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = D(a, b) < 1e-6 ? D(p[i], a) : Math.abs((b[0] - a[0]) * (p[i][1] - a[1]) - (b[1] - a[1]) * (p[i][0] - a[0])) / L; if (d > m) { m = d; k = i; } }
  return m > eps ? [...dp(p.slice(0, k + 1), eps).slice(0, -1), ...dp(p.slice(k), eps)] : [a, b];
}
export const segDist = (q, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); const c = [a[0] + dx * t, a[1] + dz * t]; return { d: D(q, c), c, t, dir: [dx, dz] }; };
export const inRing = (p, r) => { let c = false; for (let i = 0, k = r.length - 1; i < r.length; k = i++) if ((r[i][1] > p[1]) !== (r[k][1] > p[1]) && p[0] < ((r[k][0] - r[i][0]) * (p[1] - r[i][1])) / (r[k][1] - r[i][1]) + r[i][0]) c = !c; return c; };

/** Official name, Bangla name, and the outline we have for it. */
export const UNIONS = [
  { id: 'municipality', src: 'Laksam Paurashava', name: 'Laksam Municipality', bn: 'লাকসাম পৌরসভা' },
  { id: 'bakoi', src: 'Bakai', name: 'Bakoi', bn: 'বাকই' },
  { id: 'mudaffarganj', src: 'Mudafarganj', name: 'Mudaffarganj North and South', bn: 'মুদাফফরগঞ্জ উত্তর ও দক্ষিণ' },
  { id: 'kandirpar', src: 'Kandirpar', name: 'Kandirpar', bn: 'কান্দিরপাড়' },
  { id: 'gobindapur', src: 'Gobindapur', name: 'Gobindapur', bn: 'গোবিন্দপুর' },
  { id: 'uttarda', src: 'Uttardah', name: 'Uttarda', bn: 'উত্তরদা' },
  { id: 'azgara', src: 'Ajgara', name: 'Azgara', bn: 'আজগরা' },
  { id: 'east', src: 'Laksam', name: 'Laksam East', bn: 'লাকসাম পূর্ব' },
];
const rings = JSON.parse(fs.readFileSync(new URL('unions.json', raw)));
for (const u of UNIONS) u.ring = rings[u.src].map(([lon, lat]) => toXZ(lon, lat));
export const unionAt = (p) => UNIONS.find((u) => inRing(p, u.ring));

/** Metres outside the upazila (0 inside), from a 60 m raster with interpolation. The town square of the first map always counts as inside. */
const X0 = -11400, X1 = 8400, Z0 = -11600, Z1 = 10200, S = 60;
const nx = Math.ceil((X1 - X0) / S) + 1, nz = Math.ceil((Z1 - Z0) / S) + 1;
const grid = new Float32Array(nx * nz);
for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
  const p = [X0 + i * S, Z0 + j * S];
  const box = Math.hypot(Math.max(0, Math.abs(p[0]) - 1200), Math.max(0, Math.abs(p[1]) - 1900));
  let d = box;
  if (d > 0) for (const u of UNIONS) { if (inRing(p, u.ring)) { d = 0; break; } for (let k = 1; k < u.ring.length; k++) d = Math.min(d, segDist(p, u.ring[k - 1], u.ring[k]).d); }
  grid[j * nx + i] = d;
}
export function outside(p) {
  const fx = (p[0] - X0) / S, fz = (p[1] - Z0) / S;
  if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= nz - 1) return 5000;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  return (grid[j * nx + i] * (1 - u) + grid[j * nx + i + 1] * u) * (1 - v) + (grid[(j + 1) * nx + i] * (1 - u) + grid[(j + 1) * nx + i + 1] * u) * v;
}

/** Line segments in square cells. */
export class SegGrid {
  constructor(cell = 60) { this.cell = cell; this.map = new Map(); }
  add(line, ref) {
    const { cell } = this;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], s = { a, b, ref };
      for (let x = Math.floor(Math.min(a[0], b[0]) / cell); x <= Math.floor(Math.max(a[0], b[0]) / cell); x++) for (let z = Math.floor(Math.min(a[1], b[1]) / cell); z <= Math.floor(Math.max(a[1], b[1]) / cell); z++) {
        const k = x * 100003 + z; const l = this.map.get(k); if (l) l.push(s); else this.map.set(k, [s]);
      }
    }
    return this;
  }
  near(q, R = 60, skip = null) {
    const { cell } = this; let best = { d: 1e9 };
    for (let x = Math.floor((q[0] - R) / cell); x <= Math.floor((q[0] + R) / cell); x++) for (let z = Math.floor((q[1] - R) / cell); z <= Math.floor((q[1] + R) / cell); z++) for (const s of this.map.get(x * 100003 + z) ?? []) {
      if (skip && skip(s.ref)) continue; const h = segDist(q, s.a, s.b); if (h.d < best.d) { best = h; best.ref = s.ref; }
    }
    return best;
  }
  /** Everything whose cells the line passes. */
  refs(line) {
    const { cell } = this, out = new Set();
    for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i]; for (let x = Math.floor(Math.min(a[0], b[0]) / cell); x <= Math.floor(Math.max(a[0], b[0]) / cell); x++) for (let z = Math.floor(Math.min(a[1], b[1]) / cell); z <= Math.floor(Math.max(a[1], b[1]) / cell); z++) for (const s of this.map.get(x * 100003 + z) ?? []) out.add(s.ref); }
    return out;
  }
}
/** Smallest rectangle around a footprint: [x, z, width, depth, rotation]. */
export function obb(p) {
  let best = null;
  for (let i = 1; i < p.length; i++) {
    const a = Math.atan2(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), s = Math.sin(a), k = Math.cos(a);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const q of p) { const u = q[0] * s + q[1] * k, v = q[0] * k - q[1] * s; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0);
    if (!best || A < best.A) best = { A, d: u1 - u0, w: v1 - v0, rot: a, x: ((u0 + u1) / 2) * s + ((v0 + v1) / 2) * k, z: ((u0 + u1) / 2) * k - ((v0 + v1) / 2) * s };
  }
  return [best.x, best.z, best.w, best.d, best.rot].map((v, i) => +v.toFixed(i === 4 ? 3 : 1));
}
