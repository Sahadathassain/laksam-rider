import { Path, PathIndex, spline, intersectPaths, newSample, type Near, type XZ } from '../core/Path.ts';
import { smoothstep } from '../core/math.ts';
import { MAPPED_BRIDGES } from './crossings.ts';
import { NODES, SIGNALS, EDGES, ROAD_TYPES, RAILS, TRAINS, WATERWAYS, zoneAt, type RoadType } from './mapData.ts';

/** Rivers have proper bridges; canals and ditches are crossed by low culverts. */
export const isRiver = (w: { hw: number }) => w.hw > 8;

export interface Node { id: string; x: number; z: number; edges: Edge[]; exit: boolean; signal: boolean; R: number; arms: { e: Edge; ang: number }[] }
export interface Water { id: string; hw: number; bank: number; path: Path }
export interface Bridge { edge: Edge; water: Water; s: number; half: number; h: number; ramp: number; room: number; x: number; z: number }
/** A mapped bridge where no open water is drawn: parapets on a level road, the ditch in a pipe below. */
export interface Culvert { osm: number; edge: Edge; s: number; half: number; x: number; z: number }
export interface Crossing { id: number; edge: Edge; s: number; x: number; z: number; sin: number; tx: number; tz: number; closed: boolean; gated: boolean; half: number; clear: number }
export interface Edge {
  id: number; a: Node; b: Node; type: RoadType; name: string; hw: number; fast: number; slow: number; speed: number; label: number;
  bridges: Bridge[]; crossings: Crossing[]; path: Path;
}
export interface Rail { id: string; main: boolean; lift: number; path: Path }
/** A stretch of road traffic can follow: a lane, or a turn joining two lanes. */
export interface Track<C = any> {
  kind: 'lane' | 'conn'; id: number; path: Path; speed: number; next: Track<C>[]; cars: C[];
  stops: { c: Crossing; s: number }[]; from: Node; to: Node; edge: Edge; dir: number; turn: number;
  inLane: Track<C> | null; out: Track<C> | null;
}

const pt = (p: Path, i: number) => ({ x: p.px[i], y: p.py[i], z: p.pz[i] });

/**
 * Turns the authored map into geometry-ready data: road curves with bridge
 * humps, junction radii, level crossings, traffic lanes and turn connectors.
 * Contains no rendering code, so it also runs in the Node tests.
 */
export class Layout {
  nodes: Record<string, Node> = {};
  rails: Rail[];
  waters: Water[];
  waterIndex = new PathIndex<Water>(30);
  railIndex = new PathIndex<Rail>(20);
  roadIndex = new PathIndex<Edge>(20);
  bridges: Bridge[] = [];
  railBridges: { rail: Rail; s: number; half: number; x: number; z: number; big: boolean }[] = [];
  culverts: Culvert[] = [];
  crossings: Crossing[] = [];
  edges: Edge[] = [];
  trainRoutes: { id: string; path: Path; crossings: { c: Crossing; s: number }[] }[] = [];
  lanes: Track[] = [];
  connectors: Track[] = [];

  constructor() {
    for (const [id, [x, z]] of Object.entries(NODES)) this.nodes[id] = { id, x, z, edges: [], exit: id[0] === 'X', signal: false, R: 6, arms: [] };
    // Touching tracks get a hair of height difference so their ballast never flickers.
    this.rails = RAILS.map((r, i) => ({ id: String(r.id), main: r.main, lift: (i % 9) * 0.006, path: spline(r.pts, 3) }));
    this.waters = WATERWAYS.map((w) => ({ ...w, path: spline(w.pts, 5) }));
    this.waters.forEach((w) => this.waterIndex.add(w.path, w));
    this.rails.forEach((r) => this.railIndex.add(r.path, r));

    this.buildEdges();
    for (const [x, z] of SIGNALS) this.nodeNear(x, z).signal = true;
    this.buildRailBridges();
    this.edges.forEach((e) => this.roadIndex.add(e.path, e));
    this.buildCulverts();
    this.buildTrainRoutes();
    this.buildLanes();
  }

  nodeNear(x: number, z: number, through = true): Node {
    let best: Node | null = null;
    let d = Infinity;
    for (const n of Object.values(this.nodes)) {
      const k = Math.hypot(n.x - x, n.z - z);
      if (k < d && !n.exit && (!through || n.edges.filter((e) => e.type !== 'lane').length > 1)) {
        d = k;
        best = n;
      }
    }
    return best!;
  }

  buildEdges() {
    this.edges = EDGES.map(([a, b, type, name, ...via], i) => {
      const e: Edge = { id: i, a: this.nodes[a], b: this.nodes[b], type, name, ...ROAD_TYPES[type], bridges: [], crossings: [], path: spline([NODES[a], ...via, NODES[b]], 3) };
      e.a.edges.push(e);
      e.b.edges.push(e);
      return e;
    });
    for (const n of Object.values(this.nodes)) {
      const arms = n.edges
        .map((e) => {
          const p = e.path;
          const i = e.a === n ? Math.min(4, p.count - 1) : Math.max(0, p.count - 5);
          return { e, ang: Math.atan2(p.px[i] - n.x, p.pz[i] - n.z) };
        })
        .sort((u, v) => u.ang - v.ang);
      let R = arms.length > 1 ? 5 : 1;
      arms.forEach((u, i) => {
        const v = arms[(i + 1) % arms.length];
        if (u === v) return;
        let th = v.ang - u.ang;
        if (th <= 0) th += Math.PI * 2;
        if (th < 2.7) R = Math.max(R, (Math.max(u.e.hw, v.e.hw) + 1) / Math.tan(th / 2) + 3.5);
      });
      n.R = Math.min(24, R);
      n.arms = arms;
    }
    for (const e of this.edges) {
      const near = beside(e.path, this.railIndex);
      const wet = beside(e.path, this.waterIndex);
      // Tracks lying side by side share one set of gates.
      const hits = this.rails.filter((r) => near.has(r)).flatMap((r) => intersectPaths(e.path, r.path)).sort((u, v) => u.sa - v.sa);
      const groups: (typeof hits)[] = [];
      for (const h of hits) {
        const g = groups.at(-1);
        if (g && h.sa - g.at(-1)!.sa < 26) g.push(h);
        else groups.push([h]);
      }
      for (const g of groups) {
        const s0 = g[0].sa;
        const s1 = g.at(-1)!.sa;
        const s = (s0 + s1) / 2;
        const o = e.path.at(s);
        const sin = Math.min(...g.map((h) => h.sin));
        const k: Crossing = { id: this.crossings.length, edge: e, s, x: o.x, z: o.z, sin, tx: o.tx, tz: o.tz, closed: false, gated: false, half: (s1 - s0) / 2, clear: (s1 - s0) / 2 + 6 / Math.max(0.5, sin) };
        e.crossings.push(k);
        this.crossings.push(k);
      }
      for (const w of this.waters) {
        if (!wet.has(w)) continue;
        for (const c of intersectPaths(e.path, w.path)) {
          const half = (w.hw + w.bank) / Math.max(0.5, c.sin);
          const big = isRiver(w);
          let room = Math.min(c.sa - e.a.R, e.path.length - e.b.R - c.sa) - half - 2;
          for (const k of e.crossings) room = Math.min(room, Math.abs(k.s - c.sa) - half - k.clear - 2);
          // Where a junction or railway is close the deck stays low, as a culvert would.
          const h = Math.max(0, Math.min(big ? 2.3 : 1.3, (room - 1) / (big ? 14 : 12)));
          const b = { edge: e, water: w, s: c.sa, half, h, ramp: Math.max(1, Math.min(big ? 42 : 26, room)), room, x: c.x, z: c.z };
          e.bridges.push(b);
          this.bridges.push(b);
        }
      }
      for (let i = 0; i < e.path.count; i++) {
        const s = i * e.path.step;
        let y = 0;
        for (const b of e.bridges) y = Math.max(y, b.h * (1 - smoothstep(b.half - 1, b.half + b.ramp, Math.abs(s - b.s))));
        e.path.py[i] = y;
      }
    }
  }

  buildRailBridges() {
    for (const r of this.rails) {
      for (const w of this.waters) {
        for (const c of intersectPaths(r.path, w.path)) {
          this.railBridges.push({ rail: r, s: c.sa, half: (w.hw + w.bank) / Math.max(0.5, c.sin), x: c.x, z: c.z, big: isRiver(w) });
        }
      }
    }
  }

  /** Mapped bridges the water lines do not already account for. */
  buildCulverts() {
    for (const [osm, x, z, len, rail] of MAPPED_BRIDGES) {
      const list = rail ? this.railBridges : this.bridges;
      if (list.some((b) => Math.hypot(b.x - x, b.z - z) < 30 + b.half)) continue;
      const half = Math.min(15, Math.max(3, len / 2));
      if (rail) {
        const h = this.railIndex.nearest(x, z, 20);
        if (!h) continue;
        const o = h.path.at(h.s);
        this.railBridges.push({ rail: h.ref, s: h.s, half, x: o.x, z: o.z, big: false });
        continue;
      }
      const h = this.roadIndex.nearest(x, z, 16);
      if (!h) continue;
      const e = h.ref;
      // The parapets keep clear of the junctions and level crossings beside them.
      let lo = Math.max(h.s - half, e.a.R + 1);
      let hi = Math.min(h.s + half, e.path.length - e.b.R - 1);
      for (const k of e.crossings) if (k.s < h.s) lo = Math.max(lo, k.s + k.clear + 1); else hi = Math.min(hi, k.s - k.clear - 1);
      if (hi - lo < 3) continue;
      const o = e.path.at((lo + hi) / 2);
      this.culverts.push({ osm, edge: e, s: (lo + hi) / 2, half: (hi - lo) / 2, x: o.x, z: o.z });
    }
  }

  buildTrainRoutes() {
    this.trainRoutes = Object.entries(TRAINS).map(([id, pts]) => {
      const path = spline(pts, 3);
      const crossings: { c: Crossing; s: number }[] = [];
      const index = new PathIndex<null>(40);
      index.add(path, null);
      for (const c of this.crossings) {
        const hit = index.nearest(c.x, c.z, c.half / Math.max(0.5, c.sin) + 5);
        if (hit) {
          crossings.push({ c, s: hit.s });
          c.gated = true;
        }
      }
      return { id, path, crossings };
    });
  }

  /** One lane per direction, on the LEFT (Bangladesh drives on the left). */
  buildLanes() {
    for (const e of this.edges) {
      if (e.type === 'lane') continue;
      for (const dir of [1, -1]) {
        const from = dir > 0 ? e.a : e.b;
        const to = dir > 0 ? e.b : e.a;
        const s0 = from.R;
        const s1 = e.path.length - to.R;
        const pts: XZ[] = [];
        const n = Math.max(2, Math.ceil((s1 - s0) / 3));
        for (let i = 0; i <= n; i++) {
          const d = s0 + ((s1 - s0) * i) / n;
          const o = e.path.at(dir > 0 ? d : e.path.length - d);
          const tx = o.tx * dir;
          const tz = o.tz * dir;
          pts.push({ x: o.x + tz * e.fast, y: o.y, z: o.z - tx * e.fast });
        }
        const lane: Track = { kind: 'lane', id: this.lanes.length, edge: e, dir, from, to, path: new Path(pts, 2.5), speed: e.speed, next: [], stops: [], cars: [], turn: 0, inLane: null, out: null };
        const k = lane.path.length / (s1 - s0);
        lane.stops = e.crossings
          .map((c) => {
            const along = dir > 0 ? c.s : e.path.length - c.s;
            return { c, s: (along - s0) * k };
          })
          .filter((c) => c.s > 0)
          .sort((u, v) => u.s - v.s);
        this.lanes.push(lane);
      }
    }
    const leaving = new Map<Node, Track[]>();
    for (const l of this.lanes) leaving.set(l.from, [...(leaving.get(l.from) ?? []), l]);
    for (const lane of this.lanes) {
      const end = lane.path.at(lane.path.length);
      for (const out of leaving.get(lane.to) ?? []) {
        if (out.edge === lane.edge) continue;
        const start = out.path.at(0);
        const d = Math.hypot(start.x - end.x, start.z - end.z);
        const k = d * 0.42;
        const pts: XZ[] = [];
        for (let i = 0; i <= 14; i++) {
          const t = i / 14;
          const u = 1 - t;
          const a = u * u * u;
          const b = 3 * u * u * t;
          const c = 3 * u * t * t;
          const f = t * t * t;
          pts.push({
            x: a * end.x + b * (end.x + end.tx * k) + c * (start.x - start.tx * k) + f * start.x,
            y: 0,
            z: a * end.z + b * (end.z + end.tz * k) + c * (start.z - start.tz * k) + f * start.z,
          });
        }
        const turn = Math.atan2(end.tz * start.tx - end.tx * start.tz, end.tx * start.tx + end.tz * start.tz);
        const conn: Track = {
          kind: 'conn', id: this.connectors.length, from: lane.to, to: lane.to, edge: lane.edge, dir: 1, inLane: lane, out, path: new Path(pts, 1.5),
          turn, speed: Math.abs(turn) > 0.5 ? 6 : Math.min(lane.speed, 10.5), next: [out], cars: [], stops: [],
        };
        this.connectors.push(conn);
        lane.next.push(conn);
      }
    }
  }

  /** Nearest road within maxR: {d, s, path, ref: edge}. */
  road(x: number, z: number, maxR = 30) {
    return this.roadIndex.nearest(x, z, maxR);
  }

  roadY(hit: Near<Edge>) {
    return hit.path.at(hit.s, tmp).y;
  }

  /** Paved footpath beside this stretch of road? Town streets only, broken at crossings and bridges. */
  walkway(e: Edge, s: number) {
    if (e.type === 'lane' || e.type === 'rural' || s < e.a.R + 2 || s > e.path.length - e.b.R - 2) return false;
    const i = Math.round(s / e.path.step);
    if (zoneAt(e.path.px[i] ?? 0, e.path.pz[i] ?? 0)?.kind !== 'town') return false;
    return !this.onBridge(e, s, 4) && !e.crossings.some((c) => Math.abs(c.s - s) < c.clear + 3);
  }

  /** The bridge at this point of a road. A culvert counts too, unless only spans clear of the ground are wanted. */
  onBridge(edge: Edge, s: number, pad = 0, culverts = true) {
    for (const b of edge.bridges) if (Math.abs(s - b.s) < b.half + pad) return b;
    if (culverts) for (const b of this.culverts) if (b.edge === edge && Math.abs(s - b.s) < b.half + pad) return b;
    return null;
  }

  /** Shortest way by road. `from`: the junction we arrived from, so that a route never doubles back on itself. */
  nodePath(a: Node, b: Node, from?: Node): Node[] {
    const dist = new Map<Node, number>([[a, 0]]);
    const prev = new Map<Node, Node>();
    const done = new Set<Node>();
    const open = new Heap<Node>();
    open.push(a, 0);
    for (let u = open.pop(); u; u = open.pop()) {
      if (done.has(u)) continue;
      if (u === b) break;
      done.add(u);
      for (const e of u.edges) {
        if (e.type === 'lane') continue;
        const v = e.a === u ? e.b : e.a;
        if (u === a && v === from) continue;
        // Prefer the main roads a rider would choose.
        const d = dist.get(u)! + e.path.length * (e.type === 'rural' ? 1.5 : 1);
        if (d < (dist.get(v) ?? Infinity)) {
          dist.set(v, d);
          prev.set(v, u);
          open.push(v, d);
        }
      }
    }
    const out = [b];
    while (out[0] !== a) {
      const p = prev.get(out[0]);
      if (!p) throw new Error(`No road from ${a.id} to ${b.id}`);
      out.unshift(p);
    }
    return out;
  }

  /** Centre-line along a mission route given as rough points. */
  chain(via: number[][]) {
    const stops = via.map(([x, z]) => this.nodeNear(x, z));
    const nodes = [stops[0]];
    for (let i = 1; i < stops.length; i++) nodes.push(...this.nodePath(stops[i - 1], stops[i], nodes[nodes.length - 2]).slice(1));
    const pts: XZ[] = [];
    for (let i = 0; i < nodes.length - 1; i++) {
      const e = nodes[i].edges.filter((k) => (k.a === nodes[i] ? k.b : k.a) === nodes[i + 1] && k.type !== 'lane').sort((u, v) => u.path.length - v.path.length)[0];
      const fwd = e.a === nodes[i];
      for (let k = i ? 1 : 0; k < e.path.count; k++) pts.push(pt(e.path, fwd ? k : e.path.count - 1 - k));
    }
    return new Path(pts, 4);
  }

  /** Shortest road route between two world positions, as [{x, z}]. */
  route(x0: number, z0: number, x1: number, z1: number): { x: number; z: number }[] {
    const A = this.road(x0, z0, 160);
    const B = this.road(x1, z1, 160);
    if (!A || !B) return [{ x: x0, z: z0 }, { x: x1, z: z1 }];
    const seg = (e: Edge, s: number, t: number) => {
      const out: { x: number; z: number }[] = [];
      const n = Math.max(1, Math.ceil(Math.abs(t - s) / 8));
      for (let i = 0; i <= n; i++) {
        const o = e.path.at(s + ((t - s) * i) / n);
        out.push({ x: o.x, z: o.z });
      }
      return out;
    };
    let best = Infinity;
    if (A.ref === B.ref) best = Math.abs(A.s - B.s);
    const dist = new Map<Node, number>([[A.ref.a, A.s], [A.ref.b, A.path.length - A.s]]);
    const prev = new Map<Node, { u: Node; e: Edge }>();
    const done = new Set<Node>();
    const open = new Heap<Node>();
    dist.forEach((d, n) => open.push(n, d));
    let left = 2;
    for (let u = open.pop(); u && left; u = open.pop()) {
      if (done.has(u)) continue;
      done.add(u);
      if (u === B.ref.a || u === B.ref.b) left--;
      for (const e of u.edges) {
        const v = e.a === u ? e.b : e.a;
        const d = dist.get(u)! + e.path.length;
        if (d < (dist.get(v) ?? Infinity)) {
          dist.set(v, d);
          prev.set(v, { u, e });
          open.push(v, d);
        }
      }
    }
    const da = (dist.get(B.ref.a) ?? Infinity) + B.s;
    const db = (dist.get(B.ref.b) ?? Infinity) + B.path.length - B.s;
    if (!Number.isFinite(Math.min(best, da, db))) return [{ x: x0, z: z0 }, { x: x1, z: z1 }];
    if (best <= Math.min(da, db)) return seg(A.ref, A.s, B.s);
    let n = da < db ? B.ref.a : B.ref.b;
    const tail = seg(B.ref, da < db ? 0 : B.path.length, B.s);
    const mid: { x: number; z: number }[][] = [];
    while (prev.has(n)) {
      const { u, e } = prev.get(n)!;
      mid.push(e.a === u ? seg(e, 0, e.path.length) : seg(e, e.path.length, 0));
      n = u;
    }
    return [...seg(A.ref, A.s, n === A.ref.a ? 0 : A.path.length), ...mid.reverse().flat(), ...tail];
  }
}
const tmp = newSample();

/** Which of the indexed lines come close to this one. */
function beside<T>(p: Path, index: PathIndex<T>): Set<T> {
  const out = new Set<T>();
  let last = NaN;
  const c = index.cell;
  for (let i = 0; i < p.count; i++) {
    const x = Math.floor(p.px[i] / c);
    const z = Math.floor(p.pz[i] / c);
    const k = index.key(x, z);
    if (k === last) continue;
    last = k;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const e of index.map.get(index.key(x + a, z + b)) ?? []) out.add(e.ref);
  }
  return out;
}

class Heap<T> {
  private v: T[] = [];
  private k: number[] = [];
  push(v: T, k: number) {
    let i = this.v.length;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.k[p] <= k) break;
      this.v[i] = this.v[p];
      this.k[i] = this.k[p];
      i = p;
    }
    this.v[i] = v;
    this.k[i] = k;
  }
  pop(): T | null {
    if (!this.v.length) return null;
    const top = this.v[0];
    const v = this.v.pop()!;
    const k = this.k.pop()!;
    const n = this.v.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= n) break;
        if (c + 1 < n && this.k[c + 1] < this.k[c]) c++;
        if (this.k[c] >= k) break;
        this.v[i] = this.v[c];
        this.k[i] = this.k[c];
        i = c;
      }
      this.v[i] = v;
      this.k[i] = k;
    }
    return top;
  }
}
