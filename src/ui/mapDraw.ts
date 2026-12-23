import type { World } from '../game/world/World.ts';
import { HX, HZ, SETTLEMENTS, type Place } from '../game/world/mapData.ts';
import { OSM_BUILDINGS } from '../game/world/osmData.ts';

/** Colours shared by the map and its key. */
export const MAP = { land: '#3f7a45', town: '#8d8a6c', village: '#66894f', water: '#4f9bb0', highway: '#f5b81c', street: '#ffffff', rural: '#dcd9c4', lane: '#a9b48f', rail: '#1b1f22', building: '#5d5a48' };
/** Marker colour and label for each kind of place, on the map, its list and the minimap. */
export const KIND: Record<Place['kind'], [string, string]> = { transport: ['#1f5fa8', 'Transport'], market: ['#c0532a', 'Market'], landmark: ['#7b3f8f', 'Landmark'], public: ['#0a7d74', 'Public'] };

let cache: HTMLCanvasElement | null = null;
/** The whole area at `k` pixels per metre, drawn once. +x is east (right) and +z is south (down), so world and canvas axes match. */
export function baseMap(w: World, k = 0.8): HTMLCanvasElement {
  if (cache) return cache;
  const c = (cache = document.createElement('canvas'));
  c.width = Math.round(HX * 2 * k);
  c.height = Math.round(HZ * 2 * k);
  const x = c.getContext('2d')!;
  x.fillStyle = MAP.land;
  x.fillRect(0, 0, c.width, c.height);
  x.setTransform(k, 0, 0, k, HX * k, HZ * k);
  x.lineCap = x.lineJoin = 'round';
  for (const s of SETTLEMENTS) {
    const g = x.createRadialGradient(s.x, s.z, s.r * 0.6, s.x, s.z, s.r);
    const col = s.kind === 'town' ? MAP.town : MAP.village;
    g.addColorStop(0, col);
    g.addColorStop(1, `${col}00`);
    x.fillStyle = g;
    x.beginPath();
    x.arc(s.x, s.z, s.r, 0, 7);
    x.fill();
  }
  const line = (p: { count: number; px: ArrayLike<number>; pz: ArrayLike<number> }, w: number, col: string, dash: number[] = []) => {
    x.beginPath();
    for (let i = 0; i < p.count; i++) x.lineTo(p.px[i], p.pz[i]);
    x.setLineDash(dash);
    x.lineWidth = w;
    x.strokeStyle = col;
    x.stroke();
  };
  for (const r of w.layout.waters) line(r.path, r.hw * 2 + 6, MAP.water);
  x.fillStyle = MAP.water;
  for (const p of w.ponds) {
    x.beginPath();
    if (p.poly) p.poly.forEach(([a, b]) => x.lineTo(a, b));
    else x.arc(p.x, p.z, p.r, 0, 7);
    x.fill();
  }
  x.fillStyle = MAP.building;
  for (const [bx, bz, bw, bd, rot] of OSM_BUILDINGS) {
    x.save();
    x.translate(bx, bz);
    x.rotate(-rot);
    x.fillRect(-bw / 2, -bd / 2, bw, bd);
    x.restore();
  }
  const W = { highway: 21, town: 14, rural: 9, lane: 5 };
  const C = { highway: MAP.highway, town: MAP.street, rural: MAP.rural, lane: MAP.lane };
  for (const e of w.layout.edges) line(e.path, W[e.type] + 6, '#22382a');
  for (const t of ['lane', 'rural', 'town', 'highway'] as const) for (const e of w.layout.edges) if (e.type === t) line(e.path, W[t], C[t]);
  for (const r of w.layout.rails) {
    line(r.path, r.main ? 7 : 3.5, MAP.rail);
    if (r.main) line(r.path, 3.5, '#ffffff', [12, 12]);
  }
  // Bridges: dark parapets either side of the road.
  for (const b of w.layout.bridges) {
    const o = b.edge.path.at(b.s);
    const hw = W[b.edge.type] / 2 + 3;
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
  // Level crossings: a white disc with a red cross.
  for (const k of w.layout.crossings) {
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
  // Traffic lights, which are a game feature.
  for (const n of Object.values(w.layout.nodes)) {
    if (!n.signal) continue;
    x.fillStyle = '#16181a';
    x.fillRect(n.x + 13, n.z - 25, 11, 27);
    ['#ff3322', '#ffb52b', '#2bff6a'].forEach((c, i) => {
      x.beginPath();
      x.arc(n.x + 18.5, n.z - 20 + i * 8, 3.2, 0, 7);
      x.fillStyle = c;
      x.fill();
    });
  }
  return c;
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
