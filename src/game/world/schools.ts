import * as THREE from 'three';
import { makeBox } from '../core/Collision.ts';
import type { Buildings } from './buildings.ts';

export type SiteKind = 'primary' | 'high' | 'college' | 'madrasa' | 'office' | 'parishad' | 'municipality';
export interface Look { floors: number; wall: number; trim: number; roof: 'flat' | 'tin'; front: 'columns' | 'arches' | 'grille'; stair: -1 | 0 | 1; porch: boolean; dome: boolean; brick: boolean; steel?: boolean }
interface Frame { x: number; z: number; w: number; d: number; rot: number }

const WALL = [0xf0d98a, 0xe9dcc0, 0xcfe0c4, 0xf2c9a4, 0xbfd6e0, 0xf4f0e2, 0xe3b7a0, 0xd8cbe0, 0xf5e6a8, 0xc9d8b0, 0xe8d2b0];
const TRIM = [0x8a3b45, 0x3f7a61, 0x35678c, 0xb5482f, 0xf4f0e4, 0x6d5a8a, 0xc79a2e];

/** Known from OpenStreetMap or a licensed photograph; see assets/reference/laksam. Everything else is a modelled design. */
const KNOWN: Record<string, Partial<Look>> = {
  bhakadda: { floors: 2, roof: 'flat' },
  bhakaddaprimary: { floors: 1 },
  // Photo of 2013: long single-storey offices, pink with white trim, behind a green steel gate.
  parishad: { floors: 1, wall: 0xe2a3a0, trim: 0xf6f1e6, steel: true },
};

/**
 * How an institution is drawn. The `n`-th of its kind gets the `n`-th combination, so no two of a kind look the same.
 * Type decides the family: tin-roofed or low blocks for primary schools, taller ones with a porch for high schools
 * and colleges, arches and a dome for madrasahs.
 */
export function lookOf(id: string, kind: string, n: number): Look {
  const wall = WALL[n % WALL.length];
  const trim = TRIM[(n * 3 + Math.floor(n / WALL.length)) % TRIM.length];
  const stair = ([-1, 0, 1] as const)[(n + Math.floor(n / 4)) % 3];
  let k: Look;
  if (kind === 'primary') {
    const tin = n % 5 === 3;
    k = { floors: tin ? 1 : 1 + ((n * 2 + 1) % 3), wall, trim, roof: tin ? 'tin' : 'flat', front: (['columns', 'grille', 'columns', 'arches'] as const)[n % 4], stair: tin ? 0 : stair, porch: false, dome: false, brick: n % 3 === 1 };
  } else if (kind === 'high') k = { floors: 2 + (n % 3), wall, trim, roof: 'flat', front: (['columns', 'arches', 'grille'] as const)[n % 3], stair, porch: n % 2 === 0, dome: false, brick: n % 4 === 1 };
  else if (kind === 'college') k = { floors: 3 + (n % 2), wall, trim, roof: 'flat', front: n % 2 ? 'columns' : 'arches', stair, porch: true, dome: false, brick: n % 3 === 0 };
  else if (kind === 'madrasa') k = { floors: 2 + (n % 2), wall: [0xf3f4ea, 0xdcebd8, 0xf0e8cc, 0xcfe3e0, 0xf6efe0][n % 5], trim: [0x1f7a55, 0x2c6e6a, 0x3c8a3f][n % 3], roof: 'flat', front: 'arches', stair, porch: n % 2 === 1, dome: true, brick: false };
  else if (kind === 'municipality') k = { floors: 3, wall: 0xf4f1e6, trim: 0x2c6e6a, roof: 'flat', front: 'columns', stair: 1, porch: true, dome: false, brick: false };
  else k = { floors: 2, wall: [0xf2efe4, 0xdfe8ea, 0xefe2c6, 0xe4dfe8, 0xd9e6d6][n % 5], trim: [0x3f7a8a, 0x8a3b45, 0x35678c, 0x3f7a61][n % 4], roof: 'flat', front: n % 2 ? 'grille' : 'columns', stair, porch: n % 3 === 0, dome: false, brick: n % 4 === 2 };
  return { ...k, ...KNOWN[id] };
}

const FH = 3.35;
/** A school, college, madrasah or office on its footprint, front to +z. */
export function academy(B: Buildings, f: Frame, k: Look, sign: string) {
  const { b } = B;
  const { w, d } = f;
  const { floors, wall, trim } = k;
  const deep = Math.min(2.3, d * 0.3);
  const body = d - deep;
  const bz = -deep / 2;
  const fz = bz + body / 2;
  const top = 0.5 + floors * FH;
  B.place(f.x, f.z, w, d, f.rot, top + 1);
  const lvl = b.lvl;
  b.lvl = 'B';
  b.box('plaster', 0, -0.4, 0, w + 0.6, 0.9, d + 0.6, 0xb8b1a0);
  b.box('plaster', 0, 0.5, bz, w, floors * FH, body, wall);
  if (k.brick) for (const s of [-1, 1]) b.box('brick', (s * w) / 2, 0.5, bz, 0.3, floors * FH, body + 0.1, 0xffffff, 0.8);
  const n = Math.max(2, Math.round(w / (k.front === 'arches' ? 3.1 : 3.6)));
  const bay = w / n;
  for (let l = 0; l < floors; l++) {
    const y = 0.5 + l * FH;
    b.lvl = 'B';
    if (l < floors - 1 || k.roof === 'flat') b.box('plaster', 0, y + FH - 0.25, 0, w + 0.5, 0.28, d + 0.4, trim, 0.25, false);
    b.lvl = 'N';
    if (l) {
      if (k.front === 'grille') for (let r = 0; r < 4; r++) b.box('plain', 0, y + 0.15 + r * 0.24, d / 2 - 0.12, w, 0.05, 0.05, trim, 0.25, false);
      else b.box('plaster', 0, y, d / 2 - 0.12, w, 0.85, 0.12, wall);
    }
    for (let i = 0; i <= n; i++) {
      const px = -w / 2 + bay * i;
      const col = k.front === 'grille' ? wall : trim;
      if (k.front === 'arches') b.cyl('plaster', Math.max(-w / 2 + 0.2, Math.min(w / 2 - 0.2, px)), y, d / 2 - 0.2, 0.17, 0.2, FH - 0.2, 8, trim);
      else b.box('plaster', Math.max(-w / 2 + 0.15, Math.min(w / 2 - 0.15, px)), y, d / 2 - 0.15, 0.3, FH, 0.3, col);
      if (i === n) break;
      const cx = px + bay / 2;
      if (k.front === 'arches') {
        const r = bay / 2 - 0.18;
        b.geo('plaster', new THREE.TorusGeometry(r, 0.1, 3, 7, Math.PI), new THREE.Matrix4().makeTranslation(cx, y + FH - 0.35 - r, d / 2 - 0.2), wall);
        b.box('plaster', cx, y + FH - 0.42, d / 2 - 0.2, bay, 0.2, 0.18, wall);
      }
      if (i % 3 === 1) B.img('blueDoor', cx, y, fz + 0.03, 1.05, 2.15);
      else B.img('window', cx, y + 0.85, fz + 0.03, 1.5, 1.35, B.rng.chance(0.3) ? 'windowLit' : 'atlas');
      const u = B.atlas.uv.window;
      const rz = -d / 2 - 0.03;
      b.quad('atlas', [cx + 0.75, y + 0.9, rz], [cx - 0.75, y + 0.9, rz], [cx - 0.75, y + 2.2, rz], [cx + 0.75, y + 2.2, rz], 0xffffff, u);
    }
  }
  b.lvl = 'B';
  if (k.roof === 'tin') B.gable(w, d, top, Math.min(2.6, d * 0.24), 0.5, 0xc07a60, 'plaster', wall);
  else {
    b.quad('plaster', [-w / 2, top + 0.05, d / 2], [w / 2, top + 0.05, d / 2], [w / 2, top + 0.05, -d / 2], [-w / 2, top + 0.05, -d / 2], 0xb9b3a4, [0, 0, w / 4, d / 4]);
    for (const [px, pz, pw, pd] of [[0, d / 2 - 0.1, w, 0.2], [0, -d / 2 + 0.1, w, 0.2], [w / 2 - 0.1, 0, 0.2, d], [-w / 2 + 0.1, 0, 0.2, d]]) b.box('plaster', px, top, pz, pw, 0.75, pd, wall);
    // The stair rises through the roof at one end.
    if (k.stair) {
      const sx = k.stair * (w / 2 - 1.7);
      b.box(k.brick ? 'brick' : 'plaster', sx, top, bz, 3.2, 2.5, Math.min(4.6, body), k.brick ? 0xffffff : wall, k.brick ? 0.8 : 0.25);
      b.box('plaster', sx, top + 2.5, bz, 3.6, 0.2, Math.min(5, body + 0.4), trim, 0.25, false);
    }
    b.lvl = 'N';
    b.cyl('plain', (k.stair || 1) * -w * 0.3, top + 0.1, -d * 0.15, 0.75, 0.75, 1.5, 10, 0x23282b);
  }
  const face = d / 2;
  // Some fronts stand right at the roadside; those get no porch.
  const room = (u: number) => {
    const [x, z] = spot(f, u, face + 2.7);
    const r = B.L.road(x, z, 14);
    return !r || r.d > r.ref.hw + 1;
  };
  if (k.porch && [-0.5, 0, 0.5].every((u) => room(u * Math.min(7, w * 0.35)))) {
    const pw = Math.min(7, w * 0.35);
    b.lvl = 'B';
    b.box('plaster', 0, 3.3, face + 1.3, pw, 0.5, 2.8, trim, 0.25, false);
    b.lvl = 'N';
    for (const s of [-1, 1]) {
      b.box('plaster', s * (pw / 2 - 0.3), -0.3, face + 2.3, 0.42, 3.6, 0.42, wall);
      b.box('plaster', s * (pw / 2 - 0.3), -0.3, face + 0.4, 0.42, 3.6, 0.42, wall);
    }
    b.box('plaster', 0, 0, face + 0.8, pw - 1.2, 0.35, 1.2, 0xb8b1a0);
    const [x, z] = spot(f, 0, face + 1.5);
    B.col.add(makeBox(x, z, pw, 2.4, f.rot, -3, 3.4));
  }
  if (k.dome) {
    b.lvl = 'B';
    const r = Math.min(2.1, d * 0.2);
    b.cyl('plaster', 0, top + 0.05, 0, r, r * 1.03, 0.9, 14, wall);
    b.geo('plaster', new THREE.SphereGeometry(r, 14, 7, 0, 6.2832, 0, 1.5708), new THREE.Matrix4().makeScale(1, 1.2, 1).setPosition(0, top + 0.95, 0), trim);
    b.lvl = 'N';
    b.cyl('plain', 0, top + 0.9 + r * 1.2, 0, 0.02, 0.05, 0.9, 5, 0xd8b04a);
    for (const s of [-1, 1]) {
      b.cyl('plaster', s * (w / 2 - 0.45), top, face - 0.45, 0.3, 0.36, 1.9, 8, wall);
      b.geo('plaster', new THREE.SphereGeometry(0.42, 8, 5), new THREE.Matrix4().makeTranslation(s * (w / 2 - 0.45), top + 2.1, face - 0.45), trim);
    }
  }
  b.lvl = 'N';
  const sw = Math.min(w * 0.7, 9.5);
  const sy = k.dome || k.roof === 'tin' ? 0.5 + (floors - 1) * FH + 2.35 : top + 0.6;
  const sz = face + (k.dome || k.roof === 'tin' ? 0.12 : 0.03);
  const h = Math.min(sw / 5.6, k.dome || k.roof === 'tin' ? 0.95 : 9);
  b.box('plain', 0, sy - 0.12, sz - 0.07, h * 5.6 + 0.3, h + 0.24, 0.1, 0x33383a);
  B.img(sign, 0, sy, sz + 0.02, h * 5.6, h, 'names');
  b.lvl = lvl;
}
const spot = (f: Frame, u: number, v: number): [number, number] => [f.x + u * Math.cos(f.rot) + v * Math.sin(f.rot), f.z - u * Math.sin(f.rot) + v * Math.cos(f.rot)];

/** Green steel portal with the name in red, as photographed at the Upazila Parishad. */
function portal(B: Buildings, u: number, v: number, gate: number, sign: string) {
  const { b } = B;
  b.box('plain', u, 3.4, v, gate + 0.8, 1.15, 0.4, 0x245238, 0.25, false);
  b.tri('plain', [u - gate / 2 - 0.4, 4.55, v + 0.2], [u + gate / 2 + 0.4, 4.55, v + 0.2], [u, 4.95, v + 0.2], 0x245238);
  B.img(sign, u, 3.52, v + 0.22, gate, 0.93, 'names');
}
/** The portal by itself, for a compound whose front leaves no room for a yard: as far out as the road allows. */
export function gateOnly(B: Buildings, f: Frame, sign: string) {
  const { b } = B;
  const gate = 5;
  for (const v of [6, 5, 4, 3, 2.2, 1.6]) {
    const ends = [-1, 1].map((s) => spot(f, s * 2.9, f.d / 2 + v));
    if (!ends.every(([x, z]) => { const r = B.L.road(x, z, 14); return !r || r.d > r.ref.hw + 0.7; })) continue;
    b.at(f.x, -0.15, f.z, f.rot);
    b.lvl = 'N';
    for (const s of [-1, 1]) {
      const [x, z] = spot(f, s * (gate / 2 + 0.1), f.d / 2 + v);
      B.col.add(makeBox(x, z, 0.5, 0.5, f.rot, -1, 4));
      b.box('plain', s * (gate / 2 + 0.1), -0.3, f.d / 2 + v, 0.45, 4, 0.45, 0x245238);
    }
    portal(B, 0, f.d / 2 + v, gate, sign);
    b.lvl = 'A';
    return;
  }
}

/** The part of a site's ground in front of the building, as a box. */
export const yardOf = (x: number, z: number, w: number, d: number, rot: number, yard: number): Frame => {
  const v = d / 2 + yard / 2;
  return { x: x + v * Math.sin(rot), z: z + v * Math.cos(rot), w: w + 5, d: yard, rot };
};

/** Gate, boundary wall, flag, and the field and monument where there is room. The ground was checked to be free offline. */
export function yard(B: Buildings, f: Frame, depth: number, k: Look, kind: string, sign: string) {
  const { b, rng } = B;
  const g = yardOf(f.x, f.z, f.w, f.d, f.rot, depth);
  const [hw, hd] = [g.w / 2, g.d / 2];
  const y = -0.15;
  const gate = Math.min(5, g.w * 0.4);
  const wall = (u0: number, v0: number, u1: number, v1: number) => {
    const len = Math.abs(u1 - u0) + Math.abs(v1 - v0);
    if (len < 0.8) return;
    const side = u0 === u1;
    const [x, z] = spot(g, (u0 + u1) / 2, (v0 + v1) / 2);
    B.col.add(makeBox(x, z, side ? 0.24 : len, side ? len : 0.24, f.rot, -2, 1.7));
    b.box('plaster', (u0 + u1) / 2, -0.4, (v0 + v1) / 2, side ? 0.2 : len, 1.85, side ? len : 0.2, k.brick ? 0xb9694c : k.wall);
    b.box('plaster', (u0 + u1) / 2, 1.45, (v0 + v1) / 2, side ? 0.32 : len, 0.12, side ? len : 0.32, k.trim, 0.25, false);
  };
  const lvl = b.lvl;
  b.lvl = 'N';
  b.at(g.x, y, g.z, f.rot);
  const front = hd - 0.3;
  for (const s of [-1, 1]) {
    wall(s * hw, front, (s * gate) / 2, front);
    wall(s * hw, -hd + 0.4, s * hw, front);
    const [x, z] = spot(g, (s * gate) / 2, front);
    B.col.add(makeBox(x, z, 0.6, 0.6, f.rot, -1, 4));
    b.box(k.steel ? 'plain' : 'plaster', (s * gate) / 2, -0.3, front, 0.55, 4, 0.55, k.steel ? 0x245238 : k.wall);
  }
  if (k.steel) portal(B, 0, front, gate, sign);
  else {
    b.box('plaster', 0, 3.5, front, gate + 0.9, 1, 0.45, k.trim, 0.25, false);
    B.img(sign, 0, 3.56, front + 0.24, gate, 0.86, 'names');
  }
  // Bangladesh flag.
  const fx = Math.min(hw - 1.5, gate / 2 + 2);
  const fv = -hd + 2.6;
  b.cyl('plain', fx, 0, fv, 0.035, 0.05, 6.4, 6, 0xd7dadc);
  for (const s of [1, -1]) {
    b.quad('plain', [fx + (s > 0 ? 0 : 1.7), 5.25, fv], [fx + (s > 0 ? 1.7 : 0), 5.25, fv], [fx + (s > 0 ? 1.7 : 0), 6.27, fv], [fx + (s > 0 ? 0 : 1.7), 6.27, fv], 0x006a4e);
    b.geo('plain', new THREE.CircleGeometry(0.34, 12), new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI).setPosition(fx + 0.77, 5.76, fv + s * 0.012), 0xf42a41);
  }
  if ((kind === 'high' || kind === 'college') && depth >= 12 && g.w > 18) {
    // Shaheed Minar: every high school and college keeps one.
    const mx = -hw + 4.4;
    const mz = -hd + 5;
    const [x, z] = spot(g, mx, mz);
    B.col.add(makeBox(x, z, 5.2, 3, f.rot, -1, 3));
    b.box('plaster', mx, -0.3, mz, 5.6, 0.7, 3.2, 0xd8d2c4);
    b.geo('plain', new THREE.CircleGeometry(0.85, 16), new THREE.Matrix4().makeTranslation(mx, 2.1, mz - 0.35), 0xc8202a);
    for (const [u, h] of [[-1.9, 2], [-0.95, 2.6], [0.95, 2.6], [1.9, 2]]) for (const e of [-0.3, 0.3]) b.box('plaster', mx + u + e, 0.4, mz, 0.09, h, 0.12, 0xf6f4ee);
    for (const e of [-0.45, 0, 0.45]) {
      b.box('plaster', mx + e, 0.4, mz, 0.1, 2.9, 0.12, 0xf6f4ee);
      b.bar('plaster', [mx + e, 3.3, mz], [mx + e, 3.95, mz + 0.65], 0.05, 0xf6f4ee, 4);
    }
  }
  if (depth >= 22 && g.w > 20) for (const s of [-1, 1]) {
    const X = s * (hw - 1.6);
    for (const e of [-1.8, 1.8]) b.bar('plain', [X, 0, 2 + e], [X, 2.1, 2 + e], 0.05, 0xf4f4f0, 5);
    b.bar('plain', [X, 2.1, 0.2], [X, 2.1, 3.8], 0.05, 0xf4f4f0, 5);
  }
  for (let i = 0, m = Math.min(7, Math.floor(depth / 3)); i < m; i++) {
    const [x, z] = spot(g, rng.range(-hw + 1.5, hw - 1.5) * 0.8, rng.range(-hd + 4, hd - 2));
    B.stand.push({ x, y: y + 0.05, z, rot: rng.range(0, 6.3) });
  }
  B.col.reserved.push(makeBox(g.x, g.z, g.w - 0.6, g.d - 0.6, f.rot));
  b.lvl = lvl;
}
