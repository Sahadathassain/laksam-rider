import { Batcher, type Batch } from '../core/Batcher.ts';
import { ColliderGrid, makeBox, type Box } from '../core/Collision.ts';
import { newSample } from '../core/Path.ts';
import { vehicleById } from '../vehicles/npcModels.ts';
import { Buildings, type AtlasInfo, type PlotB } from './buildings.ts';
import { SITES, TILE, TILES } from './derived.ts';
import { Layout, type Edge, type Node } from './Layout.ts';
import { populateLife, type Herds } from './Life.ts';
import { CHUNK, WATER_LEVEL, zoneAt } from './mapData.ts';
import { buildPower } from './powerline.ts';
import { buildProps, buildSignals, planSigns } from './props.ts';
import { RegionIndex, type Region } from './region.ts';
import { buildRails, buildRoads } from './roads.ts';
import { CN, TerrainModel, type Ground } from './Terrain.ts';
import { yardOf } from './schools.ts';
import { plant, type Trees } from './Vegetation.ts';

export const TAGS = ['wall', 'pole', 'tree', 'rail', 'platform', 'stall', 'animal', 'vehicle', 'train', 'gate'];
type Floats = Float32Array<ArrayBuffer>;
/** 'up' adds the close-range detail to a square that is already there from a distance. */
export type Level = 'far' | 'near' | 'up';
/** One finished square of the world, in arrays that travel between threads without copying. */
export interface Pack {
  batches: Batch[];
  /** x, z, width, depth, rotation, bottom, top, tag. */
  boxes: Floats;
  sit: Floats;
  stand: Floats;
  parked: { id: string; x: number; y: number; z: number; rot: number }[];
  smoke: [number, number, number][];
  ground?: Ground;
  trees?: Trees;
  water?: number[];
  wires?: Floats;
  lamps?: Floats;
  herds?: Herds;
  /** edge, side, start, end, zebra at start, zebra at end (-1: none). */
  walks?: number[];
}

const o = newSample();
const hash = (i: number, j: number, k: number) => Math.imul(Math.imul(i + 700, 73856093) ^ Math.imul(j + 900, 19349663), 83492791 + k * 2) >>> 0;
const spots = (l: { x: number; y: number; z: number; rot: number; driver?: boolean }[]) => new Float32Array(l.flatMap((s) => [s.x, s.y, s.z, s.rot, s.driver ? 1 : 0]));

/** Builds the world square by square. Works the same in a worker and, as a fallback, in the page. */
export class Generator {
  L: Layout;
  T: TerrainModel;
  private index: RegionIndex;
  private signs: ReturnType<typeof planSigns>;
  private base = new ColliderGrid();
  private atlas: AtlasInfo;
  private url: string;
  private tiles = new Map<string, Promise<void>>();
  private homes = new Map<string, PlotB[]>();
  /** Measured tree height in 10 m cells, one sheet per tile. */
  private canopy = new Map<string, Uint8Array>();
  private yards: Box[] = [];

  constructor(atlas: AtlasInfo, url: string, L = new Layout()) {
    this.L = L;
    this.T = new TerrainModel(L);
    this.index = new RegionIndex(L);
    this.atlas = atlas;
    this.url = url;
    this.signs = planSigns(L, atlas.uv);
    const plot = (x: number, z: number, w: number, d: number, rot: number) => this.T.plots.add({ x, z, w, d, rot, c: Math.cos(rot), s: Math.sin(rot) }, x, z, Math.hypot(w, d) / 2 + 16);
    for (const [, , x, z, w, d, rot, depth] of SITES) {
      plot(x, z, w, d, rot);
      if (!depth) continue;
      const y = yardOf(x, z, w, d, rot, depth);
      plot(y.x, y.z, y.w, y.d, rot);
      this.yards.push(makeBox(y.x, y.z, y.w + 0.6, y.d + 0.6, rot));
    }
  }

  /** Real building footprints come in 2 km files, fetched the first time a square near them is built. */
  private tile(i: number, j: number): Promise<void> {
    const k = `${i}_${j}`;
    let p = this.tiles.get(k);
    if (!p) {
      p = TILES.has(k) ? this.load(i, j).catch(() => { this.tiles.delete(k); }) : Promise.resolve();
      this.tiles.set(k, p);
    }
    return p;
  }
  private async load(i: number, j: number) {
    let r: Response | null = null;
    for (let n = 0; n < 3 && !r?.ok; n++) {
      if (n) await new Promise((f) => setTimeout(f, 700 * n));
      r = await fetch(`${this.url}b_${i}_${j}.bin`).catch(() => null);
    }
    if (!r?.ok) throw new Error(`No footprints for ${i} ${j}`);
    const a = new Uint16Array(await r.arrayBuffer());
    // Without the tree sheet the square is planted by rule, as before.
    const t = await fetch(`${this.url}t_${i}_${j}.bin`).catch(() => null);
    if (t?.ok) this.canopy.set(`${i}_${j}`, new Uint8Array(await t.arrayBuffer()));
    for (let n = 0; n < a.length; n += 6) {
      const rot = a[n + 4] / 10000;
      const p: PlotB = { x: i * TILE + a[n] / 32, z: j * TILE + a[n + 1] / 32, w: a[n + 2] / 100, d: a[n + 3] / 100, rot, c: Math.cos(rot), s: Math.sin(rot), kind: a[n + 5] >> 8, v: a[n + 5] & 255 };
      this.T.plots.add(p, p.x, p.z, Math.hypot(p.w, p.d) / 2 + 16);
      const k = `${Math.floor(p.x / CHUNK)}|${Math.floor(p.z / CHUNK)}`;
      const l = this.homes.get(k);
      if (l) l.push(p);
      else this.homes.set(k, [p]);
    }
  }

  private pack(b: Batcher, bl: Buildings, col: ColliderGrid): Pack {
    for (const k of bl.parked) {
      const t = vehicleById(k.id);
      col.add(makeBox(k.x, k.z, t.wid, t.len, k.rot));
    }
    return { batches: b.take(), boxes: boxes(col.all), sit: spots(bl.sit), stand: spots(bl.stand), parked: bl.parked, smoke: bl.smoke };
  }

  /** The landmarks and other one-off structures. Must be called once before any square is built. */
  resident(): Pack {
    const b = new Batcher(CHUNK);
    const bl = new Buildings(b, this.L, this.T, this.base, this.atlas);
    bl.resident();
    buildSignals(b, this.L, this.base);
    return this.pack(b, bl, this.base);
  }

  async chunk(ci: number, cj: number, level: Level): Promise<Pack> {
    const reg = this.index.get(ci, cj);
    const need = new Set<string>();
    for (const x of [reg.x0 - 60, reg.x1 + 60]) for (const z of [reg.z0 - 60, reg.z1 + 60]) need.add(`${Math.floor(x / TILE)}_${Math.floor(z / TILE)}`);
    await Promise.all([...need].map((k) => this.tile(...(k.split('_').map(Number) as [number, number]))));

    const { L, T } = this;
    const b = new Batcher(1e6);
    b.farOnly = level === 'far';
    const col = new ColliderGrid();
    const ghosts = new ColliderGrid();
    col.others = [this.base, ghosts];
    // Outlines just over the line belong to the neighbour, but nothing may be put on top of them.
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      if (i === ci && j === cj) continue;
      for (const p of this.homes.get(`${i}|${j}`) ?? []) {
        const r = Math.hypot(p.w, p.d) / 2 + 2;
        if (p.x > reg.x0 - r && p.x < reg.x1 + r && p.z > reg.z0 - r && p.z < reg.z1 + r) ghosts.add(makeBox(p.x, p.z, p.w, p.d, p.rot));
      }
    }
    for (const s of SITES) if (!reg.has(s[2], s[3])) ghosts.add(makeBox(s[2], s[3], s[4], s[5], s[6]));
    // Trees and stalls keep out of school yards, whichever square those belong to.
    ghosts.reserved = this.yards.filter((y) => y.x > reg.x0 - y.r && y.x < reg.x1 + y.r && y.z > reg.z0 - y.r && y.z < reg.z1 + y.r);
    buildRoads(b, L, col, reg);
    buildRails(b, L, col, reg);
    const homes = this.homes.get(`${ci}|${cj}`) ?? [];
    const bl = new Buildings(b, L, T, col, this.atlas, reg, hash(ci, cj, 1));
    bl.chunk(homes);
    const { wires, lamps } = buildProps(b, L, T, col, this.atlas.uv, reg, this.signs.get(`${ci}|${cj}`) ?? []);
    buildPower(b, col, reg, (x, z) => T.height(x, z), wires, (x, z) => { const r = L.road(x, z, 12); return !r || r.d > r.ref.hw + 1; });
    if (level === 'up') return { ...this.pack(b, bl, col), batches: b.take() };
    const trees = plant(L, T, col, reg, homes, hash(ci, cj, 2), (x, z) => {
      const [i, j] = [Math.floor(x / TILE), Math.floor(z / TILE)];
      const s = this.canopy.get(`${i}_${j}`);
      if (!s) return -1;
      const c = Math.floor((z - j * TILE) / 10) * 200 + Math.floor((x - i * TILE) / 10);
      const q = (s[c >> 1] >> (c & 1 ? 4 : 0)) & 15;
      return q ? 2 + q * 1.5 : 0;
    });
    const herds = populateLife(L, T, col, reg, hash(ci, cj, 3));
    const walks = this.walks(reg, col);
    const ground = T.chunk(ci, cj);
    const out: Pack = {
      ...this.pack(b, bl, col), ground, water: wet(ground, reg), wires: new Float32Array(wires), lamps: new Float32Array(lamps), herds, walks,
      trees: Object.fromEntries(Object.entries(trees).map(([k, v]) => [k, new Float32Array(v)])),
    };
    return out;
  }

  /** Stretches of verge where people walk: beside built-up roads, clear of bridges, crossings and walls. */
  private walks(reg: Region, col: ColliderGrid): number[] {
    const { L } = this;
    const out: number[] = [];
    const zebra = (n: Node, e: Edge) => n.signal || (e.type === 'town' && n.arms.length > 2 && n.arms.every((k) => k.e.type === 'town' || k.e.type === 'highway'));
    const solid = (g: ColliderGrid, x: number, z: number) => g.near(x, z).some((b) => b.r > 0.6 && Math.abs((x - b.x) * b.c - (z - b.z) * b.s) < b.hx + 0.35 && Math.abs((x - b.x) * b.s + (z - b.z) * b.c) < b.hz + 0.35);
    for (const e of reg.edges) {
      if (e.type === 'lane') continue;
      for (const side of [1, -1]) {
        let start = -1;
        const end = e.path.length - e.b.R - 4;
        for (let s = e.a.R + 4; s <= end + 3; s += 3) {
          e.path.at(s, o);
          const off = (e.hw + 1.45) * side;
          const x = o.x + o.tz * off;
          const z = o.z - o.tx * off;
          const good = s <= end && reg.has(o.x, o.z) && !!zoneAt(o.x, o.z) && !L.onBridge(e, s, 5) && !e.crossings.some((c) => Math.abs(c.s - s) < c.clear + 5) && !solid(col, x, z) && !solid(this.base, x, z);
          if (good && start < 0) start = s;
          if (!good && start >= 0) {
            if (s - start > 18) out.push(e.id, side, start, s - 3, start < e.a.R + 8 && zebra(e.a, e) ? e.a.R + 1.9 : -1, s - 3 > end - 5 && zebra(e.b, e) ? e.path.length - e.b.R - 1.9 : -1);
            start = -1;
          }
        }
      }
    }
    return out;
  }
}

function boxes(all: Iterable<Box>): Floats {
  const out: number[] = [];
  for (const b of all) out.push(b.x, b.z, b.hx * 2, b.hz * 2, Math.atan2(b.s, b.c), b.y0, b.y1, Math.max(0, TAGS.indexOf(b.tag)));
  return new Float32Array(out);
}

/** 50 m cells of water, only where the ground dips below the water line. */
function wet(g: Ground, reg: Region): number[] {
  const out: number[] = [];
  const N = CN + 2;
  for (let a = 0; a < 5; a++) for (let c = 0; c < 5; c++) {
    let low = 9;
    for (let j = 0; j <= 10; j++) for (let i = 0; i <= 10; i++) low = Math.min(low, g.h[(c * 10 + j + 1) * N + a * 10 + i + 1]);
    if (low < WATER_LEVEL + 0.1) out.push(reg.x0 + a * 50, reg.z0 + c * 50);
  }
  return out;
}

/** Every buffer in a pack, so it can be handed over rather than copied. */
export function buffers(p: Pack): ArrayBuffer[] {
  const out = [p.boxes.buffer, p.sit.buffer, p.stand.buffer, ...p.batches.flatMap((b) => [b.f.buffer, b.nor.buffer])];
  if (p.ground) out.push(p.ground.h.buffer, p.ground.mask.buffer);
  if (p.wires) out.push(p.wires.buffer);
  if (p.lamps) out.push(p.lamps.buffer);
  for (const t of Object.values(p.trees ?? {})) if (t instanceof Float32Array) out.push(t.buffer as ArrayBuffer);
  return out;
}
