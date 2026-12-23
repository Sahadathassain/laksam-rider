/** Oriented box on the ground plane. `c`/`s` are cos/sin of its Y rotation. */
export interface Box {
  x: number; z: number; hx: number; hz: number; c: number; s: number;
  y0: number; y1: number; r: number; tag: string; vx: number; vz: number; active: boolean;
}
export interface Hit { nx: number; nz: number; depth: number; box: Box }

export function makeBox(x: number, z: number, w: number, d: number, rot: number, y0 = -5, y1 = 8, tag = 'wall'): Box {
  return { x, z, hx: w / 2, hz: d / 2, c: Math.cos(rot), s: Math.sin(rot), y0, y1, r: Math.hypot(w, d) / 2, tag, vx: 0, vz: 0, active: true };
}

/** Circle against box; writes the push-out normal into `out`. */
export function circleBox(px: number, pz: number, r: number, b: Box, out: Hit): boolean {
  const dx = px - b.x;
  const dz = pz - b.z;
  if (dx * dx + dz * dz > (b.r + r) * (b.r + r)) return false;
  const lx = dx * b.c - dz * b.s;
  const lz = dx * b.s + dz * b.c;
  const qx = Math.max(-b.hx, Math.min(b.hx, lx));
  const qz = Math.max(-b.hz, Math.min(b.hz, lz));
  let nx = lx - qx;
  let nz = lz - qz;
  const d2 = nx * nx + nz * nz;
  if (d2 >= r * r) return false;
  let depth: number;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    nx /= d;
    nz /= d;
    depth = r - d;
  } else {
    const ex = b.hx - Math.abs(lx);
    const ez = b.hz - Math.abs(lz);
    if (ex < ez) {
      nx = Math.sign(lx) || 1;
      nz = 0;
      depth = ex + r;
    } else {
      nx = 0;
      nz = Math.sign(lz) || 1;
      depth = ez + r;
    }
  }
  out.nx = nx * b.c + nz * b.s;
  out.nz = -nx * b.s + nz * b.c;
  out.depth = depth;
  out.box = b;
  return true;
}

export function boxesOverlap(a: Box, b: Box, pad = 0): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  if (dx * dx + dz * dz > (a.r + b.r + pad) ** 2) return false;
  const axes = [[a.c, -a.s], [a.s, a.c], [b.c, -b.s], [b.s, b.c]];
  for (const [ux, uz] of axes) {
    const ra = a.hx * Math.abs(a.c * ux - a.s * uz) + a.hz * Math.abs(a.s * ux + a.c * uz);
    const rb = b.hx * Math.abs(b.c * ux - b.s * uz) + b.hz * Math.abs(b.s * ux + b.c * uz);
    if (Math.abs(dx * ux + dz * uz) > ra + rb + pad) return false;
  }
  return true;
}

const key = (i: number, j: number) => (i + 4096) * 8192 + j + 4096;

/** Static colliders in a uniform grid. */
export class ColliderGrid {
  cell = 14;
  map = new Map<number, Box[]>();
  all = new Set<Box>();
  /** Grids of things that stand here already but belong to someone else: asked by `free`, never listed by `near`. */
  others: ColliderGrid[] = [];

  add(b: Box): Box {
    this.all.add(b);
    const { cell } = this;
    for (let i = Math.floor((b.x - b.r) / cell); i <= Math.floor((b.x + b.r) / cell); i++) {
      for (let j = Math.floor((b.z - b.r) / cell); j <= Math.floor((b.z + b.r) / cell); j++) {
        const k = key(i, j);
        const a = this.map.get(k);
        if (a) a.push(b);
        else this.map.set(k, [b]);
      }
    }
    return b;
  }

  remove(b: Box) {
    if (!this.all.delete(b)) return;
    const { cell } = this;
    for (let i = Math.floor((b.x - b.r) / cell); i <= Math.floor((b.x + b.r) / cell); i++) {
      for (let j = Math.floor((b.z - b.r) / cell); j <= Math.floor((b.z + b.r) / cell); j++) {
        const k = key(i, j);
        const a = this.map.get(k);
        if (!a) continue;
        const n = a.indexOf(b);
        if (n >= 0) a.splice(n, 1);
        if (!a.length) this.map.delete(k);
      }
    }
  }

  /** Boxes that may touch a small circle around the point. */
  near(x: number, z: number): readonly Box[] {
    return this.map.get(key(Math.floor(x / this.cell), Math.floor(z / this.cell))) ?? NONE;
  }

  /** Open ground that belongs to a landmark: a pitch, a yard, a courtyard. Nothing else may be built or planted there. */
  reserved: Box[] = [];

  free(b: Box, pad: number, ignoreReserved = false): boolean {
    if (!ignoreReserved && this.reserved.some((r) => boxesOverlap(b, r, 0))) return false;
    const R = b.r + pad;
    const { cell } = this;
    for (let i = Math.floor((b.x - R) / cell); i <= Math.floor((b.x + R) / cell); i++) {
      for (let j = Math.floor((b.z - R) / cell); j <= Math.floor((b.z + R) / cell); j++) {
        for (const o of this.near((i + 0.5) * cell, (j + 0.5) * cell)) if (boxesOverlap(b, o, pad)) return false;
      }
    }
    return this.others.every((g) => g.free(b, pad, ignoreReserved));
  }

  /** Is a point inside something at least `y` tall? Used by the camera. */
  blocked(x: number, z: number, y: number): boolean {
    for (const b of this.near(x, z)) {
      if (y > b.y1 || b.r < 1.2) continue;
      const dx = x - b.x;
      const dz = z - b.z;
      if (Math.abs(dx * b.c - dz * b.s) < b.hx + 0.35 && Math.abs(dx * b.s + dz * b.c) < b.hz + 0.35) return true;
    }
    return false;
  }
}
const NONE: Box[] = [];
