import * as THREE from 'three';
import { makeBox } from '../core/Collision.ts';
import { newSample } from '../core/Path.ts';
import type { Buildings } from './buildings.ts';
import { OSM_AREAS } from './osmData.ts';

type V3 = [number, number, number];
const o = newSample();
const CREAM = 0xf0e0b8;
const RED = 0xa8412f;

/** Turns a mapped footprint so its front (+z) faces the nearest road. */
export function facing(B: Buildings, a: number[], type?: string): { x: number; z: number; w: number; d: number; rot: number } {
  const [x, z, w, d, rot] = a;
  const r = B.L.road(x, z, 160);
  if (!r) return { x, z, w, d, rot };
  r.path.at(r.s, o);
  let [tx, tz] = [o.x, o.z];
  if (type) {
    let best = 1e9;
    for (const e of B.L.edges) {
      if (e.type !== type) continue;
      for (let i = 0; i < e.path.count; i++) {
        const k = Math.hypot(e.path.px[i] - x, e.path.pz[i] - z);
        if (k < best) [best, tx, tz] = [k, e.path.px[i], e.path.pz[i]];
      }
    }
  }
  const want = Math.atan2(tx - x, tz - z);
  let best = { k: 0, c: -2 };
  for (let k = 0; k < 4; k++) {
    const c = Math.cos(rot + (k * Math.PI) / 2 - want);
    if (c > best.c) best = { k, c };
  }
  const turned = best.k % 2 === 1;
  return { x, z, w: turned ? d : w, d: turned ? w : d, rot: rot + (best.k * Math.PI) / 2 };
}
const world = (f: { x: number; z: number; rot: number }, u: number, v: number): [number, number] => [f.x + u * Math.cos(f.rot) + v * Math.sin(f.rot), f.z - u * Math.sin(f.rot) + v * Math.cos(f.rot)];

/** Laksam Junction: station building and platforms on their mapped lines. */
export function station(B: Buildings) {
  const { b, L } = B;
  const W = 74;
  const D = 9.5;
  const st = { x: 364, z: -1482, rot: -Math.PI / 2 - 0.145 };
  B.place(st.x, st.z, W, D, st.rot, 9);
  b.box('plaster', 0, -0.3, 0, W, 5.3, D, CREAM);
  b.box('brick', 0, -0.3, 0, W + 0.16, 1.4, D + 0.16, 0xffffff, 0.8);
  b.box('plaster', 0, 5, 0, W + 1.2, 0.4, D + 1.2, RED);
  // Photos of 2021: a flat concrete canopy on round columns, the blue name board on its edge, two dark arched vaults behind.
  const pw = 30;
  const pz = D / 2 + 2.1;
  b.box('plaster', 0, 4.1, pz, pw, 1.05, 4.6, CREAM, 0.25, false);
  b.box('plaster', 0, 5.15, pz, pw + 0.5, 0.18, 4.9, 0xb9ae96, 0.25, false);
  B.img('station', -1, 5.35, pz + 2.35, 12.6, 1.9, 'lit');
  b.box('plain', -1, 5.3, pz + 2.24, 12.9, 2.05, 0.14, 0x2b3a44);
  for (const vx of [3.4, 10.6]) {
    for (const s of [1, -1]) b.geo('plain', new THREE.CircleGeometry(3.3, 18, 0, Math.PI), new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI).setPosition(vx, 5.4, s * 3.2), 0x2c3338);
    b.geo('tin', new THREE.CylinderGeometry(3.35, 3.35, 6.4, 18, 1, true, -Math.PI / 2, Math.PI), new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(vx, 5.4, 0), 0x8f979a);
    for (let i = 1; i < 6; i++) b.bar('plain', [vx, 5.4, 3.24], [vx + 3.3 * Math.cos((i * Math.PI) / 6), 5.4 + 3.3 * Math.sin((i * Math.PI) / 6), 3.24], 0.04, 0x9aa2a6, 4);
  }
  // The freedom fighter on his black plinth, and the big screen beside him.
  {
    const [sx, sz] = world(st, -9, 11);
    B.col.add(makeBox(sx, sz, 2, 2, st.rot, -1, 5));
    b.box('plaster', -9, 0, 11, 2.2, 0.9, 2.2, 0x8d4a3a);
    b.box('plain', -9, 0.9, 11, 1.25, 3.3, 1.25, 0x1b2024);
    const white = 0xece7da;
    b.bar('plaster', [-9.1, 4.2, 11], [-9, 5.15, 11], 0.13, white, 6);
    b.bar('plaster', [-8.55, 4.35, 10.7], [-8.95, 5.15, 11], 0.13, white, 6);
    b.cyl('plaster', -9, 5.1, 11, 0.27, 0.2, 0.85, 8, white);
    b.geo('plaster', new THREE.SphereGeometry(0.19, 8, 6), new THREE.Matrix4().makeTranslation(-9, 6.2, 11), white);
    b.bar('plaster', [-9.25, 5.8, 11], [-9.45, 5.35, 11.45], 0.07, white, 5);
    b.bar('plaster', [-8.75, 5.8, 11], [-8.9, 5.35, 11.45], 0.07, white, 5);
    b.bar('plain', [-9.9, 5.15, 11.5], [-8.4, 5.55, 11.5], 0.045, 0x5a4632, 5);
    const [tx, tz] = world(st, -16, 10.5);
    B.col.add(makeBox(tx, tz, 0.8, 0.8, st.rot, -1, 5));
    b.cyl('plain', -16, 0, 10.5, 0.24, 0.28, 4.2, 10, 0xc9ced0);
    b.box('plain', -16, 4.2, 10.5, 5.6, 3.3, 0.4, 0x343c42, 0.25, false);
  }
  for (let i = 0; i < 19; i++) {
    const x = (i - 9) * 3.85;
    b.box('plaster', x + 1.92, 0, D / 2 + 0.12, 0.55, 5, 0.35, RED);
    if (Math.abs(i - 9) < 2) B.img(i === 9 ? 'door' : 'window', x, 0.1, D / 2 + 0.05, 2.3, 3, 'lit');
    else B.img('window', x, 1.4, D / 2 + 0.05, 1.7, 2.2, i % 3 ? 'atlas' : 'windowLit');
  }
  for (let i = 0; i < 7; i++) b.cyl('plaster', (i - 3) * 4.6, 0, D / 2 + 3.6, 0.32, 0.36, 4.1, 12, 0xd9ceb4);
  // Paved forecourt with a CNG and rickshaw stand.
  b.quad('asphalt', [-W / 2, 0.16, 13], [W / 2, 0.16, 13], [W / 2, 0.16, D / 2], [-W / 2, 0.16, D / 2], 0xd8d0c0, [0, 0, W * 0.16, 1.4]);
  for (let i = 0; i < 7; i++) {
    const [x, z] = world(st, 14 + i * 2.3, 7.4);
    B.parked.push({ id: i < 4 ? 'cng' : 'rickshaw', x, z, rot: st.rot + 0.12, y: 0 });
  }
  for (let i = 0; i < 9; i++) {
    const [x, z] = world(st, B.rng.range(-11, 11), B.rng.range(6, 9));
    B.stand.push({ x, y: 0, z, rot: B.rng.range(0, 6.3) });
  }

  // Platforms: [north end, south end] from OpenStreetMap; width is whatever the tracks leave free.
  const platform = (ax: number, az: number, bx: number, bz: number, cap: number, roof: [number, number]) => {
    const len = Math.hypot(bx - ax, bz - az);
    const rot = Math.atan2(bx - ax, bz - az);
    const f = { x: (ax + bx) / 2, z: (az + bz) / 2, rot };
    let lo = -cap;
    let hi = cap;
    for (const r of L.rails) {
      for (let i = 0; i < r.path.count; i++) {
        const dx = r.path.px[i] - f.x;
        const dz = r.path.pz[i] - f.z;
        const v = dx * Math.sin(rot) + dz * Math.cos(rot);
        const u = dx * Math.cos(rot) - dz * Math.sin(rot);
        if (Math.abs(v) > len / 2 || Math.abs(u) > cap + 2) continue;
        if (u > 0) hi = Math.min(hi, u - 1.72);
        else lo = Math.max(lo, u + 1.72);
      }
    }
    if (hi - lo < 2.4) return;
    const w = hi - lo;
    const [cx, cz] = world(f, (lo + hi) / 2, 0);
    B.col.add(makeBox(cx, cz, w, len, rot, -3, 0.75, 'platform'));
    b.at(cx, 0, cz, rot);
    b.box('plaster', 0, -0.4, 0, w, 1.12, len, 0xbdb6a5);
    b.quad('paving', [-w / 2, 0.735, len / 2], [w / 2, 0.735, len / 2], [w / 2, 0.735, -len / 2], [-w / 2, 0.735, -len / 2], 0xe8e2d4, [0, 0, w / 1.75, len / 1.75]);
    for (const s of [-1, 1]) b.box('paint', s * (w / 2 - 0.3), 0.745, 0, 0.32, 0.01, len, 0xf0c419);
    const p = Math.min(2.6, w / 2 - 0.9);
    const e = w / 2 - 0.1;
    for (let z = roof[0]; z <= roof[1]; z += 7) {
      for (const x of [-p, p]) b.box('plain', x, 0.7, z, 0.2, 3.7, 0.2, 0x7c3b2c);
      for (const x of [-p, p]) b.bar('plain', [x, 3.6, z], [0, 5.1, z], 0.07, 0x7c3b2c, 4);
      if (Math.round((z - roof[0]) / 7) % 2) {
        b.box('plain', 0, 1.1, z + 3, 0.55, 0.08, 2.4, 0x6d5136, 0.25, false);
        for (const k of [-1, 1]) b.box('plain', 0, 0.74, z + 3 + k, 0.4, 0.38, 0.08, 0x444444);
        const [x, zz] = [cx + (z + 3) * Math.sin(rot), cz + (z + 3) * Math.cos(rot)];
        if (B.rng.chance(0.7)) B.sit.push({ x, y: 0.72, z: zz, rot: rot + Math.PI / 2 });
      }
      if (Math.round((z - roof[0]) / 7) % 3 === 0) b.box('lamp', 0, 4.5, z, 0.12, 0.06, 1.2, 0xfff4da, 1, false);
    }
    const [r0, r1] = [roof[0] - 2, roof[1] + 2];
    b.quad('tin', [-e, 4.1, r0], [-e, 4.1, r1], [0, 5.3, r1], [0, 5.3, r0], 0xc07a60, [0, 0, (r1 - r0) / 1.6, 3]);
    b.quad('tin', [e, 4.1, r1], [e, 4.1, r0], [0, 5.3, r0], [0, 5.3, r1], 0xc07a60, [0, 0, (r1 - r0) / 1.6, 3]);
    const u = B.atlas.uv.station;
    for (const z of [-len / 2 + 8, len / 2 - 8]) {
      for (const x of [-1.2, 1.2]) b.box('plain', x, 0.7, z, 0.12, 2.6, 0.12, 0x222222);
      b.quad('atlas', [-2, 2.3, z + 0.08], [2, 2.3, z + 0.08], [2, 3.1, z + 0.08], [-2, 3.1, z + 0.08], 0xffffff, u);
      b.quad('atlas', [2, 2.3, z - 0.08], [-2, 2.3, z - 0.08], [-2, 3.1, z - 0.08], [2, 3.1, z - 0.08], 0xffffff, u);
    }
    for (let i = 0; i < 12; i++) {
      const v = B.rng.range(roof[0], roof[1]);
      const k = B.rng.range(-w / 2 + 0.8, w / 2 - 0.8);
      B.stand.push({ x: cx + k * Math.cos(rot) + v * Math.sin(rot), y: 0.73, z: cz - k * Math.sin(rot) + v * Math.cos(rot), rot: B.rng.range(0, 6.3) });
    }
  };
  platform(405, -1651, 359, -1326, 6.8, [-60, 66]);
  platform(442, -1747, 384, -1354, 6, [-50, 120]);
  platform(427, -1537, 396, -1335, 5, [-60, 40]);

  // Covered footbridge between platforms 1 and 2 (mapped as a footway north of the building).
  const [ax, az] = [392, -1565];
  const [bx, bz] = [427, -1559];
  const rot = Math.atan2(bx - ax, bz - az);
  const span = Math.hypot(bx - ax, bz - az);
  b.at((ax + bx) / 2, 0, (az + bz) / 2, rot);
  b.box('plain', 0, 6.3, 0, 2.6, 0.25, span, 0x7f7a70, 0.25, false);
  for (const s of [-1, 1]) {
    b.box('plain', s * 1.25, 6.55, 0, 0.08, 1.1, span, 0x2f6f55);
    for (let z = -span / 2; z <= span / 2 + 0.1; z += span / 8) b.box('plain', s * 1.25, 6.5, z, 0.12, 2.5, 0.12, 0x2f6f55);
  }
  b.box('tin', 0, 9, 0, 3.2, 0.1, span + 1, 0xb35a42, 0.6, false);
  for (const z of [-span / 2 + 1, span / 2 - 1]) for (const x of [-1.1, 1.1]) b.box('plain', x, 0.6, z, 0.28, 5.8, 0.28, 0x6b6f70);

  // Signal cabin by the north throat.
  const c = B.find(372, -1690, 6, 5, st.rot, 1);
  if (c) {
    B.place(c[0], c[1], 6, 5, st.rot, 7);
    b.box('brick', 0, 0, 0, 6, 3.4, 5, 0xffffff, 0.8);
    b.box('plaster', 0, 3.4, 0, 6.6, 0.2, 5.6, 0xd6d0bf, 0.25, false);
    b.box('plaster', 0, 3.6, 0, 6, 2.4, 5, CREAM);
    for (const k of [-1.8, 0, 1.8]) B.img('window', k, 4.1, 2.53, 1.5, 1.5, 'windowLit');
    b.at(c[0], 5.85, c[1], st.rot);
    B.gable(6, 5, 0, 1.3, 0.5, 0xc07a60, 'plaster', CREAM);
  }
}

/** Long verandah block: schools, colleges, offices, hospital wings. */
export function institution(B: Buildings, f: { x: number; z: number; w: number; d: number; rot: number }, floors: number, wall: number, trim: number, sign?: string, signMat = 'lit') {
  const { b } = B;
  const { w, d } = f;
  B.place(f.x, f.z, w, d, f.rot, floors * 3.4 + 1);
  const fh = 3.35;
  const body = d - 2.2;
  const lvl = b.lvl;
  const near = () => (b.lvl = lvl === 'A' ? 'A' : 'N');
  const both = () => (b.lvl = lvl === 'A' ? 'A' : 'B');
  both();
  b.box('plaster', 0, -0.4, 0, w + 0.6, 0.9, d + 0.6, 0xb8b1a0);
  b.box('plaster', 0, 0.5, -1.1, w, floors * fh, body, wall);
  const n = Math.max(2, Math.round(w / 3.6));
  const bay = w / n;
  const fz = -1.1 + body / 2;
  for (let k = 0; k < floors; k++) {
    const y = 0.5 + k * fh;
    b.box('plaster', 0, y + fh - 0.25, 0, w + 0.5, 0.28, d + 0.4, trim, 0.25, false);
    near();
    if (k) b.box('plaster', 0, y, d / 2 - 0.12, w, 0.85, 0.12, wall);
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + bay * (i + 0.5);
      if (i % 3 === 1) B.img('blueDoor', cx, y, fz + 0.03, 1.05, 2.15);
      else {
        both();
        B.img('window', cx, y + 0.85, fz + 0.03, 1.5, 1.35, B.rng.chance(0.3) ? 'windowLit' : 'atlas');
        near();
      }
      b.box('plaster', cx + bay / 2 - 0.15, y, d / 2 - 0.15, 0.3, fh, 0.3, trim);
    }
    // Rear windows
    const u = B.atlas.uv.window;
    const bz = -1.1 - body / 2 - 0.03;
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + bay * (i + 0.5);
      b.quad('atlas', [cx + 0.75, y + 0.9, bz], [cx - 0.75, y + 0.9, bz], [cx - 0.75, y + 2.2, bz], [cx + 0.75, y + 2.2, bz], 0xffffff, u);
    }
    both();
  }
  const top = 0.5 + floors * fh;
  b.quad('plaster', [-w / 2, top + 0.05, d / 2], [w / 2, top + 0.05, d / 2], [w / 2, top + 0.05, -d / 2], [-w / 2, top + 0.05, -d / 2], 0xb9b3a4, [0, 0, w / 4, d / 4]);
  for (const [px, pz, pw, pd] of [[0, d / 2 - 0.1, w, 0.2], [0, -d / 2 + 0.1, w, 0.2], [w / 2 - 0.1, 0, 0.2, d], [-w / 2 + 0.1, 0, 0.2, d]]) b.box('plaster', px, top, pz, pw, 0.75, pd, wall);
  near();
  b.cyl('plain', w * 0.3, top + 0.1, -d * 0.2, 0.75, 0.75, 1.5, 12, 0x23282b);
  if (sign) {
    const sw = Math.min(w * 0.7, 9.5);
    b.box('plain', 0, top + 0.5, d / 2 - 0.1, sw + 0.3, sw / 5.6 + 0.3, 0.1, 0x33383a);
    B.img(sign, 0, top + 0.65, d / 2 + 0.02, sw, sw / 5.6, signMat);
  }
  b.lvl = lvl;
}

/** Boundary wall around a mapped ground, with a gated opening towards the road. */
function compound(B: Buildings, f: { x: number; z: number; w: number; d: number; rot: number }, color: number, sign: string | null, gate = 9) {
  const { b, L } = B;
  const hw = f.w / 2;
  const hd = f.d / 2;
  const run = (u0: number, v0: number, u1: number, v1: number) => {
    const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 6));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const u = u0 + (u1 - u0) * t;
      const v = v0 + (v1 - v0) * t;
      if (Math.abs(v - hd) < 0.1 && Math.abs(u) < gate / 2 + 2) continue;
      const [x, z] = world(f, u, v);
      const len = Math.hypot(u1 - u0, v1 - v0) / n;
      const rot = f.rot + (u0 === u1 ? Math.PI / 2 : 0);
      const r = L.road(x, z, 14);
      if ((r && r.d < r.ref.hw + 2) || B.L.railIndex.nearest(x, z, 5) || B.T.height(x, z) < -1.6 || !B.col.free(makeBox(x, z, len - 1.2, 0.3, rot), 0, true)) continue;
      B.col.add(makeBox(x, z, len, 0.3, rot, -2, 1.9));
      b.at(x, Math.min(0, B.T.height(x, z)) - 0.1, z, rot);
      b.box('plaster', 0, -0.3, 0, len, 2.1, 0.22, color);
      b.box('plaster', len / 2, -0.3, 0, 0.36, 2.4, 0.36, 0xd8d2c0);
    }
  };
  run(-hw, hd, hw, hd);
  run(hw, hd, hw, -hd);
  run(hw, -hd, -hw, -hd);
  run(-hw, -hd, -hw, hd);
  B.col.reserved.push(makeBox(f.x, f.z, f.w - 2, f.d - 2, f.rot));
  const [gx, gz] = world(f, 0, hd);
  const r = L.road(gx, gz, 12);
  if (sign && !(r && r.d < r.ref.hw + 1.5)) {
    b.at(gx, -0.15, gz, f.rot);
    for (const s of [-1, 1]) {
      const [px, pz] = world(f, (s * gate) / 2, hd);
      B.col.add(makeBox(px, pz, 0.9, 0.9, f.rot, -1, 5));
      b.box('plaster', (s * gate) / 2, -0.3, 0, 0.85, 5, 0.85, color);
      b.box('plaster', (s * gate) / 2, 4.7, 0, 1.05, 0.25, 1.05, 0xf5ead2);
    }
    b.box('plaster', 0, 4.4, 0, gate + 1, 1.5, 0.5, color, 0.25, false);
    B.img(sign, 0, 4.45, 0.27, gate - 0.3, (gate - 0.3) / 6.4, 'lit');
  }
}

function stadium(B: Buildings) {
  const f = facing(B, OSM_AREAS.stadium);
  const { b } = B;
  compound(B, f, 0xcfd8cc, 'stadium', 8);
  const y = B.T.height(f.x, f.z) + 0.06;
  b.at(f.x, y, f.z, f.rot);
  const [pw, pd] = [Math.min(f.w - 26, 64), Math.min(f.d - 22, 96)];
  const line = (x: number, z: number, w: number, d: number) => b.quad('paint', [x - w / 2, 0.05, z + d / 2], [x + w / 2, 0.05, z + d / 2], [x + w / 2, 0.05, z - d / 2], [x - w / 2, 0.05, z - d / 2], 0xe8e8e0, [0, 0, 1, 1], [0, 1, 0]);
  for (const s of [-1, 1]) {
    line((s * pw) / 2, 0, 0.14, pd);
    line(0, (s * pd) / 2, pw, 0.14);
    for (const x of [-3.66, 3.66]) b.bar('plain', [x, 0, (s * pd) / 2], [x, 2.44, (s * pd) / 2], 0.06, 0xffffff, 6);
    b.bar('plain', [-3.66, 2.44, (s * pd) / 2], [3.66, 2.44, (s * pd) / 2], 0.06, 0xffffff, 6);
    for (const x of [-8, 8]) line(x, s * (pd / 2 - 8), 0.14, 16);
    line(0, s * (pd / 2 - 16), 16, 0.14);
  }
  line(0, 0, pw, 0.14);
  // Covered gallery along one side
  const gx = -f.w / 2 + 6;
  const [wx, wz] = world(f, gx, 0);
  B.col.add(makeBox(wx, wz, 7, 40, f.rot, -1, 4));
  for (let i = 0; i < 6; i++) b.box('plaster', gx - 2.6 + i * 1.05, 0, 0, 1.05, 3 - i * 0.5, 40, i % 2 ? 0xd6d0c0 : 0xc4bdab);
  b.quad('tin', [gx + 3.4, 5.6, 21], [gx + 3.4, 5.6, -21], [gx - 3.4, 4.7, -21], [gx - 3.4, 4.7, 21], 0x8fb7a6, [0, 0, 26, 4]);
  for (let z = -20; z <= 20; z += 8) for (const x of [-3, 3]) b.box('plain', gx + x, 0, z, 0.16, 5 + x * 0.12, 0.16, 0x6b6f70);
}

function terminal(B: Buildings) {
  const f = facing(B, OSM_AREAS.terminal, 'highway');
  const { b } = B;
  B.col.reserved.push(makeBox(f.x, f.z, f.w, f.d + 2, f.rot));
  b.at(f.x, 0.02, f.z, f.rot);
  b.quad('asphalt', [-f.w / 2, 0, f.d / 2 + 3], [f.w / 2, 0, f.d / 2 + 3], [f.w / 2, 0, -f.d / 2], [-f.w / 2, 0, -f.d / 2], 0xe2dccf, [0, 0, f.w * 0.16, f.d * 0.16]);
  const [hx, hz] = world(f, 0, -f.d / 2 + 4.5);
  institution(B, { x: hx, z: hz, w: Math.min(26, f.w - 4), d: 8, rot: f.rot }, 1, 0xe9dcc0, 0x103f86, 'terminal');
  for (let i = 0; i < 5; i++) {
    const [x, z] = world(f, -f.w / 2 + 5 + i * 4.4, f.d / 2 - 8);
    B.parked.push({ id: ['bus', 'minibus', 'coach', 'bus', 'minibus'][i], x, z, rot: f.rot + (i % 2 ? 0 : Math.PI), y: 0.02 });
  }
  for (let i = 0; i < 4; i++) {
    const [x, z] = world(f, f.w / 2 - 4 - i * 2.4, f.d / 2 - 2);
    B.parked.push({ id: 'cng', x, z, rot: f.rot, y: 0.02 });
  }
  for (let i = 0; i < 14; i++) {
    const [x, z] = world(f, B.rng.range(-f.w / 2 + 3, f.w / 2 - 3), -f.d / 2 + B.rng.range(9.5, 11.5));
    B.stand.push({ x, y: 0.02, z, rot: B.rng.range(0, 6.3) });
  }
}

/** Steps leading down into a pond or tank, a familiar sight at every dighi. */
export function ghat(B: Buildings, x: number, z: number, rot: number, w = 7) {
  const { b } = B;
  b.at(x, 0, z, rot);
  for (let i = 0; i < 9; i++) b.box('plaster', 0, -3, 1 - i * 0.62, w, 3.05 - i * 0.32, 0.64, i % 2 ? 0xc3b9a4 : 0xb3a994);
  for (const s of [-1, 1]) b.box('plaster', s * (w / 2 + 0.3), -3, -1.6, 0.5, 3.6, 6, 0xd2c8b2);
}

function nawabHouse(B: Buildings) {
  const { b } = B;
  const g = facing(B, OSM_AREAS.nawab);
  const f = { x: g.x, z: g.z, rot: g.rot, w: 40, d: 13 };
  const spot = B.find(f.x, f.z, f.w, f.d + 6, f.rot, 1);
  if (spot) [f.x, f.z] = spot;
  B.place(f.x, f.z, f.w, f.d + 2, f.rot, 12);
  // Photos of 2013 and 2017: salmon-pink plaster, blue shutters, a crest over the middle and a porch at the right.
  const wall = 0xd98f80;
  const white = 0xf5ead2;
  const W = f.w;
  b.box('plaster', 0, -0.4, 0.6, W + 2, 1.1, 17, 0xb7a68c);
  b.box('plaster', 0, 0.7, 0, W, 9.2, 13, wall);
  for (const y of [5.1, 9.7]) b.box('plaster', 0, y, 0, W + 0.8, 0.4, 13.8, white);
  for (let i = 0; i < 13; i++) {
    const cx = (i - 6) * 3;
    for (const y of [0.7, 5.5]) {
      if (Math.abs(i - 6) > 1 || y > 1) B.img('window', cx, y + 1, 6.54, 1.4, 2.3, i % 3 ? 'atlas' : 'windowLit');
      else B.img('door', cx, y, 6.54, 1.7, 3.2);
      b.geo('plaster', new THREE.TorusGeometry(0.85, 0.12, 5, 10, Math.PI), new THREE.Matrix4().makeTranslation(cx, y + 3.3, 6.55), white);
    }
    b.box('plaster', cx + 1.5, 0.7, 6.62, 0.4, 9.2, 0.35, white);
    if (i % 2 === 0) b.cyl('plaster', cx, 10.1, 6.3, 0.05, 0.28, 1.1, 8, white);
  }
  b.box('plaster', 0, 10.1, 6.3, W, 0.5, 0.35, white);
  b.tri('plaster', [-4.2, 10.6, 6.5], [4.2, 10.6, 6.5], [0, 13, 6.5], wall);
  b.tri('plaster', [4.2, 10.6, 6.2], [-4.2, 10.6, 6.2], [0, 13, 6.2], wall);
  b.cyl('plaster', 0, 12.7, 6.35, 0.05, 0.3, 1.3, 8, white);
  for (let i = 0; i < 13; i++) for (const s of [-1, 1]) b.box('plain', (i - 6) * 3 + s * 0.95, 6.5, 6.6, 0.45, 2.3, 0.06, 0x2f6f9a, 0.25, false);
  for (const px of [12, 18]) for (const pz of [7.6, 10]) b.box('plaster', px, 0.4, pz, 0.7, 4.3, 0.7, wall);
  b.box('plaster', 15, 4.6, 8.6, 7.4, 0.5, 4.2, white, 0.25, false);
  for (let i = 0; i < 13; i++) for (const y of [1.7, 6.5]) {
    const cx = (i - 6) * 3;
    b.quad('atlas', [cx + 0.7, y, -6.54], [cx - 0.7, y, -6.54], [cx - 0.7, y + 2.3, -6.54], [cx + 0.7, y + 2.3, -6.54], 0xffffff, B.atlas.uv.window);
    if (y < 2) b.box('plaster', cx + 1.5, 0.7, -6.62, 0.4, 9.2, 0.3, white);
  }
  B.img('nawab', 0, 5.12, 6.95, 4.6, 0.42, 'lit');
  const [px, pz] = world(f, 15, 8.8);
  B.col.add(makeBox(px, pz, 7, 3.4, f.rot, -3, 5));
  compound(B, g, 0xd9a98a, 'nawab', 8);
}

/** Everything that stands on a mapped, named site. Runs before the town is filled in around it. */
export function landmarks(B: Buildings) {
  station(B);
  nawabHouse(B);
  stadium(B);
  terminal(B);
  const m = facing(B, OSM_AREAS.mosque);
  // Photo of 2025: blue-grey walls, red bands, green domes, short corner turrets.
  B.mosque(m.x, m.z, m.rot, true, 1, { wall: 0x9aa6b8, dome: 0x2f7d46, band: 0xc4475c });
  // The village mosque at Gondamara stands on its own mapped footprint.
  const g = facing(B, OSM_AREAS.gondamara);
  B.mosque(g.x, g.z, g.rot, false);
  const h = facing(B, OSM_AREAS.hospital);
  const [hx, hz] = world(h, 0, -h.d * 0.16);
  institution(B, { x: hx, z: hz, w: Math.min(46, h.w - 8), d: 13, rot: h.rot }, 3, 0xf2efe4, 0x3f7a8a, 'health');
  compound(B, h, 0xdedbd0, 'health', 9);
  const c = facing(B, OSM_AREAS.cinema, 'highway');
  B.place(c.x, c.z, c.w, c.d, c.rot, 11);
  B.b.box('plaster', 0, -0.3, 0, c.w, 10.3, c.d, 0xd9c3a0);
  B.b.box('plaster', 0, 9.6, c.d / 2 - 0.3, c.w + 0.4, 1.4, 1, 0x8a3b45);
  B.b.box('plaster', 0, 3.4, c.d / 2 + 1.2, c.w * 0.7, 0.3, 2.4, 0x8a3b45, 0.25, false);
  B.img('cinema', 0, 6.4, c.d / 2 + 0.04, c.w * 0.8, (c.w * 0.8) / 5.6, 'lit');
  for (let i = -1; i <= 1; i++) B.img(i ? 'shutterD' : 'door', i * c.w * 0.27, 0, c.d / 2 + 0.04, 3, 2.9, 'lit');
}

/** Broad tin-roofed market or works shed for the very large mapped footprints. */
export function shed(B: Buildings, f: { x: number; z: number; w: number; d: number; rot: number }) {
  const { b, rng } = B;
  B.place(f.x, f.z, f.w, f.d, f.rot, 8);
  b.lvl = 'B';
  const wall = rng.pick([0xd9d2be, 0xcfd6d0, 0xe2d4b8]);
  b.box('plaster', 0, -0.3, 0, f.w, 1.5, f.d, 0xb9b0a0);
  b.box('tin', 0, 1.2, 0, f.w, 4.2, f.d, wall, 0.6);
  const n = Math.max(1, Math.round(f.d / 15));
  const sd = f.d / n;
  const roof = rng.pick([0x9fb4bd, 0xc98a6c, 0x8fb7a6, 0xb9c0c2]);
  for (let i = 0; i < n; i++) B.gable(f.w, sd - 0.4, 5.4, Math.min(2.8, sd * 0.2), 0.3, roof, 'tin', wall, -f.d / 2 + sd * (i + 0.5));
  b.lvl = 'N';
  const bays = Math.max(1, Math.round(f.w / 9));
  for (let i = 0; i < bays; i++) B.img(rng.pick(['shutterA', 'shutterB', 'shutterC', 'shutterD']), -f.w / 2 + (f.w / bays) * (i + 0.5), 0, f.d / 2 + 0.04, 3.8, 3.8);
}

/** Umbrella and mat stalls on the edge of a bazaar street. */
export function vendor(B: Buildings, x: number, z: number, rot: number) {
  const { b, rng } = B;
  B.col.add(makeBox(x, z, 2, 1.3, rot, -1, 1, 'stall'));
  b.at(x, 0.12, z, rot);
  b.box('plain', 0, 0, 0, 1.9, 0.62, 1.1, rng.pick([0x7a5a38, 0x4f7d6a, 0x9a7a48]));
  const goods = rng.pick([[0xe8912a, 0xe8912a, 0xc33a2a, 0x7fae3a], [0x5b9a35, 0x3f7a2e, 0xc93b2b, 0xd8d2b0], [0xe0c04a, 0xc9a23a, 0x8a5a33, 0xe8e0c8]]);
  for (let i = 0; i < 8; i++) {
    const px = -0.68 + (i % 4) * 0.45;
    const pz = i < 4 ? -0.24 : 0.26;
    b.geo('plain', new THREE.SphereGeometry(0.21, 6, 4, 0, 6.3, 0, 1.6), new THREE.Matrix4().makeTranslation(px, 0.6, pz), goods[i % 4]);
  }
  b.bar('plain', [0.2, 0.5, -0.4], [0.2, 2.35, -0.4], 0.03, 0x8a8f92, 4);
  const cloth = rng.pick([0xc8352b, 0x2f7fc1, 0xf0b429, 0x2f8a5a, 0x7b3f8f]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.2832;
    const c = ((i + 1) / 8) * 6.2832;
    const p = (t: number): V3 => [0.2 + Math.cos(t) * 1.45, 2.02, -0.4 - Math.sin(t) * 1.45];
    b.tri('plain', p(a), p(c), [0.2, 2.5, -0.4], i % 2 ? cloth : 0xf4efe2);
    b.tri('plain', p(c), p(a), [0.2, 2.46, -0.4], 0x8d8678);
  }
  const v = 1.05;
  B.stand.push({ x: x - v * Math.sin(rot), y: 0.12, z: z - v * Math.cos(rot), rot });
}

/** Roadside bus shelter. */
export function shelter(B: Buildings, x: number, z: number, rot: number) {
  const { b } = B;
  B.col.add(makeBox(x, z, 6, 1.9, rot, -1, 3));
  b.at(x, 0.1, z, rot);
  b.box('plaster', 0, 0, -0.85, 6, 2.4, 0.16, 0xe2ddca);
  for (const s of [-2.8, 2.8]) for (const k of [-0.75, 0.8]) b.box('plain', s, 0, k, 0.12, 2.6, 0.12, 0x2f5f8a);
  b.box('plaster', 0, 2.55, 0, 6.6, 0.16, 2.4, 0x103f86, 0.25, false);
  b.box('plain', 0, 0.42, -0.45, 5, 0.07, 0.45, 0x6d5136, 0.25, false);
  B.img('busstop', 0, 2.72, 1.1, 4.4, 0.78, 'lit');
  for (let i = 0; i < 3; i++) {
    const u = -1.6 + i * 1.5;
    B.sit.push({ x: x + u * Math.cos(rot) - 0.45 * Math.sin(rot), y: 0.1, z: z - u * Math.sin(rot) - 0.45 * Math.cos(rot), rot });
  }
}
