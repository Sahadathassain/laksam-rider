import type { Buildings } from './buildings.ts';

/**
 * Three buildings of the town modelled after photographs taken in November 2026 and on the college website. Shapes, colours
 * and order of parts follow the pictures; the lettering is our own and shows trades, not brand marks. Depths are the mapped outline.
 */
interface Frame { x: number; z: number; w: number; d: number; rot: number }
const WHITE = 0xecebe5;
const GLASS = 0x26383e;

/** Shop glass from floor to sign with thin metal posts, lit goods behind. */
export function glazing(B: Buildings, x: number, y: number, z: number, w: number, h: number, goods?: string) {
  const { b } = B;
  b.lvl = 'B';
  if (goods) B.img(goods, x, y, z, w, h, 'lit');
  else b.box('glaze', x, y, z - 0.03, w, h, 0.05, GLASS, 0.25, false);
  b.lvl = 'N';
  const n = Math.max(2, Math.round(w / 1.5));
  for (let i = 0; i <= n; i++) b.box('chrome', x + (i / n - 0.5) * w, y, z + 0.04, 0.05, h, 0.05, 0xb9bcbc);
  b.box('chrome', x, y + h * 0.72, z + 0.04, w, 0.05, 0.05, 0xb9bcbc, 0.25, false);
}
/** A sign box across the front. */
export function fascia(B: Buildings, sign: string, x: number, y: number, z: number, w: number, h: number, back: number) {
  B.b.box('plain', x, y, z - 0.16, w, h, 0.3, back, 0.25, false);
  const sw = Math.min(w - 0.2, h * 4.88);
  B.img(sign, x, y + 0.04, z + 0.01, sw, h - 0.08, 'lit');
}
const flat = (B: Buildings, w: number, d: number, y: number, wall: number) => {
  const { b } = B;
  for (const [px, pz, pw, pd] of [[0, d / 2 - 0.1, w, 0.2], [0, -d / 2 + 0.1, w, 0.2], [w / 2 - 0.1, 0, 0.2, d], [-w / 2 + 0.1, 0, 0.2, d]]) b.box('plaster', px, y, pz, pw, 0.9, pd, wall);
};
function rear(B: Buildings, w: number, d: number, floors: number, fh: number) {
  const u = B.atlas.uv.window;
  const n = Math.max(2, Math.round(w / 4));
  for (let k = 0; k < floors; k++) for (let i = 0; i < n; i++) {
    const c = ((i + 0.5) / n - 0.5) * w;
    const y = k * fh + 1.1;
    B.b.quad('atlas', [c + 0.7, y, -d / 2 - 0.03], [c - 0.7, y, -d / 2 - 0.03], [c - 0.7, y + 1.4, -d / 2 - 0.03], [c + 0.7, y + 1.4, -d / 2 - 0.03], 0xffffff, u);
  }
}

/** AG Tower: a white framed portal with steps, a bank with a green head sign over fashion shops, and a red supermarket door. */
function agTower(B: Buildings, f: Frame) {
  const { b } = B;
  const { w, d } = f;
  const H = 11;
  const fz = d / 2;
  B.place(f.x, f.z, w, d, f.rot, H + 2);
  b.lvl = 'B';
  b.box('plaster', 0, -0.3, -0.7, w, H + 0.3, d - 1.4, 0xb9b7b0);
  flat(B, w, d, H, 0xc9c7c0);
  rear(B, w, d, 3, 3.6);
  const [wa, wb] = [w * 0.46, w * 0.31];
  const wc = w - wa - wb;
  const [xa, xb, xc] = [-w / 2 + wa / 2, -w / 2 + wa + wb / 2, w / 2 - wc / 2];

  // Left: glazed shops, orange band, green printed glass between white posts, projecting head sign with a lit soffit.
  b.box('plaster', xa, -0.3, fz - 0.55, wa, 0.6, 1.1, 0xa8a59b);
  for (let i = 0; i < 3; i++) glazing(B, xa + ((i + 0.5) / 3 - 0.5) * wa, 0.3, fz - 0.62, wa / 3 - 0.24, 3.1, i === 1 ? undefined : B.atlas.trade[B.atlas.shopSigns[(i * 5 + 3) % B.atlas.shopSigns.length]]);
  fascia(B, 'town_fashion', xa, 3.45, fz - 0.1, wa, 1.5, 0xc2622a);
  b.lvl = 'B';
  b.box('glaze', xa, 5, fz - 0.62, wa, 3.9, 0.06, 0x1f5140, 0.25, false);
  b.lvl = 'N';
  B.img('town_bank', xa + wa * 0.16, 6.3, fz - 0.56, 5, 1.05);
  for (const u of [-0.5, -0.17, 0.17, 0.5]) b.box('plaster', xa + u * (wa - 0.34), 0.3, fz - 0.42, 0.34, 8.9, 0.42, WHITE);
  b.box('plaster', xa, 8.9, fz + 0.25, wa, 0.16, 1.9, 0xf6f5ee, 0.25, false);
  for (let i = 0; i < 5; i++) b.box('lamp', xa + ((i + 0.5) / 5 - 0.5) * wa, 8.86, fz + 0.4, 0.22, 0.04, 0.22, 0xfff6de, 1, false);
  b.lvl = 'B';
  fascia(B, 'town_bank', xa, 9.06, fz + 1.2, wa, 1.5, 0x86a42e);

  // Middle: the portal. White cheeks scored with dark lines, grey banner, the name in letters, stair between two shops.
  const y0 = 0.75;
  for (const s of [-1, 1]) {
    const x = xb + s * (wb / 2 - 0.45);
    b.box('glaze', x, -0.3, fz + 0.15, 0.9, 10.6, 2.1, WHITE);
    b.lvl = 'N';
    for (let y = 1; y < 10; y += 0.72) b.box('plain', x, y, fz + 0.15, 0.93, 0.05, 2.13, 0x3a3d40, 0.25, false);
    b.lvl = 'B';
  }
  b.box('plaster', xb, 9.1, fz + 0.15, wb, 0.2, 2.1, 0xf6f5ee, 0.25, false);
  fascia(B, 'town_bank2', xb, 9.3, fz + 1.3, wb, 1.35, 0x17191c);
  b.box('plain', xb, 5.2, fz - 0.55, wb - 1.8, 3.9, 0.1, 0xa9adb0, 0.25, false);
  b.quad('plain', [xb - wb / 2 + 0.9, 5.2, fz - 0.48], [xb - wb / 2 + 2.6, 5.2, fz - 0.48], [xb - wb / 2 + 3.5, 7.2, fz - 0.48], [xb - wb / 2 + 0.9, 9.1, fz - 0.48], 0x7d2630);
  B.img('town_bank2', xb + 0.9, 6.7, fz - 0.46, 3.7, 0.76);
  b.box('plain', xb, 3.95, fz - 0.35, wb - 1.8, 1.25, 0.2, 0xb4b7b6, 0.25, false);
  B.img('town_ag', xb, 4.02, fz - 0.23, 5.4, 1.1);
  const side = (wb - 1.8 - 1.9) / 2;
  for (const s of [-1, 1]) glazing(B, xb + s * (0.95 + side / 2), y0, fz - 0.6, side, 3.1, B.atlas.trade[B.atlas.shopSigns[s > 0 ? 7 : 2]]);
  for (let i = 0; i < 9; i++) b.box('plaster', xb, y0 + i * 0.34, fz - 0.9 - i * 0.06, 1.8, 0.05, 0.3, 0xd9c9a0, 0.25, false);
  for (let i = 0; i < 4; i++) b.box('plaster', xb, -0.25, fz + 0.75 - i * 0.36 + 0.5, wb - 1.8, 0.4 + i * 0.2, 0.4, 0x9f8f80);
  b.box('plaster', xb, -0.3, fz - 0.3, wb - 1.8, y0 + 0.3, 1.2, 0xa89a8a);

  // Right: bare grey wall with office glass above, red sign and glass doors at the head of three steps.
  b.lvl = 'B';
  b.box('plaster', xc, -0.3, fz - 0.7, wc, H + 0.3, 0.5, 0xa9a49a);
  for (const y of [5.6, 8.3]) glazing(B, xc, y, fz - 0.42, wc - 1.6, 1.9);
  const dw = Math.min(4.4, wc - 1.2);
  glazing(B, xc, 0.6, fz - 0.4, dw, 2.7, B.atlas.trade[B.atlas.shopSigns[4]]);
  for (const s of [-1, 1]) b.box('plain', xc + s * (dw / 2 + 0.12), 0.6, fz - 0.32, 0.24, 2.9, 0.3, 0xa01c22);
  b.box('plain', xc, 3.4, fz - 0.05, dw + 0.5, 0.5, 0.9, 0x6d161a, 0.25, false);
  fascia(B, 'town_super', xc, 3.95, fz + 0.2, Math.min(wc - 0.3, 6.6), 1.35, 0xc0151c);
  for (let i = 0; i < 3; i++) b.box('plaster', xc, -0.3, fz + 0.5 - i * 0.36, dw + 0.8, 0.5 + i * 0.2, 0.4, 0xb5b0a4);
  b.lvl = 'N';
  for (const s of [-1, 1]) b.box('lamp', xc + s * (dw / 2 + 0.5), 3.3, fz + 0.05, 0.3, 0.2, 0.3, 0xffffff, 1);
  for (const s of [-1, 1]) B.img(s > 0 ? 'posterA' : 'posterB', xc + s * (wc / 2 - 0.55), 1.2, fz - 0.42, 0.7, 1.1);
}

/** Pilot School Market: a two-storey concrete frame, a bank's grey head sign over an empty upper bay, an open restaurant below. */
function pilotMarket(B: Buildings, f: Frame) {
  const { b } = B;
  const { w, d } = f;
  const H = 8.2;
  const fz = d / 2;
  B.place(f.x, f.z, w, d, f.rot, H + 2);
  b.lvl = 'B';
  b.box('plaster', 0, -0.3, -0.8, w, H + 0.3, d - 1.6, 0x8f8a7e);
  flat(B, w, d, H, 0x8b867a);
  rear(B, w, d, 2, 3.6);
  const wa = w * 0.7;
  const xa = -w / 2 + wa / 2;
  const xb = w / 2 - (w - wa) / 2;
  for (const x of [-w / 2 + 0.25, -w / 2 + wa, w / 2 - 0.25]) b.box('plaster', x, -0.3, fz - 0.4, 0.5, H + 0.3, 0.8, 0x969084);
  b.box('plaster', 0, 3.4, fz - 0.4, w, 0.35, 0.9, 0x8a857a);
  // Restaurant: kitchen counter and tables open to the street, red board edged with green light, coloured bulbs.
  B.img(B.atlas.trade.town_hotel ?? B.atlas.trade[B.atlas.shopSigns[0]], xa, 0.15, fz - 0.77, wa - 0.7, 3.1, 'lit');
  fascia(B, 'town_hotel', xa, 3.7, fz + 0.5, wa - 0.6, 1.45, 0x2f9a4c);
  b.lvl = 'N';
  for (const y of [3.64, 5.13]) b.box('lamp', xa, y, fz + 0.55, wa - 0.5, 0.06, 0.06, 0x67ff8a, 1, false);
  [0xffb62e, 0x37e07a, 0x55b9ff, 0xfff2c4, 0xffa21f].forEach((c, i) => b.cyl('lamp', xa + (i / 4 - 0.5) * (wa - 1.6), 3.28, fz + 0.5, 0.15, 0.15, 0.28, 8, c));
  b.box('plaster', xa - wa * 0.27, -0.2, fz + 0.05, wa * 0.36, 1.15, 0.7, 0xb98f74);
  for (let i = 0; i < 3; i++) b.cyl('chrome', xa - wa * 0.38 + i * 0.75, 0.95, fz + 0.05, 0.3, 0.24, 0.3, 10, 0xb0b2b0);
  // Upright sign on the corner.
  b.box('plain', -w / 2 - 0.05, 2.6, fz + 0.75, 0.16, 3.4, 0.9, 0xb3141c);
  // Neighbouring optician under office windows.
  b.lvl = 'B';
  glazing(B, xb, 0.2, fz - 0.7, w - wa - 0.6, 2.7, B.atlas.trade[B.atlas.shopSigns[6]]);
  fascia(B, 'town_optic', xb, 3.35, fz + 0.1, w - wa - 0.2, 0.9, 0x9a8b88);
  for (let i = 0; i < 2; i++) b.box('plain', xb, 4.9 + i * 1.1, fz - 0.72, w - wa - 0.9, 0.95, 0.06, i ? 0x5b7488 : 0x24406e, 0.25, false);
  // Head sign on an open frame.
  fascia(B, 'town_bank3', xa, H - 1.5, fz + 0.5, wa, 1.5, 0x55595c);
  fascia(B, 'town_bank3', xb, H - 1.5, fz + 0.45, w - wa, 1.2, 0x55595c);
}

/** The six-storey college block: white floors with bowed openings, brick-red piers edged in pale blue, red porch, two stair heads. */
function collegeBlock(B: Buildings, f: Frame, sign: string) {
  const { b } = B;
  const { w, d } = f;
  const FH = 3.25;
  const N = 6;
  const H = 0.6 + N * FH;
  const RED = 0xa8433c;
  const BLUE = 0xb7cfdc;
  B.place(f.x, f.z, w, d, f.rot, H + 3.4);
  b.lvl = 'B';
  b.box('plaster', 0, -0.4, 0, w + 0.4, 1, d + 0.4, 0x8e3b34);
  b.box('plaster', 0, 0.6, 0, w, H - 0.6, d - 3, 0xb3ab95);
  for (const s of [-1, 1]) b.box('plaster', s * (w / 2 - 0.15), 0.6, 0, 0.3, H - 0.6, d, WHITE);
  const n = Math.round(w / 3.9);
  const bay = w / n;
  // The photograph shows one long side. The other is given the same galleries.
  for (const s of [1, -1]) {
    const Z = (s * d) / 2;
    const q = (x0: number, y0: number, x1: number, y1: number, z: number, c: number, mat = 'plaster') => (s > 0 ? b.quad(mat, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c) : b.quad(mat, [x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], c));
    for (let l = 0; l < N; l++) {
      const y = 0.6 + l * FH;
      b.lvl = 'B';
      b.box('plaster', 0, y - 0.14, Z - s * 0.72, w, 0.28, 1.6, l ? RED : 0xd9d6ca, 0.25, false);
      // Bowed parapet: white with a pale blue rail. The ground floor stays open.
      if (l) {
        b.box('plaster', 0, y + 0.14, Z - s * 0.08, w, 0.74, 0.16, 0xe4eef2);
        b.box('plaster', 0, y + 0.88, Z - s * 0.08, w, 0.1, 0.24, BLUE, 0.25, false);
      }
      b.box('plaster', 0, y + FH - 0.5, Z - s * 0.1, w, 0.4, 0.2, WHITE);
      for (let i = 0; i < n; i++) {
        const cx = -w / 2 + bay * (i + 0.5);
        const r = bay / 2 - 0.3;
        // Bowed head of each opening, in four facets a side.
        for (const k of [-1, 1]) for (let j = 0; j < 3; j++) {
          const [a0, a1] = [r * (1 - j * 0.2), r * (1 - (j + 1) * 0.2)];
          const drop = 0.62 - j * 0.2;
          q(cx + Math.min(k * a0, k * a1), y + FH - 0.5 - drop, cx + Math.max(k * a0, k * a1), y + FH - 0.48, Z - s * 0.02, WHITE);
        }
        b.lvl = 'N';
        const door = i % 3 === 1;
        const u = B.atlas.uv[door ? 'blueDoor' : B.rng.chance(0.3) ? 'windowDark' : 'window'];
        const [hw, y0, h] = door ? [0.55, y + 0.12, 2.15] : [0.95, y + 0.95, 1.35];
        const z = Z - s * 1.46;
        if (s > 0) b.quad('atlas', [cx - hw, y0, z], [cx + hw, y0, z], [cx + hw, y0 + h, z], [cx - hw, y0 + h, z], 0xffffff, u);
        else b.quad('atlas', [cx + hw, y0, z], [cx - hw, y0, z], [cx - hw, y0 + h, z], [cx + hw, y0 + h, z], 0xffffff, u);
        b.lvl = 'B';
      }
    }
    for (let i = 0; i <= n; i++) {
      const x = Math.max(-w / 2 + 0.3, Math.min(w / 2 - 0.3, -w / 2 + bay * i));
      const wide = i % 4 === 2;
      b.box('plaster', x, 0.6, Z + s * 0.03, wide ? 1.7 : 0.56, H - 0.6, 0.3, RED);
      for (const k of wide ? [-1, 1] : []) b.box('plaster', x + k * 0.98, 0.6, Z + s * 0.02, 0.24, H - 0.6, 0.26, BLUE);
    }
    b.box('plaster', 0, H, Z - s * 0.3, w + 0.5, 0.3, 0.9, RED, 0.25, false);
  }
  flat(B, w, d, H + 0.2, WHITE);
  for (const s of [-1, 1]) {
    b.box('plaster', s * w * 0.27, H, 0, 7, 2.6, 6, WHITE);
    b.box('plaster', s * w * 0.27, H + 2.6, 0, 8, 0.25, 7, RED, 0.25, false);
  }
  for (const s of [-1, 1]) for (let l = 0; l < N; l++) {
    const X = (s * w) / 2 + s * 0.03;
    const y = 0.6 + l * FH + 0.95;
    for (const z of [-d / 4, d / 4]) b.quad('atlas', [X, y, z + s * 0.7], [X, y, z - s * 0.7], [X, y + 1.35, z - s * 0.7], [X, y + 1.35, z + s * 0.7], 0xffffff, B.atlas.uv.window);
  }
  // Porch: a deep red slab on six pillars, steps the full width.
  b.lvl = 'B';
  b.box('plaster', 0, 3.4, d / 2 + 1.5, 12, 0.7, 3.4, RED);
  b.lvl = 'N';
  for (let i = 0; i < 6; i++) b.box('plaster', (i / 5 - 0.5) * 11.2, -0.3, d / 2 + 2.85, 0.42, 3.8, 0.42, RED);
  for (let i = 0; i < 3; i++) b.box('plaster', 0, -0.3, d / 2 + 3.5 - i * 0.4, 12, 0.35 + i * 0.2, 0.5, 0xb9b3a4);
  B.img(sign, 0, 3.42, d / 2 + 3.22, 3.7, 0.66, 'names');
}

export const FRONT: Record<string, (B: Buildings, f: Frame, sign: string) => void> = { agtower: agTower, pilotmarket: pilotMarket, collegeblock: collegeBlock };
