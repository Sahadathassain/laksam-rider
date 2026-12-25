import * as THREE from 'three';
import { toMesh } from '../core/Batcher.ts';
import { makeBox, type Box, type ColliderGrid } from '../core/Collision.ts';
import type { AtlasInfo } from './buildings.ts';
import { Generator, TAGS, type Level, type Pack } from './gen.ts';
import type { Edge, Layout } from './Layout.ts';
import { CHUNK } from './mapData.ts';
import { NO_SHADOW, type Mats } from './materials.ts';
import type { Terrain } from './Terrain.ts';
import type { Vegetation } from './Vegetation.ts';

/** x0/x1: where a zebra crossing sits just beyond the start or end of this footpath, if one does. */
export interface Walk { e: Edge; s0: number; s1: number; side: number; x0?: number; x1?: number; twin?: Walk }
export interface Chunk {
  i: number; j: number; x: number; z: number; pack: Pack; near: boolean;
  ground: THREE.Mesh; meshes: THREE.Object3D[]; fine: THREE.Object3D[]; far: THREE.Object3D[]; boxes: Box[]; walks: Walk[];
}
type Answer = { i: number; j: number; level: Level; pack?: Pack; error?: string; resident?: Pack };
const id = (i: number, j: number) => `${i}|${j}`;
/** Squares nearer than this show every detail; the rest show plain walls and roofs. */
const NEAR = 130;
/** Small details drop out of sight before the fog would hide them: they are under a pixel wide by then. */
const REACH: Record<string, number> = { steel: 0.45, paint: 0.4, lamp: 0.6, festoon: 0.8, dark: 0.5, wires: 0.5, dirt: 0.6, track: 0.7 };

/** Keeps the squares of the world around the rider loaded, and only those. */
export class Stream {
  chunks = new Map<string, Chunk>();
  resident: Pack | null = null;
  /** Changes whenever squares come or go, so others know to look again. */
  version = 0;
  failed = '';
  private scene: THREE.Scene;
  private mats: Mats;
  private terrain: Terrain;
  private veg: Vegetation;
  private col: ColliderGrid;
  private L: Layout;
  private water: THREE.Material;
  private wire = new THREE.LineBasicMaterial({ color: 0x1c1d1f, transparent: true, opacity: 0.75 });
  private workers: { w: Worker; busy: number }[] = [];
  private local: Generator | null = null;
  private atlas: AtlasInfo;
  private url = new URL('map/', document.baseURI).href;
  private busy = new Map<string, Level>();
  private inbox: Answer[] = [];
  private tries = new Map<string, number>();
  private queue: { i: number; j: number; level: Level }[] = [];
  private planned = { x: 1e9, z: 1e9, far: 0, v: -1 };
  private onResident: (() => void)[] = [];
  private lasting: { o: THREE.Object3D; x: number; z: number; r: number; k: number }[] = [];

  constructor(p: { scene: THREE.Scene; mats: Mats; terrain: Terrain; veg: Vegetation; col: ColliderGrid; L: Layout; water: THREE.Material; atlas: AtlasInfo }) {
    this.scene = p.scene;
    this.mats = p.mats;
    this.terrain = p.terrain;
    this.veg = p.veg;
    this.col = p.col;
    this.L = p.L;
    this.water = p.water;
    this.atlas = p.atlas;
  }

  /** Called first thing, so the builders can study the road network while the page prepares its textures. */
  static crew(count: number): Worker[] {
    try {
      return Array.from({ length: count }, () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }));
    } catch {
      return [];
    }
  }

  /** Give the builders the sign sheet and wait for the landmarks. */
  async start(crew: Worker[]) {
    const ready = new Promise<void>((r) => this.onResident.push(r));
    const plain: AtlasInfo = { uv: this.atlas.uv, shopSigns: this.atlas.shopSigns, trade: this.atlas.trade };
    if (!crew.length) this.fallback();
    for (const w of crew) this.hire(w, plain);
    await ready;
  }
  private hire(w: Worker, atlas: AtlasInfo) {
    const me = { w, busy: 0 };
    w.onmessage = ({ data }: MessageEvent<Answer>) => {
      if (data.resident || data.i !== undefined) me.busy = Math.max(0, me.busy - 1);
      this.receive(data);
    };
    // Without a worker the page builds the world itself: slower, but it works.
    w.onerror = () => this.fallback();
    me.busy = 1;
    w.postMessage({ atlas, url: this.url });
    this.workers.push(me);
  }
  private fallback() {
    if (this.local) return;
    for (const k of this.workers) k.w.terminate();
    this.workers = [];
    this.busy.clear();
    this.local = new Generator(this.atlas, this.url, this.L);
    this.receive({ i: 0, j: 0, level: 'far', resident: this.local.resident() });
  }
  private receive(a: Answer) {
    if (a.resident) {
      if (this.resident) return;
      this.resident = a.resident;
      for (const b of a.resident.batches) {
        const m = toMesh(b, this.mats, NO_SHADOW);
        this.scene.add(m);
        this.lasting.push({ o: m, x: b.s[0], z: b.s[2], r: b.s[3], k: REACH[b.mat] ?? 1 });
      }
      this.solid(a.resident.boxes);
      this.version++;
      this.onResident.forEach((f) => f());
      return;
    }
    if (a.i === undefined) {
      this.failed = a.error ?? 'worker';
      this.fallback();
      return;
    }
    this.inbox.push(a);
  }

  private solid(a: Float32Array): Box[] {
    const out: Box[] = [];
    for (let i = 0; i < a.length; i += 8) out.push(this.col.add(makeBox(a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5], a[i + 6], TAGS[a[i + 7]])));
    return out;
  }

  /** Metres from a point to the edge of a square (0 inside). */
  static gap(i: number, j: number, x: number, z: number) {
    const dx = Math.max(0, i * CHUNK - x, x - (i + 1) * CHUNK);
    const dz = Math.max(0, j * CHUNK - z, z - (j + 1) * CHUNK);
    return Math.hypot(dx, dz);
  }

  private plan(x: number, z: number, far: number) {
    const p = this.planned;
    if (Math.hypot(p.x - x, p.z - z) < 20 && p.far === far && p.v === this.version) return;
    Object.assign(p, { x, z, far, v: this.version });
    this.queue = [];
    const n = Math.ceil(far / CHUNK) + 1;
    const ci = Math.floor(x / CHUNK);
    const cj = Math.floor(z / CHUNK);
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
      const d = Stream.gap(i, j, x, z);
      if (d > far) continue;
      const k = id(i, j);
      const c = this.chunks.get(k);
      if (this.busy.has(k) || (this.tries.get(k) ?? 0) > 3) continue;
      if (!c) this.queue.push({ i, j, level: d < NEAR + 40 ? 'near' : 'far' });
      else if (!c.near && d < NEAR + 40) this.queue.push({ i, j, level: 'up' });
    }
    const rank = (q: { i: number; j: number; level: Level }) => Stream.gap(q.i, q.j, x, z) + (q.level === 'up' ? 40 : 0);
    this.queue.sort((a, b) => rank(a) - rank(b));
    for (const c of [...this.chunks.values()]) {
      const d = Stream.gap(c.i, c.j, x, z);
      if (d > far + CHUNK * 0.8) this.drop(c);
      else if (c.near && d > NEAR + 220) {
        for (const m of c.fine) this.free(m);
        c.fine = [];
        c.near = false;
      }
    }
    p.v = this.version;
  }

  private feed() {
    if (this.local) {
      if (this.busy.size || this.inbox.length) return;
      const q = this.queue.shift();
      if (!q) return;
      this.busy.set(id(q.i, q.j), q.level);
      setTimeout(() => void this.local!.chunk(q.i, q.j, q.level).then((pack) => this.receive({ ...q, pack }), (e) => this.receive({ ...q, error: String(e) })), 8);
      return;
    }
    for (const k of this.workers) while (k.busy < 2 && this.queue.length) {
      const q = this.queue.shift()!;
      this.busy.set(id(q.i, q.j), q.level);
      k.busy++;
      k.w.postMessage(q);
    }
  }

  /** Call every frame. `budget`: how many squares may be put on stage at once. */
  update(x: number, z: number, far: number, budget = 1) {
    this.plan(x, z, far);
    this.feed();
    for (let n = 0; n < budget && this.inbox.length; n++) this.attach(this.inbox.shift()!);
  }

  private attach(a: Answer) {
    const k = id(a.i, a.j);
    this.busy.delete(k);
    this.planned.v = -1;
    if (!a.pack) {
      this.failed = a.error ?? '';
      console.warn('World square failed', k, a.error);
      this.tries.set(k, (this.tries.get(k) ?? 0) + 1);
      return;
    }
    const p = a.pack;
    const old = this.chunks.get(k);
    if (a.level === 'up') {
      if (!old || old.near) return;
      old.fine = this.meshes(p).fine;
      old.near = true;
      return;
    }
    if (old) return;
    const { all, fine, far } = this.meshes(p);
    const x = (a.i + 0.5) * CHUNK;
    const z = (a.j + 0.5) * CHUNK;
    if (p.wires?.length) {
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p.wires, 3)), this.wire);
      l.name = 'wires';
      l.matrixAutoUpdate = false;
      this.scene.add(l);
      all.push(l);
    }
    if (p.water?.length) all.push(this.pool(p.water));
    this.veg.add(k, x, z, p.trees!);
    const walks: Walk[] = [];
    const w = p.walks!;
    for (let i = 0; i < w.length; i += 6) walks.push({ e: this.L.edges[w[i]], side: w[i + 1], s0: w[i + 2], s1: w[i + 3], x0: w[i + 4] < 0 ? undefined : w[i + 4], x1: w[i + 5] < 0 ? undefined : w[i + 5] });
    for (const v of walks) if (v.x0 !== undefined || v.x1 !== undefined) v.twin = walks.find((q) => q.e === v.e && q.side !== v.side && ((v.x0 !== undefined && q.x0 !== undefined) || (v.x1 !== undefined && q.x1 !== undefined)));
    for (const v of walks) {
      if (v.twin?.x0 === undefined) v.x0 = undefined;
      if (v.twin?.x1 === undefined) v.x1 = undefined;
    }
    this.chunks.set(k, { i: a.i, j: a.j, x, z, pack: { ...p, batches: [], boxes: NONE, ground: undefined, trees: undefined, wires: undefined, water: undefined }, near: a.level === 'near', ground: this.terrain.add(a.i, a.j, p.ground!), meshes: all, fine, far, boxes: this.solid(p.boxes), walks });
    this.version++;
  }

  private meshes(p: Pack) {
    const all: THREE.Object3D[] = [];
    const fine: THREE.Object3D[] = [];
    const far: THREE.Object3D[] = [];
    for (const b of p.batches) {
      if (b.lvl !== 'N' && b.lvl !== 'F' && !p.ground) continue;
      const m = toMesh(b, this.mats, NO_SHADOW);
      m.visible = false;
      this.scene.add(m);
      (b.lvl === 'N' ? fine : b.lvl === 'F' ? far : all).push(m);
    }
    return { all, fine, far };
  }

  private pool(cells: number[]) {
    const g: number[] = [];
    const uv: number[] = [];
    const S = 50;
    for (let i = 0; i < cells.length; i += 2) for (const [u, v] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
      const x = cells[i] + u * S;
      const z = cells[i + 1] + v * S;
      g.push(x, -2, z);
      uv.push((x % 900) / 9, (z % 900) / 9);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(g, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const m = new THREE.Mesh(geo, this.water);
    m.name = 'water';
    m.matrixAutoUpdate = false;
    this.scene.add(m);
    return m;
  }

  private free(m: THREE.Object3D) {
    this.scene.remove(m);
    (m as THREE.Mesh).geometry.dispose();
  }
  private drop(c: Chunk) {
    for (const m of [...c.meshes, ...c.fine, ...c.far]) this.free(m);
    for (const b of c.boxes) this.col.remove(b);
    this.terrain.remove(c.i, c.j, c.ground);
    this.veg.remove(id(c.i, c.j));
    this.chunks.delete(id(c.i, c.j));
    this.version++;
  }

  /** Is everything within r metres standing, with full detail where it would be seen? */
  ready(x: number, z: number, r: number) {
    for (let i = Math.floor((x - r) / CHUNK); i <= Math.floor((x + r) / CHUNK); i++) for (let j = Math.floor((z - r) / CHUNK); j <= Math.floor((z + r) / CHUNK); j++) {
      const d = Stream.gap(i, j, x, z);
      if (d > r || (this.tries.get(id(i, j)) ?? 0) > 3) continue;
      const c = this.chunks.get(id(i, j));
      if (!c || (!c.near && d < Math.min(r, NEAR))) return false;
    }
    return true;
  }
  /** Share of the squares within r metres that are standing. */
  progress(x: number, z: number, r: number) {
    let n = 0;
    let k = 0;
    for (let i = Math.floor((x - r) / CHUNK); i <= Math.floor((x + r) / CHUNK); i++) for (let j = Math.floor((z - r) / CHUNK); j <= Math.floor((z + r) / CHUNK); j++) {
      if (Stream.gap(i, j, x, z) > r) continue;
      n++;
      if (this.chunks.has(id(i, j))) k++;
    }
    return n ? k / n : 1;
  }

  /** Swap detail levels and hide what the fog or distance has swallowed. */
  show(x: number, z: number, far: number) {
    for (const c of this.chunks.values()) {
      const d = Stream.gap(c.i, c.j, x, z);
      const seen = d < far;
      const close = c.near && d < NEAR;
      c.ground.visible = seen;
      this.terrain.detail(c.ground, d < 190);
      for (const m of c.meshes) m.visible = d < far * (REACH[m.name] ?? 1);
      for (const m of c.fine) m.visible = close;
      for (const m of c.far) m.visible = seen && !close;
    }
    for (const l of this.lasting) {
      const lim = far * l.k + l.r;
      l.o.visible = (l.x - x) ** 2 + (l.z - z) ** 2 < lim * lim;
    }
  }

  /** The squares whose edge is within r metres. */
  around(x: number, z: number, r: number) {
    return [...this.chunks.values()].filter((c) => Stream.gap(c.i, c.j, x, z) < r);
  }
}
const NONE = new Float32Array(0);
