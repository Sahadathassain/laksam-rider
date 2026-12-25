import type { Batcher } from '../core/Batcher.ts';
import { makeBox, type ColliderGrid } from '../core/Collision.ts';
import { newSample } from '../core/Path.ts';
import { isRiver, type Edge, type Layout, type Node } from './Layout.ts';
import type { Region } from './region.ts';

type V3 = [number, number, number];
const A = newSample();
const B = newSample();

/** Point `off` metres to the left (+) or right (-) of the centre line. */
const side = (o: typeof A, off: number, dy = 0): V3 => [o.x + o.tz * off, o.y + dy, o.z - o.tx * off];

/** Quad whose corners run right-to-left along the direction of travel; mirrored so it faces outwards. */
function Q(b: Batcher, mat: string, p: V3, q: V3, r: V3, s: V3, color = 0xffffff, uv: number[] = [0, 0, 1, 1], n?: V3) {
  b.quad(mat, q, p, s, r, color, [uv[2], uv[1], uv[0], uv[3]], n);
}

function ribbon(b: Batcher, L: Layout, e: Edge, reg: Region) {
  const s0 = e.a.R;
  const s1 = e.path.length - e.b.R;
  const n = Math.max(2, Math.ceil((s1 - s0) / 4));
  const hw = e.hw;
  for (let i = 0; i < n; i++) {
    const u0 = s0 + ((s1 - s0) * i) / n;
    const u1 = s0 + ((s1 - s0) * (i + 1)) / n;
    e.path.at(u0, A);
    e.path.at(u1, B);
    if (!reg.has((A.x + B.x) / 2, (A.z + B.z) / 2)) continue;
    const top = surfaceOf(e);
    const rep = top === 'brick' ? hw * 2 : top === 'earth' ? 8 : 12;
    Q(b, `road_${top}`, side(A, -hw), side(A, hw), side(B, hw), side(B, -hw), 0xffffff, [1, u0 / rep, 0, u1 / rep]);
    if (e.bridges.some((k) => Math.abs((u0 + u1) / 2 - k.s) < k.half)) continue;
    if (L.walkway(e, u0) && L.walkway(e, u1)) {
      // Kerb painted in alternating blocks, paved footpath, and a covered drain behind it.
      const kerb = i % 2 ? 0x2b2b2b : 0xe6e2d6;
      for (const d of [1, -1]) {
        const f = (o: typeof A, off: number, dy: number) => side(o, (hw + off) * d, dy);
        const face = (p: V3, q: V3, r: V3, s: V3, mat: string, c: number, uv: number[], n?: V3) => (d > 0 ? Q(b, mat, p, q, r, s, c, uv, n) : Q(b, mat, q, p, s, r, c, [uv[2], uv[1], uv[0], uv[3]], n));
        face(f(A, 0.06, -0.02), f(A, 0.06, 0.15), f(B, 0.06, 0.15), f(B, 0.06, -0.02), 'plaster', kerb, [0, 0, 0.1, 1], [-A.tz * d, 0, A.tx * d]);
        face(f(A, 0.06, 0.15), f(A, 0.3, 0.15), f(B, 0.3, 0.15), f(B, 0.06, 0.15), 'plaster', kerb, [0, 0, 0.1, 1], [0, 1, 0]);
        face(f(A, 0.3, 0.14), f(A, 2.05, 0.14), f(B, 2.05, 0.14), f(B, 0.3, 0.14), 'paving', 0xffffff, [0, u0 / 1.75, 1, u1 / 1.75], [0, 1, 0]);
        face(f(A, 2.05, 0.1), f(A, 2.75, 0.08), f(B, 2.75, 0.08), f(B, 2.05, 0.1), 'plaster', i % 3 ? 0xa8a294 : 0x8f897c, [0, 0, 0.3, 1], [0, 1, 0]);
        face(f(A, 2.75, 0.08), f(A, 2.8, -0.5), f(B, 2.8, -0.5), f(B, 2.75, 0.08), 'plaster', 0x7d776b, [0, 0, 0.2, 1]);
      }
      continue;
    }
    Q(b, 'verge', side(A, hw, -0.01), side(A, hw + 1.9, -0.14), side(B, hw + 1.9, -0.14), side(B, hw, -0.01), 0xffffff, [0, u0 / 1.6, 1, u1 / 1.6], [0, 1, 0]);
    Q(b, 'verge', side(A, -hw - 1.9, -0.14), side(A, -hw, -0.01), side(B, -hw, -0.01), side(B, -hw - 1.9, -0.14), 0xffffff, [1, u0 / 1.6, 0, u1 / 1.6], [0, 1, 0]);
  }
}

/**
 * What a road is topped with. Highways, town streets and the roads between unions are tarred. Village lanes are mixed:
 * tar, brick on edge and bare earth all appear in photographs from the unions, but which lane has which is our choice.
 */
export const surfaceOf = (e: Edge) => {
  if (e.type !== 'lane') return ROAD[e.type];
  // Lanes of one neighbourhood share a surface.
  const k = Math.imul(Math.floor(e.path.px[0] / 650) + 91, 73856093) ^ Math.imul(Math.floor(e.path.pz[0] / 650) + 57, 19349663);
  return (['brick', 'earth', 'rural', 'earth', 'brick'] as const)[(k >>> 3) % 5];
};
const ROAD = { highway: 'highway', town: 'town', rural: 'rural', lane: 'rural' };
function junction(b: Batcher, n: Node) {
  const ring: V3[] = [];
  const arms = n.arms.map(({ e }) => {
    const out = e.a === n;
    const o = e.path.at(out ? n.R : e.path.length - n.R);
    const d = out ? 1 : -1;
    const tx = o.tx * d;
    const tz = o.tz * d;
    return { e, o, tx, tz, r: [o.x - tz * e.hw, 0, o.z + tx * e.hw] as V3, l: [o.x + tz * e.hw, 0, o.z - tx * e.hw] as V3 };
  });
  arms.forEach((a, i) => {
    const next = arms[(i + 1) % arms.length];
    ring.push(a.r, a.l);
    // Rounded kerb line towards the next arm.
    const mx = (a.l[0] + next.r[0]) / 2;
    const mz = (a.l[2] + next.r[2]) / 2;
    const wide = Math.hypot(a.l[0] - next.r[0], a.l[2] - next.r[2]);
    const pull = Math.min(0.42, wide / 60 + 0.12);
    const cx = mx + (n.x - mx) * pull;
    const cz = mz + (n.z - mz) * pull;
    for (const t of [0.25, 0.5, 0.75]) {
      const u = 1 - t;
      ring.push([u * u * a.l[0] + 2 * u * t * cx + t * t * next.r[0], 0, u * u * a.l[2] + 2 * u * t * cz + t * t * next.r[2]]);
    }
  });
  const c: V3 = [n.x, 0, n.z];
  const soft = n.arms.every((k) => k.e.type === 'lane') && n.arms.some((k) => surfaceOf(k.e) !== 'rural');
  ring.forEach((p, i) => b.tri(soft ? 'dirt' : 'asphalt', c, p, ring[(i + 1) % ring.length], n.arms.every((k) => k.e.type === 'rural' || k.e.type === 'lane') ? 0xf3e9da : 0xffffff, 0.16));

  if (!n.signal && !n.arms.every((k) => k.e.type === 'town' || k.e.type === 'highway')) return;
  for (const a of arms) {
    const hw = a.e.hw - 0.5;
    const at = (along: number, across: number): V3 => [a.o.x + a.tx * along + a.tz * across, 0.012, a.o.z + a.tz * along - a.tx * across];
    const rect = (l0: number, l1: number, w0: number, w1: number) =>
      Q(b, 'paint', at(l0, w0), at(l0, w1), at(l1, w1), at(l1, w0), 0xd9d6ca, [0, 0, 1, 1], [0, 1, 0]);
    // Zebra crossings where people cross: at lights and in the middle of town.
    if (n.signal || a.e.type === 'town') for (let w = -hw; w < hw - 0.3; w += 0.95) rect(0.6, 3.2, w, w + 0.5);
    if (n.signal) {
      // Traffic arriving here keeps left, i.e. it is on this arm's right-hand side.
      rect(4.1, 4.5, -hw, -0.15);
    }
  }
}

function bridges(b: Batcher, col: ColliderGrid, reg: Region) {
  for (const br of reg.bridges) {
    const e = br.edge;
    const big = isRiver(br.water);
    const s0 = br.s - br.half;
    const n = Math.ceil((br.half * 2) / 3);
    const step = (br.half * 2) / n;
    const w = e.hw + 0.55;
    for (let i = 0; i < n; i++) {
      e.path.at(s0 + i * step, A);
      e.path.at(s0 + (i + 1) * step, B);
      const th = big ? 1.0 : 0.6;
      for (const d of [1, -1]) {
        const out = side(A, w * d, 0.12);
        const out2 = side(B, w * d, 0.12);
        const inn = side(A, e.hw * d, 0.12);
        const inn2 = side(B, e.hw * d, 0.12);
        const lo = side(A, w * d, -th);
        const lo2 = side(B, w * d, -th);
        const c = 0xc9c5b8;
        if (d > 0) {
          Q(b, 'plaster', inn, out, out2, inn2, c, [0, 0, 0.2, 1]);
          Q(b, 'plaster', lo, lo2, out2, out, c, [0, 0, 1, 0.3]);
          Q(b, 'plaster', side(A, e.hw), inn, inn2, side(B, e.hw), c, [0, 0, 0.1, 1]);
        } else {
          Q(b, 'plaster', out, inn, inn2, out2, c, [0, 0, 0.2, 1]);
          Q(b, 'plaster', lo2, lo, out, out2, c, [0, 0, 1, 0.3]);
          Q(b, 'plaster', inn, side(A, -e.hw), side(B, -e.hw), inn2, c, [0, 0, 0.1, 1]);
        }
        // Railing: posts in alternating red and white, two horizontal rails.
        const p = side(A, (e.hw + 0.32) * d);
        b.at(p[0], p[1] + 0.1, p[2], Math.atan2(A.tx, A.tz));
        b.box('plaster', 0, 0, 0, 0.26, 1.06, 0.3, 0xb8322a);
        b.at(0, 0, 0);
        const q = side(B, (e.hw + 0.32) * d);
        for (const h of [0.5, 0.9]) for (const k of [0, 1, 2]) {
          const f = (t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + h + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
          b.bar('plaster', f(k / 3), f((k + 1) / 3), 0.09, k === 1 ? 0xb8322a : 0xf0ece2, 4);
        }
        const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
        col.add(makeBox((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, 0.35, len + 0.2, Math.atan2(q[0] - p[0], q[2] - p[2]), p[1] - 1, p[1] + 1.1, 'rail'));
      }
      Q(b, 'plaster', side(A, w, -th), side(A, -w, -th), side(B, -w, -th), side(B, w, -th), 0x8d897e);
    }
    const piers = big ? 3 : 1;
    for (let k = 1; k <= piers; k++) {
      e.path.at(s0 + (br.half * 2 * k) / (piers + 1), A);
      b.at(A.x, -6, A.z, Math.atan2(A.tx, A.tz));
      for (const x of [-e.hw * 0.62, e.hw * 0.62]) b.cyl('plaster', x, 0, 0, 0.55, 0.6, A.y + 5.2, 10, 0xaaa699);
      b.box('plaster', 0, A.y + 4.7, 0, e.hw * 2 + 0.6, 0.7, 1.3, 0xb4b0a3, 0.25, false);
      b.at(0, 0, 0);
    }
  }
}

/** Low red and white parapets with their concrete kerb, where a road runs over a piped ditch. */
function culverts(b: Batcher, col: ColliderGrid, reg: Region) {
  for (const c of reg.culverts) {
    const e = c.edge;
    const n = Math.max(1, Math.round((c.half * 2) / 2.4));
    for (let i = 0; i < n; i++) {
      e.path.at(c.s - c.half + (c.half * 2 * i) / n, A);
      e.path.at(c.s - c.half + (c.half * 2 * (i + 1)) / n, B);
      for (const d of [1, -1]) {
        const p = side(A, (e.hw + 0.3) * d);
        const q = side(B, (e.hw + 0.3) * d);
        const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
        const rot = Math.atan2(q[0] - p[0], q[2] - p[2]);
        b.at((p[0] + q[0]) / 2, p[1], (p[2] + q[2]) / 2, rot);
        b.box('plaster', 0, -0.8, 0, 0.42, 0.95, len, 0xb9b4a6);
        b.box('plaster', 0, 0.15, 0, 0.24, 0.6, len, i % 2 ? 0xb8322a : 0xf0ece2);
        if (!i || i === n - 1) b.box('plaster', 0, 0.15, (i ? 1 : -1) * (len / 2 - 0.15), 0.4, 0.78, 0.34, 0xf0ece2);
        col.add(makeBox((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, 0.35, len, rot, p[1] - 1, p[1] + 0.9, 'rail'));
      }
    }
  }
  b.at(0, 0, 0);
}

export function buildRoads(b: Batcher, L: Layout, col: ColliderGrid, reg: Region) {
  b.at(0, 0, 0);
  reg.edges.forEach((e) => ribbon(b, L, e, reg));
  reg.nodes.forEach((n) => junction(b, n));
  bridges(b, col, reg);
  culverts(b, col, reg);
  b.at(0, 0, 0);
}

export function buildRails(b: Batcher, L: Layout, col: ColliderGrid, reg: Region) {
  b.at(0, 0, 0);
  for (const r of reg.rails) {
    const spans = L.railBridges.filter((k) => k.rail === r);
    const p = r.path;
    const n = Math.floor(p.length / 4);
    for (let i = 0; i < n; i++) {
      const u0 = (p.length * i) / n;
      const u1 = (p.length * (i + 1)) / n;
      p.at(u0, A);
      p.at(u1, B);
      if (!reg.has((A.x + B.x) / 2, (A.z + B.z) / 2)) continue;
      const mid = (u0 + u1) / 2;
      const hit = L.roadIndex.nearest((A.x + B.x) / 2, (A.z + B.z) / 2, 8);
      const nearRoad = !!hit && hit.d < hit.ref.hw + 1;
      if (!nearRoad) {
        Q(b, 'track', side(A, -1.7, -0.1 + r.lift), side(A, 1.7, -0.1 + r.lift), side(B, 1.7, -0.1 + r.lift), side(B, -1.7, -0.1 + r.lift), 0xffffff, [0, u0 / 3.4, 1, u1 / 3.4]);
        if (r.main && !spans.some((k) => Math.abs(mid - k.s) < k.half)) {
          Q(b, 'dirt', side(A, 1.7, -0.1), side(A, 3.1, -0.42), side(B, 3.1, -0.42), side(B, 1.7, -0.1), 0xb9b2ab, [0, u0 / 2, 0.6, u1 / 2]);
          Q(b, 'dirt', side(A, -3.1, -0.42), side(A, -1.7, -0.1), side(B, -1.7, -0.1), side(B, -3.1, -0.42), 0xb9b2ab, [0.6, u0 / 2, 0, u1 / 2]);
        }
      }
      for (const g of [-0.53, 0.53]) {
        const t = 0.035;
        Q(b, 'steel', side(A, g - t, 0.03), side(A, g + t, 0.03), side(B, g + t, 0.03), side(B, g - t, 0.03), 0xb8b4ae);
        Q(b, 'steel', side(A, g + t, -0.12), side(B, g + t, -0.12), side(B, g + t, 0.03), side(A, g + t, 0.03), 0x7a5a45);
        Q(b, 'steel', side(B, g - t, -0.12), side(A, g - t, -0.12), side(A, g - t, 0.03), side(B, g - t, 0.03), 0x7a5a45);
      }
    }
    for (const k of spans) {
      if (!reg.has(k.x, k.z)) continue;
      const m = Math.ceil((k.half * 2) / 5);
      for (let i = 0; i < m; i++) {
        p.at(k.s - k.half + (k.half * 2 * i) / m, A);
        p.at(k.s - k.half + (k.half * 2 * (i + 1)) / m, B);
        const red = 0x9c3a2c;
        for (const d of [1.9, -1.9]) {
          const a0 = side(A, d, -0.6);
          const b0 = side(B, d, -0.6);
          b.bar('plain', a0, b0, 0.28, red, 4);
          if (k.big) {
            const a1 = side(A, d, 4.6);
            const b1 = side(B, d, 4.6);
            b.bar('plain', a1, b1, 0.17, red, 4);
            b.bar('plain', a0, a1, 0.12, red, 4);
            b.bar('plain', i % 2 ? a0 : a1, i % 2 ? b1 : b0, 0.1, red, 4);
            if (i === m - 1) b.bar('plain', b0, b1, 0.12, red, 4);
            if (d > 0) b.bar('plain', a1, side(A, -d, 4.6), 0.09, red, 4);
          }
        }
        b.quad('plain', side(A, 1.9, -0.4), side(A, -1.9, -0.4), side(B, -1.9, -0.4), side(B, 1.9, -0.4), 0x3b3430);
        if (i && i % 3 === 0) {
          b.at(A.x, -6, A.z, A.heading);
          b.box('brick', 0, 0, 0, 3.6, 5.3, 1.4, 0xd8b7a5, 0.8);
          b.at(0, 0, 0);
        }
      }
    }
  }
  // Level-crossing furniture. Barrier arms and lamps are animated by LevelCrossings.
  for (const c of reg.crossings) {
    if (!c.gated) continue;
    const e = c.edge;
    for (const d of [1, -1]) {
      e.path.at(c.s - d * c.clear, A);
      const tx = A.tx * d;
      const tz = A.tz * d;
      // Left-hand kerb for a vehicle approaching in direction d.
      const px = A.x + tz * (e.hw + 0.9);
      const pz = A.z - tx * (e.hw + 0.9);
      b.at(px, -0.2, pz, Math.atan2(tx, tz));
      b.cyl('plain', 0, 0, 0, 0.1, 0.13, 3.3, 8, 0xe9e6dc);
      b.box('plain', 0, 0, 0, 0.6, 1.1, 0.5, 0xd9a21b);
      const m = 0.62;
      for (const s of [1, -1]) b.bar('plain', [-m, 3.05 + s * -m * 0.55, -0.12], [m, 3.05 + s * m * 0.55, -0.12], 0.07, s > 0 ? 0xf4f1e8 : 0xc7372a, 4);
      b.box('plain', 0, 2.3, -0.1, 0.95, 0.4, 0.1, 0x1c1c1c);
      col.add(makeBox(px, pz, 0.6, 0.5, Math.atan2(tx, tz), -1, 3, 'pole'));
    }
    // The gatekeeper's hut takes the first of the four corners that is clear of every other road.
    const spots = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([u, v]) => [c.x + c.tz * (e.hw + 4.6) * u + c.tx * (c.clear + 2.5) * v, c.z - c.tx * (e.hw + 4.6) * u + c.tz * (c.clear + 2.5) * v]);
    const spot = spots.find(([x, z]) => { const r = L.road(x, z, 12); return !r || r.d > r.ref.hw + 2.2; });
    if (!spot) continue;
    const [gx, gz] = spot;
    b.at(gx, -0.2, gz, Math.atan2(c.tx, c.tz));
    b.box('brick', 0, 0, 0, 2.6, 2.5, 2.6, 0xffffff, 0.8);
    b.box('plaster', 0, 2.5, 0, 3.2, 0.16, 3.2, 0xd6d2c6, 0.25, false);
    b.quad('dark', [-1.31, 0, -0.4], [-1.31, 0, 0.4], [-1.31, 2, 0.4], [-1.31, 2, -0.4], 0x2b3a2e);
    col.add(makeBox(gx, gz, 2.6, 2.6, Math.atan2(c.tx, c.tz), -1, 2.7));
  }
  b.at(0, 0, 0);
}
