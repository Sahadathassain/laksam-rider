import * as THREE from 'three';
import type { Batcher } from '../core/Batcher.ts';
import { makeBox, type ColliderGrid } from '../core/Collision.ts';
import { makeRng } from '../core/math.ts';
import { newSample } from '../core/Path.ts';
import type { Atlas, UV } from './atlas.ts';
import type { Edge, Layout } from './Layout.ts';
import { facing, ghat, institution, landmarks, shed, shelter, vendor } from './landmarks.ts';
import { HX, HZ, SETTLEMENTS, zoneAt } from './mapData.ts';
import { OSM_AREAS, OSM_BUILDINGS } from './osmData.ts';
import { pondDist, type Terrain } from './Terrain.ts';

type V3 = [number, number, number];
const WALLS = [0xe9dcc0, 0xd9e2d2, 0xf0e2c8, 0xc9dbe2, 0xe8c9b4, 0xdedbd0, 0xf2ead6, 0xcfe0c4, 0xe6cfa0, 0xd8c3c9, 0xb9cfd3];
const TRIM = [0xb5482f, 0x3f7a61, 0x35678c, 0xc79a2e, 0x8a3b45, 0xf4f0e4];
const TIN = [0xffffff, 0xe8ecee, 0xc98a6c, 0x8fb7a6, 0x86a9c4, 0xd6d2c8];
const o = newSample();

export interface SitSpot { x: number; y: number; z: number; rot: number; driver?: boolean }

export class Buildings {
  b: Batcher;
  L: Layout;
  T: Terrain;
  col: ColliderGrid;
  atlas: Atlas;
  rng = makeRng(2024);
  /** Where static people sit or stand. */
  sit: SitSpot[] = [];
  stand: SitSpot[] = [];
  /** Vehicles standing at ranks and in the terminal; drawn with the traffic models. */
  parked: { id: string; x: number; y: number; z: number; rot: number }[] = [];
  smoke: V3[] = [];

  constructor(b: Batcher, L: Layout, T: Terrain, col: ColliderGrid, atlas: Atlas) {
    this.b = b;
    this.L = L;
    this.T = T;
    this.col = col;
    this.atlas = atlas;
  }

  /** Footprint is clear of roads, rails, water and other buildings. */
  fits(x: number, z: number, w: number, d: number, rot: number, pad = 0.5, roadGap = 2.4, own = false): boolean {
    const box = makeBox(x, z, w, d, rot);
    if (x > 340 && x < 362 && z > -1530 && z < -1435) return false; // station forecourt stays open
    if (Math.abs(x) > HX - 15 || Math.abs(z) > HZ - 15) return false;
    const { L } = this;
    const nu = Math.max(1, Math.ceil(w / 14));
    const nv = Math.max(1, Math.ceil(d / 14));
    for (let i = 0; i <= nu * 2; i++) {
      for (let j = 0; j <= nv * 2; j++) {
        const u = i / (nu * 2) - 0.5;
        const v = j / (nv * 2) - 0.5;
        const px = x + u * w * box.c + v * d * box.s;
        const pz = z - u * w * box.s + v * d * box.c;
        const r = L.road(px, pz, 26);
        if (r) {
          if (r.d < r.ref.hw + roadGap) return false;
          for (const n of [r.ref.a, r.ref.b]) if (Math.hypot(n.x - px, n.z - pz) < n.R + 1.5) return false;
        }
        if (L.railIndex.nearest(px, pz, 5.5)) return false;
        const k = L.waterIndex.nearest(px, pz, 32);
        if (k && k.d < k.ref.hw + k.ref.bank) return false;
        for (const p of this.T.sites.ponds) if (Math.hypot(p.x - px, p.z - pz) < p.r + 4 && pondDist(p, px, pz) < 2) return false;
      }
    }
    return this.col.free(box, pad, own);
  }

  place(x: number, z: number, w: number, d: number, rot: number, h: number) {
    this.col.add(makeBox(x, z, w, d, rot, -3, h));
    this.b.at(x, -0.15, z, rot);
  }

  /** Spiral out from a wished-for location until the footprint fits. */
  find(x: number, z: number, w: number, d: number, rot: number, pad = 1.5): [number, number] | null {
    for (let i = 0; i < 260; i++) {
      const a = i * 2.4;
      const r = 1.7 * Math.sqrt(i) * 1.6;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (this.fits(px, pz, w, d, rot, pad)) return [px, pz];
    }
    return null;
  }

  img(name: string, x: number, y: number, z: number, w: number, h: number, mat = 'atlas', tilt = 0, color = 0xffffff) {
    const u: UV = this.atlas.uv[name];
    this.b.quad(mat, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z + tilt], [x - w / 2, y + h, z + tilt], color, u);
  }

  window(x: number, y: number, z: number, w = 1.15, h = 1.3) {
    const lit = this.rng.chance(0.45);
    this.img('window', x, y, z + 0.03, w, h, lit ? 'windowLit' : 'atlas');
    this.b.box('plaster', x, y + h + 0.08, z + 0.28, w + 0.5, 0.09, 0.56, 0xd9d3c2, 0.25, false);
  }

  /** Concrete shop-house: open shops or shutters below, flats above. Front faces local +z. */
  shopHouse(x: number, z: number, rot: number, w: number, d: number, floors: number) {
    const { b, rng } = this;
    const g = 3.4;
    const f = 3.05;
    const H = g + (floors - 1) * f;
    this.place(x, z, w, d, rot, H + 2);
    const wall = rng.pick(WALLS);
    const trim = rng.pick(TRIM);
    b.box('plaster', 0, -0.3, 0, w, H + 0.3, d, wall);
    b.box('plaster', 0, -0.3, d / 2 + 0.55, w, 0.48, 1.1, 0xb5afa0);
    const bays = Math.max(1, Math.round(w / 3.4));
    const bw = w / bays;
    const fz = d / 2;
    for (let i = 0; i < bays; i++) {
      const cx = -w / 2 + bw * (i + 0.5);
      const open = rng.chance(0.66);
      const sign = rng.pick(this.atlas.shopSigns);
      if (open) this.img(this.atlas.trade[sign], cx, 0.18, fz + 0.02, bw - 0.36, 2.55, 'lit');
      else this.img(rng.pick(['shutterA', 'shutterB', 'shutterC', 'shutterD']), cx, 0.18, fz + 0.02, bw - 0.36, 2.55);
      b.box('plaster', cx - bw / 2 + 0.16, 0, fz + 0.22, 0.34, 2.8, 0.44, trim);
      this.img(sign, cx, 2.72, fz + 0.62, bw - 0.12, 0.86, 'lit', 0.16);
      if (open && rng.chance(0.55)) {
        // Goods spilling out onto the plinth.
        for (let k = 0; k < 3; k++) {
          const s = rng.range(0.35, 0.6);
          b.box(rng.chance(0.5) ? 'plain' : 'plaster', cx + rng.range(-0.38, 0.38) * bw, 0.18, fz + 0.72, s, s * rng.range(0.6, 1.2), s, rng.pick([0xb8864d, 0x2f7fc1, 0xd9b13a, 0xc34a33, 0x5b8f3c, 0xe8e2d0]));
        }
      }
      if (rng.chance(0.4)) {
        const c = rng.pick([0xc8d2d4, 0xc0805c, 0x4f8d72, 0x3f78a4]);
        b.quad('tin', [cx - bw / 2, 2.35, fz + 2.15], [cx + bw / 2, 2.35, fz + 2.15], [cx + bw / 2, 2.85, fz + 0.5], [cx - bw / 2, 2.85, fz + 0.5], c, [0, 0, bw / 1.6, 1]);
        for (const s of [-1, 1]) b.bar('plain', [cx + (s * bw) / 2.1, 0, fz + 2.1], [cx + (s * bw) / 2.1, 2.36, fz + 2.1], 0.035, 0x6b5a45, 4);
      }
    }
    b.box('plaster', w / 2 - 0.16, 0, fz + 0.22, 0.32, 2.8, 0.44, trim);
    b.box('plaster', 0, 2.62, fz + 0.36, w + 0.1, 0.14, 0.78, 0xcfc8b6, 0.25, false);
    for (let k = 1; k < floors; k++) {
      const y = g + (k - 1) * f;
      b.box('plaster', 0, y - 0.1, 0.12, w + 0.22, 0.2, d + 0.36, trim);
      const balcony = rng.chance(0.42);
      for (let i = 0; i < bays; i++) {
        const cx = -w / 2 + bw * (i + 0.5);
        if (balcony) this.img('blueDoor', cx, y + 0.12, fz + 0.03, 0.95, 2.1);
        this.window(balcony ? cx + 1.15 : cx, y + 0.95, fz, balcony ? 0.8 : 1.3);
      }
      if (balcony) {
        b.box('plaster', 0, y, fz + 0.65, w, 0.12, 1.3, 0xcfc8b6, 0.25, false);
        for (let u = -w / 2 + 0.1; u <= w / 2; u += 0.42) b.box('plain', u, y + 0.12, fz + 1.25, 0.05, 0.85, 0.05, 0x4c5a52);
        b.box('plain', 0, y + 0.95, fz + 1.25, w, 0.07, 0.08, 0x4c5a52);
        if (rng.chance(0.6)) for (let i = 0; i < 4; i++) b.box('plain', rng.range(-0.42, 0.42) * w, y + 0.35, fz + 1.3, 0.7, 0.68, 0.03, rng.pick([0xc33d4c, 0xe8d25c, 0x3b7fb0, 0x4c9a62, 0xf0ece0]));
      }
      for (const s of [-1, 1]) {
        const u = this.atlas.uv.window;
        const X = (s * w) / 2 + s * 0.03;
        for (const zz of [-d / 4, d / 4]) b.quad('atlas', [X, y + 0.95, zz + s * 0.6], [X, y + 0.95, zz - s * 0.6], [X, y + 2.2, zz - s * 0.6], [X, y + 2.2, zz + s * 0.6], 0xffffff, u);
      }
    }
    // Painted advertisements on bare end walls, as on any main road in the country.
    if (floors > 1 && d > 6) for (const s of [-1, 1]) {
      if (!rng.chance(0.5)) continue;
      const X = (s * w) / 2 + s * 0.035;
      const hw = Math.min(d * 0.42, 3.9);
      b.quad('atlas', [X, 0.75, s * hw], [X, 0.75, -s * hw], [X, 0.75 + hw * 0.52, -s * hw], [X, 0.75 + hw * 0.52, s * hw], 0xf2ece0, this.atlas.uv[rng.pick(this.atlas.shopSigns)]);
    }
    // Roof: parapet, stair head, water tank and hopeful rebar.
    for (const [px, pz, pw, pd] of [[0, d / 2 - 0.08, w, 0.16], [0, -d / 2 + 0.08, w, 0.16], [w / 2 - 0.08, 0, 0.16, d], [-w / 2 + 0.08, 0, 0.16, d]]) b.box('plaster', px, H, pz, pw, 0.7, pd, trim);
    if (floors > 1) {
      b.box('plaster', -w * 0.22, H, -d * 0.2, 2.6, 2.3, 2.8, wall);
      b.cyl('plain', w * 0.24, H + 0.5, -d * 0.22, 0.62, 0.62, 1.3, 12, 0x23282b);
      b.box('plaster', w * 0.24, H, -d * 0.22, 1.2, 0.5, 1.2, 0xa9a394);
      if (rng.chance(0.5)) for (const sx of [-1, 1]) for (const dx of [-0.08, 0.08]) b.bar('plain', [(sx * w) / 2 - sx * 0.3 + dx, H, d / 2 - 0.3], [(sx * w) / 2 - sx * 0.3 + dx * 2, H + 1.5, d / 2 - 0.3], 0.018, 0x7c4a30, 3);
    }
  }

  gable(w: number, d: number, y: number, rise: number, over: number, color: number, gableMat: string, gableColor: number, dz = 0) {
    const { b } = this;
    const hw = w / 2 + over;
    const hd = d / 2 + over;
    const e = y - (over * rise) / (d / 2);
    b.quad('tin', [-hw, e, dz + hd], [hw, e, dz + hd], [hw, y + rise, dz], [-hw, y + rise, dz], color, [0, 0, (2 * hw) / 1.6, 1.6]);
    b.quad('tin', [hw, e, dz - hd], [-hw, e, dz - hd], [-hw, y + rise, dz], [hw, y + rise, dz], color, [0, 0, (2 * hw) / 1.6, 1.6]);
    b.tri(gableMat, [w / 2, y, dz + d / 2], [w / 2, y, dz - d / 2], [w / 2, y + rise, dz], gableColor, 0.6);
    b.tri(gableMat, [-w / 2, y, dz - d / 2], [-w / 2, y, dz + d / 2], [-w / 2, y + rise, dz], gableColor, 0.6);
    b.box('tin', 0, y + rise - 0.03, dz, 2 * hw, 0.08, 0.3, color, 0.6);
  }

  /** Village house: raised plinth, gable tin roof, veranda. */
  house(x: number, z: number, rot: number, w: number, d: number) {
    const { b, rng } = this;
    this.place(x, z, w + 0.3, d + 0.3, rot, 4.5);
    const mat = rng.pick(['tin', 'plaster', 'brick', 'tin', 'plaster']);
    const wall = mat === 'brick' ? 0xffffff : mat === 'tin' ? rng.pick(TIN) : rng.pick(WALLS);
    const roof = rng.pick(TIN);
    const s = mat === 'tin' ? 0.6 : mat === 'brick' ? 0.8 : 0.25;
    b.box('dirt', 0, -0.4, 0, w + 0.8, 0.85, d + 0.8, 0xd8cbb8, 0.3);
    const wd = d - 1.7;
    b.box(mat, 0, 0.45, -0.85, w, 2.45, wd, wall, s);
    this.gable(w, wd, 2.9, 1.25, 0.45, roof, mat, wall, -0.85);
    const fz = -0.85 + wd / 2;
    b.quad('tin', [-w / 2 - 0.4, 2.2, d / 2 + 0.35], [w / 2 + 0.4, 2.2, d / 2 + 0.35], [w / 2 + 0.4, 2.75, fz + 0.1], [-w / 2 - 0.4, 2.75, fz + 0.1], roof, [0, 0, w / 1.6, 1]);
    const n = Math.max(3, Math.round(w / 2.4));
    for (let i = 0; i <= n; i++) b.box('plain', -w / 2 + 0.12 + ((w - 0.24) * i) / n, 0.45, d / 2, 0.12, 1.85, 0.12, 0x6d5136);
    this.img(rng.chance(0.5) ? 'door' : 'blueDoor', 0, 0.45, fz + 0.03, 1, 2);
    for (const k of [-1, 1]) this.img('window', k * w * 0.3, 1.2, fz + 0.03, 0.95, 1.1, rng.chance(0.5) ? 'windowLit' : 'atlas');
    b.box('plaster', 0, -0.2, d / 2 + 0.75, 1.5, 0.4, 0.6, 0xa9a08e);
  }

  hay(x: number, z: number) {
    if (!this.fits(x, z, 3, 3, 0, 0.4)) return;
    this.place(x, z, 2.6, 2.6, 0, 3);
    const g = new THREE.SphereGeometry(1.6, 10, 7, 0, 6.3, 0, 1.75);
    this.b.geo('dirt', g, new THREE.Matrix4().makeScale(1, 1.7, 1).setPosition(0, 0.5, 0), 0xffdf8a);
    this.b.bar('plain', [0, 2.6, 0], [0, 4, 0], 0.05, 0x7a5a38, 4);
  }

  teaStall(x: number, z: number, rot: number) {
    const { b, rng } = this;
    this.place(x, z, 3.4, 2.4, rot, 2.8);
    const post = 0x9a7a48;
    for (const [px, pz, h] of [[-1.6, -1.1, 2.2], [1.6, -1.1, 2.2], [-1.6, 1.1, 2.6], [1.6, 1.1, 2.6]]) b.bar('plain', [px, 0, pz], [px, h, pz], 0.055, post);
    b.quad('tin', [-2, 2.75, 1.9], [2, 2.75, 1.9], [2, 2.15, -1.5], [-2, 2.15, -1.5], rng.pick(TIN), [0, 0, 2.5, 2]);
    b.box('tin', 0, 0, -1.15, 3.2, 2.1, 0.06, rng.pick(TIN), 0.6);
    this.img('goods_grocery', 0, 0.75, -1.1, 3, 1.4, 'lit');
    b.box('plain', 0, 0, 0.55, 3, 0.85, 0.7, rng.pick([0x2f7f8f, 0xa9552f, 0x4f7d3f, 0x8a6a42]));
    this.img(rng.pick(this.atlas.shopSigns), 0, 2.42, 1.62, 3, 0.55, 'lit', 0.05);
    // Kettle on a clay stove, glasses, biscuit jars
    b.cyl('plaster', -0.95, 0.85, 0.55, 0.24, 0.28, 0.22, 10, 0x9a6a48);
    b.cyl('steel', -0.95, 1.07, 0.55, 0.13, 0.2, 0.24, 10, 0xb9bdc0);
    for (let i = 0; i < 4; i++) b.cyl('plain', -0.2 + i * 0.32, 0.85, 0.6, 0.1, 0.1, 0.28, 8, [0xd9a441, 0xc8472f, 0xe9dfc0, 0x8a5a33][i]);
    this.smoke.push([x + (-0.95 * b.c + 0.55 * b.s), 1.4, z + (0.95 * b.s + 0.55 * b.c)]);
    for (const [bx, bz, br] of [[-2.6, 1.7, 0.4], [1.2, 2.7, 0]]) {
      const cs = Math.cos(br);
      const sn = Math.sin(br);
      const p = (u: number, y: number, v: number): V3 => [bx + u * cs + v * sn, y, bz - u * sn + v * cs];
      b.quad('plain', p(-0.9, 0.46, 0.17), p(0.9, 0.46, 0.17), p(0.9, 0.46, -0.17), p(-0.9, 0.46, -0.17), 0x8a6a42);
      b.quad('plain', p(-0.9, 0.38, 0.17), p(0.9, 0.38, 0.17), p(0.9, 0.46, 0.17), p(-0.9, 0.46, 0.17), 0x6d5233);
      for (const u of [-0.75, 0.75]) b.bar('plain', p(u, 0, 0), p(u, 0.42, 0), 0.04, 0x6d5233, 4);
      for (const u of [-0.45, 0.4]) {
        if (!rng.chance(0.75)) continue;
        const q = p(u, 0.46, 0);
        this.sit.push({ x: x + q[0] * b.c + q[2] * b.s, y: -0.15, z: z - q[0] * b.s + q[2] * b.c, rot: rot + br + Math.PI + rng.range(-0.3, 0.3) });
      }
    }
  }

  mosque(x: number, z: number, rot: number, big: boolean) {
    const { b } = this;
    const w = big ? 17 : 11;
    const d = big ? 15 : 10;
    const h = big ? 6 : 4.4;
    this.place(x, z, w, d + 3, rot, 16);
    const wall = big ? 0xf4f4ec : 0xe6f0e4;
    const green = 0x1f7a55;
    b.box('plaster', 0, -0.4, 1, w + 1.4, 0.9, d + 3.6, 0xbab4a4);
    b.box('plaster', 0, 0.5, 0, w, h, d, wall);
    b.box('plaster', 0, h + 0.5, 0, w + 0.5, 0.35, d + 0.5, green);
    const n = big ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const cx = ((i - (n - 1) / 2) * w) / n;
      const aw = (w / n) * 0.62;
      b.quad('plain', [cx - aw / 2, 0.5, d / 2 + 0.03], [cx + aw / 2, 0.5, d / 2 + 0.03], [cx + aw / 2, h * 0.62, d / 2 + 0.03], [cx - aw / 2, h * 0.62, d / 2 + 0.03], 0x3a5a4a);
      b.tri('plain', [cx - aw / 2, h * 0.62, d / 2 + 0.03], [cx + aw / 2, h * 0.62, d / 2 + 0.03], [cx, h * 0.62 + aw * 0.6, d / 2 + 0.03], 0x3a5a4a);
      for (const s of [-1, 1]) b.box('plaster', cx + s * (w / n) * 0.46, 0.5, d / 2 + 0.12, 0.35, h, 0.26, wall);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const Z = (i - 1) * (d / 3.2);
        const X = (s * w) / 2 + s * 0.03;
        b.quad('plain', [X, 1.6, Z + s * 0.6], [X, 1.6, Z - s * 0.6], [X, 3.6, Z - s * 0.6], [X, 3.6, Z + s * 0.6], 0x35564a);
      }
    }
    const dome = (dx: number, dy: number, dz: number, r: number, color: number) => {
      b.cyl('plaster', dx, dy, dz, r * 0.98, r * 1.02, r * 0.4, 18, wall);
      const pts = [[1, 0], [1.08, 0.22], [1.06, 0.48], [0.88, 0.8], [0.55, 1.08], [0.22, 1.27], [0.06, 1.42], [0.03, 1.75], [0, 1.8]].map(([a, c]) => new THREE.Vector2(a * r, c * r));
      b.geo('plaster', new THREE.LatheGeometry(pts, 18), new THREE.Matrix4().makeTranslation(dx, dy + r * 0.4, dz), color);
    };
    dome(0, h + 0.8, 0, big ? 3 : 1.9, green);
    if (big) for (const s of [-1, 1]) dome(s * 5.6, h + 0.8, 0, 1.6, green);
    for (const [sx, sz] of big ? [[-1, 1], [1, 1], [-1, -1], [1, -1]] : [[1, 1]]) {
      const mx = sx * (w / 2 - 0.3);
      const mz = sz * (d / 2 - 0.3);
      const mh = big && sz > 0 ? 15 : h + 3.6;
      b.cyl('plaster', mx, 0.4, mz, 0.65, 0.85, mh, 10, wall);
      b.cyl('plaster', mx, mh * 0.72, mz, 1.1, 0.9, 0.35, 10, green);
      b.cyl('plaster', mx, mh, mz, 1.1, 0.9, 0.35, 10, green);
      dome(mx, mh + 0.35, mz, 0.7, green);
    }
  }

  /** A filling station fronting the highway. Its position is modelled, not surveyed. */
  fuelStation(wx: number, wz: number, rot: number) {
    const { b } = this;
    const s = this.find(wx, wz, 18, 22, rot, 1);
    if (!s) return;
    const [x, z] = s;
    b.at(x, -0.12, z, rot);
    b.quad('asphalt', [-10, 0.1, 12], [10, 0.1, 12], [10, 0.1, -8], [-10, 0.1, -8], 0xe2dccf, [0, 0, 3.2, 3.2]);
    for (const px of [-6, 6]) for (const pz of [-1, 5]) {
      b.box('plaster', px, 0, pz, 0.45, 4.8, 0.45, 0xf2f2ee);
      this.col.add(makeBox(x + px * b.c + pz * b.s, z - px * b.s + pz * b.c, 0.6, 0.6, 0, -2, 5));
    }
    b.box('plaster', 0, 4.8, 2, 16, 0.9, 10, 0xf4f4f0, 0.25, false);
    b.box('plain', 0, 4.95, 2, 16.1, 0.55, 10.1, 0xc4202b, 0.25, false);
    this.img('fuel', 0, 4.9, 7.1, 8, 0.75, 'lit');
    for (const px of [-2.6, 2.6]) {
      b.box('plain', px, 0, 2, 1, 1.75, 0.6, 0xc4202b);
      b.box('plain', px, 1.1, 2.31, 0.7, 0.45, 0.02, 0x20282c);
      this.col.add(makeBox(x + px * b.c + 2 * b.s, z - px * b.s + 2 * b.c, 1, 0.6, rot, -2, 2));
    }
    this.place(x - 8.5 * b.s, z - 8.5 * b.c, 12, 5, rot, 4);
    b.box('plaster', 0, 0, 0, 12, 3.6, 5, 0xeef0ea);
    for (const px of [-3.6, 0, 3.6]) this.img(px ? 'window' : 'door', px, px ? 1 : 0, 2.54, px ? 1.8 : 1.1, px ? 1.5 : 2.2, 'windowLit');
  }

  haat(cx: number, cz: number) {
    const { b, rng } = this;
    for (let i = 0; i < 3; i++) {
      const s = this.find(cx + i * 9, cz, 7, 16, 0, 1.2);
      if (!s) continue;
      for (const px of [-3, 3]) for (const pz of [-7, 0, 7]) this.col.add(makeBox(s[0] + px, s[1] + pz, 0.4, 0.4, 0, -2, 3, 'pole'));
      b.at(s[0], -0.15, s[1], Math.PI / 2);
      for (const px of [-7, 0, 7]) for (const pz of [-3, 3]) b.box('plain', px, 0, pz, 0.18, 2.8, 0.18, 0x6d5136);
      this.gable(14.5, 6.4, 2.8, 1.3, 0.4, rng.pick(TIN), 'tin', 0xffffff);
      for (let k = 0; k < 9; k++) {
        const px = rng.range(-6, 6);
        const pz = rng.range(-2.2, 2.2);
        b.cyl('plain', px, 0, pz, 0.55, 0.42, 0.28, 10, 0x9a7a48);
        b.geo('plain', new THREE.SphereGeometry(0.48, 8, 5, 0, 6.3, 0, 1.5), new THREE.Matrix4().makeScale(1, 0.55, 1).setPosition(px, 0.26, pz), rng.pick([0x5b9a35, 0xc93b2b, 0xe0a52e, 0x7b3f8f, 0xd8d2b0]));
      }
      for (let k = 0; k < 4; k++) this.stand.push({ x: s[0] + rng.range(-2.4, 2.4), y: -0.15, z: s[1] + rng.range(-6, 6), rot: rng.range(0, 6.3) });
    }
  }

  tower(x: number, z: number) {
    const s = this.find(x, z, 4, 4, 0, 1);
    if (!s) return;
    this.place(s[0], s[1], 3.4, 3.4, 0, 30);
    const { b } = this;
    const n = 9;
    for (let i = 0; i < n; i++) {
      const y0 = i * 4;
      const r0 = 1.6 - i * 0.14;
      const r1 = 1.6 - (i + 1) * 0.14;
      const c = i % 2 ? 0xf2f2f0 : 0xc8382c;
      const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      P.forEach(([px, pz], k) => {
        const [qx, qz] = P[(k + 1) % 4];
        b.bar('plain', [px * r0, y0, pz * r0], [px * r1, y0 + 4, pz * r1], 0.07, c, 4);
        b.bar('plain', [px * r0, y0, pz * r0], [qx * r1, y0 + 4, qz * r1], 0.04, c, 3);
      });
    }
    for (const a of [0, 2.1, 4.2]) b.box('plain', Math.sin(a) * 0.7, 33, Math.cos(a) * 0.7, 0.35, 2, 0.35, 0xe8e8e8);
  }

  /** Rows of buildings facing a road wherever it runs through a built-up area. */
  street(e: Edge, sd: 1 | -1) {
    const { rng } = this;
    const main = e.type === 'town' || e.type === 'highway';
    let s = e.a.R + 5;
    const end = e.path.length - e.b.R - 5;
    while (s < end) {
      e.path.at(s, o);
      const zone = zoneAt(o.x, o.z);
      if (!zone) {
        s += 12;
        continue;
      }
      const town = zone.kind === 'town';
      const core = town && main && Math.hypot(o.x - zone.x, o.z - zone.z) < zone.r * 0.8;
      const density = core ? (e.type === 'highway' ? 0.72 : 0.93) : town ? 0.55 : main ? 0.4 : 0.26;
      const shop = core || rng.chance(town ? 0.6 : main ? 0.7 : 0.35);
      const w = shop ? rng.pick(core ? [6.8, 7, 10.2, 10.2, 13.6] : [3.6, 6.8, 6.8, 10.2]) : rng.range(7, 10);
      if (!rng.chance(density) || e.crossings.some((c) => Math.abs(c.s - s - w / 2) < c.clear + 8 + w / 2)) {
        s += core ? 6 : 11;
        continue;
      }
      const d = shop ? (core ? rng.range(8.5, 11) : rng.range(5.5, 8)) : 6;
      e.path.at(s + w / 2, o);
      const gap = e.type === 'highway' ? 4.6 : e.type === 'town' ? 3.5 : e.type === 'rural' ? 3 : 2.2;
      const off = e.hw + gap + (shop ? 0 : rng.range(1, 5)) + d / 2;
      const x = o.x + o.tz * off * sd;
      const z = o.z - o.tx * off * sd;
      // Front (local +z) must point back at the road.
      const rot = Math.atan2(-o.tz * sd, o.tx * sd);
      if (this.fits(x, z, w, d, rot, 0.15, Math.min(2.4, gap - 0.4))) {
        if (shop) this.shopHouse(x, z, rot, w, d, core ? rng.pick([1, 2, 2, 3, 3, 4]) : rng.pick([1, 1, 2, town ? 3 : 1]));
        else this.house(x, z, rot, w, 5.6);
        s += w + (core ? rng.pick([0.4, 0.4, 0.8, 3]) : rng.range(2, 9));
      } else s += 3;
    }
  }

  stallsAlong(e: Edge, every: number) {
    const { rng } = this;
    for (let s = e.a.R + 12; s < e.path.length - e.b.R - 12; s += every * rng.range(0.6, 1.5)) {
      if (this.L.onBridge(e, s, 45) || e.crossings.some((c) => Math.abs(c.s - s) < c.clear + 12)) continue;
      const sd = rng.chance(0.5) ? 1 : -1;
      e.path.at(s, o);
      const off = e.hw + (this.L.walkway(e, s) ? 5.4 : 4.6);
      const x = o.x + o.tz * off * sd;
      const z = o.z - o.tx * off * sd;
      const rot = Math.atan2(-o.tz * sd, o.tx * sd);
      if (this.fits(x, z, 5.6, 4.4, rot, 1, 2) && this.T.height(x, z) > -0.75) this.teaStall(x, z, rot);
    }
  }

  /** Mapped footprints, each given a building type that suits its size. */
  private mapped() {
    const { rng } = this;
    const used = new Set([1205403453, 960722299, 956367932, 315573030]);
    let n = 0;
    for (const a of OSM_BUILDINGS) {
      if (used.has(a[5])) continue;
      const f = facing(this, a);
      let ok = this.fits(f.x, f.z, f.w, f.d, f.rot, 0.05, 1.2, true);
      for (let i = 0; i < 4 && !ok; i++) {
        f.w *= 0.88;
        f.d *= 0.88;
        ok = this.fits(f.x, f.z, f.w, f.d, f.rot, 0.05, 1.2, true);
      }
      if (!ok || Math.min(f.w, f.d) < 2.8) continue;
      n++;
      const area = f.w * f.d;
      const college = Math.hypot(f.x - OSM_AREAS.playground[0], f.z - OSM_AREAS.playground[1]) < 110;
      if (college && area > 150) institution(this, f, 2, 0xf0d98a, 0x8a3b45, area > 700 ? 'college' : undefined);
      else if (Math.min(f.w, f.d) > 19) shed(this, f);
      else if (Math.max(f.w, f.d) > 24 && f.d < 16) institution(this, f, rng.int(1, 2), rng.pick(WALLS), rng.pick(TRIM));
      else if (area < 75) this.house(f.x, f.z, f.rot, f.w, f.d);
      else this.shopHouse(f.x, f.z, f.rot, f.w, f.d, rng.int(1, 3));
    }
    return n;
  }

  build() {
    const { L, rng } = this;
    landmarks(this);
    this.mapped();
    this.mosque(...(this.find(-95, -60, 21, 18, Math.PI / 2, 1) ?? [-95, -60]), Math.PI / 2, true);
    this.haat(-20, 130);
    this.haat(170, 1175);
    this.tower(70, 170);
    this.tower(-600, 1100);
    this.tower(260, -1300);
    for (const t of [0.35, 0.62]) {
      const e = L.edges.filter((k) => k.type === 'highway' && k.path.length > 250).sort((u, v) => u.path.at(0).z - v.path.at(0).z);
      const k = e[Math.floor(e.length * t)];
      k.path.at(k.path.length * 0.5, o);
      const sd = t < 0.5 ? 1 : -1;
      const off = k.hw + 14;
      this.fuelStation(o.x + o.tz * off * sd, o.z - o.tx * off * sd, Math.atan2(-o.tz * sd, o.tx * sd));
    }
    // Stepped ghats on the named dighi and the larger tanks.
    for (const p of this.T.sites.ponds) {
      if (!p.poly || p.r < 35) continue;
      const i = p.poly.reduce((m, q, k) => (q[0] + q[1] < p.poly![m][0] + p.poly![m][1] ? k : m), 0);
      for (const k of p.name ? [i, i + 2] : [i]) {
        const a = p.poly[k % p.poly.length];
        const c = p.poly[(k + 1) % p.poly.length];
        const x = (a[0] + c[0]) / 2;
        const z = (a[1] + c[1]) / 2;
        let rot = Math.atan2(c[1] - a[1], -(c[0] - a[0]));
        if (pondDist(p, x + Math.sin(rot) * 3, z + Math.cos(rot) * 3) < 0) rot += Math.PI;
        const r = L.road(x, z, 12);
        if (!r || r.d > r.ref.hw + 4) ghat(this, x, z, rot, p.name ? 12 : 6);
      }
    }
    // Vendors, shelters and ranks take their pavement space before the shop fronts close in.
    for (const e of L.edges) for (const sd of [1, -1] as const) this.street(e, sd);
    for (const e of L.edges) {
      if (e.type !== 'town') continue;
      for (let s = e.a.R + 8; s < e.path.length - e.b.R - 8; s += rng.range(16, 46)) {
        if (!L.walkway(e, s) || !rng.chance(0.6)) continue;
        const sd = rng.chance(0.5) ? 1 : -1;
        e.path.at(s, o);
        const off = e.hw + 2.62;
        const x = o.x + o.tz * off * sd;
        const z = o.z - o.tx * off * sd;
        const rot = Math.atan2(-o.tz * sd, o.tx * sd);
        if (this.col.free(makeBox(x, z, 2.2, 1.3, rot), 0.1)) vendor(this, x, z, rot);
      }
    }
    this.kerbside();
    for (const [x, z] of [[381, 341], [122, -380], [37, 1133]]) {
      const n = L.nodeNear(x, z);
      for (const { e } of n.arms) {
        if (e.type === 'lane' || e.type === 'rural' || e.path.length < 90) continue;
        const atB = e.b === n;
        for (const back of [38, 52]) {
          const s = atB ? e.path.length - e.b.R - back : e.a.R + back;
          const sd = atB ? 1 : -1;
          e.path.at(s, o);
          const off = e.hw + 3.6;
          const px = o.x + o.tz * off * sd;
          const pz = o.z - o.tx * off * sd;
          const rot = Math.atan2(-o.tz * sd, o.tx * sd);
          if (!this.col.free(makeBox(px, pz, 6.2, 2.2, rot), 0.2) || L.road(px, pz, e.hw + 2)) continue;
          shelter(this, px, pz, rot);
          break;
        }
      }
    }
    for (const s of SETTLEMENTS) {
      if (s.kind !== 'village') continue;
      const mq = this.find(s.x + rng.range(-45, 45), s.z + rng.range(-45, 45), 14, 14, Math.PI / 2, 2);
      if (mq) this.mosque(mq[0], mq[1], Math.PI / 2, false);
      this.scatter(s.x, s.z, s.r * 0.95, Math.round(s.r * 0.14), 0);
    }
    // Second row in town: taller flats and a few houses.
    for (const s of SETTLEMENTS) if (s.kind === 'town') this.scatter(s.x, s.z, s.r, Math.round(s.r * 0.2), 0.6);
    for (const p of this.T.sites.pads) {
      const base = Math.atan2(p.road.path.at(p.road.s, o).x - p.x, o.z - p.z);
      const n = rng.int(2, 5);
      for (let i = 0; i < n; i++) {
        const a = base + Math.PI + ((i + 0.5) / n - 0.5) * 4.6;
        const r = p.r * 0.56;
        const x = p.x + Math.sin(a) * r;
        const z = p.z + Math.cos(a) * r;
        const w = rng.range(6.5, 9.5);
        if (this.fits(x, z, w, 6, a + Math.PI, 0.8)) this.house(x, z, a + Math.PI, w, 5.6);
      }
      for (let i = 0; i < 2; i++) this.hay(p.x + rng.range(-0.6, 0.6) * p.r, p.z + rng.range(-0.6, 0.6) * p.r);
    }
    for (const e of L.edges) if (e.type !== 'lane') this.stallsAlong(e, e.type === 'rural' ? 260 : 140);
    this.b.at(0, 0, 0);
  }

  /** Rickshaw, CNG and easy-bike ranks near junctions, bikes outside shops, and people at the shop fronts. */
  private kerbside() {
    const { L, rng } = this;
    const put = (e: Edge, s: number, sd: number, id: string, len: number, wid: number, off: number, turn: number) => {
      e.path.at(s, o);
      const x = o.x + o.tz * off * sd;
      const z = o.z - o.tx * off * sd;
      const rot = o.heading + (sd > 0 ? 0 : Math.PI) + turn;
      const box = makeBox(x, z, wid, len, rot);
      if (!L.walkway(e, s - 2) || !L.walkway(e, s + 2) || !this.col.free(box, 0.12)) return false;
      const near = L.road(x, z, 20);
      if (near && near.ref !== e && near.d < near.ref.hw + 2) return false;
      this.col.add(box);
      this.parked.push({ id, x, z, rot, y: 0.13 });
      return true;
    };
    for (const e of L.edges) {
      if (e.type !== 'town' && e.type !== 'highway') continue;
      const hw = e.hw;
      // Ranks: three to six of a kind, nose to tail behind the footpath, close to a junction.
      for (const [at, dir] of [[e.a.R + 16, 1], [e.path.length - e.b.R - 16, -1]]) {
        if (e.path.length < 90 || !rng.chance(0.62)) continue;
        const sd = rng.chance(0.5) ? 1 : -1;
        const id = rng.pick(e.type === 'highway' ? ['cng', 'easybike', 'cng'] : ['rickshawidle', 'rickshawidle', 'easybike', 'mishuk', 'cng']);
        const [len, wid] = ({ cng: [2.7, 1.3], easybike: [3, 1.26], mishuk: [2.4, 1.05], rickshawidle: [2.5, 1] } as Record<string, number[]>)[id];
        const n = rng.int(3, 6);
        for (let i = 0; i < n; i++) {
          const s = at + dir * i * (len + 0.55);
          const off = hw + 2.12 + wid / 2;
          if (put(e, s, sd, id, len, wid, off, rng.range(-0.05, 0.05)) && i % 2 === 0) {
            // The driver waits beside it.
            e.path.at(s + 0.6, o);
            const w = off + wid / 2 + 0.36;
            this.stand.push({ x: o.x + o.tz * w * sd, y: 0.13, z: o.z - o.tx * w * sd, rot: o.heading + rng.range(1, 5), driver: true });
          }
        }
      }
      for (const sd of [1, -1]) {
        for (let s = e.a.R + 9; s < e.path.length - e.b.R - 9; s += rng.range(2.6, 7.5)) {
          if (!L.walkway(e, s)) continue;
          e.path.at(s, o);
          // Only outside a building.
          const fx = o.x + o.tz * (hw + 6) * sd;
          const fz = o.z - o.tx * (hw + 6) * sd;
          if (!this.col.near(fx, fz).some((b) => b.r > 3 && Math.abs((fx - b.x) * b.c - (fz - b.z) * b.s) < b.hx && Math.abs((fx - b.x) * b.s + (fz - b.z) * b.c) < b.hz)) continue;
          if (rng.chance(0.22)) for (let i = 0, n = rng.int(1, 4); i < n; i++) put(e, s + i * 0.95, sd, 'motorbikeidle', 1.5, 0.75, hw + 2.75, Math.PI / 2 - 0.35 + rng.range(-0.08, 0.08));
          else if (rng.chance(0.68)) {
            // One to three customers facing the counter.
            for (let i = 0, n = rng.int(1, 3); i < n; i++) {
              const u = s + i * 0.75 + rng.range(-0.1, 0.1);
              const v = hw + rng.range(2.3, 2.95);
              e.path.at(u, o);
              const x = o.x + o.tz * v * sd;
              const z = o.z - o.tx * v * sd;
              if (this.col.free(makeBox(x, z, 0.5, 0.5, 0), 0.05)) this.stand.push({ x, y: 0.13, z, rot: Math.atan2(o.tz * sd, -o.tx * sd) + rng.range(-0.5, 0.5) + (rng.chance(0.2) ? Math.PI : 0) });
            }
          }
        }
      }
    }
  }

  private scatter(cx: number, cz: number, R: number, want: number, flats: number) {
    const { rng } = this;
    for (let i = 0, n = 0; i < want * 8 && n < want; i++) {
      const a = rng.range(0, 6.283);
      const r = Math.sqrt(rng.next()) * R;
      const flat = rng.chance(flats);
      const w = flat ? rng.pick([10.2, 13.6]) : rng.range(7, 10);
      const d = flat ? 10 : 6.5;
      const rot = rng.int(0, 3) * (Math.PI / 2) + rng.range(-0.12, 0.12);
      const x = cx + Math.sin(a) * r;
      const z = cz + Math.cos(a) * r;
      if (!this.fits(x, z, w, d, rot, 1.7, 5)) continue;
      if (flat) this.shopHouse(x, z, rot, w, d, rng.int(2, 5));
      else this.house(x, z, rot, w, 6);
      n++;
    }
  }
}
