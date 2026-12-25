import * as THREE from 'three';
import type { Buildings } from './buildings.ts';
import { makeBox } from '../core/Collision.ts';
import { arcade, balustrade, board, dome, even, finial, hip, moulding, panel, solid, urn, type Frame, type Gap } from './realsites.ts';

/**
 * Mosques, a Buddhist vihara and the old cottage, after licensed photographs on Wikimedia Commons.
 * Which picture each follows is in assets/reference/laksam/index.json; every shape and colour here is our own geometry.
 */

/** A number that depends only on the spot, so that a building keeps its look without disturbing the random sequence. */
const pickAt = (x: number, z: number, n: number) => Math.abs(Math.round(x * 7.3) * 31 + Math.round(z * 5.1) * 17) % n;

/** Half-round crest along the top of a wall. */
function crest(B: Buildings, w: number, y: number, z: number, r: number, color: number) {
  for (let u = -w / 2 + r; u < w / 2; u += r * 2.1) B.b.geo('plaster', new THREE.CircleGeometry(r, 6, 0, Math.PI), new THREE.Matrix4().makeTranslation(u, y, z), color);
}

/** Eight-sided corner tower: flared foot, ringed stages, open-looking head, ribbed cap. */
function tower(B: Buildings, x: number, z: number, y: number, h: number, r: number, wall: number, band: number, cap: number) {
  const { b } = B;
  b.cyl('plaster', x, y, z, r * 1.32, r * 1.42, 0.5, 8, wall);
  b.cyl('plaster', x, y + 0.5, z, r * 0.98, r * 1.3, 0.8, 8, wall);
  b.cyl('plaster', x, y + 1.3, z, r * 0.9, r, h - 1.3, 8, wall);
  for (const k of [0.3, 0.56, 0.8]) {
    b.cyl('plaster', x, y + h * k, z, r * 1.16, r * 1.02, 0.18, 8, band);
    b.cyl('plaster', x, y + h * k + 0.18, z, r * 1.02, r * 1.16, 0.12, 8, wall);
  }
  b.cyl('plaster', x, y + h, z, r * 1.42, r, 0.34, 8, band);
  b.cyl('plaster', x, y + h + 0.34, z, r * 0.92, r * 0.96, 0.7, 8, wall);
  dome(b, x, y + h + 1.04, z, r * 0.92, cap, { ribs: 8, balls: 3, tip: 0xd8b04a });
}

/** Pointed windows with a grille on both long sides; the frame is turned so that each side faces +z. */
function sides(B: Buildings, f: Frame, w: number, d: number, n: number, g: Omit<Gap, 'x'>, y: number, frame: number, glass: number) {
  const { b } = B;
  for (const s of [-1, 1]) {
    b.at(f.x, -0.15, f.z, f.rot + (s * Math.PI) / 2);
    for (const k of even(n, d * 0.86, g)) {
      panel(b, 'plain', k, y, w / 2 + 0.03, glass);
      moulding(b, k, y, w / 2 + 0.05, 0.08, frame);
      b.box('plaster', k.x, y - 0.12, w / 2 + 0.08, g.w + 0.4, 0.12, 0.2, frame, 0.25, false);
      for (const u of [-0.25, 0, 0.25]) b.box('plain', k.x + u * g.w, y, w / 2 + 0.06, 0.03, g.h, 0.03, 0xd9d2ba);
    }
  }
  b.at(f.x, -0.15, f.z, f.rot);
}

/**
 * Nawab Faizunnesa Jame Masjid. Form after ten photographs of April 2017: octagonal corner towers, slim shafts beside the
 * tall middle door, stacks of sunk panels, ten domes. Colours after the photograph of June 2025, when it had been repainted.
 */
export function nawabMosque(B: Buildings, x: number, z: number, rot: number) {
  const { b } = B;
  const w = 17;
  const d = 15;
  const h = 6;
  const f = { x, z, w, d, rot };
  const WALL = 0x9aa6b8;
  const DEEP = 0x7f8ca0;
  const BAND = 0xc4475c;
  const CAP = 0x2f7d46;
  const WOOD = 0x4a2f22;
  B.place(x, z, w, d + 3, rot, 16);
  b.box('plaster', 0, -0.4, 0.8, w + 1.8, 0.9, d + 3.2, 0xbab4a4);
  b.box('plaster', 0, 0.5, -0.35, w, h, d - 0.7, WALL);
  // The front wall, pierced by five ogee openings.
  const gaps: Gap[] = [-2, -1, 0, 1, 2].map((i) => ({ x: i * 3.25, w: i ? 1.35 : 1.9, h: i ? 2.3 : 2.9, top: 'point' }));
  arcade(b, 'plaster', w, h, 0.5, d / 2, 0.35, gaps, WALL, DEEP);
  for (const g of gaps) {
    panel(b, 'plain', g, 0.5, d / 2 - 0.33, g.x ? 0x2c5a48 : WOOD);
    moulding(b, g, 0.5, d / 2 + 0.03, 0.1, BAND);
    if (g.x) {
      // Iron grille in the side openings.
      for (const u of [-0.32, 0, 0.32]) b.box('plain', g.x + u * g.w, 0.5, d / 2 - 0.28, 0.04, g.h + 0.35, 0.04, 0x9fc4b2);
      for (let k = 0; k < 4; k++) b.box('plain', g.x, 1 + k * 0.6, d / 2 - 0.28, g.w - 0.1, 0.04, 0.04, 0x9fc4b2, 0.25, false);
    } else {
      // The carved double door: two leaves of lozenges.
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
        b.box('plain', s * 0.46, 0.62 + k * 0.72, d / 2 - 0.29, 0.76, 0.62, 0.05, 0x6a4632);
        b.geo('plain', new THREE.CircleGeometry(0.24, 4), new THREE.Matrix4().makeTranslation(s * 0.46, 0.93 + k * 0.72, d / 2 - 0.25), 0x3a241a);
      }
      b.box('plain', 0, 0.5, d / 2 - 0.27, 0.06, 3, 0.07, 0x2c1a12);
    }
  }
  // Raised frame round the middle door, higher than the wall beside it.
  for (const s of [-1, 1]) {
    b.box('plaster', s * 1.42, 0.5, d / 2 + 0.12, 0.42, h + 0.5, 0.26, WALL);
    b.cyl('plaster', s * 1.78, 0.5, d / 2 + 0.24, 0.17, 0.24, h + 1.3, 8, WALL);
    for (const y of [1.2, 3.2, 5.2]) b.cyl('plaster', s * 1.78, y, d / 2 + 0.24, 0.27, 0.27, 0.16, 8, BAND);
    b.cyl('plaster', s * 1.78, h + 1.8, d / 2 + 0.24, 0.3, 0.18, 0.18, 8, BAND);
    finial(b, s * 1.78, h + 1.95, d / 2 + 0.24, 0.9, 3, 0xd8b04a);
  }
  b.box('plaster', 0, h - 0.3, d / 2 + 0.12, 3.3, 1.35, 0.26, WALL);
  b.box('plaster', 0, h + 1.05, d / 2 + 0.14, 3.7, 0.2, 0.42, BAND, 0.25, false);
  b.box('plaster', 0, h - 0.65, d / 2 + 0.2, 2.5, 0.12, 0.14, BAND, 0.25, false);
  // Between the bays, four sunk panels one above the other.
  for (const u of [-6.5 + 1.62 - 3.25, -4.88, 4.88, 6.5 - 1.62 + 3.25].filter((v) => Math.abs(v) < w / 2 - 1.1)) for (let k = 0; k < 4; k++) {
    b.box('plaster', u, 0.95 + k * 1.36, d / 2 + 0.06, 0.86, 1.1, 0.14, WALL);
    b.box('plaster', u, 1.1 + k * 1.36, d / 2 + 0.1, 0.56, 0.8, 0.1, DEEP, 0.25, false);
  }
  sides(B, f, w, d, 3, { w: 1.2, h: 2.2, top: 'point' }, 1.2, BAND, 0x2c5a48);
  // Two string courses and the crest right round.
  b.box('plaster', 0, h * 0.8, -0.1, w + 0.26, 0.14, d + 0.05, BAND, 0.25, false);
  b.box('plaster', 0, h + 0.5, 0, w + 0.6, 0.34, d + 0.6, BAND);
  b.box('plaster', 0, h + 0.84, 0, w + 0.3, 0.3, d + 0.3, WALL);
  for (let k = 0; k < 4; k++) {
    b.at(x, -0.15, z, rot + (k * Math.PI) / 2);
    crest(B, (k % 2 ? d : w) - 1, h + 1.14, (k % 2 ? w : d) / 2 + 0.16, 0.26, WALL);
  }
  b.at(x, -0.15, z, rot);
  for (let i = 0; i < 10; i++) {
    const r = i % 5 === 2 ? 1.55 : 1.3;
    const [px, pz] = [((i % 5) - 2) * 3.1, i < 5 ? 2.9 : -2.9];
    b.cyl('plaster', px, h + 1.1, pz, r, r * 1.04, 0.5, 16, WALL);
    b.cyl('plaster', px, h + 1.5, pz, r * 1.1, r * 1.06, 0.12, 16, BAND);
    dome(b, px, h + 1.6, pz, r, CAP, { ribs: 12, balls: 3, tip: 0xd8b04a });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) tower(B, sx * (w / 2 - 0.1), sz * (d / 2 - 0.1), 0.3, h + 2.3, 1, WALL, BAND, CAP);
}

const DRESS = [
  { wall: 0xe6f0e4, band: 0x1f7a55, dome: 0x1f7a55, dado: 0x4f9478 },
  { wall: 0xf3ead0, band: 0x8a3b45, dome: 0xf1ece0, dado: 0x9c5a52 },
  { wall: 0xdfeaf0, band: 0x35678c, dome: 0xe9eef0, dado: 0x5f8fae },
  { wall: 0xf4f4ec, band: 0x2f7d46, dome: 0xc9a23a, dado: 0x5c9a6c },
  { wall: 0xf1dcd0, band: 0x2f7a58, dome: 0x2f7a58, dado: 0x7fae98 },
];
/** The usual mosque of a village or bazaar: pointed arches with doors behind them, tiled foot, crest, dome and minaret. A style, not a likeness. */
export function commonMosque(B: Buildings, x: number, z: number, rot: number, big: boolean, k: number) {
  const { b } = B;
  const w = (big ? 17 : 11) * k;
  const d = (big ? 15 : 10) * k;
  const h = big ? 6 : 4.4;
  const f = { x, z, w, d, rot };
  B.place(x, z, w, d + 3, rot, 16);
  if (b.lvl !== 'A') b.lvl = 'B';
  const { wall, band, dome: cap, dado } = DRESS[big ? 3 : pickAt(x, z, DRESS.length)];
  const deep = 1.7;
  const n = big ? 5 : 3;
  b.box('plaster', 0, -0.4, 1, w + 1.4, 0.9, d + 3.6, 0xbab4a4);
  b.box('plaster', 0, 0.5, -deep / 2, w, h, d - deep, wall);
  const gaps = even(n, w, { w: (w / n) * 0.66, h: h * 0.42, top: 'point' });
  arcade(b, 'plaster', w, h, 0.5, d / 2, 0.3, gaps, wall);
  for (const s of [-1, 1]) b.box('plaster', s * (w / 2 - 0.13), 0.5, d / 2 - deep / 2 - 0.1, 0.26, h, deep, wall);
  b.box('plaster', 0, h + 0.4, d / 2 - deep / 2, w, 0.12, deep, wall);
  b.box('plaster', 0, h + 0.5, 0, w + 0.5, 0.35, d + 0.5, band);
  const near = b.lvl === 'B';
  if (near) b.lvl = 'N';
  for (const g of gaps) {
    panel(b, 'plain', { ...g, w: g.w * 0.56, h: h * 0.38 }, 0.5, d / 2 - deep + 0.03, g.x ? 0x35564a : 0x5a3b26);
    moulding(b, g, 0.5, d / 2 + 0.03, 0.07, band);
  }
  // Glazed tiles on the foot of each pier.
  for (let i = 0; i <= n; i++) {
    const pw = (w / n) * (i === 0 || i === n ? 0.17 : 0.34);
    const px = i === 0 ? -w / 2 + pw / 2 : i === n ? w / 2 - pw / 2 : -w / 2 + (w / n) * i;
    b.box('glaze', px, 0.5, d / 2 + 0.01, pw - 0.04, 1.3, 0.05, dado, 0.25, false);
  }
  crest(B, w + 0.3, h + 0.85, d / 2 + 0.22, 0.24, wall);
  sides(B, f, w, d - deep, big ? 3 : 2, { w: 1.05, h: 1.35, top: 'point' }, 1.5, band, 0x35564a);
  if (near) b.lvl = 'B';
  const lift = (px: number, pz: number, r: number) => {
    b.cyl('plaster', px, h + 0.8, pz, r * 1.02, r * 1.05, r * 0.4, 16, wall);
    b.cyl('plaster', px, h + 0.8 + r * 0.36, pz, r * 1.1, r * 1.06, 0.12, 16, band);
    dome(b, px, h + 0.88 + r * 0.4, pz, r, cap, { balls: 3, tip: 0xd8b04a });
  };
  lift(0, -deep / 2, big ? 3 : 1.9);
  if (big) for (const s of [-1, 1]) lift(s * 5.6, -deep / 2, 1.6);
  for (const [sx, sz] of big ? [[-1, 1], [1, 1], [-1, -1], [1, -1]] : [[1, 1]]) tower(B, sx * (w / 2 - 0.2), sz * (d / 2 - 0.2), 0.3, big && sz > 0 ? 14 : h + (big ? 2 : 4), big ? 0.85 : 0.62, wall, band, cap);
  if (near) b.lvl = 'N';
}

/**
 * Purna-Jyoti Buddhist temple. No photograph of it was found. It follows the vihara at Alishwar, 6 km to the north-east (photographs
 * of April 2017): white columns, turquoise cusped fascia with lettering, orange crest, bell-shaped stupa on the roof.
 */
export function vihara(B: Buildings, at: Frame, _depth: number, sign: string) {
  const { b } = B;
  // The mapped outline is narrow; the long side is the front.
  const f = at.w < at.d ? { ...at, w: at.d, d: at.w, rot: at.rot + Math.PI / 2 } : at;
  const w = f.w;
  const d = Math.max(f.d, 6);
  const TEAL = 0x3fb8a4;
  const ORANGE = 0xe8803f;
  const WHITE = 0xf1efe8;
  const deep = 1.9;
  const H = 3.7;
  B.place(f.x, f.z, w, d, f.rot, 12);
  b.lvl = 'B';
  b.box('plaster', 0, -0.4, 0.2, w + 0.9, 0.95, d + 1.3, 0x4a4a48);
  b.box('glaze', 0, 0.5, 0.2, w + 0.8, 0.1, d + 1.2, 0xd8d4c6, 0.4);
  b.box('plaster', 0, 0.6, -deep / 2, w, H, d - deep, WHITE);
  const n = 5;
  const bay = w / n;
  const gaps = even(n, w, { w: bay - 0.34, h: 2.35, top: 'cusp' });
  arcade(b, 'plaster', w, H, 0.6, d / 2, 0.22, gaps.map((g) => ({ ...g, h: H - 0.75 - g.w * 0.62 })), TEAL, 0x7fd0c0);
  for (const s of [-1, 1]) b.box('plaster', s * (w / 2 - 0.1), 3.1, d / 2 - deep / 2, 0.2, 1.2, deep, TEAL);
  // Projecting slab, orange crest and its rosettes.
  b.box('plaster', 0, H + 0.6, 0.1, w + 1.3, 0.16, d + 1.1, TEAL, 0.25, false);
  for (const [px, pz, pw, pd] of [[0, d / 2 + 0.35, w + 0.9, 0.16], [0, -d / 2 - 0.2, w + 0.9, 0.16], [w / 2 + 0.4, 0.1, 0.16, d + 0.6], [-w / 2 - 0.4, 0.1, 0.16, d + 0.6]]) b.box('plaster', px, H + 0.76, pz, pw, 0.42, pd, ORANGE);
  // The stupa: drum, bell, square neck, ringed spire, gilt umbrella.
  const sy = H + 0.76;
  const r = Math.min(1.95, d * 0.31);
  b.cyl('plaster', 0, sy, -0.3, r * 1.16, r * 1.22, 0.3, 20, TEAL);
  b.cyl('plaster', 0, sy + 0.3, -0.3, r * 1.02, r * 1.12, 0.25, 20, ORANGE);
  dome(b, 0, sy + 0.55, -0.3, r, ORANGE, { shape: 'round', balls: 0 });
  b.cyl('plaster', 0, sy + 0.45 + r, -0.3, r * 0.42, r * 0.5, 0.35, 12, TEAL);
  for (let i = 0; i < 7; i++) b.cyl('plaster', 0, sy + 0.8 + r + i * 0.36, -0.3, r * 0.4 * (1 - (i + 0.75) / 8), r * 0.42 * (1 - i / 8), 0.36, 12, i % 3 === 2 ? TEAL : ORANGE);
  b.cyl('chrome', 0, sy + 3.3 + r, -0.3, 0.02, 0.04, 0.9, 6, 0xe0b84a);
  for (const [y, q] of [[3.5, 0.3], [3.8, 0.2]]) b.cyl('chrome', 0, sy + y + r, -0.3, 0.03, q, 0.1, 10, 0xe0b84a);
  b.lvl = 'N';
  crest(B, w + 0.8, sy + 0.42, d / 2 + 0.43, 0.17, ORANGE);
  for (let i = 0; i < 9; i++) b.geo('plain', new THREE.CircleGeometry(0.15, 10), new THREE.Matrix4().makeTranslation((i / 8 - 0.5) * w, sy + 0.2, d / 2 + 0.44), i % 2 ? 0xf2d35a : 0x8fd4c4);
  // Four posts on the roof edge, each with a wheel of the law.
  for (const u of [-w / 2 - 0.1, -w * 0.19, w * 0.19, w / 2 + 0.1]) {
    b.box('plaster', u, sy, d / 2 + 0.3, 0.36, 1.35, 0.36, ORANGE);
    b.box('plaster', u, sy + 1.35, d / 2 + 0.3, 0.5, 0.1, 0.5, TEAL, 0.25, false);
    b.geo('plain', new THREE.TorusGeometry(0.21, 0.05, 5, 12), new THREE.Matrix4().makeTranslation(u, sy + 1.72, d / 2 + 0.3), 0xf2c94a);
    b.geo('plain', new THREE.SphereGeometry(0.08, 6, 5), new THREE.Matrix4().makeTranslation(u, sy + 1.72, d / 2 + 0.3), 0xe05a3a);
  }
  // White columns with banded heads in front of the piers.
  for (let i = 0; i <= n; i++) {
    const u = Math.max(-w / 2 + 0.2, Math.min(w / 2 - 0.2, -w / 2 + bay * i));
    b.box('plaster', u, 0.6, d / 2 + 0.02, 0.36, 2.55, 0.36, WHITE);
    b.box('plaster', u, 3.02, d / 2 + 0.02, 0.44, 0.14, 0.44, 0xd9a441, 0.25, false);
    b.box('plaster', u, 0.6, d / 2 + 0.02, 0.46, 0.3, 0.46, 0xc8c2b2);
  }
  const fz = d / 2 - deep + 0.03;
  for (const g of gaps) {
    if (Math.abs(g.x) < 0.1 || Math.abs(g.x) > bay * 1.5) B.img('door', g.x, 0.6, fz, 1.15, 2.2, 'windowLit');
    else {
      // Shuttered window and a tile medallion.
      b.box('plain', g.x, 1.55, fz, 0.8, 1.25, 0.05, 0x7a3a26);
      b.box('glaze', g.x + bay * 0.36, 0.75, fz, 0.62, 0.62, 0.03, 0xb9c4c8, 0.25, false);
    }
    // Pierced brown rail between the outer columns.
    if (Math.abs(g.x) > 0.1) for (const y of [0.75, 1, 1.25]) b.box('plain', g.x, y, d / 2, bay - 0.4, 0.07, 0.06, 0x6a4a38, 0.25, false);
  }
  board(B, sign, 0, 3.52, d / 2 + 0.05, Math.min(3.7, w * 0.3), 0x2a8f80);
  for (let i = 0; i < 2; i++) b.box('plaster', 0, -0.3, d / 2 + 1 + i * 0.36, 2.6, 0.7 - i * 0.3, 0.4, 0xbdb7a8);
}

/** The old cottage of the zamindars' time: hipped sheet roof gone to rust, banded masonry posts, ochre walls, gabled porch. */
export function cottage(B: Buildings, w: number, d: number) {
  const { b, rng } = B;
  const OCHRE = rng.pick([0xd9c27a, 0xd2b98c, 0xcfc6a6]);
  const RUST = rng.pick([0xa5694c, 0x9a6a55, 0xb07a5c]);
  const v = 1.7;
  b.lvl = 'B';
  b.box('plaster', 0, -0.4, 0, w + 0.5, 1, d + 0.5, 0xa8a294);
  b.box('plaster', 0, 0.6, -v / 2, w, 2.7, d - v, OCHRE);
  hip(b, 0, 3.4, 0, w + 1.3, d + 1.3, Math.min(2.3, d * 0.27), RUST);
  b.lvl = 'N';
  const n = Math.max(4, Math.round(w / 2.6));
  for (let i = 0; i <= n; i++) {
    const u = -w / 2 + 0.22 + ((w - 0.44) * i) / n;
    b.box('plaster', u, 0.6, d / 2 - 0.2, 0.36, 2.7, 0.36, 0xb8b09c);
    for (let y = 0.75; y < 3.1; y += 0.34) b.box('plaster', u, y, d / 2 - 0.2, 0.42, 0.12, 0.42, 0xcac3b0, 0.25, false);
  }
  const fz = d / 2 - v + 0.03;
  B.img('door', 0, 0.6, fz, 1.2, 2.2);
  for (const s of [-1, 1]) for (const u of w > 10.5 ? [0.2, 0.36] : [0.3]) {
    B.img('windowWood', s * w * u, 1.35, fz, 1, 1.25, rng.chance(0.5) ? 'windowLit' : 'atlas');
    b.box('plaster', s * w * u, 1.24, fz + 0.04, 1.3, 0.1, 0.12, 0xb8b09c, 0.25, false);
  }
  // Low gable over the middle bay.
  const g = Math.min(1.9, w * 0.17);
  b.tri('plaster', [-g, 3.32, d / 2 + 0.5], [g, 3.32, d / 2 + 0.5], [0, 4.25, d / 2 + 0.5], 0x8f9a94);
  for (const s of [-1, 1]) {
    const e = [s * (g + 0.25), 3.24, d / 2 + 0.7] as [number, number, number];
    const i = [s * (g + 0.25), 3.24, d / 2 - 0.9] as [number, number, number];
    const t = [0, 4.36, d / 2 + 0.7] as [number, number, number];
    const q = [0, 4.36, d / 2 - 0.9] as [number, number, number];
    if (s > 0) b.quad('tin', e, i, q, t, RUST, [0, 0, 1.6, 1]);
    else b.quad('tin', i, e, t, q, RUST, [0, 0, 1.6, 1]);
  }
  b.box('plaster', 0, -0.2, d / 2 + 0.5, 1.9, 0.6, 0.6, 0xa8a294);
}
/** Whether a homestead of this size is drawn as the old cottage; about one large home in seven. */
export const isCottage = (x: number, z: number, w: number, d: number) => w >= 8.5 && w <= 17 && d >= 6.4 && d <= 11 && pickAt(x, z, 7) === 0;

/** Raised tombs with grass on top, as beside the Nawab's mosque. */
export function tombs(B: Buildings, f: Frame, u: number, v: number, n: number) {
  const { b } = B;
  b.at(f.x, -0.05, f.z, f.rot);
  b.box('plaster', u, 0, v, n * 2.3 + 0.4, 0.28, 3.4, 0xcdb19c);
  for (let i = 0; i < n; i++) {
    const x = u + (i - (n - 1) / 2) * 2.3;
    for (const [y, s] of [[0.28, 1], [0.5, 0.9], [0.72, 0.8]]) b.box('plaster', x, y, v, 1.9 * s, 0.24, 2.9 * s, 0xd6b8a2);
    b.box('plain', x, 0.94, v, 0.85, 0.06, 1.75, 0x5c8a3a);
    b.box('plain', x, 0.62, v + 1.33, 0.6, 0.3, 0.05, 0xe9e6da);
  }
  solid(B, f, u, v, n * 2.3 + 0.4, 3.4, 1);
}

const ROSE = 0xd98f7c;
const ROSE_PALE = 0xe6b8a6;
const SOOT = 0x6e5a50;
const LIME = 0xe9e2d4;
const STEP = 0xb09a8a;

/**
 * The Nawab's house on its mapped outline (OpenStreetMap way 1217743332), its front to the lawn on the south.
 * After 24 photographs of 19 April 2017: seven bays, cusped heads above, three round arches below, carriage porch at the right,
 * white stucco crest, a round stair tower behind, weeds and soot along the cornices.
 */
export function nawabHouse2(B: Buildings, x: number, z: number, W: number, D: number, rot: number) {
  const { b } = B;
  const main = 15;
  B.place(x, z, W, D, rot, 11);
  const Z = D / 2;
  const mid = Z - main / 2;
  b.box('plaster', 0, -0.4, 0, W + 0.8, 1.15, D + 0.6, SOOT);
  b.box('plaster', 0, 0.7, mid - 0.9, W, 9, main - 1.8, ROSE);
  // Lower rooms behind, and the stair tower at the corner.
  b.box('plaster', 0, 0.7, -D / 2 + (D - main) / 2, W, 4.6, D - main, ROSE_PALE);
  b.box('plaster', 0, 5.3, -D / 2 + (D - main) / 2, W + 0.5, 0.3, D - main + 0.4, SOOT, 0.25, false);
  const n = 7;
  const bay = W / n;
  const low: Gap[] = even(n, W, { w: bay - 1.05, h: 2.1, top: 'round' }).map((g, i) => (i > 1 && i < 5 ? g : { ...g, w: bay - 1.5, h: 1.9 }));
  const up: Gap[] = even(n, W, { w: bay - 0.95, h: 1.75, top: 'cusp' });
  arcade(b, 'plaster', W, 4.4, 0.7, Z, 0.45, low, ROSE, ROSE_PALE);
  arcade(b, 'plaster', W, 4.2, 5.5, Z, 0.45, up, ROSE, ROSE_PALE);
  for (const s of [-1, 1]) b.box('plaster', s * (W / 2 - 0.2), 0.7, Z - 0.95, 0.4, 9, 1.9, ROSE);
  b.box('plaster', 0, 5.05, Z - 0.4, W + 0.5, 0.42, 1.3, ROSE_PALE, 0.25, false);
  b.box('plaster', 0, 5.3, Z - 1.1, W - 0.4, 0.2, 1.8, 0x9f8d80, 0.25, false);
  b.box('plaster', 0, 9.1, mid, W + 0.5, 0.22, main + 0.5, ROSE_PALE);
  b.box('plaster', 0, 9.65, mid, W + 1, 0.36, main + 1, SOOT);
  up.forEach((g, i) => {
    // The cusped hood stands well out from the wall, on paired half columns.
    moulding(b, { ...g, w: g.w + 0.2 }, 5.55, Z + 0.1, 0.16, ROSE_PALE);
    moulding(b, { ...g, w: g.w + 0.6 }, 5.75, Z + 0.06, 0.1, ROSE);
    for (const s of [-1, 1]) {
      const u = g.x + s * (g.w / 2 + 0.24);
      b.cyl('plaster', u, 5.5, Z + 0.1, 0.11, 0.13, g.h, 8, ROSE_PALE);
      b.box('plaster', u, 5.45 + g.h, Z + 0.1, 0.34, 0.16, 0.3, ROSE_PALE);
    }
    const open = i > 1 && i < 5;
    if (open) {
      B.img('door', g.x, 5.5, Z - 1.76, 1.2, 2.4, 'windowLit');
      b.box('plain', g.x, 6.35, Z - 0.2, g.w, 0.06, 0.06, 0x4f7f8a, 0.25, false);
      for (let u = -g.w / 2 + 0.1; u < g.w / 2; u += 0.2) b.box('plain', g.x + u, 5.55, Z - 0.2, 0.03, 0.82, 0.03, 0x4f7f8a);
      if (i !== 3) b.box('plain', g.x + 0.2, 5.75, Z - 0.13, 0.9, 0.62, 0.03, i === 2 ? 0x3a6fc0 : 0xd9b23a, 0.25, false);
    } else {
      b.box('plaster', g.x, 5.5, Z - 0.36, g.w, g.h + 0.9, 0.1, ROSE_PALE);
      for (const s of [-1, 1]) b.box('plain', g.x + s * 0.42, 5.9, Z - 0.28, 0.78, 1.4, 0.05, 0x5b86a8);
    }
  });
  low.forEach((g, i) => {
    moulding(b, g, 0.7, Z + 0.05, 0.12, ROSE_PALE);
    if (i > 1 && i < 5) {
      for (const s of [-1, 1]) b.cyl('plaster', g.x + s * (g.w / 2 + 0.2), 0.7, Z + 0.1, 0.13, 0.15, g.h, 8, ROSE_PALE);
      B.img('door', g.x, 0.7, Z - 1.76, 1.35, 2.5, 'windowLit');
    } else {
      b.box('plaster', g.x, 0.7, Z - 0.36, g.w, 1, 0.12, ROSE);
      b.box('plain', g.x, 1.7, Z - 0.34, g.w, 1.7, 0.06, 0x53687a);
    }
  });
  // Rail with urns, and the white crest over the middle.
  for (const s of [-1, 1]) balustrade(b, W / 2 - 3, s * (W / 4 + 1.5), 10, Z + 0.1, 0.85, ROSE_PALE, 0.36);
  for (let i = 0; i <= n; i++) {
    const u = -W / 2 + bay * i;
    if (Math.abs(u) < 3) continue;
    b.box('plaster', u, 10, Z + 0.1, 0.42, 0.95, 0.42, ROSE);
    urn(b, u, 10.95, Z + 0.1, 0.55, SOOT);
  }
  for (const s of [-1, 1]) b.box('plaster', s * (W / 2 + 0.1), 10, mid, 0.24, 0.85, main, ROSE);
  b.box('plaster', 0, 10, Z, 6, 1.05, 0.5, ROSE);
  B.img('nawab', 0, 10.25, Z + 0.28, 5, 0.6, 'lit');
  const crest = new THREE.Shape();
  crest.moveTo(-3, 0);
  for (const [u, v] of [[3, 0], [2.9, 0.4], [2.3, 0.6], [2, 1.15], [1.35, 1.35], [1.05, 2.05], [0.5, 2.35], [0, 2.9], [-0.5, 2.35], [-1.05, 2.05], [-1.35, 1.35], [-2, 1.15], [-2.3, 0.6], [-2.9, 0.4]]) crest.lineTo(u, v);
  const eye = new THREE.Path();
  eye.absellipse(0, 1.15, 0.42, 0.6, 0, Math.PI * 2, true);
  crest.holes.push(eye);
  b.geo('plaster', new THREE.ExtrudeGeometry(crest, { depth: 0.22, bevelEnabled: false, curveSegments: 8 }), new THREE.Matrix4().makeTranslation(0, 11.05, Z - 0.05), ROSE_PALE);
  const white = (r: number, t: number, u: number, v: number, turn = 0) => b.geo('plaster', new THREE.TorusGeometry(r, t, 5, 14, turn || Math.PI * 2), new THREE.Matrix4().makeTranslation(u, 11.05 + v, Z + 0.2), LIME);
  white(0.62, 0.1, 0, 1.15);
  for (const s of [-1, 1]) for (const [u, v, r] of [[1.15, 0.65, 0.34], [1.9, 0.42, 0.26], [2.5, 0.25, 0.18], [0.8, 1.85, 0.2]]) white(r, 0.08, s * u, v);
  urn(b, 0, 13.9, Z + 0.05, 0.75, LIME);
  // Broad steps before the three arches; the porch covers the two bays on the right.
  for (let i = 0; i < 6; i++) b.box('plaster', -0.4, -0.35, Z + 2.5 - i * 0.42, bay * 3.3, 0.2 + i * 0.17, 0.44, STEP);
  const px = W / 2 - bay * 0.95;
  for (const u of [-bay * 0.95, bay * 0.95]) for (const v of [2.2, 5]) b.box('plaster', px + u, -0.3, Z + v, 0.72, 4.6, 0.72, ROSE);
  b.box('plaster', px, 4.3, Z + 2.8, bay * 2.2, 0.62, 5.6, ROSE_PALE);
  b.box('plaster', px, 4.92, Z + 2.8, bay * 2.4, 0.2, 6, SOOT);
  balustrade(b, bay * 2.1, px, 5.1, Z + 5.4, 0.72, ROSE_PALE, 0.36);
  for (const s of [-1, 1]) {
    const [wx, wz] = [x + (px + s * bay * 0.95) * Math.cos(rot) + (Z + 3.6) * Math.sin(rot), z - (px + s * bay * 0.95) * Math.sin(rot) + (Z + 3.6) * Math.cos(rot)];
    B.col.add(makeBox(wx, wz, 0.8, 3.6, rot, -1, 5));
  }
  // Round stair tower behind the porch side, as high as the roof rail.
  b.cyl('plaster', W / 2 + 0.2, -0.2, Z - main + 0.8, 2, 2.1, 9.4, 16, ROSE_PALE);
  b.cyl('plaster', W / 2 + 0.2, 9.2, Z - main + 0.8, 2.3, 2.2, 0.35, 16, SOOT);
  for (let i = 0; i < 12; i++) b.cyl('plaster', W / 2 + 0.2 + Math.cos(i * 0.5236) * 2, 9.5, Z - main + 0.8 + Math.sin(i * 0.5236) * 2, 0.07, 0.1, 0.7, 5, ROSE_PALE);
  b.cyl('plaster', W / 2 + 0.2, 10.2, Z - main + 0.8, 2.15, 2.15, 0.14, 16, ROSE_PALE);
  // Windows on the sides and back.
  const u = B.atlas.uv.windowDark;
  for (const s of [-1, 1]) for (const [y, hh] of [[1.7, 1.6], [6.3, 1.7]]) for (const v of [Z - 4, Z - 8, Z - 11.5]) {
    const X = s * (W / 2 + 0.03);
    b.quad('atlas', [X, y, v + s * 0.55], [X, y, v - s * 0.55], [X, y + hh, v - s * 0.55], [X, y + hh, v + s * 0.55], 0xffffff, u);
  }
  for (let i = 0; i < 5; i++) {
    const c = ((i + 0.5) / 5 - 0.5) * W;
    b.quad('atlas', [c + 0.55, 1.6, -Z - 0.03], [c - 0.55, 1.6, -Z - 0.03], [c - 0.55, 3.2, -Z - 0.03], [c + 0.55, 3.2, -Z - 0.03], 0xffffff, u);
  }
  // The tiered conifer before the east range.
  b.cyl('plain', W / 2 + 3.4, -0.3, Z + 6, 0.05, 0.16, 8.4, 6, 0x5a4a3a);
  for (let i = 0; i < 9; i++) for (let k = 0; k < 9; k++) {
    const a = k * 0.698 + i * 0.4;
    const r = 2.5 - i * 0.25;
    b.bar('plain', [W / 2 + 3.4, 1.7 + i * 0.75, Z + 6], [W / 2 + 3.4 + Math.cos(a) * r, 1.75 + i * 0.75 + r * 0.12, Z + 6 + Math.sin(a) * r], 0.13, i % 2 ? 0x274a2c : 0x30573a, 3);
  }
  // Lamp post on the lawn.
  b.cyl('plain', -1, -0.2, Z + 14, 0.05, 0.09, 6.2, 7, 0x6d7f86);
  b.bar('plain', [-1, 5.9, Z + 14], [-1.6, 6.25, Z + 14], 0.04, 0x6d7f86, 5);
  b.cyl('plain', -1.65, 6.02, Z + 14, 0.08, 0.26, 0.2, 8, 0x55646a);
}

/** The kachari at the west end of the lawn (way 1217743329): one storey, five round arches, a pediment with a roundel, latticed terrace. */
export function kachari(B: Buildings, x: number, z: number, W: number, D: number, rot: number) {
  const { b } = B;
  B.place(x, z, W, D, rot, 7);
  const Z = D / 2;
  const H = 4.6;
  b.box('plaster', 0, -0.4, 0, W + 0.5, 1.25, D + 0.5, SOOT);
  b.box('plaster', 0, 0.8, -1.2, W, H, D - 2.4, ROSE);
  const wing = W * 0.21;
  const A = W - wing * 2;
  const gaps: Gap[] = even(5, A, { w: A / 5 - 0.72, h: 1.95, top: 'round' });
  arcade(b, 'plaster', A, H, 0.8, Z, 0.5, gaps, ROSE, ROSE_PALE);
  for (const g of gaps) {
    moulding(b, g, 0.8, Z + 0.05, 0.14, ROSE_PALE);
    for (const s of [-1, 1]) b.box('plaster', g.x + s * (g.w / 2 + 0.12), 0.8 + g.h - 0.06, Z + 0.06, 0.4, 0.16, 0.2, ROSE_PALE);
    B.img(Math.abs(g.x) < 5 ? 'door' : 'windowDark', g.x, 0.8, Z - 2.36, 1.3, 2.5, 'windowLit');
  }
  for (const s of [-1, 1]) {
    const c = s * (W / 2 - wing / 2);
    b.box('plaster', c, 0.8, Z - 1.2, wing, H, 2.4, ROSE);
    // Shutters of small square openings, a thin drip course above.
    b.box('plain', c, 1.7, Z + 0.03, 1.35, 1.9, 0.08, 0x9a5648);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) b.box('plain', c + (i - 1.5) * 0.3, 1.9 + j * 0.42, Z + 0.08, 0.15, 0.22, 0.02, 0x2b1d1a);
    b.box('plaster', c, 3.75, Z + 0.14, 1.8, 0.12, 0.34, SOOT, 0.25, false);
  }
  // Two cornices, black with age, and the raised middle.
  b.box('plaster', 0, 0.8 + H, 0, W + 0.7, 0.3, D + 0.7, SOOT);
  b.box('plaster', 0, 1.1 + H, 0, W + 0.1, 0.5, D + 0.1, ROSE);
  b.box('plaster', 0, 1.6 + H, 0, W + 0.5, 0.16, D + 0.5, SOOT);
  b.box('plaster', 0, 1.76 + H, Z - 2.2, A + 1, 0.8, 4, ROSE);
  b.box('plaster', 0, 2.56 + H, Z - 2.2, A + 1.4, 0.18, 4.3, SOOT);
  const t = new THREE.Shape();
  t.moveTo(-3.6, 0);
  t.lineTo(3.6, 0);
  t.lineTo(0, 1.75);
  b.geo('plaster', new THREE.ExtrudeGeometry(t, { depth: 0.5, bevelEnabled: false }), new THREE.Matrix4().makeTranslation(0, 2.74 + H, Z - 0.6), ROSE);
  for (const s of [-1, 1]) b.bar('plaster', [s * 3.8, 2.8 + H, Z - 0.1], [0, 4.6 + H, Z - 0.1], 0.17, SOOT, 4);
  b.geo('plaster', new THREE.TorusGeometry(0.5, 0.09, 6, 20), new THREE.Matrix4().makeTranslation(0, 3.42 + H, Z - 0.06), LIME);
  for (const s of [-1, 1]) for (const v of [A / 2 + 0.3, 4]) { b.box('plaster', s * v, 2.74 + H, Z - 0.4, 0.4, 0.4, 0.4, SOOT); urn(b, s * v, 3.14 + H, Z - 0.4, 0.5, SOOT); }
  // Terrace with a pierced parapet either side of the steps.
  b.box('plaster', 0, -0.4, Z + 1.1, A + 0.6, 1.2, 2.2, STEP);
  for (let i = 0; i < 6; i++) b.box('plaster', 0, -0.4, Z + 4.1 - i * 0.36, 4.4, 0.28 + i * 0.17, 0.4, STEP);
  const lattice = (u0: number, v0: number, u1: number, v1: number) => {
    const L = Math.hypot(u1 - u0, v1 - v0);
    const n = Math.max(2, Math.round(L / 0.45));
    const p = (f: number, y: number): [number, number, number] => [u0 + (u1 - u0) * f, y, v0 + (v1 - v0) * f];
    for (const y of [0.86, 1.62]) b.bar('plaster', p(0, y), p(1, y), y > 1 ? 0.13 : 0.08, 0xa99c8c, 4);
    for (let i = 0; i < n; i++) { b.bar('plaster', p(i / n, 0.9), p((i + 1) / n, 1.56), 0.05, 0x9c9080, 4); b.bar('plaster', p(i / n, 1.56), p((i + 1) / n, 0.9), 0.05, 0x9c9080, 4); }
  };
  const edge = A / 2 + 0.2;
  for (const s of [-1, 1]) {
    lattice(s * edge, Z + 2.1, s * 2.4, Z + 2.1);
    lattice(s * edge, Z + 0.1, s * edge, Z + 2.1);
    for (const [u, v] of [[edge, 2.1], [2.4, 2.1], [2.4, 4.1]]) { b.box('plaster', s * u, v > 3 ? -0.3 : 0.6, Z + v, 0.5, 1.25, 0.5, 0xb0a596); b.box('plaster', s * u, v > 3 ? 0.95 : 1.85, Z + v, 0.68, 0.16, 0.68, 0x8d8375); }
    b.bar('plaster', [s * 2.4, 1.75, Z + 2.1], [s * 2.4, 0.85, Z + 4.1], 0.14, 0xa99c8c, 4);
  }
}

/** The low plastered ranges beside the house: doors and arched windows between thick walls. */
export function kachariWing(B: Buildings, x: number, z: number, W: number, D: number, rot: number) {
  const { b } = B;
  B.place(x, z, W, D, rot, 5);
  b.box('plaster', 0, -0.3, 0, W, 4.4, D, 0xd9bcae);
  b.box('plaster', 0, 3.4, 0, W + 0.3, 0.16, D + 0.3, 0x8a776c);
  b.box('plaster', 0, 4.1, 0, W + 0.5, 0.26, D + 0.5, SOOT);
  const n = Math.max(2, Math.round(W / 2.7));
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n - 0.5) * W;
    if (i % 2) { b.box('plain', u, 0.1, D / 2 + 0.03, 1.15, 2.3, 0.08, 0x7a8f94); b.box('plain', u, 0.1, D / 2 + 0.08, 0.05, 2.3, 0.03, 0x4d5c60); }
    else { panel(b, 'plain', { x: u, w: 1, h: 1.1, top: 'round' }, 1, D / 2 + 0.04, 0x8d6a58); moulding(b, { x: u, w: 1, h: 1.1, top: 'round' }, 1, D / 2 + 0.06, 0.07, 0xb9998b); }
    b.cyl('dark', u, 3.75, D / 2 + 0.02, 0.1, 0.1, 0.02, 8, 0x2b2320);
  }
}

/** Prayer veranda added on the east side of the Nawab's mosque: flat roof, round-headed openings with iron mesh. */
export function mosqueVeranda(B: Buildings, x: number, z: number, W: number, D: number, rot: number) {
  const { b } = B;
  const WALL = 0x9aa6b8;
  B.place(x, z, W, D, rot, 5);
  b.box('plaster', 0, -0.4, 0, W + 0.4, 0.95, D + 0.4, 0xbab4a4);
  b.box('plaster', 0, 0.5, 0, W - 0.3, 3.5, D - 0.3, WALL);
  b.box('plaster', 0, 4, 0, W + 1.2, 0.2, D + 1.2, 0x3a4f8a);
  for (let k = 0; k < 4; k++) {
    if (k === 3) continue; // against the mosque
    const [w, d] = k % 2 ? [D, W] : [W, D];
    b.at(x, -0.15, z, rot + (k * Math.PI) / 2);
    const n = Math.round(w / 2.1);
    const gaps = even(n, w, { w: 1.15, h: 1.7, top: 'round' });
    arcade(b, 'plaster', w, 3.5, 0.5, d / 2, 0.14, gaps, WALL, 0x7f8ca0);
    for (const g of gaps) { panel(b, 'plain', g, 0.5, d / 2 - 0.13, 0x26343a); moulding(b, g, 0.5, d / 2 + 0.03, 0.06, 0x3a4f8a); }
  }
  b.at(x, -0.15, z, rot);
}

/** A fixed-chimney brick kiln: oval mound with its firing trench, tapering stack, and rows of drying and fired bricks. */
export function brickfield(B: Buildings, x: number, z: number, rot: number) {
  const { b } = B;
  B.place(x, z, 46, 17, rot, 4);
  for (const s of [-1, 1]) b.cyl('brick', s * 14.5, -0.4, 0, 8, 8.5, 2.6, 18, 0xf0e2d6);
  b.box('brick', 0, -0.4, 0, 29, 2.6, 16.4, 0xf0e2d6, 0.8);
  b.box('dirt', 0, 2.2, 0, 27, 0.12, 9, 0xb58a6a);
  b.cyl('brick', 0, 2, 0, 1.05, 1.9, 34, 14, 0xf4e6da);
  for (const y of [33.4, 30, 26.6]) b.cyl('plaster', 0, y, 0, 1.2, 1.24, 1.1, 14, y === 30 ? 0xf0ece2 : 0xb8322a);
  for (let i = 0; i < 9; i++) {
    const u = -20 + i * 5;
    b.box('brick', u, -0.2, 13.4, 3.8, 1.5, 1.3, i % 3 ? 0xffe9dc : 0xc8c4bc, 0.8);
    b.box('brick', u + 0.6, -0.2, 16.6, 3.8, 1.2, 1.3, i % 2 ? 0xc8c4bc : 0xffe9dc, 0.8);
  }
  B.smoke.push([x, 34.5, z]);
}

/** The 132 kV substation of Laksam, inside its mapped outline: gravel yard, gantries, transformers, control house. Its layout is typical, not surveyed. */
export function substation(B: Buildings, x: number, z: number, rot: number) {
  const { b } = B;
  const G = 0x9aa3a6;
  B.place(x + 18 * Math.cos(rot) + 14 * Math.sin(rot), z - 18 * Math.sin(rot) + 14 * Math.cos(rot), 16, 9, rot, 5);
  b.at(x, -0.15, z, rot);
  b.box('plaster', 18, -0.3, 14, 16, 4.6, 9, 0xe6dcc0);
  b.box('plaster', 18, 4.3, 14, 17, 0.3, 10, 0xb9b2a0);
  B.img('door', 18, 0, 18.53, 1.3, 2.4);
  for (const s of [-5, 5]) B.img('windowDark', 18 + s, 1.1, 18.53, 1.5, 1.5);
  for (const v of [-16, -4]) {
    for (const u of [-26, -13, 0, 13, 26]) {
      for (const s of [-0.5, 0.5]) { b.bar('plain', [u + s, -0.2, v], [u, 11, v], 0.1, G, 4); b.bar('plain', [u + s, 2.5, v], [u - s, 5.5, v], 0.05, G, 3); }
      B.col.add(makeBox(x + u * Math.cos(rot) + v * Math.sin(rot), z - u * Math.sin(rot) + v * Math.cos(rot), 1, 1, rot, -1, 6, 'pole'));
    }
    for (const y of [10, 10.8]) b.bar('plain', [-26, y, v], [26, y, v], 0.09, G, 4);
    for (let u = -22; u <= 22; u += 4.4) b.cyl('plain', u, 8.6, v, 0.12, 0.12, 1.4, 6, 0x7a4a3a);
  }
  for (const u of [-17, -3]) {
    B.place(x + u * Math.cos(rot) + 7 * Math.sin(rot), z - u * Math.sin(rot) + 7 * Math.cos(rot), 7, 4.5, rot, 5);
    b.at(x, -0.15, z, rot);
    b.box('plaster', u, -0.2, 7, 7, 0.6, 4.5, 0xb4b0a6);
    b.box('plain', u, 0.4, 7, 4.2, 3, 2.4, 0x6f7f7a);
    for (let j = 0; j < 8; j++) for (const s of [-1, 1]) b.box('plain', u - 1.75 + j * 0.5, 0.7, 7 + s * 1.55, 0.09, 2.2, 0.65, 0x64736e);
    for (const s of [-1.2, 0, 1.2]) b.cyl('plain', u + s, 3.4, 7, 0.1, 0.17, 1.5, 7, 0x7a4a3a);
    b.geo('plain', new THREE.CylinderGeometry(0.42, 0.42, 3, 10).rotateZ(Math.PI / 2), new THREE.Matrix4().makeTranslation(u, 4.6, 6), 0x6f7f7a);
  }
}
