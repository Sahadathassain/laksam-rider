import * as THREE from 'three';
import { clamp, lerp, noise2, smoothstep } from '../core/math.ts';
import { CHUNK, SETTLEMENTS, WATER_LEVEL, type Zone } from './mapData.ts';
import { MODEL_PONDS } from './derived.ts';
import { OSM_PONDS } from './osmData.ts';
import { PLOT_GLSL } from './shaders.ts';
import { newSample } from '../core/Path.ts';
import type { Layout } from './Layout.ts';
import type { Textures } from './textures.ts';
import { OSM_AREAS } from './osmData.ts';

// The last one is the college playground, OpenStreetMap way 432344873.
const GROUNDS = [OSM_AREAS.nawab, OSM_AREAS.hospital, OSM_AREAS.stadium, [-776, 1425, 74, 74, 0]];

/** Real ponds carry their mapped outline; small homestead ponds are modelled ellipses. */
export interface Pond { x: number; z: number; r: number; sq: number; a: number; name?: string; poly?: number[][] }
/** Metres outside the water's edge (negative inside). */
export function pondDist(p: Pond, x: number, z: number) {
  if (!p.poly) {
    const c = Math.cos(p.a);
    const s = Math.sin(p.a);
    return Math.hypot((x - p.x) * c + (z - p.z) * s, (-(x - p.x) * s + (z - p.z) * c) / p.sq) - p.r;
  }
  let d = Infinity;
  let inside = false;
  const q = p.poly;
  for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
    const [ax, az] = q[j];
    const [bx, bz] = q[i];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z));
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside ? -d : d;
}
/** A building's outline, as the ground sees it: homes stand on raised earth. */
export interface Plot { x: number; z: number; w: number; d: number; rot: number; c: number; s: number }
export const plotDist = (p: Plot, x: number, z: number) => {
  const dx = x - p.x;
  const dz = z - p.z;
  const u = Math.max(0, Math.abs(dx * p.c - dz * p.s) - p.w / 2);
  const v = Math.max(0, Math.abs(dx * p.s + dz * p.c) - p.d / 2);
  return Math.hypot(u, v);
};

/** Things filed by map square, so a query only looks at its neighbourhood. */
export class Buckets<T> {
  cell: number;
  private m = new Map<number, T[]>();
  constructor(cell: number) {
    this.cell = cell;
  }
  private key(i: number, j: number) {
    return (i + 4096) * 8192 + j + 4096;
  }
  add(o: T, x: number, z: number, r: number) {
    for (let i = Math.floor((x - r) / this.cell); i <= Math.floor((x + r) / this.cell); i++) {
      for (let j = Math.floor((z - r) / this.cell); j <= Math.floor((z + r) / this.cell); j++) {
        const k = this.key(i, j);
        const l = this.m.get(k);
        if (l) l.push(o);
        else this.m.set(k, [o]);
      }
    }
  }
  at(x: number, z: number): readonly T[] {
    return this.m.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell))) ?? NONE;
  }
}
const NONE: never[] = [];

export const CELL = 5;
export const CN = CHUNK / CELL + 1;
const FIELD_Y = -1.05;
const lattice = (i: number, j: number) => (i + 8192) * 16384 + j + 8192;

/** All standing water: mapped outlines, plus the small modelled ponds beside villages where none were mapped. */
export function allPonds(): Pond[] {
  const out: Pond[] = OSM_PONDS.map((p) => {
    const x = p.pts.reduce((s, q) => s + q[0], 0) / p.pts.length;
    const z = p.pts.reduce((s, q) => s + q[1], 0) / p.pts.length;
    return { x, z, r: Math.max(...p.pts.map((q) => Math.hypot(q[0] - x, q[1] - z))), sq: 1, a: 0, name: p.name, poly: p.pts };
  });
  for (const [x, z, r, sq, a] of MODEL_PONDS) out.push({ x, z, r, sq, a });
  return out;
}

/**
 * The lie of the land as a pure function of position: fields, embankments under roads and railways, raised homesteads,
 * ponds and rivers. Runs in the page and in the world-building worker.
 */
export class TerrainModel {
  layout: Layout;
  ponds = allPonds();
  pondsAt = new Buckets<Pond>(50);
  plots = new Buckets<Plot>(25);
  private zones = new Buckets<Zone>(50);
  private cache = new Map<number, number[]>();
  constructor(layout: Layout) {
    this.layout = layout;
    for (const p of this.ponds) this.pondsAt.add(p, p.x, p.z, p.r + 12);
    for (const s of SETTLEMENTS) if (s.kind !== 'village') this.zones.add(s, s.x, s.z, s.r + 50);
  }

  /** Height, field, dirt and grass at a point of the 5 m lattice. */
  vertex(i: number, j: number): number[] {
    const k = lattice(i, j);
    let v = this.cache.get(k);
    if (!v) {
      if (this.cache.size > 90000) this.cache.clear();
      this.cache.set(k, (v = this.sample(i * CELL, j * CELL)));
    }
    return v;
  }
  forget() {
    this.cache.clear();
  }

  private sample(x: number, z: number): number[] {
    const L = this.layout;
    let y = FIELD_Y + (noise2(x * 0.02, z * 0.02) - 0.5) * 0.25;
    let field = 1;
    let dirt = 0;
    for (const o of this.zones.at(x, z)) {
      const d = Math.hypot(o.x - x, o.z - z);
      const w = noise2(x * 0.03, z * 0.03) * 34 - 17;
      const t = 1 - smoothstep(o.r - 20, o.r + 16, d + w);
      y = lerp(y, -0.14, t);
      field = Math.min(field, 1 - smoothstep(0, 0.35, t));
      dirt = Math.max(dirt, t * (o.kind === 'town' ? 0.42 : 0.36) * (0.45 + noise2(x * 0.09, z * 0.09)));
    }
    let home = 99;
    for (const p of this.plots.at(x, z)) home = Math.min(home, plotDist(p, x, z));
    if (home < 16) {
      const w = noise2(x * 0.07, z * 0.07) * 4;
      const t = 1 - smoothstep(4.5 + w, 12 + w, home);
      y = lerp(y, -0.12, t);
      field = Math.min(field, 1 - smoothstep(0, 0.3, t));
      dirt = Math.max(dirt, (1 - smoothstep(1.5, 5, home)) * (0.55 + 0.5 * noise2(x * 0.11, z * 0.11)));
    }
    // The mapped grounds of the Nawab's house, hospital and stadium are lawns, not paddy.
    for (const [ax, az, aw, ad, ar] of GROUNDS) {
      const dx = x - ax;
      const dz = z - az;
      if (Math.abs(dx) + Math.abs(dz) > aw + ad) continue;
      const out = Math.max(Math.abs(dx * Math.cos(ar) - dz * Math.sin(ar)) - aw / 2, Math.abs(dx * Math.sin(ar) + dz * Math.cos(ar)) - ad / 2);
      const t = 1 - smoothstep(0, 8, out);
      y = lerp(y, -0.14, t);
      field *= 1 - smoothstep(0, 0.3, t);
    }
    const r = L.roadIndex.nearest(x, z, 26);
    let grass = 1;
    if (r) {
      const e = r.ref;
      if (!L.onBridge(e, r.s, -1, false)) {
        const ry = r.path.at(r.s, tmp).y;
        const t = 1 - smoothstep(e.hw + 3.4, e.hw + 10 + ry * 3, r.d);
        y = lerp(y, ry - 0.16, t);
        field *= smoothstep(e.hw + 5, e.hw + 11, r.d);
        dirt = Math.max(dirt, 0.72 * (1 - smoothstep(e.hw + 0.2, e.hw + 3.2, r.d)));
        grass = smoothstep(e.hw + 0.9, e.hw + 2.4, r.d);
      }
    }
    const rl = L.railIndex.nearest(x, z, 16);
    if (rl) {
      const t = 1 - smoothstep(4.6, 12, rl.d);
      y = lerp(y, -0.2, t);
      field *= smoothstep(6, 13, rl.d);
      grass = Math.min(grass, smoothstep(2.6, 5, rl.d));
    }
    for (const o of this.pondsAt.at(x, z)) {
      const d = pondDist(o, x, z);
      // Banks give way to a road or track that runs along the water.
      const dry = Math.min(r ? smoothstep(r.ref.hw + 1.5, r.ref.hw + 6, r.d) : 1, rl ? smoothstep(3.5, 7, rl.d) : 1, smoothstep(0.5, 3, home));
      y = lerp(y, -3.9, (1 - smoothstep(-7, 1.5, d)) * dry);
      field *= smoothstep(0, 5, d);
    }
    const w = L.waterIndex.nearest(x, z, 42);
    if (w) {
      const hw = w.ref.hw;
      const t = 1 - smoothstep(Math.max(0, hw - 5), hw + w.ref.bank * 0.72, w.d);
      y = lerp(y, hw > 4 ? -4.6 : -3.4, t);
      field *= smoothstep(hw + w.ref.bank * 0.7, hw + w.ref.bank + 7, w.d);
    }
    if (y < WATER_LEVEL + 0.35) grass = 0;
    return [y, field, clamp(dirt, 0, 1), grass * (1 - clamp(dirt * 1.3, 0, 1))];
  }

  /** Height of the rendered triangle under (x, z). */
  height(x: number, z: number) {
    const fx = x / CELL;
    const fz = z / CELL;
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    return tri(fx - i, fz - j, this.vertex(i, j)[0], this.vertex(i + 1, j)[0], this.vertex(i, j + 1)[0], this.vertex(i + 1, j + 1)[0]);
  }
  field(x: number, z: number) {
    return this.vertex(Math.round(x / CELL), Math.round(z / CELL))[1];
  }

  /** The ground of one chunk: heights with a one-cell margin for normals, and the surface masks. */
  chunk(ci: number, cj: number): Ground {
    const N = CN + 2;
    const h = new Float32Array(N * N);
    const mask = new Float32Array(CN * CN * 3);
    const i0 = (ci * CHUNK) / CELL;
    const j0 = (cj * CHUNK) / CELL;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const v = this.vertex(i0 + i - 1, j0 + j - 1);
      h[j * N + i] = v[0];
      if (i && j && i <= CN && j <= CN) mask.set([v[1], v[2], v[3]], ((j - 1) * CN + i - 1) * 3);
    }
    return { h, mask };
  }
}
export interface Ground { h: Float32Array<ArrayBuffer>; mask: Float32Array<ArrayBuffer> }
const tri = (u: number, v: number, a: number, b: number, c: number, d: number) => (u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v));

const ckey = (i: number, j: number) => (i + 512) * 1024 + j + 512;
function gridIndex(step: number) {
  const out: number[] = [];
  for (let j = 0; j < CN - 1; j += step) for (let i = 0; i < CN - 1; i += step) {
    const a = j * CN + i;
    const n = CN * step;
    out.push(a, a + n, a + step, a + step, a + n, a + n + step);
  }
  return new THREE.BufferAttribute(new Uint16Array(out), 1);
}

/** The ground around the rider: chunks arrive from the world stream; anywhere else falls back to the pure function. */
export class Terrain {
  model: TerrainModel;
  group = new THREE.Group();
  private grounds = new Map<number, Ground>();
  private mat!: THREE.MeshLambertMaterial;
  private fine = gridIndex(1);
  private coarse = gridIndex(2);
  constructor(model: TerrainModel) {
    this.model = model;
    this.group.name = 'terrain';
  }

  private at(x: number, z: number) {
    return this.grounds.get(ckey(Math.floor(x / CHUNK), Math.floor(z / CHUNK)));
  }
  height(x: number, z: number) {
    const g = this.at(x, z);
    if (!g) return this.model.height(x, z);
    const N = CN + 2;
    const fx = (x - Math.floor(x / CHUNK) * CHUNK) / CELL;
    const fz = (z - Math.floor(z / CHUNK) * CHUNK) / CELL;
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const k = (j + 1) * N + i + 1;
    return tri(fx - i, fz - j, g.h[k], g.h[k + 1], g.h[k + N], g.h[k + N + 1]);
  }
  private masks(x: number, z: number, c: number) {
    const g = this.at(x, z);
    if (!g) return this.model.vertex(Math.round(x / CELL), Math.round(z / CELL))[c + 1];
    const i = Math.min(CN - 1, Math.round((x - Math.floor(x / CHUNK) * CHUNK) / CELL));
    const j = Math.min(CN - 1, Math.round((z - Math.floor(z / CHUNK) * CHUNK) / CELL));
    return g.mask[(j * CN + i) * 3 + c];
  }
  field(x: number, z: number) {
    return this.masks(x, z, 0);
  }

  // A window of the ground around the camera, as RGBA half floats (height, field, dirt, grass), for the grass shader.
  static WIN = 48;
  uOrigin = { value: new THREE.Vector2(1e9, 1e9) };
  data = new THREE.DataTexture(new Uint16Array(Terrain.WIN * Terrain.WIN * 4), Terrain.WIN, Terrain.WIN, THREE.RGBAFormat, THREE.HalfFloatType);
  stale = true;
  window(x: number, z: number) {
    const W = Terrain.WIN;
    const half = (W * CELL) / 2;
    const o = this.uOrigin.value;
    if (!this.stale && Math.max(Math.abs(o.x + half - x), Math.abs(o.y + half - z)) < half - 62) return;
    this.stale = false;
    o.set(Math.round((x - half) / CELL) * CELL, Math.round((z - half) / CELL) * CELL);
    const d = this.data.image.data as unknown as Uint16Array;
    const f = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const px = o.x + i * CELL;
      const pz = o.y + j * CELL;
      const k = (j * W + i) * 4;
      d[k] = f(this.height(px, pz));
      for (let c = 0; c < 3; c++) d[k + 1 + c] = f(this.masks(px, pz, c));
    }
    this.data.needsUpdate = true;
  }

  add(ci: number, cj: number, g: Ground): THREE.Mesh {
    this.grounds.set(ckey(ci, cj), g);
    this.stale = true;
    const n = CN;
    const N = CN + 2;
    const pos = new Float32Array(n * n * 3);
    const nor = new Int8Array(n * n * 4);
    let lo = 1e9;
    let hi = -1e9;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const q = (j + 1) * N + i + 1;
      const y = g.h[q];
      pos[k * 3] = ci * CHUNK + i * CELL;
      pos[k * 3 + 1] = y;
      pos[k * 3 + 2] = cj * CHUNK + j * CELL;
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
      const nx = g.h[q - 1] - g.h[q + 1];
      const nz = g.h[q - N] - g.h[q + N];
      const l = 127 / Math.hypot(nx, CELL * 2, nz);
      nor[k * 4] = nx * l;
      nor[k * 4 + 1] = CELL * 2 * l;
      nor[k * 4 + 2] = nz * l;
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    b.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    b.setAttribute('aMask', new THREE.BufferAttribute(g.mask, 3));
    b.setAttribute('uv', this.uv);
    b.setIndex(this.fine);
    b.boundingSphere = new THREE.Sphere(new THREE.Vector3((ci + 0.5) * CHUNK, (lo + hi) / 2, (cj + 0.5) * CHUNK), Math.hypot(CHUNK * 0.71, (hi - lo) / 2));
    const m = new THREE.Mesh(b, this.mat);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.name = 'ground';
    this.group.add(m);
    return m;
  }
  /** Every other vertex is plenty from a distance. */
  detail(m: THREE.Mesh, near: boolean) {
    const i = near ? this.fine : this.coarse;
    if (m.geometry.index !== i) m.geometry.setIndex(i);
  }
  remove(ci: number, cj: number, m: THREE.Mesh) {
    this.grounds.delete(ckey(ci, cj));
    this.group.remove(m);
    // Shared buffers must outlive the chunk.
    m.geometry.setIndex(null);
    m.geometry.deleteAttribute('uv');
    m.geometry.dispose();
  }
  private uv = new THREE.BufferAttribute(new Uint8Array(CN * CN * 2), 2);

  build(scene: THREE.Scene, tex: Textures) {
    const mat = new THREE.MeshLambertMaterial({ map: tex.ground });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTurf = { value: tex.turf };
      sh.uniforms.uSoil = { value: tex.soil };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aMask; varying vec3 vMask; varying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask = aMask; vW = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vMask; varying vec3 vW; uniform sampler2D uTurf; uniform sampler2D uSoil;\n${PLOT_GLSL}`)
        .replace('#include <map_fragment>', `
          float g1 = texture2D(map, vW.xz * 0.13).r;
          float g2 = texture2D(map, vW.zx * 0.021).r;
          float g3 = texture2D(map, vW.xz * 0.0043).r;
          float det = g1 * 0.55 + g2 * 0.45;
          float dist = length(vW - cameraPosition);
          float far01 = smoothstep(25.0, 110.0, dist);
          // Two turns of the same sheet hide its repeat; from afar only its average is left.
          vec3 turf = mix(texture2D(uTurf, vW.xz * 0.31).rgb, texture2D(uTurf, vec2(vW.z, -vW.x) * 0.097).rgb, 0.4);
          turf = mix(turf, vec3(0.105, 0.140, 0.034), far01 * 0.7);
          vec3 grass = turf * mix(vec3(0.72, 0.80, 0.66), vec3(1.32, 1.24, 1.05), g2);
          grass = mix(grass, grass * vec3(1.45, 1.12, 0.92), smoothstep(0.45, 0.75, g3) * 0.6);
          vec3 soilT = mix(texture2D(uSoil, vW.xz * 0.31).rgb, texture2D(uSoil, vec2(vW.z, -vW.x) * 0.083).rgb, 0.35);
          vec3 dirtC = mix(soilT, vec3(0.265, 0.205, 0.130), far01 * 0.7) * (0.78 + 0.34 * g2);
          vec4 plot = plotInfo(vW.xz);
          vec3 crop = plotColor(plot);
          float rows = sin(plot.z * 14.0) * 0.5 + 0.5;
          // Between the rows of near rice you see wet mud.
          float rice = step(plot.x, 0.70) + step(0.80, plot.x) * step(plot.x, 0.90);
          crop = mix(crop, mix(vec3(0.085, 0.072, 0.048), crop, 0.45 + 0.55 * rows), rice * (1.0 - smoothstep(8.0, 45.0, dist)));
          crop = mix(crop, soilT * crop * 3.2, (1.0 - rice) * 0.6 * (1.0 - far01));
          crop *= 0.70 + 0.60 * det;
          crop = mix(crop, mix(grass, dirtC, 0.35 + 0.3 * g1), plot.y);
          vec3 c = mix(grass, crop, smoothstep(0.35, 0.62, vMask.x));
          // Trodden earth shows through first where the turf is thinnest.
          float bare = smoothstep(0.30, 0.62, vMask.y + (g1 - 0.5) * 0.75 + (g2 - 0.5) * 0.55);
          c = mix(c, dirtC, bare);
          c = mix(c, vec3(0.120, 0.098, 0.066) * (0.7 + 0.6 * g1), smoothstep(-1.45, -2.0, vW.y));
          diffuseColor.rgb *= c;`);
    };
    this.mat = mat;
    this.data.minFilter = this.data.magFilter = THREE.LinearFilter;
    // Distant plain so the world never ends at a visible edge.
    const far = new THREE.Mesh(
      new THREE.RingGeometry(1, 12, 40, 1).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0x62704a }),
    );
    far.name = 'far'; // unit ring, kept just past the fog around the camera
    this.group.add(far);
    scene.add(this.group);
  }
}
const tmp = newSample();
