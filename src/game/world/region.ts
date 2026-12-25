import { CHUNK, SETTLEMENTS, type Zone } from './mapData.ts';
import type { Bridge, Crossing, Culvert, Edge, Layout, Node, Rail, Water } from './Layout.ts';

/** One square of the map and the parts of the network that touch it. */
export class Region {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  edges: Edge[] = [];
  nodes: Node[] = [];
  rails: Rail[] = [];
  waters: Water[] = [];
  bridges: Bridge[] = [];
  culverts: Culvert[] = [];
  crossings: Crossing[] = [];
  railBridges: Layout['railBridges'] = [];
  constructor(i: number, j: number) {
    this.x0 = i * CHUNK;
    this.z0 = j * CHUNK;
    this.x1 = this.x0 + CHUNK;
    this.z1 = this.z0 + CHUNK;
  }
  /** Is a circle wholly inside? */
  has(x: number, z: number, r = 0) {
    return x - r >= this.x0 && x + r < this.x1 && z - r >= this.z0 && z + r < this.z1;
  }
}

const key = (i: number, j: number) => (i + 512) * 1024 + j + 512;

/** Looks up, for any chunk, the roads, rails and water that run through it. */
export class RegionIndex {
  private cells = new Map<number, Region>();
  constructor(L: Layout) {
    const at = (x: number, z: number) => {
      const i = Math.floor(x / CHUNK);
      const j = Math.floor(z / CHUNK);
      const k = key(i, j);
      let r = this.cells.get(k);
      if (!r) this.cells.set(k, (r = new Region(i, j)));
      return r;
    };
    const line = <T extends { path: Layout['edges'][0]['path'] }>(list: T[], pick: (r: Region) => T[]) => {
      for (const e of list) {
        let last: Region | null = null;
        for (let i = 0; i < e.path.count; i++) {
          const r = at(e.path.px[i], e.path.pz[i]);
          if (r === last) continue;
          last = r;
          const l = pick(r);
          if (l.at(-1) !== e && !l.includes(e)) l.push(e);
        }
      }
    };
    line(L.edges, (r) => r.edges);
    line(L.rails, (r) => r.rails);
    line(L.waters, (r) => r.waters);
    for (const n of Object.values(L.nodes)) at(n.x, n.z).nodes.push(n);
    for (const b of L.bridges) at(b.x, b.z).bridges.push(b);
    for (const b of L.culverts) at(b.x, b.z).culverts.push(b);
    for (const b of L.railBridges) at(b.x, b.z).railBridges.push(b);
    for (const c of L.crossings) at(c.x, c.z).crossings.push(c);
  }
  get(i: number, j: number) {
    return this.cells.get(key(i, j)) ?? new Region(i, j);
  }
}

export const zonesIn = (r: Region, pad = 0): Zone[] => SETTLEMENTS.filter((s) => s.x > r.x0 - s.r - pad && s.x < r.x1 + s.r + pad && s.z > r.z0 - s.r - pad && s.z < r.z1 + s.r + pad);
