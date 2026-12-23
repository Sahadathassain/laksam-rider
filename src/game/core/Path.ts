export interface XZ { x: number; z: number; y?: number }
export interface Sample { x: number; y: number; z: number; tx: number; tz: number; heading: number }
export const newSample = (): Sample => ({ x: 0, y: 0, z: 0, tx: 0, tz: 1, heading: 0 });

/** Polyline resampled to uniform spacing. Points are {x, y, z}. */
export class Path {
  length: number;
  count: number;
  step: number;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  tx: Float32Array;
  tz: Float32Array;
  constructor(points: XZ[], spacing = 3) {
    const cum = [0];
    for (let i = 1; i < points.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
    }
    this.length = cum[cum.length - 1];
    const n = Math.max(2, Math.round(this.length / spacing) + 1);
    this.count = n;
    this.step = this.length / (n - 1);
    this.px = new Float32Array(n);
    this.py = new Float32Array(n);
    this.pz = new Float32Array(n);
    this.tx = new Float32Array(n);
    this.tz = new Float32Array(n);
    let k = 0;
    for (let i = 0; i < n; i++) {
      const s = Math.min(this.length, i * this.step);
      while (k < cum.length - 2 && cum[k + 1] < s) k++;
      const f = (s - cum[k]) / Math.max(1e-6, cum[k + 1] - cum[k]);
      const a = points[k];
      const b = points[k + 1];
      this.px[i] = a.x + (b.x - a.x) * f;
      this.py[i] = (a.y || 0) + ((b.y || 0) - (a.y || 0)) * f;
      this.pz[i] = a.z + (b.z - a.z) * f;
    }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(n - 1, i + 1);
      const dx = this.px[b] - this.px[a];
      const dz = this.pz[b] - this.pz[a];
      const l = Math.hypot(dx, dz) || 1;
      this.tx[i] = dx / l;
      this.tz[i] = dz / l;
    }
  }

  at(s: number, out: Sample = newSample()): Sample {
    const f = Math.max(0, Math.min(this.count - 1.0001, s / this.step));
    const i = Math.floor(f);
    const t = f - i;
    const j = i + 1;
    out.x = this.px[i] + (this.px[j] - this.px[i]) * t;
    out.y = this.py[i] + (this.py[j] - this.py[i]) * t;
    out.z = this.pz[i] + (this.pz[j] - this.pz[i]) * t;
    const tx = this.tx[i] + (this.tx[j] - this.tx[i]) * t;
    const tz = this.tz[i] + (this.tz[j] - this.tz[i]) * t;
    const l = Math.hypot(tx, tz) || 1;
    out.tx = tx / l;
    out.tz = tz / l;
    out.heading = Math.atan2(out.tx, out.tz);
    return out;
  }
}

/** Centripetal-ish Catmull-Rom through [x, z] control points, densely sampled. */
export function spline(ctrl: number[][], spacing = 3) {
  const P = ctrl.map(([x, z]) => ({ x, z }));
  if (P.length === 2) return new Path(P, spacing);
  const ext = [
    { x: 2 * P[0].x - P[1].x, z: 2 * P[0].z - P[1].z },
    ...P,
    { x: 2 * P[P.length - 1].x - P[P.length - 2].x, z: 2 * P[P.length - 1].z - P[P.length - 2].z },
  ];
  const out: XZ[] = [P[0]];
  for (let i = 1; i < ext.length - 2; i++) {
    const [p0, p1, p2, p3] = [ext[i - 1], ext[i], ext[i + 1], ext[i + 2]];
    const d1 = Math.sqrt(Math.hypot(p1.x - p0.x, p1.z - p0.z)) || 1;
    const d2 = Math.sqrt(Math.hypot(p2.x - p1.x, p2.z - p1.z)) || 1;
    const d3 = Math.sqrt(Math.hypot(p3.x - p2.x, p3.z - p2.z)) || 1;
    const m = (a: number, b: number, c: number, da: number, db: number) => ((b - a) / da - (c - a) / (da + db) + (c - b) / db) * d2;
    const m1x = m(p0.x, p1.x, p2.x, d1, d2);
    const m1z = m(p0.z, p1.z, p2.z, d1, d2);
    const m2x = m(p1.x, p2.x, p3.x, d2, d3);
    const m2z = m(p1.z, p2.z, p3.z, d2, d3);
    const n = Math.max(4, Math.ceil((d2 * d2) / 1.5));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const h1 = 2 * t3 - 3 * t2 + 1;
      const h2 = t3 - 2 * t2 + t;
      const h3 = -2 * t3 + 3 * t2;
      const h4 = t3 - t2;
      out.push({
        x: h1 * p1.x + h2 * m1x + h3 * p2.x + h4 * m2x,
        z: h1 * p1.z + h2 * m1z + h3 * p2.z + h4 * m2z,
      });
    }
  }
  return new Path(out, spacing);
}

/** Spatial index answering "closest point on any of these paths". */
export interface Near<T> { d: number; s: number; path: Path; ref: T }
interface Entry<T> { path: Path; ref: T; i: number }
export class PathIndex<T> {
  cell: number;
  map = new Map<number, Entry<T>[]>();
  constructor(cell = 20) {
    this.cell = cell;
  }
  key(cx: number, cz: number) {
    return (cx + 4096) * 8192 + (cz + 4096);
  }
  add(path: Path, ref: T) {
    for (let i = 0; i < path.count; i++) {
      const k = this.key(Math.floor(path.px[i] / this.cell), Math.floor(path.pz[i] / this.cell));
      let b = this.map.get(k);
      if (!b) this.map.set(k, (b = []));
      b.push({ path, ref, i });
    }
  }
  nearest(x: number, z: number, maxR: number): Near<T> | null {
    const c = this.cell;
    const x0 = Math.floor((x - maxR) / c);
    const x1 = Math.floor((x + maxR) / c);
    const z0 = Math.floor((z - maxR) / c);
    const z1 = Math.floor((z + maxR) / c);
    let best = (maxR + 4) * (maxR + 4);
    let hit: Entry<T> | null = null;
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const b = this.map.get(this.key(cx, cz));
        if (!b) continue;
        for (let n = 0; n < b.length; n++) {
          const e = b[n];
          const dx = e.path.px[e.i] - x;
          const dz = e.path.pz[e.i] - z;
          const d = dx * dx + dz * dz;
          if (d < best) {
            best = d;
            hit = e;
          }
        }
      }
    }
    if (!hit) return null;
    // Refine on the two adjoining segments.
    const p = hit.path;
    let bd = Infinity;
    let s = 0;
    for (let i = Math.max(0, hit.i - 1); i <= Math.min(p.count - 2, hit.i); i++) {
      const ax = p.px[i];
      const az = p.pz[i];
      const bx = p.px[i + 1] - ax;
      const bz = p.pz[i + 1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1)));
      const d = Math.hypot(ax + bx * t - x, az + bz * t - z);
      if (d < bd) {
        bd = d;
        s = (i + t) * p.step;
      }
    }
    if (bd > maxR) return null;
    return { d: bd, s, path: p, ref: hit.ref };
  }
}

const boxes = new WeakMap<Path, number[]>();
function bounds(p: Path) {
  let b = boxes.get(p);
  if (!b) {
    b = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < p.count; i++) {
      b[0] = Math.min(b[0], p.px[i]);
      b[1] = Math.max(b[1], p.px[i]);
      b[2] = Math.min(b[2], p.pz[i]);
      b[3] = Math.max(b[3], p.pz[i]);
    }
    boxes.set(p, b);
  }
  return b;
}

/** All crossings between two paths: [{sa, sb, x, z, sin}]. */
export function intersectPaths(a: Path, b: Path) {
  const out: { sa: number; sb: number; x: number; z: number; sin: number }[] = [];
  const A = bounds(a);
  const B = bounds(b);
  if (A[0] > B[1] || B[0] > A[1] || A[2] > B[3] || B[2] > A[3]) return out;
  for (let i = 0; i < a.count - 1; i++) {
    const ax = a.px[i];
    const az = a.pz[i];
    const rx = a.px[i + 1] - ax;
    const rz = a.pz[i + 1] - az;
    if (ax < B[0] - 14 || ax > B[1] + 14 || az < B[2] - 14 || az > B[3] + 14) continue;
    for (let j = 0; j < b.count - 1; j++) {
      const bx = b.px[j];
      const bz = b.pz[j];
      const gap = Math.max(Math.abs(bx - ax), Math.abs(bz - az)) - 14;
      if (gap > 0) {
        // Points are b.step apart, so everything before this distance is covered can be passed over.
        j += Math.max(0, Math.floor(gap / b.step) - 1);
        continue;
      }
      const qx = b.px[j + 1] - bx;
      const qz = b.pz[j + 1] - bz;
      const den = rx * qz - rz * qx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((bx - ax) * qz - (bz - az) * qx) / den;
      const u = ((bx - ax) * rz - (bz - az) * rx) / den;
      if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
      out.push({
        sa: (i + t) * a.step,
        sb: (j + u) * b.step,
        x: ax + rx * t,
        z: az + rz * t,
        sin: Math.abs(den) / (Math.hypot(rx, rz) * Math.hypot(qx, qz)),
      });
    }
  }
  return out;
}
