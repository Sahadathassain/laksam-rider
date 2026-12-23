// Turns the raw OpenStreetMap extract into src/game/world/osmData.ts.
// Scale is 1:1. Positions only move where the game needs room (see "shift" in the report it prints).
import fs from 'node:fs';
const raw = new URL('./raw/', import.meta.url);
const N = new Map(), W = new Map(), REL = new Map();
for (const t of ['sw', 'se', 'nw', 'ne']) for (const e of JSON.parse(fs.readFileSync(new URL(`${t}.json`, raw))).elements) (e.type === 'node' ? N : e.type === 'way' ? W : REL).set(e.id, e);
export const LAT0 = 23.241503, LON0 = 91.120112, KX = 102290, KZ = 110718, HX = 1200, HZ = 2000;
const xy = (i) => { const n = N.get(i); return n && [(n.lon - LON0) * KX, (LAT0 - n.lat) * KZ]; };
const pts = (w) => w.nodes.map(xy).filter(Boolean);
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const len = (p) => p.reduce((s, q, i) => (i ? s + D(q, p[i - 1]) : 0), 0);
const inside = (p, m = 0) => Math.abs(p[0]) < HX + m && Math.abs(p[1]) < HZ + m;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function resample(p, step) {
  const L = len(p), n = Math.max(1, Math.round(L / step)), out = [p[0]];
  let i = 1, acc = 0;
  for (let k = 1; k < n; k++) {
    const s = (L * k) / n;
    while (i < p.length - 1 && acc + D(p[i - 1], p[i]) < s) acc += D(p[i - 1], p[i++]);
    out.push(mix(p[i - 1], p[i], (s - acc) / (D(p[i - 1], p[i]) || 1)));
  }
  return [...out, p.at(-1)];
}
/** Longest-run clip to the box; returns pieces with flags telling which ends were cut. */
function clip(p, m) {
  const out = []; let cur = null;
  const cut = (a, b) => { let lo = 0, hi = 1; for (let k = 0; k < 24; k++) { const t = (lo + hi) / 2; inside(mix(a, b, t), m) ? (lo = t) : (hi = t); } return mix(a, b, lo); };
  p.forEach((q, i) => {
    if (inside(q, m)) { if (!cur) { cur = { p: [], cut0: i > 0, cut1: false }; if (i) cur.p.push(cut(q, p[i - 1])); } cur.p.push(q); }
    else if (cur) { cur.p.push(cut(p[i - 1], q)); cur.cut1 = true; out.push(cur); cur = null; }
  });
  if (cur) out.push(cur);
  return out;
}
function dp(p, eps) {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p.at(-1)], L = D(a, b) || 1e-9; let m = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = D(a, b) < 1e-6 ? D(p[i], a) : Math.abs((b[0] - a[0]) * (p[i][1] - a[1]) - (b[1] - a[1]) * (p[i][0] - a[0])) / L; if (d > m) { m = d; k = i; } }
  return m > eps ? [...dp(p.slice(0, k + 1), eps).slice(0, -1), ...dp(p.slice(k), eps)] : [a, b];
}
const segDist = (q, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); const c = [a[0] + dx * t, a[1] + dz * t]; return { d: D(q, c), c, t, dir: [dx, dz] }; };
const near = (q, lines) => { let best = { d: 1e9 }; for (const l of lines) for (let i = 1; i < l.length; i++) { if (Math.abs(l[i][0] - q[0]) > 150 && Math.abs(l[i - 1][0] - q[0]) > 150) continue; const s = segDist(q, l[i - 1], l[i]); if (s.d < best.d) best = s; } return best; };
const hits = (p, l) => { const out = []; let s = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], L = D(a, b); for (let j = 1; j < l.length; j++) { const c = l[j - 1], d = l[j]; const rx = b[0] - a[0], rz = b[1] - a[1], qx = d[0] - c[0], qz = d[1] - c[1], den = rx * qz - rz * qx; if (Math.abs(den) < 1e-9) continue; const t = ((c[0] - a[0]) * qz - (c[1] - a[1]) * qx) / den, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den; if (t >= 0 && t < 1 && u >= 0 && u < 1) out.push({ s: s + t * L, at: mix(a, b, t), sin: Math.abs(den) / (Math.hypot(rx, rz) * Math.hypot(qx, qz)) }); } s += L; } return out; };

// --- Railway -------------------------------------------------------------------
const railWays = [...W.values()].filter((w) => w.tags?.railway === 'rail' && pts(w).some((p) => inside(p, 200)));
const radj = new Map();
for (const w of railWays) for (let i = 1; i < w.nodes.length; i++) for (const [a, b] of [[w.nodes[i - 1], w.nodes[i]], [w.nodes[i], w.nodes[i - 1]]]) { if (!xy(a) || !xy(b)) continue; if (!radj.has(a)) radj.set(a, []); radj.get(a).push(b); }
/** Shortest path a train could really take: no sharp reversals at the points. */
function railPath(from, to) {
  const key = (a, b) => `${a}|${b}`, dist = new Map(), prev = new Map(), q = [[0, from, 0]]; dist.set(key(from, 0), 0);
  while (q.length) {
    let k = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[k][0]) k = i;
    const [d, u, p] = q.splice(k, 1)[0];
    if (d > dist.get(key(u, p))) continue;
    if (u === to) { const out = [u]; let s = key(u, p); while (prev.has(s)) { s = prev.get(s); out.unshift(+s.split('|')[0]); } return out.map(xy); }
    for (const v of radj.get(u) ?? []) {
      if (v === p) continue;
      if (p) { const A = xy(p), B = xy(u), C = xy(v); const c = ((B[0] - A[0]) * (C[0] - B[0]) + (B[1] - A[1]) * (C[1] - B[1])) / (D(A, B) * D(B, C) || 1); if (c < 0.7) continue; }
      const nd = d + D(xy(u), xy(v)); if (nd < (dist.get(key(v, u)) ?? 1e12)) { dist.set(key(v, u), nd); prev.set(key(v, u), key(u, p)); q.push([nd, v, u]); }
    }
  }
  return null;
}
const endOf = (id, far) => { const w = W.get(id); const ns = w.nodes.filter((n) => xy(n)); return [ns[0], ns.at(-1)].sort((a, b) => far(xy(b)) - far(xy(a)))[0]; };
const north1 = endOf(659653174, (p) => -p[1]), north2 = endOf(808153380, (p) => -p[1]);
const ends = { main1: [north1, endOf(1204821134, (p) => p[1])], main2: [north2, endOf(1205403437, (p) => p[1])], chandpur: [north1, endOf(355217663, (p) => -p[0])], chandpur2: [north2, endOf(355217663, (p) => -p[0])], noakhali: [north2, endOf(1204821128, (p) => p[1])], noakhali2: [north1, endOf(1204821128, (p) => p[1])] };
const M = 190;
const routes = {};
for (const [k, [a, b]] of Object.entries(ends)) { const p = railPath(a, b); console.log('rail route', k, p ? `${Math.round(len(p))} m` : 'none'); if (p) routes[k] = clip(p, M).sort((u, v) => len(v.p) - len(u.p))[0].p; }
if (!routes.chandpur) routes.chandpur = routes.chandpur2; delete routes.chandpur2;
if (!routes.noakhali) routes.noakhali = routes.noakhali2; delete routes.noakhali2;
const rails = [];
for (const w of railWays) for (const c of clip(pts(w), M)) if (len(c.p) > 12) rails.push({ id: w.id, main: /main|branch/.test(w.tags.usage ?? ''), p: c.p });

// --- Water -----------------------------------------------------------------------
const wayPts = (id) => pts(W.get(id));
const river = [...wayPts(549481189), ...wayPts(937450661).slice(1), ...wayPts(937450660).slice(1)];
const canalIds = [...W.values()].filter((w) => ['canal', 'ditch'].includes(w.tags?.waterway) && w.tags.tunnel !== 'culvert' && pts(w).some((p) => inside(p, 60)) && len(pts(w)) > 150);
let waters = [{ id: 'dakatia', hw: 17, bank: 9, p: river }, ...canalIds.map((w) => ({ id: `canal${w.id}`, hw: 5, bank: 5, p: pts(w) }))]
  .flatMap((w) => clip(w.p, M).map((c, i) => ({ ...w, id: i && w.id !== 'dakatia' ? `${w.id}_${i}` : w.id, p: c.p }))).filter((w) => len(w.p) > 60);
const ponds = [];
for (const w of W.values()) {
  if (w.tags?.natural !== 'water' || w.nodes[0] !== w.nodes.at(-1)) continue;
  const p = pts(w); const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]);
  if (!inside(c, 40)) continue;
  let area = 0; for (let i = 1; i < p.length; i++) area += (p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1]) / 2; area = Math.abs(area);
  if (hits(p, river).length || /river/.test(w.tags.water ?? '') || area < 120) continue;
  ponds.push({ osm: w.id, name: w.tags['name:en'] ?? w.tags.name ?? '', p: dp(p, 1.2).slice(0, -1) });
}

// --- Roads -------------------------------------------------------------------------
const RANK = { primary: 5, secondary: 4, tertiary: 3, unclassified: 2, residential: 1, living_street: 0 };
const HW = [2.3, 3.2, 3.2, 4.2, 4.2, 5.5];
const roadWays = [...W.values()].filter((w) => w.tags?.highway in RANK && pts(w).some((p) => inside(p, 60)));
const use = new Map();
for (const w of roadWays) w.nodes.forEach((n, i) => use.set(n, (use.get(n) ?? 0) + (i && i < w.nodes.length - 1 ? 1 : 1)));
let G = new Map(); let E = []; let seq = 0;
const node = (id, p, exit = false) => { if (!G.has(id)) G.set(id, { id, p: [...p], o: [...p], exit }); return G.get(id); };
for (const w of roadWays) {
  let run = [];
  const flush = (ns) => {
    if (ns.length < 2) return;
    for (const c of clip(ns.map(xy), 60)) {
      if (c.p.length < 2) continue;
      const a = c.cut0 ? node(`x${seq++}`, c.p[0], true) : node(`${ns[0]}`, c.p[0]);
      const b = c.cut1 ? node(`x${seq++}`, c.p.at(-1), true) : node(`${ns.at(-1)}`, c.p.at(-1));
      E.push({ a, b, r: RANK[w.tags.highway], p: c.p.map((q) => [...q]), name: w.tags['name:en'] ?? w.tags.name ?? '', osm: [w.id] });
    }
  };
  for (const n of w.nodes) { if (!xy(n)) continue; run.push(n); if (run.length > 1 && use.get(n) > 1) { flush(run); run = [n]; } }
  flush(run);
}
const adj = (n) => E.filter((e) => e.a === n || e.b === n);
const orient = (e, n) => (e.a === n ? e.p : [...e.p].reverse());
function joinDeg2() {
  for (let again = true; again;) {
    again = false;
    for (const n of [...G.values()]) {
      const k = adj(n); if (!k.length) { G.delete(n.id); continue; }
      if (n.exit || k.length !== 2 || k[0] === k[1]) continue;
      const [u, v] = k; if (HW[u.r] !== HW[v.r]) { if (Math.min(len(u.p), len(v.p)) > 70) continue; }
      const A = u.a === n ? u.b : u.a, B = v.a === n ? v.b : v.a; if (A === B) continue;
      const long = len(u.p) > len(v.p) ? u : v;
      E = E.filter((e) => e !== u && e !== v);
      E.push({ a: A, b: B, r: long.r, name: long.name || u.name || v.name, osm: [...u.osm, ...v.osm], p: [...orient(u, n).reverse(), ...orient(v, n).slice(1)] });
      G.delete(n.id); again = true;
    }
  }
}
function prune(min) {
  for (let again = true; again;) { again = false; for (const e of [...E]) { const dead = [e.a, e.b].some((n) => !n.exit && adj(n).length === 1); if ((dead && len(e.p) < min) || (e.a === e.b && len(e.p) < 160)) { E = E.filter((k) => k !== e); again = true; } } joinDeg2(); }
}
function component() { let best = new Set(); for (const s of G.values()) { if (best.has(s)) continue; const seen = new Set([s]), q = [s]; while (q.length) for (const e of adj(q.pop())) for (const n of [e.a, e.b]) if (!seen.has(n)) { seen.add(n); q.push(n); } if (seen.size > best.size) best = seen; } E = E.filter((e) => best.has(e.a)); for (const [k, n] of G) if (!best.has(n)) G.delete(k); }
const before = E.reduce((s, e) => s + len(e.p), 0);
joinDeg2(); prune(110); component();

/** Move a node, dragging the first 70 m of each road with it. */
function moveNode(n, to) {
  const d = [to[0] - n.p[0], to[1] - n.p[1]];
  for (const e of adj(n)) for (const end of [0, 1]) {
    if ((end ? e.b : e.a) !== n) continue;
    if (end) e.p.reverse();
    const L = len(e.p), R = Math.min(70, L * 0.6); let s = 0; const q = e.p.map((p) => [...p]);
    q.forEach((p, i) => { if (i) s += D(q[i], q[i - 1]); const k = Math.max(0, 1 - s / R); e.p[i] = [p[0] + d[0] * k, p[1] + d[1] * k]; });
    if (end) e.p.reverse();
  }
  n.p = [...to];
}
const at = (p, s) => { for (let i = 1; i < p.length; i++) { const L = D(p[i], p[i - 1]); if (s <= L || i === p.length - 1) return mix(p[i - 1], p[i], Math.min(1, s / (L || 1))); s -= L; } return p[0]; };
const armDir = (e, n) => { const q = at(orient(e, n), 12); return Math.atan2(q[0] - n.p[0], q[1] - n.p[1]); };
function radius(n) {
  const arms = adj(n).map((e) => ({ e, a: armDir(e, n) })).sort((u, v) => u.a - v.a); let R = 5;
  arms.forEach((u, i) => { const v = arms[(i + 1) % arms.length]; if (u === v) return; let th = v.a - u.a; if (th <= 0) th += 6.28319; if (th < 2.7) R = Math.max(R, (Math.max(HW[u.e.r], HW[v.e.r]) + 1) / Math.tan(th / 2) + 3.5); });
  return Math.min(24, R);
}
function collapse(extra) {
  let c = 0;
  for (let again = true; again;) {
    again = false;
    const s = [...E].sort((a, b) => len(a.p) - len(b.p));
    for (const e of s) {
      if (e.a === e.b || e.a.exit || e.b.exit) continue;
      const L = len(e.p); if (L > 90 || L > radius(e.a) + radius(e.b) + extra) continue;
      const rk = (n) => Math.max(...adj(n).filter((k) => k !== e).map((k) => k.r), -1);
      const [keep, gone] = rk(e.a) >= rk(e.b) ? [e.a, e.b] : [e.b, e.a];
      const to = rk(keep) > rk(gone) ? keep.p : mix(keep.p, gone.p, 0.5);
      E = E.filter((k) => k !== e); moveNode(gone, to); moveNode(keep, to);
      for (const k of adj(gone)) { if (k.a === gone) k.a = keep; if (k.b === gone) k.b = keep; }
      G.delete(gone.id);
      E = E.filter((k) => !(k.a === k.b && len(k.p) < 160));
      for (const k of [...E]) for (const j of E) if (k !== j && E.includes(k) && ((k.a === j.a && k.b === j.b) || (k.a === j.b && k.b === j.a)) && k.r <= j.r && len(k.p) < 260 && Math.max(...resample(k.p, 12).map((q) => near(q, [j.p]).d)) < 26) E = E.filter((x) => x !== k);
      c++; again = true; break;
    }
  }
  joinDeg2(); return c;
}
/** Open up arms that leave a junction at a very sharp angle. */
function spread(minDeg = 48) {
  const min = (minDeg * Math.PI) / 180;
  for (const n of G.values()) for (let it = 0; it < 12; it++) {
    const arms = adj(n).map((e) => ({ e, a: armDir(e, n) })).sort((u, v) => u.a - v.a); if (arms.length < 2) break; let bad = null;
    arms.forEach((u, i) => { const v = arms[(i + 1) % arms.length]; let th = v.a - u.a; if (th <= 0) th += 6.28319; if (u !== v && th < min - 0.02 && (!bad || th < bad.th)) bad = { u, v, th }; });
    if (!bad) break;
    const lowV = bad.v.e.r <= bad.u.e.r, k = lowV ? bad.v : bad.u, a = k.a + (lowV ? 1 : -1) * (min - bad.th);
    const q = orient(k.e, n), L = len(q); const cut = Math.min(46, L * 0.5); const keep = resample(q, 5).filter((_, i, l) => (L * i) / (l.length - 1) >= cut);
    const r = Math.min(15, cut * 0.4), p = [[...n.p], [n.p[0] + Math.sin(a) * r, n.p[1] + Math.cos(a) * r], [n.p[0] + Math.sin(a) * r * 1.7, n.p[1] + Math.cos(a) * r * 1.7], ...keep];
    k.e.p = k.e.a === n ? p : p.reverse();
  }
}
/** Push roads (and junctions) that hug a railway line or river out to a workable distance. */
const railLines = rails.map((r) => r.p);
function clearOf(lines, gap) {
  for (const n of G.values()) { if (n.exit) continue; const h = near(n.p, lines); const need = gap + Math.max(...adj(n).map((e) => HW[e.r])) + 13; if (h.d < need) { const v = h.d > 0.5 ? [(n.p[0] - h.c[0]) / h.d, (n.p[1] - h.c[1]) / h.d] : [-h.dir[1] / Math.hypot(...h.dir), h.dir[0] / Math.hypot(...h.dir)]; moveNode(n, [n.p[0] + v[0] * (need - h.d), n.p[1] + v[1] * (need - h.d)]); } }
  for (const e of E) {
    const p = resample(e.p, 6), need = gap + HW[e.r] + 1;
    const push = p.map((q, i) => { const h = near(q, lines); if (h.d > need || !i || i === p.length - 1) return [0, 0]; const t = [p[Math.min(p.length - 1, i + 1)][0] - p[i - 1][0], p[Math.min(p.length - 1, i + 1)][1] - p[i - 1][1]]; const sin = Math.abs(t[0] * h.dir[1] - t[1] * h.dir[0]) / (Math.hypot(...t) * Math.hypot(...h.dir) || 1); if (sin > 0.5) return [0, 0]; const k = (need - h.d) / (h.d || 1); return [(q[0] - h.c[0]) * k, (q[1] - h.c[1]) * k]; });
    if (!push.some((v) => v[0] || v[1])) continue;
    e.p = p.map((q, i) => { if (!i || i === p.length - 1) return q; let m = [0, 0], w = 0; for (let k = -4; k <= 4; k++) { const v = push[i + k]; if (!v) continue; const g = Math.exp(-k * k / 8); m[0] += v[0] * g; m[1] += v[1] * g; w += g; } const s = Math.max(1, Math.hypot(...push[i]) / (Math.hypot(m[0] / w, m[1] / w) || 1)); const kk = Math.min(s, 1.6); return [q[0] + (m[0] / w) * kk, q[1] + (m[1] / w) * kk]; });
  }
}
/** Two roads may only meet at a junction; the lesser of a tangled pair is left out. */
function untangle() {
  const drop = new Set();
  for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
    const a = E[i], b = E[j]; if (drop.has(a) || drop.has(b)) continue;
    const ends = [a.a, a.b].filter((n) => n === b.a || n === b.b).map((n) => n.p);
    const lo = a.r < b.r || (a.r === b.r && len(a.p) < len(b.p)) ? a : b;
    if (hits(a.p, b.p).some((h) => !ends.some((q) => D(q, h.at) < 13))) { drop.add(lo); continue; }
    const hi = lo === a ? b : a; let run = 0;
    for (const q of resample(lo.p, 6)) { if (ends.some((k) => D(k, q) < 48)) continue; if (near(q, [hi.p]).d < HW[a.r] + HW[b.r] + 1.5) run += 6; }
    if (run > 11) drop.add(lo);
  }
  E = E.filter((e) => !drop.has(e)); if (drop.size) console.log('left out as overlapping:', [...drop].map((e) => `${e.name || 'r' + e.r}/${Math.round(len(e.p))}m`).join(', '));
  return drop.size;
}
for (let it = 0; it < 4; it++) { collapse(20); clearOf(railLines, 3.6); clearOf([river], 21); spread(); collapse(20); untangle(); prune(80); component(); }
for (let k = 0; k < 4 && (collapse(18) || untangle()); k++) { prune(80); component(); spread(); }

/** Bridges and level crossings need a straight run-up: shift a junction that sits too close. */
function runUp() {
  let c = 0;
  for (let it = 0; it < 6; it++) for (const e of [...E]) for (const [lines, half] of [[railLines, 6.6], ...waters.map((w) => [[w.p], w.hw + w.bank])]) for (const l of lines) for (const h of hits(e.p, l)) {
    const L = len(e.p), hw = half / Math.max(0.5, h.sin);
    for (const [n, s] of [[e.a, h.s], [e.b, L - h.s]]) {
      const lack = radius(n) + hw + 4 - s; if (lack <= 0 || n.exit) continue;
      const d = D(n.p, h.at) || 1; moveNode(n, [n.p[0] + ((n.p[0] - h.at[0]) / d) * (lack + 1), n.p[1] + ((n.p[1] - h.at[1]) / d) * (lack + 1)]); c++;
    }
  }
  return c;
}
for (let k = 0; k < 4 && runUp(); k++) { collapse(18); spread(); untangle(); prune(80); component(); }

// Traffic uses roads that lead somewhere; cul-de-sacs become quiet lanes only the player enters.
const quiet = new Set();
for (let again = true; again;) { again = false; for (const n of G.values()) { const k = adj(n).filter((e) => !quiet.has(e)); if (!n.exit && k.length === 1) { quiet.add(k[0]); again = true; } } }
for (const e of E) if (e.r === 0) quiet.add(e);
for (let again = true; again;) { again = false; for (const n of G.values()) { const k = adj(n).filter((e) => !quiet.has(e)); if (!n.exit && k.length === 1) { quiet.add(k[0]); again = true; } } }

/** Rounded corners: OSM draws a bend as one vertex. */
function round(p) {
  const out = [p[0]];
  for (let i = 1; i < p.length - 1; i++) { const a = p[i - 1], b = p[i], c = p[i + 1]; const la = D(a, b), lc = D(b, c); const turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))); if (turn < 0.35) { out.push(b); continue; } const r = Math.min(16, la * 0.45, lc * 0.45); const u = mix(b, a, r / la), v = mix(b, c, r / lc); out.push(u, mix(mix(u, b, 0.5), mix(b, v, 0.5), 0.5), v); }
  return [...out, p.at(-1)];
}
// Canals that run along a road are nudged aside so both fit.
for (const w of waters) if (w.id !== 'dakatia') {
  let p = resample(w.p, 12);
  for (let it = 0; it < 6; it++) p = p.map((q, i) => { let v = [0, 0]; for (const e of E) { const h = near(q, [e.p]); const need = HW[e.r] + w.hw + w.bank + 1; if (h.d >= need) continue; const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1]]; const sin = Math.abs(t[0] * h.dir[1] - t[1] * h.dir[0]) / (Math.hypot(...t) * Math.hypot(...h.dir) || 1); if (sin > 0.5) continue; const k = (need - h.d) / (h.d || 1); v = [v[0] + (q[0] - h.c[0]) * k, v[1] + (q[1] - h.c[1]) * k]; } return [q[0] + v[0] * 0.6, q[1] + v[1] * 0.6]; }).map((q, i, l) => (i && i < l.length - 1 ? [(l[i - 1][0] + 2 * q[0] + l[i + 1][0]) / 4, (l[i - 1][1] + 2 * q[1] + l[i + 1][1]) / 4] : q));
  w.p = p;
}

// --- Buildings ----------------------------------------------------------------------
const buildings = [];
for (const w of W.values()) {
  if (!w.tags?.building) continue; const p = pts(w); const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]); if (!inside(c, -30)) continue;
  let best = null;
  for (let i = 1; i < p.length; i++) { const a = Math.atan2(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), s = Math.sin(a), k = Math.cos(a); const u = p.map((q) => q[0] * s + q[1] * k), v = p.map((q) => q[0] * k - q[1] * s); const [u0, u1, v0, v1] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)]; const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, d: u1 - u0, w: v1 - v0, rot: a, x: ((u0 + u1) / 2) * s + ((v0 + v1) / 2) * k, z: ((u0 + u1) / 2) * k - ((v0 + v1) / 2) * s }; }
  if (!best || Math.min(best.w, best.d) < 3) continue;
  buildings.push([best.x, best.z, best.w, best.d, best.rot, w.id].map((v, i) => (i === 5 ? v : +v.toFixed(i === 4 ? 3 : 1))));
}

const obb = (p) => { let best = null; for (let i = 1; i < p.length; i++) { const a = Math.atan2(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), s = Math.sin(a), k = Math.cos(a); const u = p.map((q) => q[0] * s + q[1] * k), v = p.map((q) => q[0] * k - q[1] * s); const [u0, u1, v0, v1] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)]; const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, d: u1 - u0, w: v1 - v0, rot: a, x: ((u0 + u1) / 2) * s + ((v0 + v1) / 2) * k, z: ((u0 + u1) / 2) * k - ((v0 + v1) / 2) * s }; } return [best.x, best.z, best.w, best.d, best.rot].map((v, i) => +v.toFixed(i === 4 ? 3 : 1)); };
const areas = Object.fromEntries([['stadium', 315571214], ['playground', 432344873], ['terminal', 1217710217], ['nawab', 404534372], ['hospital', 660867780], ['cinema', 960722299], ['mosque', 956367932]].map(([k, id]) => [k, obb(pts(W.get(id)))]));

// --- Output ---------------------------------------------------------------------------
const names = new Map([...G.values()].sort((a, b) => a.p[1] - b.p[1]).map((n, i) => [n, n.exit ? `X${i}` : `N${i}`]));
const r1 = (p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
const TYPE = (e) => (quiet.has(e) ? 'lane' : e.r === 5 ? 'highway' : e.r >= 3 ? 'town' : e.r === 2 ? 'collector' : 'rural');
const J = (o) => JSON.stringify(o);
const shift = [...G.values()].filter((n) => !n.exit && N.has(+n.id)).map((n) => D(n.p, xy(+n.id))).sort((a, b) => a - b);
const L0 = E.reduce((s, e) => s + len(e.p), 0);
let osm = `// GENERATED by tools/map/build.mjs from OpenStreetMap data. Do not edit by hand.
// (c) OpenStreetMap contributors, available under the Open Database License (ODbL) 1.0.
// Metres at 1:1 scale; +x east, +z south; origin ${LAT0} N, ${LON0} E.
export const GEO = { lat: ${LAT0}, lon: ${LON0}, kx: ${KX}, kz: ${KZ}, hx: ${HX}, hz: ${HZ} };
export const OSM_NODES: Record<string, number[]> = {
${[...names].map(([n, k]) => `${k}:${J(r1(n.p))}`).join(',')}
};
/** [from, to, type, street name, ...via points] */
export const OSM_EDGES: [string, string, 'highway' | 'town' | 'collector' | 'rural' | 'lane', string, ...number[][]][] = [
${E.map((e) => J([names.get(e.a), names.get(e.b), TYPE(e), e.name, ...round(dp(e.p, 1.6)).slice(1, -1).map(r1)])).join(',\n')}
] as any;
export const OSM_RAILS: { id: number; main: boolean; pts: number[][] }[] = ${J(rails.map((r) => ({ id: r.id, main: r.main, pts: dp(r.p, 0.12).map(r1) })))};
export const OSM_TRAINS: Record<string, number[][]> = ${J(Object.fromEntries(Object.entries(routes).map(([k, p]) => [k, dp(p, 0.12).map(r1)])))};
export const OSM_WATER: { id: string; hw: number; bank: number; pts: number[][] }[] = ${J(waters.map((w) => ({ id: w.id, hw: w.hw, bank: w.bank, pts: dp(w.p, 1).map(r1) })))};
export const OSM_PONDS: { osm: number; name: string; pts: number[][] }[] = ${J(ponds.map((w) => ({ osm: w.osm, name: w.name, pts: w.p.map(r1) })))};
/** Named grounds as [x, z, width, depth, rotation]. */
export const OSM_AREAS: Record<string, number[]> = ${J(areas)};
/** [x, z, width, depth, rotation, OSM way id] */
export const OSM_BUILDINGS: number[][] = ${J(buildings)};
`;
fs.writeFileSync(new URL('../../src/game/world/osmData.ts', import.meta.url), osm);
const q = (f) => shift[Math.floor(shift.length * f)]?.toFixed(1);
console.log(`roads ${(before / 1000).toFixed(1)} -> ${(L0 / 1000).toFixed(1)} km, ${E.length} edges, ${G.size} nodes, quiet ${quiet.size}; rails ${rails.length}; waters ${waters.length}; ponds ${ponds.length}; buildings ${buildings.length}; ${(osm.length / 1024).toFixed(0)} kB`);
console.log(`junction shift from OSM: median ${q(0.5)} m, 90% ${q(0.9)} m, max ${shift.at(-1)?.toFixed(1)} m`);
const p = REL.get(18521559); if (p) { const m = p.members.flatMap((m) => pts(W.get(m.ref) ?? { nodes: [] })); console.log('parishad', r1(m.reduce((s, q) => [s[0] + q[0] / m.length, s[1] + q[1] / m.length], [0, 0]))); }
