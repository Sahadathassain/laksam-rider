import type { World } from '../game/world/World.ts';
import { TILE, TILES } from '../game/world/derived.ts';
import { SETTLEMENTS, UNIONS, X0, X1, Z0, Z1 } from '../game/world/mapData.ts';
import type { Conf } from '../game/world/institutions.ts';
import type { PlaceKind } from '../game/world/places.ts';

/** Colours shared by the map and its key. */
export const MAP = { land: '#3f7a45', town: '#8d8a6c', village: '#66894f', water: '#4f9bb0', highway: '#f5b81c', street: '#ffffff', rural: '#dcd9c4', lane: '#a9b48f', rail: '#1b1f22', building: '#5d5a48' };
/** Marker colour and label for each kind of place, on the map, its list and the minimap. */
export const KIND: Record<PlaceKind, [string, string]> = {
  primary: ['#c98500', 'Primary school'], high: ['#b3202a', 'High school'], college: ['#5a2a9c', 'College'], madrasa: ['#0b7a45', 'Madrasah'], government: ['#0a6d8a', 'Government office'], railway: ['#23303a', 'Railway station'],
  transport: ['#1f5fa8', 'Transport'], market: ['#c0532a', 'Market'], landmark: ['#7b3f8f', 'Landmark'], public: ['#0a7d74', 'Public place'], worship: ['#3d6b1f', 'Worship'], village: ['#59615c', 'Village'],
};

/** One white glyph per kind on a 24 by 24 grid, filled even-odd; the map draws it on the canvas and the lists as SVG. */
export const ICON: Record<PlaceKind, string> = {
  primary: 'M2 5c4-1.6 7-1 9.2 1v13C9 17.4 6 16.8 2 18zM22 5c-4-1.6-7-1-9.2 1v13c2.2-1.6 5.2-2.2 9.2-1z',
  high: 'M11.2 1h7l-2 2 2 2H12.8v3L22 12v9h-7v-5H9v5H2v-9l9.2-4z',
  college: 'M12 3 0.5 9 12 15l9-4.7V17h2V9zM5 13.2V17c2 2.2 4.3 3 7 3s5-.8 7-3v-3.8l-7 3.6z',
  madrasa: 'M12 1c1.5 1 1.5 3 0 4 5 2 7 4.5 7 8h2v9h-6v-3a3 3 0 0 0-6 0v3H3v-9h2c0-3.5 2-6 7-8-1.5-1-1.5-3 0-4z',
  government: 'M12 2 22 7.5V10H2V7.5zM4 11.5h3V18H4zM10.5 11.5h3V18h-3zM17 11.5h3V18h-3zM2 19.5h20V22H2z',
  railway: 'M7 2h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3l2.5 4h-3L15 19H9l-1.5 3h-3L7 18a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3zM7 5v6h10V5zM8 13a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM16 13a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
  transport: 'M5 3h14a2 2 0 0 1 2 2v13h-2v3h-3v-3H8v3H5v-3H3V5a2 2 0 0 1 2-2zM6 6v6h12V6zM6 14v2h3v-2zM15 14v2h3v-2z',
  market: 'M4 3h16l2 6a3 3 0 0 1-3 3 3 3 0 0 1-2.3-1 3 3 0 0 1-4.7 0 3 3 0 0 1-4.7 0A3 3 0 0 1 5 12a3 3 0 0 1-3-3zM4 13.5h16V21h-6v-5h-4v5H4z',
  landmark: 'M12 1.5 15.2 8.6 23 9.4 17.1 14.6 18.8 22.3 12 18.3 5.2 22.3 6.9 14.6 1 9.4 8.8 8.6z',
  public: 'M4 2h16v20h-6v-5h-4v5H4zM7 5v3h3V5zM14 5v3h3V5zM7 10.5v3h3v-3zM14 10.5v3h3v-3z',
  worship: 'M12 2c5 3 7 5.5 7 9v11h-4v-4a3 3 0 0 0-6 0v4H5V11c0-3.5 2-6 7-9z',
  village: 'M12 3 23 12h-3v9h-6v-6h-4v6H4v-9H1z',
};
/** Kinds that have a filter button of their own on the map. */
export const FILTERS: PlaceKind[] = ['primary', 'high', 'college', 'madrasa', 'government', 'railway', 'market', 'landmark'];
const glyphs = new Map<PlaceKind, Path2D>();
/** A marker of `r` metres: round and solid for a known position, square for an approximate one, a dashed ring where only the village is known. */
export function drawPlace(x: CanvasRenderingContext2D, px: number, pz: number, r: number, u: number, kind: PlaceKind, conf: Conf, ring: string) {
  const sure = conf === 'exact' || conf === 'surveyed' || conf === 'listed';
  x.beginPath();
  if (conf === 'approximate') x.rect(px - r * 0.92, pz - r * 0.92, r * 1.84, r * 1.84);
  else x.arc(px, pz, r, 0, 7);
  x.fillStyle = KIND[kind][0];
  x.globalAlpha = conf === 'village' ? 0.72 : 1;
  x.fill();
  x.globalAlpha = 1;
  x.lineWidth = Math.min(2.6 * u, r * 0.35);
  x.strokeStyle = ring;
  x.setLineDash(sure ? [] : [r * 0.5, r * 0.32]);
  x.stroke();
  x.setLineDash([]);
  if (r < 6 * u) return;
  let g = glyphs.get(kind);
  if (!g) glyphs.set(kind, (g = new Path2D(ICON[kind])));
  const k = (r * 1.25) / 24;
  x.save();
  x.translate(px - 12 * k, pz - 12 * k);
  x.scale(k, k);
  x.fillStyle = '#fff';
  x.fill(g, 'evenodd');
  x.restore();
}

type Line = { count: number; px: ArrayLike<number>; pz: ArrayLike<number> };
const WIDTH = { highway: 21, town: 14, rural: 9, lane: 5 };
const COLOR = { highway: MAP.highway, town: MAP.street, rural: MAP.rural, lane: MAP.lane };
/** The close-up map is drawn in squares of this many metres, at this many pixels per metre. */
const SQ = 1000;
const K = 0.72;
/** Below this zoom the single overview picture is enough. */
export const CLOSE = 0.2;

function stroke(x: CanvasRenderingContext2D, p: Line, w: number, col: string, dash: number[] = []) {
  x.beginPath();
  for (let i = 0; i < p.count; i++) x.lineTo(p.px[i], p.pz[i]);
  x.setLineDash(dash);
  x.lineWidth = w;
  x.strokeStyle = col;
  x.stroke();
}

let whole: HTMLCanvasElement | null = null;
/** The upazila in one picture, a tenth of a pixel to the metre. +x is east (right) and +z is south (down). */
export function overview(w: World): HTMLCanvasElement {
  if (whole) return whole;
  const k = 0.1;
  const c = (whole = document.createElement('canvas'));
  c.width = Math.round((X1 - X0) * k);
  c.height = Math.round((Z1 - Z0) * k);
  const x = c.getContext('2d')!;
  x.fillStyle = MAP.land;
  x.fillRect(0, 0, c.width, c.height);
  x.setTransform(k, 0, 0, k, -X0 * k, -Z0 * k);
  x.lineCap = x.lineJoin = 'round';
  x.fillStyle = MAP.town;
  for (const s of SETTLEMENTS) {
    if (s.kind === 'village') continue;
    x.beginPath();
    x.arc(s.x, s.z, s.r, 0, 7);
    x.fill();
  }
  for (const r of w.layout.waters) stroke(x, r.path, Math.max(18, r.hw * 2 + 14), MAP.water);
  x.fillStyle = MAP.water;
  for (const p of w.terrain.model.ponds) if (p.r > 25) {
    x.beginPath();
    x.arc(p.x, p.z, p.r, 0, 7);
    x.fill();
  }
  const W = { highway: 62, town: 34, rural: 24, lane: 11 };
  for (const t of ['lane', 'rural', 'town', 'highway'] as const) for (const e of w.layout.edges) if (e.type === t) stroke(x, e.path, W[t], COLOR[t]);
  for (const r of w.layout.rails) if (r.main) {
    stroke(x, r.path, 34, MAP.rail);
    stroke(x, r.path, 15, '#ffffff', [60, 60]);
  }
  return c;
}

type Index = { edges: Set<World['layout']['edges'][0]>; waters: Set<World['layout']['waters'][0]>; rails: Set<World['layout']['rails'][0]>; ponds: Set<World['terrain']['model']['ponds'][0]> };
let index: Map<string, Index> | null = null;
/** Which roads, water and rails touch each square. */
function squares(w: World) {
  if (index) return index;
  const m = (index = new Map<string, Index>());
  const at = (x: number, z: number) => {
    const k = `${Math.floor(x / SQ)}_${Math.floor(z / SQ)}`;
    let s = m.get(k);
    if (!s) m.set(k, (s = { edges: new Set(), waters: new Set(), rails: new Set(), ponds: new Set() }));
    return s;
  };
  const walk = (p: Line, f: (s: Index) => void) => {
    for (let i = 0; i < p.count; i++) {
      const n = i ? Math.ceil(Math.hypot(p.px[i] - p.px[i - 1], p.pz[i] - p.pz[i - 1]) / 100) : 1;
      for (let j = 1; j <= n; j++) {
        const t = i ? j / n : 1;
        const x = i ? p.px[i - 1] + (p.px[i] - p.px[i - 1]) * t : p.px[0];
        const z = i ? p.pz[i - 1] + (p.pz[i] - p.pz[i - 1]) * t : p.pz[0];
        for (const d of [-20, 20]) for (const e of [-20, 20]) f(at(x + d, z + e));
      }
    }
  };
  for (const e of w.layout.edges) walk(e.path, (s) => s.edges.add(e));
  for (const e of w.layout.waters) walk(e.path, (s) => s.waters.add(e));
  for (const e of w.layout.rails) walk(e.path, (s) => s.rails.add(e));
  for (const p of w.terrain.model.ponds) for (const d of [-p.r, 0, p.r]) for (const e of [-p.r, 0, p.r]) at(p.x + d, p.z + e).ponds.add(p);
  return m;
}

const prints = new Map<string, Uint16Array | 'wait'>();
/** Building outlines come from the same files the 3D world is built from. */
function footprints(k: string, redraw: () => void): Uint16Array | null {
  if (!TILES.has(k)) return new Uint16Array(0);
  const p = prints.get(k);
  if (p) return p === 'wait' ? null : p;
  prints.set(k, 'wait');
  fetch(new URL(`map/b_${k}.bin`, document.baseURI)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then(
    (b) => {
      prints.set(k, new Uint16Array(b));
      redraw();
    },
    () => void setTimeout(() => prints.delete(k), 5000),
  );
  return null;
}

const tiles = new Map<string, { c: HTMLCanvasElement; whole: boolean }>();
function square(w: World, i: number, j: number, redraw: () => void) {
  const c = document.createElement('canvas');
  c.width = c.height = SQ * K;
  const x = c.getContext('2d')!;
  x.fillStyle = MAP.land;
  x.fillRect(0, 0, c.width, c.height);
  const x0 = i * SQ;
  const z0 = j * SQ;
  x.setTransform(K, 0, 0, K, -x0 * K, -z0 * K);
  x.lineCap = x.lineJoin = 'round';
  for (const s of SETTLEMENTS) {
    if (s.x + s.r < x0 || s.x - s.r > x0 + SQ || s.z + s.r < z0 || s.z - s.r > z0 + SQ) continue;
    const col = s.kind === 'village' ? MAP.village : MAP.town;
    const g = x.createRadialGradient(s.x, s.z, s.r * 0.6, s.x, s.z, s.r);
    g.addColorStop(0, col);
    g.addColorStop(1, `${col}00`);
    x.fillStyle = g;
    x.beginPath();
    x.arc(s.x, s.z, s.r, 0, 7);
    x.fill();
  }
  const f = footprints(`${Math.floor(x0 / TILE)}_${Math.floor(z0 / TILE)}`, redraw);
  const s = squares(w).get(`${i}_${j}`);
  if (s) {
    for (const r of s.waters) stroke(x, r.path, r.hw * 2 + 6, MAP.water);
    x.fillStyle = MAP.water;
    for (const p of s.ponds) {
      x.beginPath();
      if (p.poly) p.poly.forEach(([a, b]) => x.lineTo(a, b));
      else x.arc(p.x, p.z, p.r, 0, 7);
      x.fill();
    }
  }
  if (f) {
    x.fillStyle = MAP.building;
    const fx = Math.floor(x0 / TILE) * TILE;
    const fz = Math.floor(z0 / TILE) * TILE;
    for (let n = 0; n < f.length; n += 6) {
      const bx = fx + f[n] / 32;
      const bz = fz + f[n + 1] / 32;
      if (bx < x0 - 30 || bx > x0 + SQ + 30 || bz < z0 - 30 || bz > z0 + SQ + 30) continue;
      const bw = f[n + 2] / 100;
      const bd = f[n + 3] / 100;
      const cs = Math.cos(f[n + 4] / 10000);
      const sn = Math.sin(f[n + 4] / 10000);
      x.setTransform(K * cs, -K * sn, K * sn, K * cs, (bx - x0) * K, (bz - z0) * K);
      x.fillRect(-bw / 2, -bd / 2, bw, bd);
    }
    x.setTransform(K, 0, 0, K, -x0 * K, -z0 * K);
  }
  if (s) {
    for (const e of s.edges) stroke(x, e.path, WIDTH[e.type] + 6, '#22382a');
    for (const t of ['lane', 'rural', 'town', 'highway'] as const) for (const e of s.edges) if (e.type === t) stroke(x, e.path, WIDTH[t], COLOR[t]);
    for (const r of s.rails) {
      stroke(x, r.path, r.main ? 7 : 3.5, MAP.rail);
      if (r.main) stroke(x, r.path, 3.5, '#ffffff', [12, 12]);
    }
    extras(x, w, x0, z0);
  }
  return { c, whole: !!f };
}

/** Bridges, level crossings and traffic lights. */
function extras(x: CanvasRenderingContext2D, w: World, x0: number, z0: number) {
  const here = (p: { x: number; z: number }) => p.x > x0 - 30 && p.x < x0 + SQ + 30 && p.z > z0 - 30 && p.z < z0 + SQ + 30;
  for (const b of w.layout.bridges) {
    if (!here(b)) continue;
    const o = b.edge.path.at(b.s);
    const hw = WIDTH[b.edge.type] / 2 + 3;
    x.setLineDash([]);
    x.lineCap = 'butt';
    x.lineWidth = 4;
    x.strokeStyle = '#1b1f22';
    for (const s of [-1, 1]) {
      x.beginPath();
      x.moveTo(b.x - o.tx * (b.half + 3) + o.tz * hw * s, b.z - o.tz * (b.half + 3) - o.tx * hw * s);
      x.lineTo(b.x + o.tx * (b.half + 3) + o.tz * hw * s, b.z + o.tz * (b.half + 3) - o.tx * hw * s);
      x.stroke();
    }
  }
  for (const k of w.layout.crossings) {
    if (!here(k)) continue;
    x.beginPath();
    x.arc(k.x, k.z, 11, 0, 7);
    x.fillStyle = '#fff';
    x.fill();
    x.lineWidth = 2.5;
    x.strokeStyle = '#1b1f22';
    x.stroke();
    x.beginPath();
    for (const s of [-1, 1]) {
      x.moveTo(k.x - 5.5, k.z - 5.5 * s);
      x.lineTo(k.x + 5.5, k.z + 5.5 * s);
    }
    x.lineWidth = 3.6;
    x.strokeStyle = '#d8402f';
    x.stroke();
  }
  for (const n of Object.values(w.layout.nodes)) {
    if (!n.signal || !here(n)) continue;
    x.fillStyle = '#16181a';
    x.fillRect(n.x + 13, n.z - 25, 11, 27);
    ['#ff3322', '#ffb52b', '#2bff6a'].forEach((c, i) => {
      x.beginPath();
      x.arc(n.x + 18.5, n.z - 20 + i * 8, 3.2, 0, 7);
      x.fillStyle = c;
      x.fill();
    });
  }
}

/** Paint the map between two corners, in metres, on a canvas already scaled to metres. Missing squares follow on later calls. */
export function drawMap(x: CanvasRenderingContext2D, w: World, a: { x0: number; z0: number; x1: number; z1: number }, k: number, redraw: () => void) {
  // On the minimap the close-up squares cover everything, so the big picture is only drawn once it is wanted.
  if (k < 1 || whole) x.drawImage(overview(w), X0, Z0, X1 - X0, Z1 - Z0);
  if (k < CLOSE) return;
  let made = 0;
  for (let i = Math.floor(Math.max(X0, a.x0) / SQ); i * SQ < Math.min(X1, a.x1); i++) for (let j = Math.floor(Math.max(Z0, a.z0) / SQ); j * SQ < Math.min(Z1, a.z1); j++) {
    const key = `${i}_${j}`;
    let t = tiles.get(key);
    if (!t || (!t.whole && prints.get(`${Math.floor((i * SQ) / TILE)}_${Math.floor((j * SQ) / TILE)}`) !== 'wait')) {
      if (made++ > 0) {
        if (made === 2) requestAnimationFrame(redraw);
        if (!t) continue;
      } else {
        t = square(w, i, j, redraw);
      }
    }
    // Most recently used last.
    tiles.delete(key);
    tiles.set(key, t);
    x.drawImage(t.c, i * SQ, j * SQ, SQ + 1 / K, SQ + 1 / K);
  }
  for (const key of tiles.keys()) {
    if (tiles.size <= 36) break;
    tiles.delete(key);
  }
}

/** Union boundaries; everything outside the upazila is dimmed. `u` is one screen pixel in metres. */
export function drawUnions(x: CanvasRenderingContext2D, u: number, on: string | null) {
  x.setLineDash([]);
  x.lineJoin = 'round';
  x.beginPath();
  x.rect(X0 - 9e4, Z0 - 9e4, 2e5, 2e5);
  for (const k of UNIONS) {
    k.ring.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.closePath();
  }
  x.fillStyle = 'rgba(9,24,17,.5)';
  x.fill('evenodd');
  for (const k of UNIONS) {
    x.beginPath();
    k.ring.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.closePath();
    if (k.id === on) {
      x.fillStyle = 'rgba(245,184,28,.18)';
      x.fill();
    }
    x.lineWidth = 3.4 * u;
    x.strokeStyle = 'rgba(10,23,17,.75)';
    x.stroke();
    x.lineWidth = 1.5 * u;
    x.strokeStyle = k.id === on ? '#ffd24a' : '#fff';
    x.setLineDash([7 * u, 4 * u]);
    x.stroke();
    x.setLineDash([]);
  }
}

export function drawRoute(x: CanvasRenderingContext2D, pts: { x: number; z: number }[], w: number) {
  if (pts.length < 2) return;
  x.setLineDash([]);
  x.lineCap = x.lineJoin = 'round';
  x.beginPath();
  for (const p of pts) x.lineTo(p.x, p.z);
  x.lineWidth = w;
  x.strokeStyle = '#d8402f';
  x.stroke();
}

/** Player arrow. Heading 0 faces +z, which is down on the canvas. */
export function drawRider(x: CanvasRenderingContext2D, px: number, pz: number, h: number, r: number) {
  x.save();
  x.translate(px, pz);
  x.rotate(Math.PI - h);
  x.beginPath();
  x.moveTo(0, -r);
  x.lineTo(r * 0.75, r * 0.8);
  x.lineTo(0, r * 0.4);
  x.lineTo(-r * 0.75, r * 0.8);
  x.closePath();
  x.fillStyle = '#d8402f';
  x.fill();
  x.lineWidth = r * 0.2;
  x.strokeStyle = '#fff';
  x.setLineDash([]);
  x.stroke();
  x.restore();
}
