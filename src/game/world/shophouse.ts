import type { Buildings } from './buildings.ts';
import { fascia, glazing } from './townfronts.ts';

type V3 = [number, number, number];
/** Limewash and emulsion shades read off photographs of Laksam and its unions: faded creams, pinks, greens and bare grey render. */
export const PAINT = [0xecd9a4, 0xe8c79a, 0xdcd3bc, 0xe8b9a2, 0xbcd2ac, 0xe2d596, 0xa8c4cf, 0xdccbb0, 0xf0e5c6, 0xd89a88, 0xc4bfae, 0xe3b070, 0xaccbb0];
export const BANDS = [0x8e3a2e, 0x3f6a58, 0x3f6480, 0xa88436, 0x78404a, 0xd8d2c0, 0x8a8272, 0x9c5a4a];
const CEMENT = 0x9b968a;
const WINDOWS = ['window', 'window', 'windowWood', 'windowGreen', 'windowDark'];

/**
 * Concrete shop-house: open shops or shutters below, rooms above, front to local +z.
 * Five ways of building seen along these streets: plain plastered with sun-shades, a railed gallery across each floor,
 * tiled and glazed newer fronts, showrooms with glass and a sign band on two floors, and houses whose top floor still waits for its walls.
 */
export function shopHouse(B: Buildings, x: number, z: number, rot: number, w: number, d: number, floors: number, trade = true) {
  const { b, rng } = B;
  const g = 3.4;
  const f = 3.05;
  const H = g + (floors - 1) * f;
  B.place(x, z, w, d, rot, H + 2);
  const kind = rng.pick(floors > 1 ? (trade ? ['plain', 'plain', 'gallery', 'gallery', 'tiled', 'raw', ...(w > 8 ? ['showroom'] : [])] : ['plain', 'gallery', 'gallery', 'raw']) : ['plain', 'plain', 'raw']);
  // The showrooms of Daulatganj Bazar are often orange or cream, with brown bands.
  const wall = kind === 'showroom' ? rng.pick([0xd98a3c, 0xe8c79a, 0xdcd3bc]) : kind === 'raw' && rng.chance(0.4) ? CEMENT : rng.pick(PAINT);
  const trim = rng.pick(BANDS);
  const pane = rng.pick(WINDOWS);
  const fz = d / 2;
  b.lvl = 'B';
  b.box('plaster', 0, -0.3, 0, w, H + 0.3, d, wall);
  b.lvl = 'N';
  // Plinth with a step, dark with splashes.
  b.box('plaster', 0, -0.3, fz + 0.55, w, 0.48, 1.1, 0xa29b8b);
  b.box('plaster', 0, -0.3, fz + 1.25, w * 0.5, 0.3, 0.34, 0x8f897b);
  // Side walls are often left in bare brick, waiting for a neighbour.
  const bare = [-1, 1].map((s) => (rng.chance(0.3) ? s : 0));
  for (const s of bare) if (s) {
    b.box('brick', (s * w) / 2, 0, 0, 0.07, H, d - 0.1, 0xffffff, 0.5);
    for (let k = 1; k <= floors; k++) b.box('plaster', (s * w) / 2, g + (k - 1) * f - 0.18, 0, 0.11, 0.24, d, CEMENT, 0.25, false);
  }

  const bays = Math.max(1, Math.round(w / 3.4));
  const bw = w / bays;
  const at = (i: number) => -w / 2 + bw * (i + 0.5);
  /** A window set back in its opening, with sill, sun-shade and sometimes an air conditioner. */
  const win = (cx: number, y: number, ww: number, h = 1.3, zz = fz) => {
    b.lvl = 'B';
    B.img(pane, cx, y, zz + 0.025, ww, h, rng.chance(0.35) ? 'windowLit' : 'atlas');
    b.lvl = 'N';
    for (const s of [-1, 1]) b.box('plaster', cx + (s * (ww + 0.12)) / 2, y - 0.05, zz + 0.06, 0.12, h + 0.12, 0.14, wall);
    b.box('plaster', cx, y - 0.13, zz + 0.1, ww + 0.36, 0.09, 0.24, 0xb8b2a3, 0.25, false);
    b.box('plaster', cx, y + h + 0.06, zz + 0.3, ww + 0.55, 0.08, 0.62, wall, 0.25, false);
    if (trade && rng.chance(0.09)) {
      b.box('plain', cx + ww / 2 + 0.62, y - 0.15, zz + 0.24, 0.8, 0.56, 0.32, 0xd9dcd8);
      b.cyl('dark', cx + ww / 2 + 0.55, y + 0.13, zz + 0.41, 0.2, 0.2, 0.02, 10, 0x4a4f50);
    }
  };

  for (let i = 0; i < bays; i++) {
    const cx = at(i);
    if (!trade) {
      if (i === bays >> 1) {
        b.lvl = 'B';
        B.img(rng.pick(['blueDoor', 'door']), cx, 0.18, fz + 0.03, 1.05, 2.15);
        b.lvl = 'N';
        b.box('plaster', cx, 2.42, fz + 0.4, 1.7, 0.09, 0.8, wall, 0.25, false);
      } else win(cx, 1, 1.3);
      continue;
    }
    const open = rng.chance(0.62);
    const sign = rng.pick(B.atlas.shopSigns);
    b.lvl = 'B';
    if (open) B.img(B.atlas.trade[sign], cx, 0.18, fz + 0.02, bw - 0.36, 2.55, 'lit');
    else B.img(rng.pick(['shutterA', 'shutterB', 'shutterC', 'shutterD', 'shutterC']), cx, 0.18, fz + 0.02, bw - 0.36, 2.55);
    B.img(sign, cx, 2.76, fz + 0.74, bw - 0.16, 0.8, 'lit', 0.12);
    b.lvl = 'N';
    // The sign is a box on brackets, with a strip light over it.
    b.box('plain', cx, 2.72, fz + 0.6, bw - 0.1, 0.88, 0.2, 0x3a3c3c, 0.25, false);
    if (rng.chance(0.4)) b.box('lamp', cx, 3.66, fz + 0.86, bw * 0.55, 0.05, 0.06, 0xe9e6d8, 1, false);
    b.box('plaster', cx - bw / 2 + 0.16, 0, fz + 0.22, 0.34, 2.8, 0.44, trim);
    if (rng.chance(0.35)) B.img(rng.pick(['posterA', 'posterB']), cx - bw / 2 + 0.16, 0.5, fz + 0.45, 0.32, 1.1);
    if (open) {
      // A counter or bench at the threshold, then whatever spills out.
      if (rng.chance(0.5)) b.box('plain', cx + (rng.chance(0.5) ? 1 : -1) * bw * 0.2, 0.18, fz + 0.42, bw * 0.38, 0.85, 0.5, rng.pick([0x6d4a30, 0x8a6a48, 0xb9bcb8, 0x44616b]));
      for (let k = 0, m = rng.int(1, 5); k < m; k++) {
        const s = rng.range(0.28, 0.55);
        const px = cx + rng.range(-0.4, 0.4) * bw;
        if (rng.chance(0.3)) b.cyl('plaster', px, 0.18, fz + 0.8, s * 0.5, s * 0.58, s * 1.2, 8, rng.pick([0xd9ceb0, 0xc9b98f, 0xe2ddd0]));
        else b.box(rng.chance(0.5) ? 'plain' : 'plaster', px, 0.18, fz + 0.78, s, s * rng.range(0.6, 1.3), s, rng.pick([0x9c7142, 0x2f6a9c, 0xb8953a, 0xa2402f, 0x587c40, 0xd5cfbe, 0x3f7a70]));
      }
      if (rng.chance(0.3)) for (let k = 0; k < 5; k++) b.box('plain', cx + (k / 4 - 0.5) * bw * 0.7, 2.05, fz + 0.5, 0.17, rng.range(0.25, 0.55), 0.05, rng.pick([0xd9a33a, 0xc8452f, 0x2f7fa8, 0xe7e2d2, 0x5a9a4a]));
    }
    if (rng.chance(0.45)) {
      const tin = rng.chance(0.65);
      const c = tin ? rng.pick([0xb9c2c2, 0xa8694a, 0x5c8672, 0x8e979a]) : rng.pick([0x2f5f8f, 0x8a3a34, 0x3f7a55, 0xb98a3a]);
      const out = rng.range(1.9, 2.4);
      b.quad(tin ? 'tin' : 'plain', [cx - bw / 2, 2.3, fz + out], [cx + bw / 2, 2.3, fz + out], [cx + bw / 2, 2.78, fz + 0.5], [cx - bw / 2, 2.78, fz + 0.5], c, [0, 0, bw / 1.6, 1]);
      if (!tin) b.quad('plain', [cx + bw / 2, 2.29, fz + out], [cx - bw / 2, 2.29, fz + out], [cx - bw / 2, 2.77, fz + 0.5], [cx + bw / 2, 2.77, fz + 0.5], c);
      for (const s of [-1, 1]) b.bar('plain', [cx + (s * bw) / 2.1, 0, fz + out - 0.05], [cx + (s * bw) / 2.1, 2.32, fz + out - 0.05], 0.035, 0x6b5a45, 4);
    }
  }
  if (trade) b.box('plaster', w / 2 - 0.16, 0, fz + 0.22, 0.32, 2.8, 0.44, trim);
  // The long concrete shade over the shops.
  const eave = trade ? 1.15 : 0.55;
  b.box('plaster', 0, g - 0.24, fz + eave / 2, w + 0.12, 0.13, eave, 0xb3ad9e, 0.25, false);
  b.box('plaster', 0, g - 0.24, fz + eave, w + 0.14, 0.24, 0.07, trim, 0.25, false);

  const top = kind === 'raw' && floors > 1 ? floors - 1 : floors;
  for (let k = 1; k < floors; k++) {
    const y = g + (k - 1) * f;
    b.box('plaster', 0, y - 0.1, 0.1, w + 0.14, 0.18, d + 0.3, kind === 'raw' ? CEMENT : trim);
    if (kind === 'gallery') {
      // Open gallery on thin columns, doors and windows behind, washing over the rail.
      const deep = 1.25;
      const rail = rng.pick(['grille', 'solid', 'bars']);
      b.box('plaster', 0, y - 0.06, fz + deep / 2, w, 0.13, deep, 0xb9b3a4, 0.25, false);
      b.box('plaster', 0, y + f - 0.16, fz + deep / 2, w, 0.12, deep + 0.1, 0xb9b3a4, 0.25, false);
      for (let i = 0; i <= bays; i++) b.box('plaster', Math.max(-w / 2 + 0.12, Math.min(w / 2 - 0.12, -w / 2 + bw * i)), y, fz + deep - 0.12, 0.24, f - 0.1, 0.24, trim);
      if (rail === 'solid') b.box('plaster', 0, y, fz + deep - 0.07, w, 0.86, 0.1, wall);
      else {
        b.box('plain', 0, y + 0.9, fz + deep - 0.07, w, 0.06, 0.07, 0x3d4a46, 0.25, false);
        if (rail === 'bars') for (let u = -w / 2 + 0.15; u <= w / 2; u += 0.36) b.box('plain', u, y + 0.07, fz + deep - 0.07, 0.03, 0.85, 0.03, 0x4c5a52);
        else for (const h of [0.2, 0.42, 0.64]) b.box('plain', 0, y + h, fz + deep - 0.07, w, 0.035, 0.035, 0x5b6a64, 0.25, false);
      }
      if (rng.chance(0.55)) for (let i = 0, m = rng.int(2, 5); i < m; i++) b.box('plain', rng.range(-0.42, 0.42) * w, y + 0.3, fz + deep, 0.62, 0.66, 0.03, rng.pick([0xa23a44, 0xc9b85a, 0x3b6f96, 0x4c855a, 0xd8d3c2, 0x7a4a86]));
      for (let i = 0; i < bays; i++) {
        if (i % 2) win(at(i), y + 0.95, 1.2);
        else {
          B.img(rng.pick(['blueDoor', 'door']), at(i) - 0.5, y + 0.06, fz + 0.03, 0.92, 2.1);
          win(at(i) + 0.75, y + 0.95, 0.85);
        }
      }
    } else if (kind === 'showroom' && k === 1) {
      for (let i = 0; i < 2; i++) {
        glazing(B, (i - 0.5) * (w / 2), y + 0.15, fz + 0.06, w / 2 - 0.5, 1.75, rng.chance(0.5) ? B.atlas.trade[rng.pick(B.atlas.shopSigns)] : undefined);
        fascia(B, rng.pick(B.atlas.shopSigns), (i - 0.5) * (w / 2), y + 1.95, fz + 0.5, w / 2 - 0.08, 1, trim);
      }
      b.box('plain', 0, y, fz + 0.12, 0.5, f, 0.2, trim);
    } else if (kind === 'tiled') {
      // Newer front: glazed tiles, sliding glass, fins between the bays.
      const tile = [0xc9b6a0, 0x9fb0b0, 0xd5cfc2, 0xa88f86][Math.floor(Math.abs(x * 3 + z)) % 4];
      b.box('glaze', 0, y + 0.1, fz + 0.03, w, f - 0.22, 0.05, tile, 0.25, false);
      for (let i = 0; i < bays; i++) {
        const cx = at(i);
        b.box('glaze', cx, y + 0.75, fz + 0.09, bw - 0.9, 1.7, 0.05, 0x24363c, 0.25, false);
        for (const s of [-1, 0, 1]) b.box('chrome', cx + (s * (bw - 0.9)) / 2, y + 0.75, fz + 0.13, 0.05, 1.7, 0.04, 0xb9bcbc);
        b.box('chrome', cx, y + 1.3, fz + 0.13, bw - 0.9, 0.04, 0.04, 0xb9bcbc, 0.25, false);
      }
      for (let i = 0; i <= bays; i++) b.box('plaster', -w / 2 + bw * i, y, fz + 0.22, 0.2, f, 0.5, trim);
    } else if (k === top) {
      // The unfinished floor: a frame of columns, brick between some of them, open sky-lit gaps in the rest.
      for (let i = 0; i < bays; i++) {
        const cx = at(i);
        if (rng.chance(0.5)) b.box('brick', cx, y + 0.08, fz + 0.03, bw - 0.3, f - 0.3, 0.06, 0xffffff, 0.5);
        else {
          b.quad('dark', [cx - bw / 2 + 0.2, y + 0.1, fz + 0.03], [cx + bw / 2 - 0.2, y + 0.1, fz + 0.03], [cx + bw / 2 - 0.2, y + f - 0.25, fz + 0.03], [cx - bw / 2 + 0.2, y + f - 0.25, fz + 0.03], 0x4a443c);
          if (rng.chance(0.6)) b.box('brick', cx, y + 0.08, fz + 0.06, bw - 0.3, rng.range(0.5, 1.4), 0.1, 0xffffff, 0.5);
        }
      }
      for (let i = 0; i <= bays; i++) b.box('plaster', Math.max(-w / 2 + 0.15, Math.min(w / 2 - 0.15, -w / 2 + bw * i)), y, fz + 0.08, 0.3, f, 0.3, CEMENT);
    } else for (let i = 0; i < bays; i++) {
      win(at(i), y + 0.92, rng.chance(0.25) ? 1.7 : 1.25);
      if (rng.chance(0.12)) {
        // A small railed balcony on its own.
        b.box('plaster', at(i), y + 0.02, fz + 0.55, 2, 0.1, 1.1, 0xb9b3a4, 0.25, false);
        b.box('plain', at(i), y + 0.95, fz + 1.07, 2, 0.05, 0.05, 0x3d4a46, 0.25, false);
        for (let u = -0.95; u <= 1; u += 0.27) b.box('plain', at(i) + u, y + 0.1, fz + 1.07, 0.025, 0.86, 0.025, 0x4c5a52);
      }
    }
    // Side windows, except where the wall is bare brick.
    for (const s of [-1, 1]) {
      if (bare.includes(s) || d < 6) continue;
      const u = B.atlas.uv[pane];
      const X = (s * w) / 2 + s * 0.03;
      for (const zz of [-d / 4, d / 4]) {
        b.quad('atlas', [X, y + 0.95, zz + s * 0.6], [X, y + 0.95, zz - s * 0.6], [X, y + 2.2, zz - s * 0.6], [X, y + 2.2, zz + s * 0.6], 0xffffff, u);
        b.box('plaster', X + s * 0.25, y + 2.26, zz, 0.55, 0.08, 1.6, wall, 0.25, false);
      }
    }
  }
  // Painted advertisements on bare end walls, as on any main road in the country.
  if (trade && floors > 1 && d > 6) for (const s of [-1, 1]) {
    if (!rng.chance(0.4)) continue;
    const X = (s * w) / 2 + s * 0.05;
    const hw = Math.min(d * 0.42, 3.9);
    b.quad('atlas', [X, 0.75, s * hw], [X, 0.75, -s * hw], [X, 0.75 + hw * 0.52, -s * hw], [X, 0.75 + hw * 0.52, s * hw], 0xcfc8ba, B.atlas.uv[rng.pick(B.atlas.shopSigns)]);
  }
  // A blade sign over the pavement.
  if (trade && floors > 1 && rng.chance(0.3)) {
    const X = w / 2 - 0.25;
    const u = B.atlas.uv[rng.pick(B.atlas.shopSigns)];
    b.box('plain', X, g + 0.35, fz + 0.95, 0.12, 0.62, 1.7, 0x2f3232, 0.25, false);
    for (const s of [-1, 1]) b.quad('lit', [X + s * 0.07, g + 0.4, fz + 0.95 + s * 0.8], [X + s * 0.07, g + 0.4, fz + 0.95 - s * 0.8], [X + s * 0.07, g + 0.92, fz + 0.95 - s * 0.8], [X + s * 0.07, g + 0.92, fz + 0.95 + s * 0.8], 0xffffff, u);
  }
  // Rain-water pipe down one corner.
  if (rng.chance(0.6)) b.bar('plain', [w / 2 - 0.4, 0, fz + 0.12], [w / 2 - 0.4, H, fz + 0.12], 0.055, rng.pick([0x8a8d88, 0x5a4a40]), 5);

  // Roof: parapet, stair head, water tank and hopeful reinforcing bars.
  const edge: [number, number, number, number][] = [[0, fz - 0.08, w, 0.16], [0, -fz + 0.08, w, 0.16], [w / 2 - 0.08, 0, 0.16, d], [-w / 2 + 0.08, 0, 0.16, d]];
  if (kind === 'raw') {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const [cx, cz] = [sx * (w / 2 - 0.2), sz * (fz - 0.2)];
      b.box('plaster', cx, H, cz, 0.3, rng.range(0.3, 0.9), 0.3, CEMENT);
      for (const [dx, dz] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) b.bar('plain', [cx + dx, H, cz + dz] as V3, [cx + dx * 2, H + rng.range(1.2, 1.9), cz + dz * 2] as V3, 0.014, 0x7c4a30, 3);
    }
  } else for (const [px, pz, pw, pd] of edge) {
    b.box('plaster', px, H, pz, pw, 0.72, pd, wall);
    b.box('plaster', px, H + 0.72, pz, pw + 0.08, 0.08, pd + 0.08, trim, 0.25, false);
  }
  // Stair tower through the roof with its small gabled hat, as on the orange showroom in the bazaar.
  if (kind === 'showroom') {
    b.lvl = 'B';
    b.box('plaster', 0, H, fz - 1.2, 2.9, 1.9, 2.5, wall);
    b.lvl = 'N';
    B.img('windowDark', 0, H + 0.5, fz + 0.08, 0.6, 1);
    for (const s of [-1, 1]) b.quad('tin', s > 0 ? [0, H + 2.9, fz + 0.5] : [-1.9, H + 1.75, fz + 0.5], s > 0 ? [1.9, H + 1.75, fz + 0.5] : [0, H + 2.9, fz + 0.5], s > 0 ? [1.9, H + 1.75, fz - 2.8] : [0, H + 2.9, fz - 2.8], s > 0 ? [0, H + 2.9, fz - 2.8] : [-1.9, H + 1.75, fz - 2.8], 0x6f7468);
    b.tri('plaster', [-1.45, H + 1.9, fz + 0.06], [1.45, H + 1.9, fz + 0.06], [0, H + 2.8, fz + 0.06], wall);
  }
  if (floors > 1) {
    b.lvl = 'B';
    b.box('plaster', -w * 0.22, H, -d * 0.2, Math.min(2.6, w * 0.4), 2.3, Math.min(2.8, d * 0.4), wall);
    b.lvl = 'N';
    const blue = rng.chance(0.25);
    b.box('plaster', w * 0.24, H, -d * 0.22, 1.3, 0.55, 1.3, 0x99937f);
    b.cyl('plain', w * 0.24, H + 0.55, -d * 0.22, 0.6, 0.62, 1.15, 12, blue ? 0x35618a : 0x1f2325);
    b.cyl('plain', w * 0.24, H + 1.7, -d * 0.22, 0.24, 0.58, 0.2, 12, blue ? 0x35618a : 0x1f2325);
    if (rng.chance(0.3)) for (let i = 0; i < 3; i++) b.box('plain', rng.range(-0.3, 0.1) * w + i * 0.8, H + 1.05, d * 0.2, 0.7, 0.62, 0.02, rng.pick([0xb04a4a, 0xd8d3c2, 0x3b6f96, 0xc9b85a]));
  }
  b.lvl = 'N';
}
