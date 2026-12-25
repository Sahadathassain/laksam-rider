// Turns the OpenStreetMap extract into src/game/world/osmData.ts for the whole of Laksam Upazila.
// Scale is 1:1. Positions only move where the game needs room (see "shift" in the report it prints).
import fs from 'node:fs';
import { D, dp, inRing, KX, KZ, LAT0, len, LON0, mix, obb, outside, readOsm, SegGrid, segDist, toXZ, unionAt, UNIONS } from './geo.mjs';
const T0 = Date.now();
const raw = readOsm();
const N = new Map(raw.nodes.map(([id, lon, lat, tags]) => [id, { p: toXZ(lon, lat), tags }]));
const W = new Map(raw.ways.map(([id, nodes, tags]) => [id, { id, nodes, tags }]));
const REL = new Map(raw.relations.map(([id, members]) => [id, { members }]));
/** Roads run this far past the upazila boundary; the player is turned back a little earlier. */
const BUF = 450;
const xy = (i) => N.get(i)?.p;
const pts = (w) => w.nodes.map(xy).filter(Boolean);
const inside = (p, m) => outside(p) < m;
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
/** The parts of a line within `m` metres of the upazila, with flags telling which ends were cut. */
function clip(p, m) {
  const out = []; let cur = null;
  const cut = (a, b) => { let lo = 0, hi = 1; for (let k = 0; k < 20; k++) { const t = (lo + hi) / 2; inside(mix(a, b, t), m) ? (lo = t) : (hi = t); } return mix(a, b, lo); };
  p.forEach((q, i) => {
    if (inside(q, m)) { if (!cur) { cur = { p: [], cut0: i > 0, cut1: false }; if (i) cur.p.push(cut(q, p[i - 1])); } cur.p.push(q); }
    else if (cur) { cur.p.push(cut(p[i - 1], q)); cur.cut1 = true; out.push(cur); cur = null; }
  });
  if (cur) out.push(cur);
  return out;
}
const box = (p) => { let b = [1e9, -1e9, 1e9, -1e9]; for (const q of p) { b[0] = Math.min(b[0], q[0]); b[1] = Math.max(b[1], q[0]); b[2] = Math.min(b[2], q[1]); b[3] = Math.max(b[3], q[1]); } return b; };
const hits = (p, l) => {
  const out = [], B = box(p), C = box(l); if (B[0] > C[1] || C[0] > B[1] || B[2] > C[3] || C[2] > B[3]) return out; let s = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], L = D(a, b), x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]);
    for (let j = 1; j < l.length; j++) {
      const c = l[j - 1], d = l[j]; if ((c[0] < x0 && d[0] < x0) || (c[0] > x1 && d[0] > x1) || (c[1] < z0 && d[1] < z0) || (c[1] > z1 && d[1] > z1)) continue;
      const rx = b[0] - a[0], rz = b[1] - a[1], qx = d[0] - c[0], qz = d[1] - c[1], den = rx * qz - rz * qx; if (Math.abs(den) < 1e-9) continue;
      const t = ((c[0] - a[0]) * qz - (c[1] - a[1]) * qx) / den, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
      if (t >= 0 && t < 1 && u >= 0 && u < 1) out.push({ s: s + t * L, at: mix(a, b, t), sin: Math.abs(den) / (Math.hypot(rx, rz) * Math.hypot(qx, qz)) });
    }
    s += L;
  }
  return out;
};
const say = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(1)}s]`, ...a);

// --- Railway -------------------------------------------------------------------
const railWays = [...W.values()].filter((w) => w.tags.railway === 'rail' && pts(w).length > 1);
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
const tips = [...radj].filter(([, l]) => l.length === 1).map(([n]) => n);
const far = (f, k) => [...tips].sort((a, b) => f(xy(b)) - f(xy(a))).slice(0, k);
const north = far((p) => -p[1], 2), chattogram = far((p) => p[0] + p[1], 2), [noakhali] = far((p) => p[1] - Math.abs(p[0]) * 2, 1), [chandpur] = far((p) => -p[0], 1);
const M = 700;
const routes = {};
const tryRoute = (k, froms, tos) => { for (const a of froms) for (const b of tos) { if (routes[k]) return; const p = railPath(a, b); if (p) routes[k] = clip(p, M).sort((u, v) => len(v.p) - len(u.p))[0].p; } };
tryRoute('main1', [north[0]], chattogram); tryRoute('main2', [north[1]], [...chattogram].reverse());
tryRoute('chandpur', north, [chandpur]); tryRoute('noakhali', north, [noakhali]);
for (const [k, p] of Object.entries(routes)) say('rail route', k, `${Math.round(len(p))} m`);
const rails = [];
for (const w of railWays) for (const c of clip(pts(w), M)) if (len(c.p) > 12) rails.push({ id: w.id, main: /main|branch/.test(w.tags.usage ?? ''), p: c.p });
const railLines = rails.map((r) => r.p);

// --- Water -----------------------------------------------------------------------
const wayPts = (id) => pts(W.get(id));
const river = [549481189, 937450661, 937450660, 660865899, 660865900, 660865903, 660865904, 238211463].flatMap((id, i) => wayPts(id).slice(i ? 1 : 0));
const isRiver = new Set([549481189, 937450661, 937450660, 660865899, 660865900, 660865903, 660865904, 238211463, 1098171426]);
const streams = [...W.values()].filter((w) => ['canal', 'ditch', 'river', 'stream', 'drain'].includes(w.tags.waterway) && !isRiver.has(w.id) && w.tags.tunnel !== 'culvert' && len(pts(w)) > 150);
let waters = [{ id: 'dakatia', hw: 17, bank: 9, p: river }, ...streams.map((w) => (w.tags.waterway === 'river' ? { id: `river${w.id}`, hw: 9, bank: 7, p: pts(w) } : w.tags.waterway === 'canal' ? { id: `canal${w.id}`, hw: 5, bank: 5, p: pts(w) } : { id: `ditch${w.id}`, hw: 3, bank: 4, p: pts(w) }))]
  .flatMap((w) => clip(w.p, M - 100).map((c, i) => ({ ...w, id: i && w.id !== 'dakatia' ? `${w.id}_${i}` : w.id, p: c.p }))).filter((w) => len(w.p) > 60);
const riverLines = waters.filter((w) => w.id === 'dakatia').map((w) => w.p);
const ponds = [];
for (const w of W.values()) {
  if (w.tags.natural !== 'water' || w.nodes[0] !== w.nodes.at(-1)) continue;
  const p = pts(w); if (p.length < 4) continue; const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]);
  if (!inside(c, BUF)) continue;
  let area = 0; for (let i = 1; i < p.length; i++) area += (p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1]) / 2; area = Math.abs(area);
  if (/river|canal/.test(w.tags.water ?? '') || area < 120 || riverLines.some((r) => hits(p, r).length)) continue;
  ponds.push({ osm: w.id, name: w.tags['name:en'] ?? w.tags.name ?? '', c, p: dp(p, 1.2).slice(0, -1) });
}
say(`rails ${rails.length}, waters ${waters.length}, ponds ${ponds.length}`);

// --- Roads -------------------------------------------------------------------------
// Farm tracks are included as the quietest class: in several villages they are the only mapped way in.
const RANK = { primary: 5, trunk: 5, primary_link: 5, secondary: 4, tertiary: 3, unclassified: 2, residential: 1, living_street: 0, track: 0, service: 0 };
const HW = [2.3, 3.2, 3.2, 4.2, 4.2, 5.5];
const roadWays = [...W.values()].filter((w) => w.tags.highway in RANK && !(w.tags.highway === 'service' && len(pts(w)) < 150) && pts(w).some((p) => inside(p, BUF)));
const rawByUnion = {};
for (const w of roadWays) { const p = pts(w); for (let i = 1; i < p.length; i++) { const u = unionAt(mix(p[i - 1], p[i], 0.5)); if (u) rawByUnion[u.id] = (rawByUnion[u.id] ?? 0) + D(p[i - 1], p[i]); } }
const use = new Map();
for (const w of roadWays) w.nodes.forEach((n) => use.set(n, (use.get(n) ?? 0) + 1));
const G = new Map(); const E = new Set(); let seq = 0;
const node = (id, p, exit = false) => { if (!G.has(id)) G.set(id, { id, p: [...p], o: [...p], exit, e: new Set() }); return G.get(id); };
const addE = (e) => { E.add(e); e.a.e.add(e); e.b.e.add(e); return e; };
const delE = (e) => { E.delete(e); e.a.e.delete(e); e.b.e.delete(e); };
for (const w of roadWays) {
  let run = [];
  const flush = (ns) => {
    if (ns.length < 2) return;
    for (const c of clip(ns.map(xy), BUF)) {
      if (c.p.length < 2) continue;
      const a = c.cut0 ? node(`x${seq++}`, c.p[0], true) : node(`${ns[0]}`, c.p[0]);
      const b = c.cut1 ? node(`x${seq++}`, c.p.at(-1), true) : node(`${ns.at(-1)}`, c.p.at(-1));
      const all = pts(w);
      addE({ a, b, r: RANK[w.tags.highway], back: w.tags.oneway === 'yes' && all.at(-1)[1] < all[0][1], p: c.p.map((q) => [...q]), name: w.tags['name:en'] ?? w.tags.name ?? '' });
    }
  };
  for (const n of w.nodes) { if (!xy(n)) continue; run.push(n); if (run.length > 1 && use.get(n) > 1) { flush(run); run = [n]; } }
  flush(run);
}
const adj = (n) => [...n.e];
const orient = (e, n) => (e.a === n ? e.p : [...e.p].reverse());
const at = (p, s) => { for (let i = 1; i < p.length; i++) { const L = D(p[i], p[i - 1]); if (s <= L || i === p.length - 1) return mix(p[i - 1], p[i], Math.min(1, s / (L || 1))); s -= L; } return p[0]; };
const before = [...E].reduce((s, e) => s + len(e.p), 0);
say(`${E.size} raw edges, ${(before / 1000).toFixed(1)} km`);

/** Road ends drawn a few metres short of the road they plainly join are connected to it. */
function weld(R, only = null, onto = null) {
  let c = 0;
  const g = new SegGrid(60); for (const e of E) g.add(e.p, e);
  for (const n of [...G.values()]) {
    if (n.exit || n.e.size !== 1 || G.get(n.id) !== n || (only && !only.has(n))) continue; const own = adj(n)[0];
    const h = g.near(n.p, R, (e) => e === own || !E.has(e) || (onto && e.r < onto)); if (h.d > R) continue;
    const e = h.ref; let s = 0, best = { d: 1e9 };
    for (let i = 1; i < e.p.length; i++) { const k = segDist(n.p, e.p[i - 1], e.p[i]); if (k.d < best.d) best = { d: k.d, i, c: k.c, s: s + D(e.p[i - 1], k.c) }; s += D(e.p[i - 1], e.p[i]); }
    if (best.s < 8 || s - best.s < 8) { const m = best.s < 8 ? e.a : e.b; if (m === n || m.exit) continue; (own.a === n ? own.p.unshift([...m.p]) : own.p.push([...m.p])); delE(own); if (own.a === n) own.a = m; else own.b = m; addE(own); G.delete(n.id); }
    else { delE(e); (own.a === n ? own.p.unshift([...best.c]) : own.p.push([...best.c])); n.p = [...best.c]; const one = [...e.p.slice(0, best.i), [...best.c]], two = [[...best.c], ...e.p.slice(best.i)]; g.add(one, addE({ ...e, b: n, p: one })); g.add(two, addE({ ...e, a: n, p: two })); }
    c++;
  }
  return c;
}
/** Roads drawn across each other without a shared point (and without a bridge) do meet on the ground: give them a junction. */
function crossJoin() {
  let c = 0; const g = new SegGrid(60); for (const e of E) g.add(e.p, e);
  const todo = [...E];
  while (todo.length) {
    const a = todo.pop(); if (!E.has(a)) continue;
    for (const b of g.refs(resample(a.p, 30))) {
      if (a === b || !E.has(b)) continue;
      const ends = [a.a, a.b, b.a, b.b].map((n) => n.p);
      const h = hits(a.p, b.p).find((k) => !ends.some((q) => D(q, k.at) < 13)); if (!h) continue;
      const n = node(`c${seq++}`, h.at);
      for (const e of [a, b]) {
        let s = 0, at = null; for (let i = 1; i < e.p.length && !at; i++) if (segDist(h.at, e.p[i - 1], e.p[i]).d < 0.01) at = i;
        const one = [...e.p.slice(0, at), [...h.at]], two = [[...h.at], ...e.p.slice(at)];
        delE(e); for (const k of [addE({ ...e, b: n, p: one }), addE({ ...e, a: n, p: two })]) { g.add(k.p, k); todo.push(k); }
      }
      c++; break;
    }
  }
  return c;
}
const HWr = (e) => HW[e.r];
function joinDeg2() {
  const q = [...G.values()];
  while (q.length) {
    const n = q.pop(); if (G.get(n.id) !== n) continue;
    if (!n.e.size) { G.delete(n.id); continue; }
    if (n.exit || n.e.size !== 2) continue;
    const [u, v] = n.e; if (HWr(u) !== HWr(v) && Math.min(len(u.p), len(v.p)) > 70) continue;
    const A = u.a === n ? u.b : u.a, B = v.a === n ? v.b : v.a; if (A === B || A === n || B === n) continue;
    const long = len(u.p) > len(v.p) ? u : v;
    delE(u); delE(v); G.delete(n.id);
    addE({ a: A, b: B, r: long.r, back: long.back, name: long.name || u.name || v.name, p: [...orient(u, n).reverse(), ...orient(v, n).slice(1)] }); q.push(A, B);
  }
}
function prune(min) {
  for (let again = true; again;) { again = false; for (const e of [...E]) { const dead = [e.a, e.b].some((n) => !n.exit && n.e.size === 1); if ((dead && len(e.p) < min) || (e.a === e.b && len(e.p) < 160)) { delE(e); again = true; } } joinDeg2(); }
}
function parts() { const seen = new Set(), out = []; for (const s of G.values()) { if (seen.has(s)) continue; seen.add(s); const c = [s]; for (let i = 0; i < c.length; i++) for (const e of c[i].e) for (const n of [e.a, e.b]) if (!seen.has(n)) { seen.add(n); c.push(n); } out.push(c); } return out.sort((a, b) => b.length - a.length); }
function component(tell = false) {
  const [, ...rest] = parts(); let km = 0;
  for (const c of rest) { const es = new Set(c.flatMap((n) => [...n.e])); const l = [...es].reduce((s, e) => s + len(e.p), 0); km += l; if (tell && l > 700) say(`  not joined to the network in OpenStreetMap: ${(l / 1000).toFixed(1)} km near ${c[0].p.map(Math.round)} (${unionAt(c[0].p)?.name ?? 'outside'})`); es.forEach(delE); c.forEach((n) => G.delete(n.id)); }
  return km;
}
say('ends joined to the road they stop short of:', weld(14));
say('roads drawn across each other without a junction, now joined:', crossJoin());
joinDeg2(); prune(45); say(`separate pieces left out: ${(component(true) / 1000).toFixed(1)} km`);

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
const armDir = (e, n) => { const q = at(orient(e, n), 12); return Math.atan2(q[0] - n.p[0], q[1] - n.p[1]); };
function radius(n) {
  const arms = adj(n).map((e) => ({ e, a: armDir(e, n) })).sort((u, v) => u.a - v.a); let R = 5;
  arms.forEach((u, i) => { const v = arms[(i + 1) % arms.length]; if (u === v) return; let th = v.a - u.a; if (th <= 0) th += 6.28319; if (th < 2.7) R = Math.max(R, (Math.max(HW[u.e.r], HW[v.e.r]) + 1) / Math.tan(th / 2) + 3.5); });
  return Math.min(24, R);
}
const one = (line) => new SegGrid(60).add(line);
function collapse(extra) {
  let c = 0;
  for (let again = true; again;) {
    again = false;
    for (const e of [...E].filter((k) => len(k.p) <= 90).sort((a, b) => len(a.p) - len(b.p))) {
      if (!E.has(e) || e.a === e.b || e.a.exit || e.b.exit) continue;
      const L = len(e.p); if (L > 90 || L > radius(e.a) + radius(e.b) + extra) continue;
      const rk = (n) => Math.max(...adj(n).filter((k) => k !== e).map((k) => k.r), -1);
      const [keep, gone] = rk(e.a) >= rk(e.b) ? [e.a, e.b] : [e.b, e.a];
      const to = rk(keep) > rk(gone) ? keep.p : mix(keep.p, gone.p, 0.5);
      delE(e); moveNode(gone, to); moveNode(keep, to);
      for (const k of adj(gone)) { delE(k); if (k.a === gone) k.a = keep; if (k.b === gone) k.b = keep; addE(k); }
      G.delete(gone.id);
      for (const k of adj(keep)) if (k.a === k.b && len(k.p) < 160) delE(k);
      for (const k of adj(keep)) for (const j of adj(keep)) if (k !== j && E.has(k) && E.has(j) && ((k.a === j.a && k.b === j.b) || (k.a === j.b && k.b === j.a)) && k.r <= j.r && len(k.p) < 260) { const g = one(j.p); if (Math.max(...resample(k.p, 12).map((q) => g.near(q, 40).d)) < 26) delE(k); }
      c++; again = true;
    }
  }
  joinDeg2(); return c;
}
/** Open up arms that leave a junction at a very sharp angle. */
function spread(minDeg = 48) {
  for (const n of G.values()) for (let it = 0; it < 12; it++) {
    const arms = adj(n).map((e) => ({ e, a: armDir(e, n) })).sort((u, v) => u.a - v.a); if (arms.length < 2) break; let bad = null;
    const min = (Math.min(minDeg, 330 / arms.length) * Math.PI) / 180;
    arms.forEach((u, i) => { const v = arms[(i + 1) % arms.length]; let th = v.a - u.a; if (th <= 0) th += 6.28319; if (u !== v && th < min - 0.02 && (!bad || th < bad.th)) bad = { u, v, th }; });
    if (!bad) break;
    const lowV = bad.v.e.r <= bad.u.e.r, k = lowV ? bad.v : bad.u, a = k.a + (lowV ? 1 : -1) * (min - bad.th);
    const q = orient(k.e, n), L = len(q); const cut = Math.min(46, L * 0.5); const keep = resample(q, 5).filter((_, i, l) => (L * i) / (l.length - 1) >= cut);
    const r = Math.min(15, cut * 0.4), p = [[...n.p], [n.p[0] + Math.sin(a) * r, n.p[1] + Math.cos(a) * r], [n.p[0] + Math.sin(a) * r * 1.7, n.p[1] + Math.cos(a) * r * 1.7], ...keep];
    k.e.p = k.e.a === n ? p : p.reverse();
  }
}
/** Push roads (and junctions) that hug a railway line or river out to a workable distance. */
function clearOf(lines, gap) {
  const g = new SegGrid(60); lines.forEach((l) => g.add(l));
  for (const n of G.values()) { if (n.exit) continue; const h = g.near(n.p, 60); const need = gap + Math.max(...adj(n).map((e) => HW[e.r])) + 13; if (h.d < need) { const v = h.d > 0.5 ? [(n.p[0] - h.c[0]) / h.d, (n.p[1] - h.c[1]) / h.d] : [-h.dir[1] / Math.hypot(...h.dir), h.dir[0] / Math.hypot(...h.dir)]; moveNode(n, [n.p[0] + v[0] * (need - h.d), n.p[1] + v[1] * (need - h.d)]); } }
  for (const e of E) {
    const p = resample(e.p, 6), need = gap + HW[e.r] + 1;
    const push = p.map((q, i) => { if (!i || i === p.length - 1) return [0, 0]; const h = g.near(q, need); if (h.d > need) return [0, 0]; const t = [p[i + 1][0] - p[i - 1][0], p[i + 1][1] - p[i - 1][1]]; const sin = Math.abs(t[0] * h.dir[1] - t[1] * h.dir[0]) / (Math.hypot(...t) * Math.hypot(...h.dir) || 1); if (sin > 0.5) return [0, 0]; const k = (need - h.d) / (h.d || 1); return [(q[0] - h.c[0]) * k, (q[1] - h.c[1]) * k]; });
    if (!push.some((v) => v[0] || v[1])) continue;
    e.p = p.map((q, i) => { if (!i || i === p.length - 1) return q; let m = [0, 0], w = 0; for (let k = -4; k <= 4; k++) { const v = push[i + k]; if (!v) continue; const g2 = Math.exp((-k * k) / 8); m[0] += v[0] * g2; m[1] += v[1] * g2; w += g2; } const s = Math.max(1, Math.hypot(...push[i]) / (Math.hypot(m[0] / w, m[1] / w) || 1)); const kk = Math.min(s, 1.6); return [q[0] + (m[0] / w) * kk, q[1] + (m[1] / w) * kk]; });
  }
}
/** Is this road the only way to the rest of the map for more than a kilometre of others? */
function cuts(e) {
  const side = (from) => { const seen = new Set([from]), q = [from], es = new Set(); let l = 0; while (q.length) for (const k of q.pop().e) { if (k === e || es.has(k)) continue; es.add(k); l += len(k.p); for (const n of [k.a, k.b]) if (!seen.has(n)) { seen.add(n); q.push(n); } if (l > 1e5) return Infinity; } return seen.has(from === e.a ? e.b : e.a) ? Infinity : l; };
  const m = Math.min(side(e.a), side(e.b)); return Number.isFinite(m) && m > 1000;
}
/** Two roads may only meet at a junction; the lesser of a tangled pair is left out. */
let tangled = 0, joined = 0;
function untangle() {
  const drop = new Set(), g = new SegGrid(60); for (const e of E) g.add(e.p, e);
  const done = new Set(); let id = 0; for (const e of E) e.id = id++;
  for (const a of E) for (const b of g.refs(resample(a.p, 30))) {
    if (a === b || drop.has(a) || drop.has(b)) continue; const key = a.id < b.id ? a.id * 1e6 + b.id : b.id * 1e6 + a.id; if (done.has(key)) continue; done.add(key);
    const ends = [a.a, a.b].filter((n) => n === b.a || n === b.b).map((n) => n.p);
    // Of two carriageways the northbound one always goes, so that the one kept runs on without a break.
    const lo = a.r === 5 && b.r === 5 && a.back !== b.back ? (a.back ? a : b) : a.r < b.r || (a.r === b.r && len(a.p) < len(b.p)) ? a : b;
    if (hits(a.p, b.p).some((h) => !ends.some((q) => D(q, h.at) < 13))) { drop.add(lo); continue; }
    const hi = lo === a ? b : a; let run = 0; const need = HW[a.r] + HW[b.r] + 1.5; const h1 = one(hi.p);
    for (const q of resample(lo.p, 6)) { if (ends.some((k) => D(k, q) < 48)) continue; if (h1.near(q, need).d < need) run += 6; }
    if (run > 11) drop.add(lo);
  }
  let n = 0;
  const loose = new Set();
  for (const e of drop) if (!cuts(e)) { tangled += len(e.p); delE(e); n++; if (e.r === 5) { loose.add(e.a); loose.add(e.b); } }
  // Two carriageways become one road: side roads of the one left out join the one that stays.
  if (loose.size) {
    for (const k of loose) if (k.e.size > 1 && !k.exit) for (const e of [...k.e].slice(1)) { const m = node(`w${seq++}`, k.p); delE(e); if (e.a === k) e.a = m; else e.b = m; addE(e); loose.add(m); }
    joined += weld(60, loose, 5);
  }
  return n;
}
const tidy = () => { prune(45); component(); };
for (let it = 0; it < 4; it++) { collapse(20); clearOf(railLines, 3.6); clearOf(riverLines, 21); spread(); collapse(20); untangle(); tidy(); say('pass', it + 1, E.size, 'edges'); }
for (let k = 0; k < 4 && (collapse(18) || untangle()); k++) { tidy(); spread(); }

/** Bridges and level crossings need a straight run-up: shift a junction that sits too close. */
const obstacles = [...railLines.map((l) => ({ l, half: 6.6 })), ...waters.map((w) => ({ l: w.p, half: w.hw + w.bank }))];
const og = new SegGrid(80); obstacles.forEach((o) => og.add(o.l, o));
function runUp() {
  let c = 0;
  for (let it = 0; it < 6; it++) for (const e of [...E]) for (const { l, half } of og.refs(e.p)) for (const h of hits(e.p, l)) {
    const L = len(e.p), hw = half / Math.max(0.5, h.sin);
    for (const [n, s] of [[e.a, h.s], [e.b, L - h.s]]) {
      const lack = radius(n) + hw + 9 - s; if (lack <= 0 || n.exit) continue;
      const d = D(n.p, h.at) || 1; moveNode(n, [n.p[0] + ((n.p[0] - h.at[0]) / d) * (lack + 1), n.p[1] + ((n.p[1] - h.at[1]) / d) * (lack + 1)]); c++;
    }
  }
  return c;
}
for (let k = 0; k < 5; k++) { const c = runUp(); say('run-ups', c); if (!c) break; collapse(18); spread(); untangle(); tidy(); }

/** Rounded corners: OSM draws a bend as one vertex. */
function round(p) {
  const out = [p[0]];
  for (let i = 1; i < p.length - 1; i++) { const a = p[i - 1], b = p[i], c = p[i + 1]; const la = D(a, b), lc = D(b, c); const turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))); if (turn < 0.35) { out.push(b); continue; } const r = Math.min(16, la * 0.45, lc * 0.45); const u = mix(b, a, r / la), v = mix(b, c, r / lc); out.push(u, mix(mix(u, b, 0.5), mix(b, v, 0.5), 0.5), v); }
  return [...out, p.at(-1)];
}
// Canals that run along a road are nudged aside so both fit.
const eg = new SegGrid(60); for (const e of E) eg.add(e.p, e);
for (const w of waters) if (w.id !== 'dakatia') {
  let p = resample(w.p, 12);
  for (let it = 0; it < 6; it++) p = p.map((q, i) => { let v = [0, 0]; const h = eg.near(q, 22); if (h.d < 1e9) { const need = HW[h.ref.r] + w.hw + w.bank + 1; if (h.d < need) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1]]; const sin = Math.abs(t[0] * h.dir[1] - t[1] * h.dir[0]) / (Math.hypot(...t) * Math.hypot(...h.dir) || 1); if (sin <= 0.5) { const k = (need - h.d) / (h.d || 1); v = [(q[0] - h.c[0]) * k, (q[1] - h.c[1]) * k]; } } } return [q[0] + v[0] * 0.6, q[1] + v[1] * 0.6]; }).map((q, i, l) => (i && i < l.length - 1 ? [(l[i - 1][0] + 2 * q[0] + l[i + 1][0]) / 4, (l[i - 1][1] + 2 * q[1] + l[i + 1][1]) / 4] : q));
  w.p = p;
}
// A canal or ditch that passes right under a junction does so in a pipe: it is left open on either side.
{
  let c = 0; const out = [];
  const near = new SegGrid(60); for (const n of G.values()) if (n.e.size > 1) near.add([n.p, [n.p[0] + 0.1, n.p[1]]], n);
  for (const w of waters) {
    if (w.hw > 8) { out.push(w); continue; }
    let run = [], k = 0; const flush = () => { if (len(run) > 40) out.push({ ...w, id: k++ ? `${w.id}_p${k}` : w.id, p: run }); run = []; };
    let was = false;
    for (const q of resample(w.p, 4)) { const h = near.near(q, 45); const shut = h.d < 45 && h.d < radius(h.ref) + w.hw + w.bank + 4; if (shut) { if (!was) c++; flush(); } else run.push(q); was = shut; }
    flush();
  }
  waters = out; say('canals taken under a junction:', c);
}
// What still cannot be ridden cleanly after all that is left out of the road network rather than shipped broken.
{
  const g2 = new SegGrid(80), obs = [...railLines.map((l) => ({ l, half: 6.4, rail: true })), ...waters.map((w) => ({ l: w.p, half: w.hw + w.bank }))]; obs.forEach((o) => g2.add(o.l, o));
  let km = 0, n = 0;
  for (const e of [...E].sort((a, b) => a.r - b.r)) {
    const L = len(e.p), list = [...g2.refs(e.p)].flatMap((o) => hits(e.p, o.l).map((h) => ({ ...h, half: o.half / Math.max(0.5, h.sin), rail: o.rail }))).sort((a, b) => a.s - b.s);
    const bad = list.some((h) => (h.rail && h.sin < 0.34) || h.s - radius(e.a) - h.half < 0.8 || L - h.s - radius(e.b) - h.half < 0.8) || list.some((h, i) => i && h.rail !== list[i - 1].rail && h.s - list[i - 1].s < h.half + list[i - 1].half + 2.5);
    if (bad && L < 130 && e.r > 1 && list.some((h) => !h.rail) && !list.some((h) => h.rail && h.sin < 0.34)) {
      // Too short for even a culvert: pipe the ditch under the whole link.
      waters = waters.flatMap((w) => { if (w.hw > 8 || !hits(e.p, w.p).length) return [w]; const g = one(e.p), out = []; let run = []; for (const q of [...resample(w.p, 4), null]) { if (q && g.near(q, 40).d > w.hw + w.bank + 14) run.push(q); else { if (len(run) > 40) out.push({ ...w, id: `${w.id}_u${out.length}`, p: run }); run = []; } } return out; });
      continue;
    }
    if (bad) say('  tight', e.p[0].map(Math.round), 'r' + e.r, L.toFixed(0), list.map((h) => `${h.rail ? 'rail' : 'water'} s${h.s.toFixed(0)} half${h.half.toFixed(0)} sin${h.sin.toFixed(2)}`).join(', '), 'R', radius(e.a).toFixed(0), radius(e.b).toFixed(0));
    if (bad) { e.bad = true; n++; km += L; }
  }
  // Main roads stay whatever happens; the Layout lowers their decks instead.
  for (const e of [...E]) if (e.bad && e.r < 2) { delE(e); } else if (e.bad) say('  kept although tight:', e.name || `class ${e.r}`, e.p[0].map(Math.round), Math.round(len(e.p)), 'm');
  say(`tight crossings: ${n} roads, ${(km / 1000).toFixed(1)} km`);
  tidy(); untangle(); tidy();
}

// A road that leaves the map within a few metres of a junction only leaves a stub.
for (const e of [...E]) if ((e.a.exit || e.b.exit) && len(e.p) < 60) { delE(e); for (const n of [e.a, e.b]) if (!n.e.size) G.delete(n.id); }
joinDeg2();
// Traffic uses roads that lead somewhere; cul-de-sacs become quiet lanes only the player enters.
const quiet = new Set();
for (const e of E) if (e.r === 0) quiet.add(e);
for (let again = true; again;) { again = false; for (const n of G.values()) { const k = adj(n).filter((e) => !quiet.has(e)); if (!n.exit && k.length === 1) { quiet.add(k[0]); again = true; } } }

const areas = Object.fromEntries([['stadium', 315571214], ['playground', 432344873], ['terminal', 1217710217], ['nawab', 404534372], ['hospital', 660867780], ['cinema', 960722299], ['mosque', 956367932], ['gondamara', 315573030]].map(([k, id]) => [k, obb(pts(W.get(id)))]));

// --- Output ---------------------------------------------------------------------------
const names = new Map([...G.values()].sort((a, b) => a.p[1] - b.p[1]).map((n, i) => [n, n.exit ? `X${i}` : `N${i}`]));
const r1 = (p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
const TYPE = (e) => (quiet.has(e) ? 'lane' : e.r === 5 ? 'highway' : e.r >= 3 ? 'town' : e.r === 2 ? 'collector' : 'rural');
const J = JSON.stringify;
const shift = [...G.values()].filter((n) => !n.exit).map((n) => D(n.p, n.o)).sort((a, b) => a - b);
const L0 = [...E].reduce((s, e) => s + len(e.p), 0);
const kmBy = {};
for (const e of E) for (let i = 1; i < e.p.length; i++) { const u = unionAt(mix(e.p[i - 1], e.p[i], 0.5)); if (u) kmBy[u.id] = (kmBy[u.id] ?? 0) + D(e.p[i - 1], e.p[i]); }
const pondBy = {}; for (const p of ponds) { const u = unionAt(p.c); if (u) pondBy[u.id] = (pondBy[u.id] ?? 0) + 1; }
const area = (r) => Math.abs(r.reduce((s, p, i) => (i ? s + r[i - 1][0] * p[1] - p[0] * r[i - 1][1] : 0), 0) / 2) / 1e6;
const unions = UNIONS.map((u) => ({ id: u.id, name: u.name, bn: u.bn, km2: +area(u.ring).toFixed(1), osmKm: +((rawByUnion[u.id] ?? 0) / 1000).toFixed(1), roadKm: +((kmBy[u.id] ?? 0) / 1000).toFixed(1), ponds: pondBy[u.id] ?? 0, ring: dp(u.ring, 4).map((p) => p.map(Math.round)) }));
const B = box([...E].flatMap((e) => e.p));
const bounds = { x0: Math.floor(B[0] / 250) * 250, x1: Math.ceil(B[1] / 250) * 250, z0: Math.floor(B[2] / 250) * 250, z1: Math.ceil(B[3] / 250) * 250 };
const osm = `// GENERATED by tools/map/build.mjs from OpenStreetMap data. Do not edit by hand.
// (c) OpenStreetMap contributors, available under the Open Database License (ODbL) 1.0.
// Union outlines: Bangladesh Bureau of Statistics / OCHA, through geoBoundaries (CC BY 3.0 IGO).
// Metres at 1:1 scale; +x east, +z south; origin ${LAT0} N, ${LON0} E.
export const GEO = { lat: ${LAT0}, lon: ${LON0}, kx: ${KX}, kz: ${KZ}, ...${J(bounds)}, buffer: ${BUF} };
export interface Union { id: string; name: string; bn: string; km2: number; osmKm: number; roadKm: number; ponds: number; ring: number[][] }
/** The municipality and unions with their outlines. osmKm: road mapped in OpenStreetMap; roadKm: road that can be ridden here. */
export const OSM_UNIONS: Union[] = ${J(unions)};
export const OSM_NODES: Record<string, number[]> = {
${[...names].map(([n, k]) => `${k}:${J(r1(n.p))}`).join(',')}
};
/** [from, to, type, street name, ...via points] */
export const OSM_EDGES: [string, string, 'highway' | 'town' | 'collector' | 'rural' | 'lane', string, ...number[][]][] = ${J([...E].map((e) => [names.get(e.a), names.get(e.b), TYPE(e), e.name, ...round(dp(e.p, 1.6)).slice(1, -1).map(r1)])).replaceAll('],["N', '],\n["N')} as any;
export const OSM_RAILS: { id: number; main: boolean; pts: number[][] }[] = ${J(rails.map((r) => ({ id: r.id, main: r.main, pts: dp(r.p, 0.12).map(r1) })))};
export const OSM_TRAINS: Record<string, number[][]> = ${J(Object.fromEntries(Object.entries(routes).map(([k, p]) => [k, dp(p, 0.12).map(r1)])))};
export const OSM_WATER: { id: string; hw: number; bank: number; pts: number[][] }[] = ${J(waters.map((w) => ({ id: w.id, hw: w.hw, bank: w.bank, pts: dp(w.p, 1).map(r1) })))};
export const OSM_PONDS: { osm: number; name: string; pts: number[][] }[] = ${J(ponds.map((w) => ({ osm: w.osm, name: w.name, pts: w.p.map(r1) })))};
/** Named grounds as [x, z, width, depth, rotation]. */
export const OSM_AREAS: Record<string, number[]> = ${J(areas)};
`;
fs.writeFileSync(new URL('../../src/game/world/osmData.ts', import.meta.url), osm);
const q = (f) => shift[Math.floor(shift.length * f)]?.toFixed(1);
say(`roads ${(before / 1000).toFixed(1)} -> ${(L0 / 1000).toFixed(1)} km (${(tangled / 1000).toFixed(1)} km overlapped another road, ${joined} side roads moved to the carriageway that stays), ${E.size} edges, ${G.size} nodes, quiet ${quiet.size}; ${(osm.length / 1024).toFixed(0)} kB`);
say(`junction shift from OSM: median ${q(0.5)} m, 90% ${q(0.9)} m, 99% ${q(0.99)} m, max ${shift.at(-1)?.toFixed(1)} m; bounds ${J(bounds)}`);
console.table(unions.map(({ ring, ...u }) => u));
