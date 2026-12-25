import * as THREE from 'three';
import { makeBox } from '../core/Collision.ts';
import type { Batcher } from '../core/Batcher.ts';
import type { Buildings } from './buildings.ts';
import { yard, type Look } from './schools.ts';

/**
 * Buildings modelled one by one after a photograph of the place itself, plus the four places the owner of the project asked
 * for by name. Which picture each follows, and what is only our assumption, is in LAKSAM_REALISTIC_GRAPHICS_PROGRESS.md.
 */
type V3 = [number, number, number];
interface Frame { x: number; z: number; w: number; d: number; rot: number }
type Top = 'round' | 'point' | 'cusp' | 'flat' | 'segment' | 'chamfer';
interface Gap { x: number; w: number; h: number; top: Top }
const spot = (f: Frame, u: number, v: number): [number, number] => [f.x + u * Math.cos(f.rot) + v * Math.sin(f.rot), f.z - u * Math.sin(f.rot) + v * Math.cos(f.rot)];
const TAU = Math.PI * 2;

/** Outline of an opening from its left foot over the top to its right foot. */
function outline(g: Gap): [number, number][] {
  const r = g.w / 2;
  const pts: [number, number][] = [[-r, 0]];
  const n = g.top === 'cusp' ? 20 : 10;
  if (g.top === 'flat') pts.push([-r, g.h], [r, g.h]);
  else if (g.top === 'chamfer') pts.push([-r, g.h], [-r * 0.6, g.h + r * 0.5], [r * 0.6, g.h + r * 0.5], [r, g.h]);
  else for (let i = 0; i <= n; i++) {
    const a = Math.PI * (1 - i / n);
    const s = Math.sin(a);
    const c = Math.cos(a);
    if (g.top === 'round') pts.push([c * r, g.h + s * r]);
    else if (g.top === 'segment') pts.push([c * r, g.h + s * r * 0.45]);
    else {
      // Pointed: both sides swing past the middle. Cusped: the same with small lobes cut into it.
      const lobe = g.top === 'cusp' ? 1 - 0.13 * Math.abs(Math.sin((3.5 * Math.PI * i) / n)) : 1;
      pts.push([c * r * lobe, g.h + (s * 0.85 + (1 - Math.abs(c)) * 0.42) * r * lobe]);
    }
  }
  pts.push([r, 0]);
  return pts;
}

/** An arcade: a wall of thickness `t` pierced from the floor up, front at `z`. */
function arcade(b: Batcher, mat: string, w: number, h: number, y: number, z: number, t: number, gaps: Gap[], color: number, reveal = color, cx = 0) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  for (const g of gaps) for (const [px, py] of outline(g)) s.lineTo(g.x + px, Math.min(py, h - 0.05));
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.lineTo(-w / 2, h);
  const geo = new THREE.ShapeGeometry(s);
  b.geo(mat, geo, new THREE.Matrix4().makeTranslation(cx, y, z), color);
  b.geo(mat, geo, new THREE.Matrix4().makeRotationY(Math.PI).setPosition(cx, y, z - t), color);
  for (const g of gaps) {
    const p = outline(g).map(([px, py]) => [cx + g.x + px, y + Math.min(py, h - 0.05)]);
    for (let i = 0; i + 1 < p.length; i++) b.quad(mat, [p[i][0], p[i][1], z - t], [p[i + 1][0], p[i + 1][1], z - t], [p[i + 1][0], p[i + 1][1], z], [p[i][0], p[i][1], z], reveal);
  }
  for (const k of [-1, 1]) {
    const X = cx + (k * w) / 2;
    b.quad(mat, [X, y, z - (k > 0 ? 0 : t)], [X, y, z - (k > 0 ? t : 0)], [X, y + h, z - (k > 0 ? t : 0)], [X, y + h, z - (k > 0 ? 0 : t)], color);
  }
}
/** The same opening as a flat coloured panel, for blind arches and dark doorways. */
function panel(b: Batcher, mat: string, g: Gap, y: number, z: number, color: number) {
  const s = new THREE.Shape();
  outline(g).forEach(([x, v], i) => (i ? s.lineTo(x, v) : s.moveTo(x, v)));
  b.geo(mat, new THREE.ShapeGeometry(s), new THREE.Matrix4().makeTranslation(g.x, y, z), color);
}
/** Moulding that follows the head of an opening. */
function moulding(b: Batcher, g: Gap, y: number, z: number, r: number, color: number) {
  const p = outline({ ...g, w: g.w + r }).slice(1, -1);
  for (let i = 0; i + 1 < p.length; i++) b.bar('plaster', [g.x + p[i][0], y + p[i][1], z], [g.x + p[i + 1][0], y + p[i + 1][1], z], r, color, 4);
}
const even = (n: number, w: number, gap: Omit<Gap, 'x'>): Gap[] => Array.from({ length: n }, (_, i) => ({ ...gap, x: ((i + 0.5) / n - 0.5) * w }));

const ONION: [number, number][] = [[1, 0], [1.1, 0.2], [1.1, 0.46], [0.94, 0.78], [0.64, 1.04], [0.32, 1.24], [0.1, 1.42], [0, 1.52]];
const ROUND: [number, number][] = [[1, 0], [0.99, 0.2], [0.9, 0.46], [0.72, 0.7], [0.45, 0.89], [0.18, 0.98], [0, 1]];
function dome(b: Batcher, x: number, y: number, z: number, r: number, color: number, o: { shape?: 'onion' | 'round'; ribs?: number; mat?: string; tip?: number; balls?: number } = {}) {
  const seg = o.ribs ? o.ribs * 2 : 20;
  const prof = o.shape === 'round' ? ROUND : ONION;
  const g = new THREE.LatheGeometry(prof.map(([a, h]) => new THREE.Vector2(a * r, h * r)), seg);
  if (o.ribs) {
    const p = g.getAttribute('position');
    const n = prof.length;
    for (let i = 0; i < p.count; i++) if (Math.floor(i / n) % 2) p.setXYZ(i, p.getX(i) * 0.9, p.getY(i), p.getZ(i) * 0.9);
    g.computeVertexNormals();
  }
  b.geo(o.mat ?? 'plaster', g, new THREE.Matrix4().makeTranslation(x, y, z), color);
  finial(b, x, y + r * prof[prof.length - 1][1] - 0.04, z, r * 0.5, o.balls ?? 3, o.tip ?? 0xd9dcdc);
}
/** A spike threaded with shrinking balls. */
function finial(b: Batcher, x: number, y: number, z: number, h: number, balls: number, color: number) {
  b.cyl('chrome', x, y, z, 0.012, 0.03, h * 1.3 + 0.2, 6, color);
  for (let i = 0; i < balls; i++) b.geo('chrome', new THREE.SphereGeometry(h * 0.17 * (1 - i * 0.24), 8, 6), new THREE.Matrix4().makeTranslation(x, y + 0.1 + (i / balls) * h, z), color);
}
/** Slim eight-sided tower in stages, ringed, capped and spiked. */
function minaret(b: Batcher, x: number, y: number, z: number, r: number, h: number, stages: number, wall: number, ring: number, cap: number, mat = 'plaster') {
  const H = h / stages;
  for (let i = 0; i < stages; i++) {
    const k = 1 - (i / stages) * 0.3;
    b.cyl(mat, x, y + i * H, z, r * (k - 0.06), r * k, H, 8, wall);
    b.cyl('plaster', x, y + (i + 1) * H - 0.12, z, r * k * 1.28, r * k * 1.02, 0.24, 8, ring);
  }
  dome(b, x, y + h + 0.1, z, r * 0.72, cap, { balls: 3 });
}
/** Stone rail of small turned posts between two points at the same height. */
function balustrade(b: Batcher, w: number, x: number, y: number, z: number, h: number, color: number, step = 0.42) {
  b.box('plaster', x, y, z, w, 0.12, 0.24, color, 0.25, false);
  b.box('plaster', x, y + h - 0.12, z, w, 0.13, 0.28, color, 0.25, false);
  for (let u = -w / 2 + step / 2; u < w / 2; u += step) b.cyl('plaster', x + u, y + 0.12, z, 0.06, 0.1, h - 0.24, 5, color);
}
const urn = (b: Batcher, x: number, y: number, z: number, s: number, color: number) => {
  const g = new THREE.LatheGeometry([[0.3, 0], [0.12, 0.2], [0.34, 0.5], [0.36, 0.72], [0.14, 0.95], [0.05, 1.3], [0, 1.5]].map(([a, h]) => new THREE.Vector2(a * s, h * s)), 8);
  b.geo('plaster', g, new THREE.Matrix4().makeTranslation(x, y, z), color);
};
/** Flat roof with its parapet. */
function roof(b: Batcher, w: number, d: number, y: number, z: number, h: number, wall: number, coping: number) {
  b.quad('plaster', [-w / 2, y + 0.03, z + d / 2], [w / 2, y + 0.03, z + d / 2], [w / 2, y + 0.03, z - d / 2], [-w / 2, y + 0.03, z - d / 2], 0x9f998b, [0, 0, w / 4, d / 4]);
  for (const [px, pz, pw, pd] of [[0, d / 2 - 0.08, w, 0.16], [0, -d / 2 + 0.08, w, 0.16], [w / 2 - 0.08, 0, 0.16, d], [-w / 2 + 0.08, 0, 0.16, d]]) {
    b.box('plaster', px, y, z + pz, pw, h, pd, wall);
    b.box('plaster', px, y + h, z + pz, pw + 0.1, 0.08, pd + 0.1, coping, 0.25, false);
  }
}
/** Windows along the back and ends of a block, so that it can be seen from every side. */
function backs(B: Buildings, w: number, z0: number, z1: number, y: number, pane: string) {
  const u = B.atlas.uv[pane];
  const n = Math.max(1, Math.round(w / 3.6));
  for (let i = 0; i < n; i++) {
    const c = ((i + 0.5) / n - 0.5) * w;
    B.b.quad('atlas', [c + 0.65, y, z0 - 0.03], [c - 0.65, y, z0 - 0.03], [c - 0.65, y + 1.35, z0 - 0.03], [c + 0.65, y + 1.35, z0 - 0.03], 0xffffff, u);
  }
  for (const s of [-1, 1]) {
    const X = (s * w) / 2 + s * 0.03;
    const m = (z0 + z1) / 2;
    B.b.quad('atlas', [X, y, m + s * 0.65], [X, y, m - s * 0.65], [X, y + 1.35, m - s * 0.65], [X, y + 1.35, m + s * 0.65], 0xffffff, u);
  }
}
/** The name board of a place. */
function board(B: Buildings, sign: string, x: number, y: number, z: number, w: number, frame = 0x2b2f30) {
  const h = w / 5.6;
  B.b.box('plain', x, y - 0.1, z - 0.06, w + 0.24, h + 0.2, 0.1, frame, 0.25, false);
  B.img(sign, x, y, z, w, h, 'names');
}
const pots = (B: Buildings, w: number, y: number, z: number, step = 1.6) => {
  for (let u = -w / 2 + 0.6; u < w / 2 - 0.4; u += step) {
    B.b.cyl('plaster', u, y, z, 0.17, 0.12, 0.28, 7, 0x9a5236);
    if (B.rng.chance(0.85)) B.b.geo('plain', new THREE.IcosahedronGeometry(B.rng.range(0.2, 0.34), 0), new THREE.Matrix4().makeTranslation(u, y + 0.45, z), B.rng.pick([0x3f6b2c, 0x55803a, 0x2f5a2a]));
  }
};

interface Row { floors: number; wall: number; trim: number; plinth: number; pane: string; door: string; post: 'square' | 'round'; gap?: Top; rail?: 'wall' | 'bars'; pots?: boolean; tin?: number; fh?: number }
/** Classroom or office row behind a real, walk-through veranda. Returns the roof height. */
function row(B: Buildings, f: Frame, k: Row): number {
  const { b } = B;
  const { w, d } = f;
  const FH = k.fh ?? 3.4;
  const deep = Math.min(2.3, d * 0.28);
  const fz = d / 2 - deep;
  const top = 0.6 + k.floors * FH;
  B.place(f.x, f.z, w, d, f.rot, top + 1.5);
  b.lvl = 'B';
  b.box('plaster', 0, -0.4, 0, w + 0.4, 1, d + 0.4, k.plinth);
  b.box('plaster', 0, 0.6, -deep / 2, w, k.floors * FH, d - deep, k.wall);
  const n = Math.max(2, Math.round(w / 3.3));
  const bay = w / n;
  for (let l = 0; l < k.floors; l++) {
    const y = 0.6 + l * FH;
    b.lvl = 'B';
    if (l < k.floors - 1 || !k.tin) b.box('plaster', 0, y + FH - 0.24, 0.12, w + 0.5, 0.26, d + 0.5, k.trim, 0.25, false);
    if (k.gap) arcade(b, 'plaster', w, FH - 0.24, y, d / 2, 0.26, even(n, w, { w: bay - 0.62, h: k.gap === 'flat' ? 2.6 : FH - 0.5 - (bay - 0.62) * (k.gap === 'round' ? 0.5 : 0.28), top: k.gap }), k.wall);
    b.lvl = 'N';
    for (let i = 0; i <= n; i++) {
      const px = Math.max(-w / 2 + 0.16, Math.min(w / 2 - 0.16, -w / 2 + bay * i));
      if (!k.gap) {
        if (k.post === 'round') b.cyl('plaster', px, y, d / 2 - 0.18, 0.15, 0.17, FH - 0.2, 10, k.trim);
        else b.box('plaster', px, y, d / 2 - 0.16, 0.32, FH - 0.2, 0.32, k.trim);
      }
      if (i === n) break;
      const cx = -w / 2 + bay * (i + 0.5);
      if (i % 3 === 1) {
        B.img(k.door, cx, y, fz + 0.03, 1.1, 2.2);
        b.box('plaster', cx, y + 2.2, fz + 0.05, 1.4, 0.12, 0.1, k.trim, 0.25, false);
      } else {
        B.img(k.pane, cx, y + 0.85, fz + 0.03, 1.45, 1.4, B.rng.chance(0.25) ? 'windowLit' : 'atlas');
        b.box('plaster', cx, y + 0.76, fz + 0.07, 1.7, 0.09, 0.16, k.trim, 0.25, false);
      }
    }
    if (l) {
      if (k.rail === 'bars') {
        for (const h of [0.12, 0.92]) b.box('plain', 0, y + h, d / 2 - 0.16, w, 0.05, 0.05, 0x3c4a48, 0.25, false);
        for (let u = -w / 2 + 0.2; u < w / 2; u += 0.3) b.box('plain', u, y + 0.15, d / 2 - 0.16, 0.025, 0.8, 0.025, 0x4b5a57);
      } else b.box('plaster', 0, y, d / 2 - 0.16, w, 0.88, 0.13, k.wall);
    }
    backs(B, w, -d / 2, fz, y + 0.9, k.pane);
  }
  b.lvl = 'B';
  if (k.tin) {
    B.gable(w, d - deep, top, Math.min(2, d * 0.2), 0.5, k.tin, 'plaster', k.wall, -deep / 2);
    b.quad('tin', [-w / 2 - 0.4, top - 0.75, d / 2 + 0.5], [w / 2 + 0.4, top - 0.75, d / 2 + 0.5], [w / 2 + 0.4, top - 0.02, fz + 0.1], [-w / 2 - 0.4, top - 0.02, fz + 0.1], k.tin, [0, 0, w / 1.6, 1]);
  } else {
    roof(b, w, d, top, 0, 0.75, k.wall, k.trim);
    b.box('plaster', -w / 2 + 1.7, top, -deep / 2, 3, 2.4, Math.min(4.2, d - deep), k.wall);
    b.lvl = 'N';
    b.cyl('plain', w * 0.28, top + 0.1, -d * 0.18, 0.62, 0.64, 1.3, 12, 0x1f2325);
    if (k.pots) pots(B, w, top + 0.83, d / 2 - 0.08);
  }
  b.lvl = 'N';
  b.box('plaster', 0, -0.3, d / 2 + 0.55, 2.4, 0.55, 0.7, k.plinth);
  b.box('plaster', 0, -0.3, d / 2 + 1.1, 2.8, 0.3, 0.6, k.plinth);
  return top;
}
const look = (wall: number, trim: number): Look => ({ floors: 1, wall, trim, roof: 'flat', front: 'columns', stair: 0, porch: false, dome: false, brick: false });

/** Room between the front of a building and the edge of the road, metres, up to `max`. */
function clearance(B: Buildings, f: Frame, half: number, max: number) {
  for (let v = max; v > 1; v -= 0.5) if ([-half, 0, half].every((u) => [v, v / 2].every((k) => {
    const [x, z] = spot(f, u, f.d / 2 + k);
    const r = B.L.road(x, z, 16);
    return (!r || r.d > r.ref.hw + 1) && B.T.height(x, z) > -1.2 && B.col.free(makeBox(x, z, 0.6, 0.6, f.rot), 0.1);
  }))) return v;
  return 0;
}
const solid = (B: Buildings, f: Frame, u: number, v: number, w: number, d: number, h = 4) => {
  const [x, z] = spot(f, u, v);
  B.col.add(makeBox(x, z, w, d, f.rot, -2, h));
};

// --- The four places asked for by name ---------------------------------------------------------------------------------

/** Gobindapur Union High School. Style of the school compound in the union's own gallery: cream, brown shutters, dark red plinth. */
function gobindapurHigh(B: Buildings, f: Frame, depth: number, sign: string) {
  const top = row(B, f, { floors: 2, wall: 0xeadba8, trim: 0xd8c186, plinth: 0x7a3026, pane: 'windowWood', door: 'door', post: 'square', rail: 'wall' });
  board(B, sign, 0, top - 0.02, f.d / 2 + 0.1, 7.5);
  if (depth) yard(B, f, depth, look(0xe2c878, 0x7a3026), 'high', sign);
}
/** Gobindapur Government Primary School: the long rusty-roofed classroom row of the same gallery, blue below and yellow above. */
function gobindapurPrimary(B: Buildings, f: Frame, depth: number, sign: string) {
  const { b } = B;
  row(B, f, { floors: 1, wall: 0xe8cf86, trim: 0x3f6f98, plinth: 0x8a8578, pane: 'windowGreen', door: 'blueDoor', post: 'square', tin: 0xa5694c });
  const fz = f.d / 2 - Math.min(2.3, f.d * 0.28);
  // Blue dado to the sills between the doors.
  const n = Math.max(2, Math.round(f.w / 3.3));
  for (let i = 0; i < n; i++) if (i % 3 !== 1) b.box('plaster', -f.w / 2 + (f.w / n) * (i + 0.5), 0.6, fz + 0.02, f.w / n - 0.05, 0.74, 0.05, 0x4a7ea6, 0.25, false);
  board(B, sign, 0, 2.75, f.d / 2 + 0.56, 4.6);
  if (depth) yard(B, f, depth, look(0xe8cf86, 0x3f6f98), 'primary', sign);
}
/** Betihati Jame Mosque: a one-room village mosque with a three-arched veranda, one dome and a small minaret. No photograph found. */
function betihatiMosque(B: Buildings, f: Frame, _depth: number, sign: string) {
  const { b } = B;
  const w = Math.min(f.w, 13.5);
  const d = Math.min(f.d, 13.5);
  const WALL = 0xeef0e2;
  const GREEN = 0x2f7a58;
  B.place(f.x, f.z, w, d, f.rot, 13);
  const vz = d / 2 - 2.8;
  b.lvl = 'B';
  b.box('plaster', 0, -0.4, 0, w + 0.8, 1, d + 0.8, 0x8f8a7c);
  b.box('plaster', 0, 0.6, -1.4, w, 4.3, d - 2.8, WALL);
  arcade(b, 'plaster', w, 3.7, 0.6, d / 2, 0.32, even(3, w, { w: 2.5, h: 1.75, top: 'cusp' }), 0xcfe3cf, WALL);
  for (const s of [-1, 1]) b.box('plaster', s * (w / 2 - 0.13), 0.6, vz + 1.24, 0.26, 3.7, 2.4, WALL);
  b.box('plaster', 0, 4.3, vz + 1.4, w + 0.3, 0.2, 3.1, GREEN, 0.25, false);
  b.box('plaster', 0, 4.9, -1.4, w + 0.4, 0.22, d - 2.4, GREEN, 0.25, false);
  b.cyl('plaster', 0, 5.1, -1.4, 2.3, 2.4, 0.9, 16, WALL);
  dome(b, 0, 6, -1.4, 2.25, 0xf1f1ea, { balls: 3 });
  minaret(b, w / 2 - 0.55, 0.6, d / 2 - 0.55, 0.62, 9.6, 4, WALL, GREEN, 0xf1f1ea);
  b.lvl = 'N';
  // Glazed tiles to the height of the arches, scalloped crest on the edge of the roof.
  for (const u of [-w / 2 + 0.45, -w / 6, w / 6]) b.box('glaze', u, 0.6, d / 2 + 0.02, 0.62, 1.5, 0.05, 0x3f8f73, 0.25, false);
  for (let u = -w / 2 + 0.4; u < w / 2 - 1; u += 0.62) b.geo('plaster', new THREE.CircleGeometry(0.29, 8, 0, Math.PI), new THREE.Matrix4().makeTranslation(u, 4.5, d / 2 + 0.12), WALL);
  for (const g of even(3, w, { w: 1.3, h: 1.5, top: 'point' })) {
    panel(b, 'plain', g, 0.6, vz + 0.03, g.x ? 0x4c6a5c : 0x5a3b26);
    moulding(b, g, 0.6, vz + 0.05, 0.07, GREEN);
  }
  for (const s of [-1, 1]) for (const z of [-d * 0.3, -d * 0.05]) {
    const X = (s * w) / 2 + s * 0.03;
    b.quad('atlas', [X, 1.6, z + s * 0.6], [X, 1.6, z - s * 0.6], [X, 3.1, z - s * 0.6], [X, 3.1, z + s * 0.6], 0xffffff, B.atlas.uv.windowGreen);
  }
  // Tap and slab for ablution at the side.
  b.box('plaster', -w / 2 - 0.9, -0.1, 0, 0.9, 0.5, 3, 0x9c968a);
  for (let i = 0; i < 4; i++) b.cyl('steel', -w / 2 - 1.2, 0.4, -1.1 + i * 0.75, 0.025, 0.025, 0.45, 5, 0xb9bcbc);
  board(B, sign, 0, 3.4, d / 2 + 0.05, 4.2, 0x1f5a40);
}
/** Betihati Madrasah: a low green-and-white classroom row with a prayer corner. It is on no official list we could find. */
function betihatiMadrasa(B: Buildings, f: Frame, depth: number, sign: string) {
  const { b } = B;
  row(B, f, { floors: 1, wall: 0xdfe9d6, trim: 0x2f7a58, plinth: 0x8a8578, pane: 'windowGreen', door: 'door', post: 'square', gap: 'point', tin: 0x9fa8a4 });
  board(B, sign, 0, 3.95, f.d / 2 + 0.56, 4.4, 0x1f5a40);
  for (const s of [-1, 1]) {
    b.box('plaster', s * (f.w / 2 + 0.1), 0.6, f.d / 2 - 0.1, 0.55, 4, 0.55, 0xf2f2ea);
    dome(b, s * (f.w / 2 + 0.1), 4.6, f.d / 2 - 0.1, 0.36, 0x2f7a58, { balls: 2 });
  }
  if (depth) yard(B, f, depth, look(0xdfe9d6, 0x2f7a58), 'madrasa', sign);
}

// --- Modelled after photographs of the place ----------------------------------------------------------------------------

/** Municipality office: two weathered storeys, stepped shades over the balconies, a tall portico on square columns. */
function municipality(B: Buildings, f: Frame, _d: number, sign: string) {
  const { b } = B;
  const { w, d } = f;
  const G1 = 0xc6c4ba;
  const G2 = 0xaeaca2;
  const H = 8.2;
  const fz = d / 2 - 4.6;
  B.place(f.x, f.z, w, d, f.rot, 11);
  b.lvl = 'B';
  b.box('plaster', 0, -0.4, -2.3, w, 1.1, d - 4.6 + 0.6, 0x8d897d);
  b.box('plaster', 0, 0.7, -2.3, w - 0.4, H - 0.7, d - 4.6, G1);
  b.box('plaster', 0, 4.35, -2.1, w + 0.3, 0.3, d - 4, G2, 0.25, false);
  b.box('plaster', 0, H, -2.1, w + 0.8, 0.32, d - 3.6, G2, 0.25, false);
  b.at(f.x, 0, f.z, f.rot);
  roof(b, w, d - 4.6, H + 0.3, -2.3, 0.8, G1, G2);
  // Portico two floors high.
  const pw = 13.5;
  b.box('plaster', 0, 7.1, d / 2 - 2.3, pw + 1, 1.9, 4.8, G1, 0.25);
  b.box('plaster', 0, 9, d / 2 - 2.3, pw + 1.6, 0.25, 5.3, G2, 0.25, false);
  for (const x of [-pw / 2, -pw / 5, pw / 5, pw / 2]) for (const z of [d / 2 - 0.6, d / 2 - 3.6]) {
    if (z < d / 2 - 1 && Math.abs(x) < pw / 3) continue;
    b.box('plaster', x, -0.3, z, 0.75, 7.5, 0.75, G1);
    b.lvl = 'N';
    // Upside-down steps where column meets beam.
    for (let i = 0; i < 3; i++) b.box('plaster', x, 6.8 - i * 0.32, z, 1.9 - i * 0.4, 0.32, 0.78, G2, 0.25);
    b.lvl = 'B';
    solid(B, f, x, z, 0.8, 0.8, 7);
  }
  b.lvl = 'N';
  b.box('plaster', 0, -0.2, d / 2 - 2.2, pw + 0.6, 0.72, 4.4, 0xa39e90);
  for (let i = 0; i < 3; i++) b.box('plaster', 0, -0.3, d / 2 + 0.2 + i * 0.36, pw * 0.6, 0.62 - i * 0.18, 0.4, 0x98937f);
  const bays = 5;
  for (const s of [-1, 1]) {
    const run = (w - pw) / 2 - 0.6;
    for (let i = 0; i < bays; i++) {
      const cx = s * (pw / 2 + 0.5 + (run * (i + 0.5)) / bays);
      const ww = run / bays - 0.7;
      for (const y of [0.7, 4.7]) {
        B.img('windowDark', cx, y + 0.9, fz + 0.04, ww, 1.75, B.rng.chance(0.3) ? 'windowLit' : 'atlas');
        for (let g = 0; g < 7; g++) b.box('plain', cx + (g / 6 - 0.5) * ww, y + 0.9, fz + 0.1, 0.035, 1.75, 0.03, 0x17191a);
        // Shade in three receding steps.
        for (let k = 0; k < 3; k++) b.box('plaster', cx, y + 2.75 + k * 0.16, fz + 0.3 + k * 0.17, ww + 0.2 + k * 0.22, 0.16, 0.6 + k * 0.34, G2, 0.25, false);
      }
      b.box('plaster', cx, 4.66, fz + 0.62, ww + 0.5, 0.12, 1.2, G2, 0.25, false);
      b.box('plaster', cx, 4.78, fz + 1.16, ww + 0.5, 0.75, 0.12, G1);
      if (B.rng.chance(0.7)) for (let p = 0; p < 3; p++) {
        b.cyl('plaster', cx + (p - 1) * 0.6, 5.53, fz + 1.16, 0.15, 0.1, 0.24, 7, 0x9a5236);
        b.geo('plain', new THREE.IcosahedronGeometry(0.24, 0), new THREE.Matrix4().makeTranslation(cx + (p - 1) * 0.6, 5.9, fz + 1.16), 0x4a7434);
      }
      b.box('plaster', cx + (s * run) / bays / 2, 0.7, fz + 0.14, 0.4, H - 0.7, 0.3, G2);
    }
  }
  B.img('door', 0, 0.7, fz + 0.05, 2.2, 2.7, 'lit');
  for (const x of [-3.6, 3.6]) for (const y of [0.7, 4.7]) B.img('windowDark', x, y + 0.9, fz + 0.04, 2, 1.8, 'windowLit');
  B.img('windowDark', 0, 5.4, fz + 0.04, 2.6, 1.9, 'windowLit');
  for (const y of [1.6, 5.5]) backs(B, w - 0.4, -d / 2, fz, y, 'windowDark');
  board(B, sign, 0, 7.35, d / 2 + 0.16, 7.6, 0x8c1d20);
  // Flag on the grass, clipped bushes along the wall.
  b.cyl('chrome', pw / 2 + 2.6, 0, d / 2 - 1, 0.035, 0.05, 7.4, 6, 0xd7dadc);
  for (const s of [1, -1]) {
    const x0 = pw / 2 + 2.6;
    b.quad('plain', [x0 + (s > 0 ? 0 : 1.7), 6.1, d / 2 - 1], [x0 + (s > 0 ? 1.7 : 0), 6.1, d / 2 - 1], [x0 + (s > 0 ? 1.7 : 0), 7.12, d / 2 - 1], [x0 + (s > 0 ? 0 : 1.7), 7.12, d / 2 - 1], 0x006a4e);
    b.geo('plain', new THREE.CircleGeometry(0.34, 12), new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI).setPosition(x0 + 0.77, 6.61, d / 2 - 1 + s * 0.012), 0xf42a41);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) b.geo('plain', new THREE.IcosahedronGeometry(B.rng.range(0.45, 0.7), 1), new THREE.Matrix4().makeScale(1, 0.85, 1).setPosition(s * (pw / 2 + 2 + i * 2.2), 0.35, d / 2 - 3.4), B.rng.pick([0x3f6b2c, 0x4d7a35, 0x355f2c]));
}

/** Nawab Faizunnesa Government College: long pale arcaded range, and the turreted gate where the road leaves room for it. */
function college(B: Buildings, f: Frame, depth: number, sign: string) {
  const { b } = B;
  const top = row(B, f, { floors: 2, wall: 0xe9e2c6, trim: 0xc9b98c, plinth: 0x8f4a38, pane: 'windowGreen', door: 'door', post: 'square', gap: 'round', rail: 'wall' });
  b.lvl = 'B';
  b.box('plaster', 0, top, f.d / 2 - 0.4, 9.4, 2, 0.8, 0xe9e2c6);
  b.tri('plaster', [-4.7, top + 2, f.d / 2], [4.7, top + 2, f.d / 2], [0, top + 3.5, f.d / 2], 0xe9e2c6);
  b.tri('plaster', [4.7, top + 2, f.d / 2 - 0.8], [-4.7, top + 2, f.d / 2 - 0.8], [0, top + 3.5, f.d / 2 - 0.8], 0xe9e2c6);
  b.lvl = 'N';
  board(B, sign, 0, top + 0.35, f.d / 2 + 0.05, 8);
  const v = depth || clearance(B, f, 6, 9);
  if (v < 2) return;
  const z = f.d / 2 + v - 0.8;
  const MAROON = 0x6b1f28;
  b.at(f.x, -0.15, f.z, f.rot);
  for (const s of [-1, 1]) {
    // Eight-sided turret in red and white courses under a red dome.
    const x = s * 4.1;
    for (let i = 0; i < 9; i++) b.cyl('plaster', x, i * 0.62 - 0.2, z, 0.62, 0.62, 0.62, 8, i % 2 ? 0xf1eee4 : 0xb03030);
    b.cyl('plaster', x, 5.38, z, 0.82, 0.66, 0.24, 8, 0xf1eee4);
    dome(b, x, 5.6, z, 0.62, 0xb03030, { balls: 2 });
    solid(B, f, x, f.d / 2 + v - 0.8, 1.2, 1.2, 6);
    b.box('glaze', s * 3.1, -0.3, z, 0.8, 5, 0.7, MAROON);
  }
  b.box('glaze', 0, 3.9, z, 7, 1.7, 0.7, MAROON, 0.25, false);
  board(B, sign, 0, 4.12, z + 0.44, 5.9, 0xf2f0e8);
  // Blue crest arch over the board.
  arcade(b, 'plaster', 3.6, 1.5, 5.6, z + 0.12, 0.24, [{ x: 0, w: 2.2, h: 0.3, top: 'segment' }], 0x2c5f9c);
  for (const s of [-1, 1]) {
    const a = s * 1.35;
    b.box('plain', a, 0.1, z - 0.05, 2.55, 2.7, 0.07, 0x9aa83a);
    for (let i = 0; i < 9; i++) b.box('plain', a + (i / 8 - 0.5) * 2.4, 0.1, z + 0.01, 0.05, 3.1, 0.05, 0x5f6d25);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
    const u = s * (6.2 + k * 3);
    const [x, zz] = spot(f, u, f.d / 2 + v - 0.8);
    const r = B.L.road(x, zz, 14);
    if ((r && r.d < r.ref.hw + 1) || Math.abs(u) > f.w / 2 || !B.col.free(makeBox(x, zz, 2.6, 0.2, f.rot), 0, true)) break;
    solid(B, f, u, f.d / 2 + v - 0.8, 3, 0.24, 1.9);
    b.box('plaster', u, -0.3, z, 3, 2.2, 0.2, 0xdedbd0);
    b.box('plaster', u + 1.5, -0.3, z, 0.34, 2.5, 0.34, 0xdedbd0);
  }
  b.at(f.x, 0, f.z, f.rot);
}

/** Nawab Faizunnesa and Badrunnesa High School: five storeys, grey with blue-grey bands and coral trim, red tiled canopies on the roof. */
function unitedHigh(B: Buildings, f: Frame, depth: number, sign: string) {
  const { b } = B;
  const { w, d } = f;
  const FH = 3.3;
  const GREY = 0xd3d5d4;
  const BAND = 0x7d93a6;
  const CORAL = 0xc8655c;
  const H = 0.6 + 5 * FH;
  const fz = d / 2 - 1.5;
  B.place(f.x, f.z, w, d, f.rot, H + 3);
  b.lvl = 'B';
  b.box('plaster', 0, -0.4, 0, w + 0.3, 1, d + 0.3, 0x77736a);
  b.box('plaster', 0, 0.6, -0.75, w, H - 0.6, d - 1.5, GREY);
  const n = Math.max(4, Math.round(w / 4));
  const bay = w / n;
  for (let l = 0; l < 5; l++) {
    const y = 0.6 + l * FH;
    b.lvl = 'B';
    b.box('plaster', 0, y + FH - 0.5, 0.05, w + 0.24, 0.5, d + 0.1, BAND, 0.25, false);
    arcade(b, 'plaster', w, FH - 0.5, y, d / 2, 0.22, even(n, w, { w: bay - 0.9, h: 1.95, top: 'segment' }), GREY, 0xf4f4f0);
    b.lvl = 'N';
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + bay * (i + 0.5);
      moulding(b, { x: cx, w: bay - 0.9, h: 1.95, top: 'segment' }, y, d / 2 + 0.03, 0.08, 0xf6f6f2);
      if (l) {
        b.box('plain', cx, y + 0.95, d / 2 - 0.1, bay - 0.9, 0.06, 0.06, 0xf4f4f0, 0.25, false);
        for (let u = -bay / 2 + 0.6; u < bay / 2 - 0.5; u += 0.26) b.box('plain', cx + u, y + 0.05, d / 2 - 0.1, 0.035, 0.9, 0.035, 0xf4f4f0);
      }
      if (i % 2) B.img('blueDoor', cx, y, fz + 0.03, 1, 2.1);
      else B.img('window', cx, y + 0.85, fz + 0.03, 1.7, 1.3, B.rng.chance(0.3) ? 'windowLit' : 'atlas');
    }
    backs(B, w, -d / 2, d / 2, y + 0.95, 'window');
  }
  b.lvl = 'B';
  for (let i = 0; i <= n; i += 2) b.box('plaster', Math.max(-w / 2 + 0.2, Math.min(w / 2 - 0.2, -w / 2 + bay * i)), 0.6, d / 2 + 0.1, 0.42, H + 0.4, 0.2, CORAL);
  b.box('plaster', 0, H, d / 2 + 0.05, w + 0.4, 0.26, 0.4, CORAL, 0.25, false);
  roof(b, w, d, H, 0, 0.9, GREY, CORAL);
  // Tiled canopies on posts over the corners.
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 2.4);
    for (const px of [-1.8, 1.8]) for (const pz of [0.4, 3.6]) b.box('plaster', x + px, H, d / 2 - pz, 0.28, 2.6, 0.28, GREY);
    hip(b, x, H + 2.6, d / 2 - 2, 5.2, 4.8, 1.3, 0xb04a38);
  }
  b.lvl = 'N';
  board(B, sign, 0, H - 0.05, d / 2 + 0.28, Math.min(9, w * 0.5));
  const cl = clearance(B, { ...f }, 2.5, 5);
  if (cl > 3) {
    for (const s of [-1.6, 1.6]) b.box('plaster', s, 0, d / 2 + 2.2, 0.34, 2.9, 0.34, GREY);
    hip(b, 0, 2.9, d / 2 + 1.3, 4.4, 2.8, 0.9, 0xb04a38);
  }
  if (depth >= 6) {
    yard(B, f, depth, look(0xc7a27c, 0x2a2624), 'high', sign);
  }
}
/** Small hipped roof in clay tiles. */
function hip(b: Batcher, x: number, y: number, z: number, w: number, d: number, h: number, color: number) {
  const [a, c] = [w / 2, d / 2];
  const r = Math.max(0, a - c);
  const p: V3[] = [[x - a, y, z + c], [x + a, y, z + c], [x + a, y, z - c], [x - a, y, z - c]];
  const l: V3 = [x - r, y + h, z];
  const m: V3 = [x + r + 0.01, y + h, z];
  b.quad('tin', p[0], p[1], m, l, color, [0, 0, w / 1.2, 1]);
  b.quad('tin', p[2], p[3], l, m, color, [0, 0, w / 1.2, 1]);
  b.tri('tin', p[1], p[2], m, color);
  b.tri('tin', p[3], p[0], l, color);
  b.box('plaster', x, y - 0.14, z, w - 0.2, 0.14, d - 0.2, 0xf0ece2, 0.25, false);
}

/** Jagannath temple by the dighi: a long low cream hall with an arched doorway, and the dark ribbed spire behind it. */
function jagannath(B: Buildings, f: Frame, _depth: number, sign: string) {
  const { b } = B;
  const { w, d } = f;
  B.place(f.x, f.z, w, d, f.rot, 17);
  const CREAM = 0xe9ddbd;
  const hd = Math.min(8, d * 0.34);
  const hz = d / 2 - hd / 2;
  b.lvl = 'B';
  b.box('plaster', 0, -0.4, 0, w, 0.8, d, 0x99917f);
  b.box('plaster', 0, 0.4, hz, w, 3.9, hd, CREAM);
  b.box('plaster', 0, 4.3, hz, w + 0.5, 0.24, hd + 0.5, 0xb9a273, 0.25, false);
  // Spire in receding ribbed stages.
  const sx = w * 0.2;
  const sz = -d * 0.18;
  const r = Math.min(4, d * 0.15);
  b.box('plaster', sx, 0.4, sz, r * 2.2, 4.6, r * 2.2, 0x8d8474);
  for (let i = 0; i < 9; i++) {
    const k = 1 - (i / 9) ** 1.5 * 0.86;
    b.cyl('plaster', sx, 5 + i * 1.05, sz, r * k * 0.93, r * k, 1.05, 16, i % 2 ? 0x4d463d : 0x5c5448);
    b.cyl('plaster', sx, 5 + i * 1.05 + 0.95, sz, r * k * 1.02, r * k * 1.02, 0.12, 16, 0x3e3831);
  }
  b.cyl('plaster', sx, 14.4, sz, 0.75, 0.5, 0.5, 12, 0x5c5448);
  finial(b, sx, 14.9, sz, 1.5, 3, 0xd2a53a);
  b.lvl = 'N';
  const z = d / 2;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const cx = s * (w * 0.17 + i * (w * 0.125));
    B.img('windowGreen', cx, 1.4, z + 0.03, 1.2, 1.5, 'atlas');
    moulding(b, { x: cx, w: 1.3, h: 1.6, top: 'segment' }, 1.4, z + 0.05, 0.08, 0xc7a96a);
    b.box('plaster', cx + s * w * 0.0625, 0.4, z + 0.08, 0.34, 3.9, 0.2, 0xd3c08c);
  }
  // Doorway: nested arches between half columns, a round boss and finial above.
  for (const [k, c] of [[3.4, 0xc05a34], [2.8, 0xe8c55a], [2.2, 0x8c2f2a]] as const) panel(b, 'plaster', { x: 0, w: k, h: 2.3, top: 'cusp' }, 0.4, z + 0.04 + (3.4 - k) * 0.03, c);
  B.img('door', 0, 0.4, z + 0.12, 1.4, 2.3, 'lit');
  for (const s of [-1, 1]) b.cyl('plaster', s * 2, 0.4, z + 0.2, 0.2, 0.24, 3.4, 10, 0xe8c55a);
  b.box('plaster', 0, 4.5, z - 0.2, 5, 1.2, 0.5, CREAM);
  b.geo('plaster', new THREE.CircleGeometry(1.1, 16, 0, Math.PI), new THREE.Matrix4().makeTranslation(0, 5.7, z + 0.06), CREAM);
  b.geo('plaster', new THREE.TorusGeometry(1.1, 0.1, 5, 14, Math.PI), new THREE.Matrix4().makeTranslation(0, 5.7, z + 0.06), 0xc05a34);
  urn(b, 0, 6.8, z - 0.15, 0.8, 0xe8c55a);
  board(B, sign, 0, 4.62, z + 0.12, 4.8, 0x173f2c);
  // Bamboo fence each side of the path.
  const v = Math.min(5, clearance(B, f, 3, 5));
  if (v > 2) for (const s of [-1, 1]) for (let q = 0.4; q < v; q += 0.34) b.bar('plain', [s * 2.6, -0.2, z + q], [s * 2.6, 1.15, z + q], 0.028, 0xb39a5c, 4);
}

/** Ali Ashrab Chandpuri Shah Darbar Sharif at Dogaiya: mint tiled front, twin white onion domes, black tiled minarets. */
function chandpuri(B: Buildings, f: Frame, _depth: number, sign: string) {
  const { b } = B;
  const { w, d } = f;
  B.place(f.x, f.z, w, d, f.rot, 20);
  const MINT = 0xa9d8c0;
  const PINK = 0xd98a9a;
  const CREAM = 0xeee3c4;
  const BLACK = 0x25262a;
  b.lvl = 'B';
  b.box('plaster', 0, -0.4, 0, w + 0.8, 1, d + 0.8, 0xb8b2a2);
  const vz = d / 2 - 3;
  // Hall behind, cream with a black band.
  b.box('plaster', 0, 0.6, -1.5, w, 7.2, d - 3, CREAM);
  b.box('glaze', 0, 6.6, -1.5, w + 0.12, 0.5, d - 2.88, BLACK, 0.25, false);
  b.box('plaster', 0, 7.8, -1.5, w + 0.5, 0.3, d - 2.5, 0xf4f1e6, 0.25, false);
  // Veranda front pierced by cusped arches.
  const n = 5;
  arcade(b, 'glaze', w, 4.6, 0.6, d / 2, 0.35, even(n, w, { w: w / n - 1.35, h: 2, top: 'cusp' }), MINT, 0xf4f1e6);
  for (const s of [-1, 1]) b.box('glaze', s * (w / 2 - 0.16), 0.6, vz + 1.35, 0.32, 4.6, 2.6, MINT);
  b.box('plaster', 0, 5.2, vz + 1.5, w + 0.3, 0.2, 3.3, 0xf4f1e6, 0.25, false);
  for (const s of [-1, 1]) {
    const x = s * w * 0.22;
    b.cyl('plaster', x, 8.1, -1.8, 2.75, 2.85, 1.4, 20, CREAM);
    b.cyl('glaze', x, 9.3, -1.8, 2.95, 2.8, 0.25, 20, BLACK);
    dome(b, x, 9.5, -1.8, 2.7, 0xf3f3ef, { mat: 'glaze', balls: 5 });
  }
  for (const [x, z] of [[-w / 2, vz], [w / 2, vz], [-w / 2, -d / 2], [w / 2, -d / 2], [0, vz + 0.1]]) minaret(b, x, 0.6, z, 0.55, x ? 13.4 : 10.6, 5, BLACK, 0xf4f4f0, 0x9aa2a8, 'glaze');
  b.lvl = 'N';
  // Pink joints between the tiles, pink scalloped parapet, black trim round each arch.
  for (let y = 0.9; y < 5; y += 0.6) for (let i = 0; i <= n; i++) b.box('plain', Math.max(-w / 2 + 0.35, Math.min(w / 2 - 0.35, (i / n - 0.5) * w)), y, d / 2 + 0.01, i % n ? 1.2 : 0.65, 0.03, 0.02, PINK, 0.25, false);
  for (let u = -w / 2 + 0.35; u < w / 2; u += 0.6) b.geo('plaster', new THREE.CircleGeometry(0.3, 8, 0, Math.PI), new THREE.Matrix4().makeTranslation(u, 5.4, d / 2 + 0.12), PINK);
  for (const g of even(n, w, { w: w / n - 1.35, h: 2, top: 'cusp' })) {
    moulding(b, g, 0.6, d / 2 + 0.02, 0.08, BLACK);
    b.box('glaze', g.x, 0.6, vz + 0.04, w / n - 1.3, 3, 0.06, 0x2c4a4c, 0.25, false);
    for (const s of [-1, 0, 1]) b.box('chrome', g.x + s * (w / n - 1.35) * 0.48, 0.6, vz + 0.09, 0.06, 3, 0.05, 0xc9cccc);
  }
  for (let i = 0; i <= n; i++) {
    const x = Math.max(-w / 2 + 0.3, Math.min(w / 2 - 0.3, (i / n - 0.5) * w));
    b.box('plaster', x, 0.6, d / 2 + 0.16, 0.5, 5, 0.3, 0xf6f5ef);
    b.cyl('glaze', x, 5.6, d / 2 + 0.05, 0.2, 0.26, 0.9, 8, 0xf6f5ef);
    b.cyl('glaze', x, 6, d / 2 + 0.05, 0.27, 0.27, 0.12, 8, BLACK);
    dome(b, x, 6.5, d / 2 + 0.05, 0.2, 0xf6f5ef, { balls: 1 });
  }
  // Diamonds on the hall.
  for (let u = -w / 2 + 1; u < w / 2; u += 1.5) b.geo('glaze', new THREE.CircleGeometry(0.32, 4), new THREE.Matrix4().makeTranslation(u, 6, vz + 0.03), BLACK);
  board(B, sign, 0, 4.15, d / 2 + 0.06, 5, 0x1f4a3a);
}

/** Kaliapur Darbar Sharif: two railed storeys, two ribbed green domes on arched drums, a tall tapering minaret, strings of lights. */
function kaliapur(B: Buildings, f: Frame, _depth: number, sign: string) {
  const { b } = B;
  const w = Math.min(f.w, 27);
  const d = Math.min(f.d, 22);
  B.place(f.x, f.z, w, d, f.rot, 24);
  const WHITE = 0xefece0;
  const GREEN = 0x2d8a55;
  const n = 7;
  b.lvl = 'B';
  b.box('plaster', 0, -0.4, 0, w + 0.6, 1, d + 0.6, 0xaaa493);
  for (let l = 0; l < 2; l++) {
    const y = 0.6 + l * 4.2;
    b.box('plaster', 0, y, -1.4, w - l * 0.6, 4.2, d - 2.8, WHITE);
    arcade(b, 'plaster', w, 3.7, y, d / 2, 0.3, even(n, w, { w: w / n - 1, h: 2, top: l ? 'cusp' : 'round' }), WHITE);
    b.box('plaster', 0, y + 3.7, 0, w + 0.5, 0.5, d + 0.4, l ? GREEN : 0xd9d2ba, 0.25, false);
    b.lvl = 'N';
    for (const g of even(n, w, { w: w / n - 1, h: 2, top: l ? 'cusp' : 'round' })) {
      B.img(l || g.x ? 'windowGreen' : 'door', g.x, y + (l || g.x ? 0.9 : 0), d / 2 - 2.76, 1.6, l || g.x ? 1.6 : 2.6, 'windowLit');
      moulding(b, g, y, d / 2 + 0.03, 0.08, GREEN);
      if (l) balustrade(b, w / n - 1.05, g.x, y, d / 2 - 0.15, 0.9, WHITE, 0.36);
    }
    b.lvl = 'B';
  }
  const top = 9;
  b.quad('plaster', [-w / 2, top + 0.02, d / 2], [w / 2, top + 0.02, d / 2], [w / 2, top + 0.02, -d / 2], [-w / 2, top + 0.02, -d / 2], 0x9f998b);
  b.lvl = 'N';
  balustrade(b, w, 0, top, d / 2 - 0.1, 1, WHITE, 0.5);
  b.lvl = 'B';
  for (const s of [-1, 1]) {
    const x = s * w * 0.2;
    b.cyl('plaster', x, top, -1.5, 3, 3.1, 2.6, 16, WHITE);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      b.box('plain', x + Math.sin(a) * 2.9, top + 0.6, -1.5 + Math.cos(a) * 2.9, 0.62, 1.4, 0.62, 0x3f5f52);
    }
    b.cyl('plaster', x, top + 2.6, -1.5, 3.3, 3.1, 0.3, 16, 0xd8b04a);
    dome(b, x, top + 2.9, -1.5, 3, GREEN, { ribs: 14, balls: 4, tip: 0xd8b04a });
  }
  minaret(b, w / 2 - 1.3, 0.6, d / 2 - 1.3, 1.25, 22, 6, WHITE, GREEN, GREEN);
  solid(B, f, w / 2 - 1.3, d / 2 - 1.3, 2.4, 2.4, 20);
  b.lvl = 'N';
  // Strings of coloured lights, as on the night of the photograph.
  const C = [0xff5a4a, 0x5aff8a, 0x6ab0ff, 0xffd45a];
  for (let i = 0; i < 46; i++) for (const y of [4.5, 8.7, 10.1]) b.box('lamp', (i / 45 - 0.5) * w, y - 0.1 * Math.abs(Math.sin(i * 0.7)), d / 2 + 0.3, 0.09, 0.09, 0.09, C[i % 4]);
  for (let i = 0; i < 60; i++) {
    const a = i * 0.9;
    b.box('lamp', w / 2 - 1.3 + Math.sin(a) * 1.32, 2 + i * 0.32, d / 2 - 1.3 + Math.cos(a) * 1.32, 0.1, 0.1, 0.1, C[i % 4]);
  }
  board(B, sign, 0, 4.42, d / 2 + 0.34, 7, 0x1f5a40);
}

/** Boroigaon Girls' High School: two white storeys with blue slab edges and flowerpots along the parapet. */
function boroigaon(B: Buildings, f: Frame, depth: number, sign: string) {
  const top = row(B, f, { floors: 2, wall: 0xf1f0ea, trim: 0x3e74a8, plinth: 0x8a8578, pane: 'window', door: 'blueDoor', post: 'square', rail: 'bars', pots: true });
  board(B, sign, 0, top - 1, f.d / 2 + 0.14, 5.4);
  if (depth) yard(B, f, depth, look(0xf1f0ea, 0x3e74a8), 'high', sign);
}

/** Gobindapur Union Parishad: one low cream storey, dark plinth, coral edge to the roof, green glass, square pillars. */
function gobindapurUnion(B: Buildings, f: Frame, _depth: number, sign: string) {
  const { b } = B;
  const top = row(B, f, { floors: 1, wall: 0xe9dfbd, trim: 0xe4d8b2, plinth: 0x4a3b34, pane: 'windowGreen', door: 'door', post: 'square', fh: 3.6 });
  b.lvl = 'B';
  b.box('plaster', 0, top - 0.1, f.d / 2 + 0.3, f.w + 0.6, 0.5, 0.14, 0xc25a58, 0.25, false);
  b.lvl = 'N';
  board(B, sign, 0, top + 0.45, f.d / 2 + 0.36, 6, 0x24509a);
  // The green board of the village court by the steps, and a planted strip behind a low fence.
  b.box('plain', f.w * 0.36, 1.3, f.d / 2 + 0.08, 1.5, 1, 0.06, 0x1f6b43);
  for (let i = 0; i < 4; i++) b.box('plain', f.w * 0.36, 1.5 + i * 0.18, f.d / 2 + 0.12, 1.2 - (i % 2) * 0.3, 0.06, 0.01, 0xf2f2ea);
  for (const s of [-1, 1]) for (let u = 2.2; u < f.w / 2; u += 0.42) {
    b.box('plain', s * u, -0.1, f.d / 2 + 1.6, 0.05, 0.75, 0.04, 0xe9e6da);
    if (B.rng.chance(0.5)) b.geo('plain', new THREE.IcosahedronGeometry(B.rng.range(0.2, 0.36), 0), new THREE.Matrix4().makeTranslation(s * u, 0.25, f.d / 2 + 1), B.rng.pick([0x3f6b2c, 0x55803a, 0xb8443f, 0x2f5a2a]));
  }
}

/** The front and body of Nawab Faizunnesa's house, drawn in the frame set by the caller; `W` wide and 13 m deep. */
export function nawabFront(B: Buildings, W: number) {
  const { b } = B;
  const PEACH = 0xe0a98a;
  const CREAM = 0xf2e4c8;
  const TEAL = 0x3f8a86;
  const BLUE = 0x3f6fa0;
  const Z = 6.5;
  b.box('plaster', 0, -0.4, 0.6, W + 2, 1.1, 16, 0xa8977c);
  b.box('plaster', 0, 0.7, -1.1, W, 9.2, 10.8, PEACH);
  const n = 11;
  const bay = W / n;
  const low: Gap[] = even(n, W, { w: bay - 1.1, h: 2.3, top: 'round' });
  const up: Gap[] = even(n, W, { w: bay - 1.15, h: 2.1, top: 'cusp' });
  arcade(b, 'plaster', W, 4.5, 0.7, Z, 0.45, low, PEACH, CREAM);
  arcade(b, 'plaster', W, 4.3, 5.6, Z, 0.45, up, PEACH, CREAM);
  b.box('plaster', 0, 5.2, 5.4, W + 0.7, 0.4, 3, CREAM, 0.25, false);
  b.box('plaster', 0, 9.9, 0, W + 1, 0.45, 14.2, CREAM, 0.25, false);
  for (const s of [-1, 1]) b.box('plaster', s * (W / 2 - 0.22), 0.7, 5.4, 0.44, 9.2, 2.2, PEACH);
  for (const [g, y] of [...low.map((k) => [k, 0.7] as const), ...up.map((k) => [k, 5.6] as const)]) {
    const first = y > 1;
    moulding(b, g, y, Z + 0.04, 0.11, CREAM);
    // Paired columns against each pier.
    for (const s of [-1, 1]) {
      const x = g.x + s * (g.w / 2 + 0.2);
      b.cyl('plaster', x, y, Z + 0.12, 0.12, 0.14, g.h - 0.1, 8, CREAM);
      b.box('plaster', x, y + g.h - 0.12, Z + 0.12, 0.36, 0.16, 0.34, CREAM);
      b.box('plaster', x, y, Z + 0.12, 0.36, 0.22, 0.34, CREAM);
    }
    if (first) {
      // Louvred shutters folded back, a teal rail between them.
      for (const s of [-1, 1]) {
        b.box('plain', g.x + s * g.w * 0.36, y + 0.05, Z - 0.3, g.w * 0.26, 2.5, 0.06, BLUE);
        for (let k = 0; k < 8; k++) b.box('plain', g.x + s * g.w * 0.36, y + 0.2 + k * 0.29, Z - 0.26, g.w * 0.22, 0.05, 0.03, 0x2b5078, 0.25, false);
      }
      b.box('plain', g.x, y + 0.92, Z - 0.12, g.w, 0.07, 0.07, TEAL, 0.25, false);
      for (let u = -g.w / 2 + 0.1; u < g.w / 2; u += 0.22) b.box('plain', g.x + u, y, Z - 0.12, 0.035, 0.92, 0.035, TEAL);
    }
    const mid = Math.abs(g.x) < bay * 0.4;
    B.img(mid || first ? 'door' : 'windowDark', g.x, y + (mid || first ? 0 : 0.8), 4.36, mid ? 1.7 : 1.2, mid || first ? 2.7 : 1.7, 'windowLit');
  }
  // Rail and urns along the roof, broken by the crest.
  for (const s of [-1, 1]) balustrade(b, W / 2 - 4.4, s * (W / 4 + 2.2), 10.35, 6.5, 1, CREAM, 0.44);
  for (let i = 0; i <= n; i++) {
    const x = -W / 2 + bay * i;
    if (Math.abs(x) < 4) continue;
    b.box('plaster', x, 10.35, 6.5, 0.5, 1.1, 0.5, CREAM);
    urn(b, x, 11.45, 6.5, 0.6, CREAM);
  }
  b.box('plaster', 0, 10.35, 6.4, 8.8, 1.3, 0.6, PEACH);
  const crest = new THREE.Shape();
  crest.moveTo(-4.4, 0);
  for (const [x, y] of [[4.4, 0], [4.1, 0.6], [3.2, 0.75], [2.6, 1.4], [1.5, 1.7], [0.9, 2.5], [0, 2.9], [-0.9, 2.5], [-1.5, 1.7], [-2.6, 1.4], [-3.2, 0.75], [-4.1, 0.6]]) crest.lineTo(x, y);
  const cg = new THREE.ShapeGeometry(crest);
  b.geo('plaster', cg, new THREE.Matrix4().makeTranslation(0, 11.65, 6.68), TEAL);
  b.geo('plaster', cg, new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 11.65, 6.3), PEACH);
  b.geo('plaster', new THREE.TorusGeometry(0.75, 0.13, 6, 18), new THREE.Matrix4().makeTranslation(0, 12.9, 6.72), CREAM);
  for (const s of [-1, 1]) for (const [x, y, r] of [[1.9, 12.4, 0.42], [3.1, 12.05, 0.3]]) b.geo('plaster', new THREE.TorusGeometry(r, 0.09, 5, 12), new THREE.Matrix4().makeTranslation(s * x, y, 6.72), CREAM);
  urn(b, 0, 14.45, 6.5, 0.8, CREAM);
  // Broad steps to the three middle arches.
  for (let i = 0; i < 5; i++) b.box('plaster', 0, -0.4, Z + 2.2 + i * 0.36, bay * 3.2, 1 - i * 0.2, 0.4, 0xb9a98c);
  // Carriage porch on square pillars at the right.
  for (const px of [W / 2 - 8, W / 2 - 2]) for (const pz of [7.9, 10.2]) {
    b.box('plaster', px, 0.1, pz, 0.7, 4.5, 0.7, PEACH);
    b.box('plaster', px, 4.3, pz, 0.95, 0.3, 0.95, CREAM);
  }
  b.box('plaster', W / 2 - 5, 4.6, 8.9, 7.4, 0.5, 4.2, CREAM, 0.25, false);
  balustrade(b, 7.2, W / 2 - 5, 5.1, 10.8, 0.8, CREAM, 0.44);
  const u = B.atlas.uv.windowDark;
  for (let i = 0; i < n; i++) for (const y of [1.6, 6.5]) {
    const c = ((i + 0.5) / n - 0.5) * W;
    b.quad('atlas', [c + 0.65, y, -6.54], [c - 0.65, y, -6.54], [c - 0.65, y + 2, -6.54], [c + 0.65, y + 2, -6.54], 0xffffff, u);
  }
  B.img('nawab', 0, 5.2, 6.95, 4.6, 0.42, 'lit');
}

/** Gatehouse of the Nawab's mosque: weathered frame, green panels, pink niches with blue shutters round a cusped arch. */
export function mosqueGate(B: Buildings, f: Frame) {
  const { b } = B;
  const v = clearance(B, f, 4.6, 10);
  if (v < 4) return;
  const z = f.d / 2 + v - 1.6;
  const DARK = 0x6f6a5f;
  b.at(f.x, -0.1, f.z, f.rot);
  arcade(b, 'plaster', 8.4, 5.6, 0, z + 1, 2, [{ x: 0, w: 2.4, h: 2.4, top: 'cusp' }], DARK, 0x8f8878);
  b.box('plaster', 0, 5.6, z, 8.9, 0.35, 2.5, 0x857f72, 0.25, false);
  for (const s of [-1, 1]) {
    b.box('plaster', s * 2.75, 0.4, z + 1.02, 1.9, 4.9, 0.05, 0x3f7a5c, 0.25, false);
    for (const y of [0.7, 3]) {
      panel(b, 'plaster', { x: s * 2.75, w: 1.25, h: 1.2, top: 'point' }, y, z + 1.08, 0xd98f9a);
      for (const k of [-1, 1]) b.box('plain', s * 2.75 + k * 0.27, y + 0.1, z + 1.1, 0.46, 1.1, 0.04, 0x3f6fa0);
    }
    b.box('plaster', s * 4, 0, z + 0.98, 0.5, 5.9, 0.4, DARK);
    urn(b, s * 4, 5.95, z + 0.9, 0.62, 0x9a9384);
    urn(b, s * 1.6, 5.95, z + 0.9, 0.5, 0x9a9384);
    solid(B, f, s * 2.8, z, 3, 2, 5);
  }
  moulding(b, { x: 0, w: 2.4, h: 2.4, top: 'cusp' }, 0, z + 1.05, 0.1, 0xd9cfb4);
  board(B, 'plate_jamemasjid', 0, 4.55, z + 1.12, 3.4, 0x1d3f7a);
  for (let i = 0; i < 2; i++) b.box('plaster', 0, -0.2, z + 1.2 + i * 0.36, 3.4, 0.4 - i * 0.18, 0.4, 0x98937f);
}

/** Sites with a building of their own, by place id. */
export const REAL: Record<string, (B: Buildings, f: Frame, depth: number, sign: string) => void> = {
  gobindapurhs: gobindapurHigh,
  gps46: gobindapurPrimary,
  betihatimosque: betihatiMosque,
  betihatimadrasa: betihatiMadrasa,
  municipalityhq: municipality,
  college,
  nfbn: unitedHigh,
  mandir: jagannath,
  chandpuri,
  kaliapurdarbar: kaliapur,
  baraigongirls: boroigaon,
  gobindapurup: gobindapurUnion,
};
