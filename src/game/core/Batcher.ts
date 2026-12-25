import * as THREE from 'three';

type V3 = [number, number, number];
/** Vertices packed as they arrive: position, uv and colour as floats, normals as signed bytes. */
interface Bucket { f: Float32Array; nor: Int8Array; n: number }
const F = 8;
const colors = new Map<number, THREE.Color>();
const toColor = (hex: number) => {
  let c = colors.get(hex);
  if (!c) colors.set(hex, (c = new THREE.Color(hex)));
  return c;
};

/**
 * Collects static geometry and merges it per material per map chunk, so the
 * whole town renders in a few dozen culled draw calls.
 * Coordinates are local to the current frame set with `at()`.
 */
export class Batcher {
  chunk: number;
  buckets = new Map<string, Bucket>();
  ox = 0;
  oy = 0;
  oz = 0;
  c = 1;
  s = 0;
  constructor(chunk = 250) {
    this.chunk = chunk;
  }

  at(x: number, y: number, z: number, rot = 0) {
    this.ox = x;
    this.oy = y;
    this.oz = z;
    this.c = Math.cos(rot);
    this.s = Math.sin(rot);
    return this;
  }

  /**
   * Which version of the chunk the next shapes belong to: 'A' always drawn, 'N' only when near, 'F' only from afar,
   * 'B' near and, in plain colours, from afar too.
   */
  lvl: 'A' | 'N' | 'F' | 'B' = 'A';
  /** Leave out everything that is only seen close up. */
  farOnly = false;
  private two: Bucket | null = null;
  private tint: THREE.Color | null = null;
  private bucket(mat: string, x: number, z: number) {
    const cell = `${Math.floor(x / this.chunk)}|${Math.floor(z / this.chunk)}`;
    this.two = null;
    if (this.lvl === 'B') {
      const f = FAR[mat] ?? ['plain', 0xffffff];
      this.two = this.open(`${f[0]}|${cell}|F`);
      this.tint = toColor(f[1]);
      if (this.farOnly) return VOID;
    }
    if (this.farOnly && this.lvl === 'N') return VOID;
    return this.open(`${mat}|${cell}|${this.lvl === 'B' ? 'N' : this.lvl}`);
  }
  private open(k: string) {
    let b = this.buckets.get(k);
    if (!b) this.buckets.set(k, (b = { f: new Float32Array(512 * F), nor: new Int8Array(512 * 4), n: 0 }));
    return b;
  }

  private push(b: Bucket, p: V3, n: V3, u: number, v: number, col: THREE.Color) {
    if (b !== VOID) this.put(b, p, n, u, v, col.r, col.g, col.b);
    if (this.two) this.put(this.two, p, n, u, v, col.r * this.tint!.r, col.g * this.tint!.g, col.b * this.tint!.b);
  }

  private put(b: Bucket, p: V3, n: V3, u: number, v: number, cr: number, cg: number, cb: number) {
    const { c, s } = this;
    if (b.n * F === b.f.length) {
      const f = new Float32Array(b.f.length * 2);
      const nor = new Int8Array(b.nor.length * 2);
      f.set(b.f);
      nor.set(b.nor);
      b.f = f;
      b.nor = nor;
    }
    const { f } = b;
    let i = b.n * F;
    f[i++] = this.ox + p[0] * c + p[2] * s;
    f[i++] = this.oy + p[1];
    f[i++] = this.oz - p[0] * s + p[2] * c;
    f[i++] = u;
    f[i++] = v;
    f[i++] = cr;
    f[i++] = cg;
    f[i] = cb;
    i = b.n * 4;
    b.nor[i] = (n[0] * c + n[2] * s) * 127;
    b.nor[i + 1] = n[1] * 127;
    b.nor[i + 2] = (-n[0] * s + n[2] * c) * 127;
    b.n++;
  }

  /** Counter-clockwise quad. `uv` = [u0, v0, u1, v1] with a at (u0,v0), c at (u1,v1). */
  quad(mat: string, a: V3, b: V3, c: V3, d: V3, color = 0xffffff, uv: number[] = [0, 0, 1, 1], normal?: V3) {
    const k = this.bucket(mat, this.ox + a[0] * this.c + a[2] * this.s, this.oz - a[0] * this.s + a[2] * this.c);
    const n = normal ?? faceNormal(a, b, d);
    const col = toColor(color);
    this.push(k, a, n, uv[0], uv[1], col);
    this.push(k, b, n, uv[2], uv[1], col);
    this.push(k, c, n, uv[2], uv[3], col);
    this.push(k, a, n, uv[0], uv[1], col);
    this.push(k, c, n, uv[2], uv[3], col);
    this.push(k, d, n, uv[0], uv[3], col);
  }

  /**
   * An upright wall. Splash and dust darken its foot and years of rain its head, as on every plastered building here;
   * from afar it is one plain face.
   */
  wall(mat: string, a: V3, b: V3, c: V3, d: V3, color: number, uv: number[]) {
    const lvl = this.lvl;
    if (lvl === 'B') {
      this.lvl = 'F';
      const f = FAR[mat] ?? ['plain', 0xffffff];
      const t = toColor(f[1]);
      const k = toColor(color);
      if (f[0] === 'plain') this.quad('plain', a, b, c, d, mixed(k.r * t.r, k.g * t.g, k.b * t.b));
      else this.quad(f[0], a, b, c, d, color, uv);
      this.lvl = 'N';
    }
    if (!(this.farOnly && this.lvl === 'N')) {
      const h = d[1] - a[1];
      const foot = Math.min(1.1, h * 0.3) / h;
      const head = 1 - Math.min(0.7, h * 0.18) / h;
      const n = faceNormal(a, b, d);
      const k = this.bucket(mat, this.ox + a[0] * this.c + a[2] * this.s, this.oz - a[0] * this.s + a[2] * this.c);
      const base = toColor(color);
      const at = (p: V3, q: V3, t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
      const rows: [number, THREE.Color][] = [[0, tmpA.copy(base).multiply(FOOT)], [foot, tmpB.copy(base)], [head, tmpB], [1, tmpC.copy(base).multiply(HEAD)]];
      for (let i = 0; i < 3; i++) {
        const [t0, c0] = rows[i];
        const [t1, c1] = rows[i + 1];
        const v0 = uv[1] + (uv[3] - uv[1]) * t0;
        const v1 = uv[1] + (uv[3] - uv[1]) * t1;
        const [p, q, r, s] = [at(a, d, t0), at(b, c, t0), at(b, c, t1), at(a, d, t1)];
        this.push(k, p, n, uv[0], v0, c0);
        this.push(k, q, n, uv[2], v0, c0);
        this.push(k, r, n, uv[2], v1, c1);
        this.push(k, p, n, uv[0], v0, c0);
        this.push(k, r, n, uv[2], v1, c1);
        this.push(k, s, n, uv[0], v1, c1);
      }
    }
    this.lvl = lvl;
  }

  tri(mat: string, a: V3, b: V3, c: V3, color = 0xffffff, scale = 0.25) {
    const k = this.bucket(mat, this.ox + a[0] * this.c + a[2] * this.s, this.oz - a[0] * this.s + a[2] * this.c);
    const n = faceNormal(a, b, c);
    const col = toColor(color);
    for (const p of [a, b, c]) this.push(k, p, n, (Math.abs(n[1]) > 0.7 ? p[0] : p[0] + p[2]) * scale, (Math.abs(n[1]) > 0.7 ? p[2] : p[1]) * scale, col);
  }

  /** Box with its base at y. UVs are in metres multiplied by `scale`. */
  box(mat: string, x: number, y: number, z: number, w: number, h: number, d: number, color = 0xffffff, scale = 0.25, noBottom = true) {
    const x0 = x - w / 2;
    const x1 = x + w / 2;
    const z0 = z - d / 2;
    const z1 = z + d / 2;
    const y1 = y + h;
    const W = w * scale;
    const H = h * scale;
    const D = d * scale;
    const o = (x + z) * 0.37;
    const side = h > 2 && WEAR.has(mat) && this.lvl !== 'F' ? this.wall : this.quad;
    side.call(this, mat, [x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], color, [o, 0, o + W, H]);
    side.call(this, mat, [x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], color, [o, 0, o + W, H]);
    side.call(this, mat, [x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], color, [o, 0, o + D, H]);
    side.call(this, mat, [x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], color, [o, 0, o + D, H]);
    this.quad(mat, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], color, [o, 0, o + W, D]);
    if (!noBottom) this.quad(mat, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], color, [o, 0, o + W, D]);
  }

  /** Any indexed or plain geometry, transformed by `m` inside the current frame. */
  geo(mat: string, g: THREE.BufferGeometry, m: THREE.Matrix4 | null, color = 0xffffff) {
    const src = g.index ? g.toNonIndexed() : g;
    const p = src.getAttribute('position');
    const n = src.getAttribute('normal');
    const uv = src.getAttribute('uv');
    const e = m ? m.elements : null;
    const b = this.bucket(mat, this.ox + (e ? e[12] * this.c + e[14] * this.s : 0), this.oz + (e ? -e[12] * this.s + e[14] * this.c : 0));
    const nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null;
    const v = new THREE.Vector3();
    const w = new THREE.Vector3();
    const col = toColor(color);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      w.fromBufferAttribute(n, i);
      if (m) {
        v.applyMatrix4(m);
        w.applyMatrix3(nm!).normalize();
      }
      this.push(b, [v.x, v.y, v.z], [w.x, w.y, w.z], uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, col);
    }
  }

  cyl(mat: string, x: number, y: number, z: number, rTop: number, rBot: number, h: number, seg = 8, color = 0xffffff) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, false);
    this.geo(mat, g, new THREE.Matrix4().makeTranslation(x, y + h / 2, z), color);
  }

  /** Thin round bar between two points. */
  bar(mat: string, a: V3, b: V3, r: number, color = 0xffffff, seg = 5) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const len = A.distanceTo(B);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    this.geo(mat, new THREE.CylinderGeometry(r, r, len, seg, 1, true), m, color);
  }

  /** Everything collected so far as plain arrays, ready to be sent between threads. */
  take(): Batch[] {
    const out: Batch[] = [];
    for (const [k, b] of this.buckets) {
      if (!b.n) continue;
      const [mat, , , lvl] = k.split('|');
      const p = b.f;
      let [x0, y0, z0, x1, y1, z1] = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      for (let i = 0; i < b.n * F; i += F) {
        x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]);
        y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
        z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]);
      }
      out.push({ mat, lvl: lvl as Batch['lvl'], f: b.f.slice(0, b.n * F), nor: b.nor.slice(0, b.n * 4), s: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2] });
    }
    this.buckets.clear();
    return out;
  }
}

/** Geometry of one material in one chunk. `s` is its bounding sphere. */
export interface Batch { mat: string; lvl: 'A' | 'N' | 'F'; f: Float32Array<ArrayBuffer>; nor: Int8Array<ArrayBuffer>; s: number[] }
const WEAR = new Set(['plaster', 'brick', 'tin']);
const FOOT = new THREE.Color(0.5, 0.45, 0.38);
const HEAD = new THREE.Color(0.7, 0.7, 0.67);
const tmpA = new THREE.Color();
const tmpB = new THREE.Color();
const tmpC = new THREE.Color();
/** Hex for a colour given in linear light. */
const mixed = (r: number, g: number, b: number) => tmpC.setRGB(r, g, b).getHex();
const VOID: Bucket = { f: new Float32Array(0), nor: new Int8Array(0), n: 0 };
/** From afar the wall and roof textures blur into their average colour, so one plain material serves for all of them. */
const FAR: Record<string, [string, number]> = {
  plaster: ['plain', 0xeeeae2], brick: ['plain', 0xb0705a], tin: ['plain', 0xd2d6d6], dirt: ['plain', 0xb49a78], paving: ['plain', 0xc8c0b0],
  atlas: ['atlas', 0xffffff], lit: ['lit', 0xffffff], windowLit: ['lit', 0xffffff], names: ['names', 0xffffff],
};

export function toMesh(b: Batch, mats: Record<string, THREE.Material>, noShadow: Set<string>) {
      const { mat } = b;
      if (!mats[mat]) throw new Error(`Unknown material ${mat}`);
      const g = new THREE.BufferGeometry();
      const f = new THREE.InterleavedBuffer(b.f, F);
      g.setAttribute('position', new THREE.InterleavedBufferAttribute(f, 3, 0));
      g.setAttribute('uv', new THREE.InterleavedBufferAttribute(f, 2, 3));
      g.setAttribute('color', new THREE.InterleavedBufferAttribute(f, 3, 5));
      g.setAttribute('normal', new THREE.BufferAttribute(b.nor, 4, true));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(b.s[0], b.s[1], b.s[2]), b.s[3]);
      const m = new THREE.Mesh(g, mats[mat]);
      m.name = mat;
      m.castShadow = b.lvl !== 'F' && !noShadow.has(mat);
      m.receiveShadow = b.lvl !== 'F';
      m.matrixAutoUpdate = false;
      return m;
}

function faceNormal(a: V3, b: V3, c: V3): V3 {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const x = uy * vz - uz * vy;
  const y = uz * vx - ux * vz;
  const z = ux * vy - uy * vx;
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}
