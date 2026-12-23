import * as THREE from 'three';
import { clamp, lerp, makeRng, noise2, smoothstep } from '../core/math.ts';
import { HX, HZ, SETTLEMENTS, WATER_LEVEL } from './mapData.ts';
import { OSM_PONDS } from './osmData.ts';
import { PLOT_GLSL } from './shaders.ts';
import { newSample } from '../core/Path.ts';
import type { Layout } from './Layout.ts';
import type { Textures } from './textures.ts';

export interface Pad { x: number; z: number; r: number; road: NonNullable<ReturnType<Layout['road']>> }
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
export interface Sites { pads: Pad[]; ponds: Pond[] }

const EX = HX + 100;
const EZ = HZ + 100;
const CELL = 5;
const NX = (EX * 2) / CELL + 1;
const NZ = (EZ * 2) / CELL + 1;
const FIELD_Y = -1.05;

/** Rural homesteads ("bari") and ponds, placed before the terrain is shaped. */
export function placeSites(layout: Layout): Sites {
  const rng = makeRng(71);
  const pads: Pad[] = [];
  const ponds: Pond[] = [];
  const clear = (x: number, z: number, r: number) =>
    !layout.road(x, z, r + 9) && !layout.waterIndex.nearest(x, z, r + 30) && !layout.railIndex.nearest(x, z, r + 14);
  const apart = (x: number, z: number, r: number) =>
    [...pads, ...ponds].every((p) => Math.hypot(p.x - x, p.z - z) > p.r + r + 3);
  const tryPond = (x: number, z: number, r: number) => {
    if (!clear(x, z, r) || !apart(x, z, r)) return false;
    ponds.push({ x, z, r, sq: rng.range(0.65, 0.95), a: rng.range(0, 3.1) });
    return true;
  };
  for (const p of OSM_PONDS) {
    const x = p.pts.reduce((s, q) => s + q[0], 0) / p.pts.length;
    const z = p.pts.reduce((s, q) => s + q[1], 0) / p.pts.length;
    ponds.push({ x, z, r: Math.max(...p.pts.map((q) => Math.hypot(q[0] - x, q[1] - z))), sq: 1, a: 0, name: p.name, poly: p.pts });
  }
  for (const s of SETTLEMENTS) {
    if (s.kind !== 'village') continue;
    for (let i = 0, got = 0; i < 60 && got < 2; i++) {
      const a = rng.range(0, 6.28);
      const d = rng.range(0.35, 1.1) * s.r;
      if (tryPond(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d, rng.range(12, 19))) got++;
    }
  }
  for (let i = 0; i < 5000 && pads.length < 150; i++) {
    const x = rng.range(-HX + 40, HX - 40);
    const z = rng.range(-HZ + 40, HZ - 40);
    if (SETTLEMENTS.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 25)) continue;
    const r = rng.range(20, 30);
    const near = layout.road(x, z, 110);
    if (!near || near.d < r + 12) continue;
    if (!clear(x, z, r) || !apart(x, z, r + 8)) continue;
    pads.push({ x, z, r, road: near });
    for (let k = 0; k < 8; k++) {
      const a = rng.range(0, 6.28);
      if (tryPond(x + Math.sin(a) * (r + 18), z + Math.cos(a) * (r + 18), rng.range(10, 15))) break;
    }
  }
  return { pads, ponds };
}

export class Terrain {
  layout: Layout;
  sites: Sites;
  h: Float32Array;
  mask: Float32Array;
  texInfo = { ex: EX, ez: EZ, cell: CELL, nx: NX, nz: NZ };
  group = new THREE.Group();
  constructor(layout: Layout, sites: Sites) {
    this.layout = layout;
    this.sites = sites;
    this.h = new Float32Array(NX * NZ);
    this.mask = new Float32Array(NX * NZ * 3); // field, dirt, grassable
    this.fill();
  }

  /** Coarse bucket so each vertex only tests nearby pads and ponds. */
  bucket() {
    const m = new Map<number, { o: any; kind: string }[]>();
    const add = (o: { x: number; z: number }, kind: string, R: number) => {
      for (let x = Math.floor((o.x - R) / 50); x <= Math.floor((o.x + R) / 50); x++) {
        for (let z = Math.floor((o.z - R) / 50); z <= Math.floor((o.z + R) / 50); z++) {
          const k = x * 4096 + z;
          if (!m.has(k)) m.set(k, []);
          m.get(k)!.push({ o, kind });
        }
      }
    };
    this.sites.pads.forEach((p) => add(p, 'pad', p.r + 14));
    this.sites.ponds.forEach((p) => add(p, 'pond', p.r + 12));
    SETTLEMENTS.forEach((p) => add(p, 'zone', p.r + 50));
    return m;
  }

  fill() {
    const L = this.layout;
    const buckets = this.bucket();
    const near: { o: any; kind: string }[] = [];
    for (let j = 0; j < NZ; j++) {
      for (let i = 0; i < NX; i++) {
        const x = -EX + i * CELL;
        const z = -EZ + j * CELL;
        const k = j * NX + i;
        let y = FIELD_Y + (noise2(x * 0.02, z * 0.02) - 0.5) * 0.25;
        let field = 1;
        let dirt = 0;
        near.length = 0;
        const b = buckets.get(Math.floor(x / 50) * 4096 + Math.floor(z / 50));
        if (b) near.push(...b);
        for (const { o, kind } of near) {
          const d = Math.hypot(o.x - x, o.z - z);
          if (kind === 'zone') {
            const w = noise2(x * 0.03, z * 0.03) * 34 - 17;
            const t = 1 - smoothstep(o.r - 20, o.r + 16, d + w);
            y = lerp(y, -0.14, t);
            field = Math.min(field, 1 - smoothstep(0, 0.35, t));
            dirt = Math.max(dirt, t * (o.kind === 'town' ? 0.6 : 0.35) * (0.45 + noise2(x * 0.09, z * 0.09)));
          } else if (kind === 'pad') {
            const t = 1 - smoothstep(o.r - 4, o.r + 7, d);
            y = lerp(y, -0.1, t);
            field = Math.min(field, 1 - smoothstep(0, 0.3, t));
            dirt = Math.max(dirt, (1 - smoothstep(o.r * 0.25, o.r * 0.75, d)) * 0.95);
          }
        }
        const r = L.roadIndex.nearest(x, z, 26);
        let grass = 1;
        if (r) {
          const e = r.ref;
          if (!L.onBridge(e, r.s, -1)) {
            const ry = r.path.at(r.s, tmp).y;
            const t = 1 - smoothstep(e.hw + 3.4, e.hw + 10 + ry * 3, r.d);
            y = lerp(y, ry - 0.16, t);
            field *= smoothstep(e.hw + 5, e.hw + 11, r.d);
            dirt = Math.max(dirt, 0.85 * (1 - smoothstep(e.hw + 0.5, e.hw + 5.5, r.d)));
            grass = smoothstep(e.hw + 1.8, e.hw + 5, r.d);
          }
        }
        const rl = L.railIndex.nearest(x, z, 16);
        if (rl) {
          const t = 1 - smoothstep(4.6, 12, rl.d);
          y = lerp(y, -0.2, t);
          field *= smoothstep(6, 13, rl.d);
          grass = Math.min(grass, smoothstep(2.6, 5, rl.d));
        }
        for (const { o, kind } of near) {
          if (kind !== 'pond') continue;
          const d = pondDist(o, x, z);
          // Banks give way to a road or track that runs along the water.
          const dry = Math.min(r ? smoothstep(r.ref.hw + 1.5, r.ref.hw + 6, r.d) : 1, rl ? smoothstep(3.5, 7, rl.d) : 1);
          y = lerp(y, -3.9, (1 - smoothstep(-7, 1.5, d)) * dry);
          field *= smoothstep(0, 5, d);
        }
        const w = L.waterIndex.nearest(x, z, 42);
        if (w) {
          const hw = w.ref.hw;
          const t = 1 - smoothstep(hw - 5, hw + w.ref.bank * 0.72, w.d);
          y = lerp(y, -4.6, t);
          field *= smoothstep(hw + w.ref.bank * 0.7, hw + w.ref.bank + 7, w.d);
        }
        if (y < WATER_LEVEL + 0.35) grass = 0;
        this.h[k] = y;
        this.mask[k * 3] = field;
        this.mask[k * 3 + 1] = clamp(dirt, 0, 1);
        this.mask[k * 3 + 2] = grass * (1 - clamp(dirt * 1.3, 0, 1));
      }
    }
  }

  /** Height of the rendered triangle under (x, z). */
  height(x: number, z: number) {
    const fx = clamp((x + EX) / CELL, 0, NX - 1.001);
    const fz = clamp((z + EZ) / CELL, 0, NZ - 1.001);
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const u = fx - i;
    const v = fz - j;
    const a = this.h[j * NX + i];
    const b = this.h[j * NX + i + 1];
    const c = this.h[(j + 1) * NX + i];
    const d = this.h[(j + 1) * NX + i + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  field(x: number, z: number) {
    const i = clamp(Math.round((x + EX) / CELL), 0, NX - 1);
    const j = clamp(Math.round((z + EZ) / CELL), 0, NZ - 1);
    return this.mask[(j * NX + i) * 3];
  }

  /** RGBA half-float texture (height, field, dirt, grass) read by the grass shader. */
  dataTexture() {
    const d = new Uint16Array(NX * NZ * 4);
    const f = THREE.DataUtils.toHalfFloat;
    for (let k = 0; k < NX * NZ; k++) {
      d[k * 4] = f(this.h[k]);
      d[k * 4 + 1] = f(this.mask[k * 3]);
      d[k * 4 + 2] = f(this.mask[k * 3 + 1]);
      d[k * 4 + 3] = f(this.mask[k * 3 + 2]);
    }
    const t = new THREE.DataTexture(d, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  build(scene: THREE.Scene, tex: Textures) {
    const mat = new THREE.MeshLambertMaterial({ map: tex.ground });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aMask; varying vec3 vMask; varying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask = aMask; vW = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vMask; varying vec3 vW;\n${PLOT_GLSL}`)
        .replace('#include <map_fragment>', `
          float g1 = texture2D(map, vW.xz * 0.13).r;
          float g2 = texture2D(map, vW.zx * 0.021).r;
          float g3 = texture2D(map, vW.xz * 0.0043).r;
          float det = g1 * 0.55 + g2 * 0.45;
          vec3 grass = mix(vec3(0.085,0.150,0.030), vec3(0.200,0.270,0.060), det);
          grass = mix(grass, vec3(0.240,0.250,0.085), smoothstep(0.45,0.75,g3) * 0.5);
          vec3 dirtC = mix(vec3(0.235,0.170,0.105), vec3(0.420,0.330,0.220), det);
          float dist = length(vW - cameraPosition);
          vec4 plot = plotInfo(vW.xz);
          vec3 crop = plotColor(plot);
          float rows = sin(plot.z * 14.0) * 0.5 + 0.5;
          crop *= mix(0.80 + 0.35 * rows, 0.98, smoothstep(12.0, 60.0, dist)) * (0.72 + 0.56 * det);
          crop = mix(crop, mix(grass, dirtC, 0.28), plot.y);
          vec3 c = mix(grass, crop, smoothstep(0.35, 0.62, vMask.x));
          c = mix(c, dirtC, smoothstep(0.25, 0.75, vMask.y + (det - 0.5) * 0.7));
          c = mix(c, vec3(0.115,0.092,0.062), smoothstep(-1.45, -2.0, vW.y));
          diffuseColor.rgb *= c;`);
    };
    const CH = 40; // cells per chunk
    this.group.name = 'terrain';
    const nrm = new THREE.Vector3();
    const H = (i: number, j: number) => this.h[clamp(j, 0, NZ - 1) * NX + clamp(i, 0, NX - 1)];
    for (let cj = 0; cj < NZ - 1; cj += CH) {
      for (let ci = 0; ci < NX - 1; ci += CH) {
        const n = CH + 1;
        const pos = new Float32Array(n * n * 3);
        const nor = new Float32Array(n * n * 3);
        const mask = new Float32Array(n * n * 3);
        const idx: number[] = [];
        for (let j = 0; j < n; j++) {
          for (let i = 0; i < n; i++) {
            const k = (j * n + i) * 3;
            const gi = ci + i;
            const gj = cj + j;
            pos[k] = -EX + gi * CELL;
            pos[k + 1] = H(gi, gj);
            pos[k + 2] = -EZ + gj * CELL;
            nrm.set(H(gi - 1, gj) - H(gi + 1, gj), CELL * 2, H(gi, gj - 1) - H(gi, gj + 1)).normalize();
            nrm.toArray(nor, k);
            const m = (gj * NX + gi) * 3;
            for (let c = 0; c < 3; c++) mask[k + c] = this.mask[m + c];
            if (i < CH && j < CH) {
              const a = j * n + i;
              idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
            }
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        g.setAttribute('aMask', new THREE.BufferAttribute(mask, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * n * 2), 2));
        g.setIndex(idx);
        const m = new THREE.Mesh(g, mat);
        m.receiveShadow = true;
        m.matrixAutoUpdate = false;
        this.group.add(m);
      }
    }
    // Distant plain so the world never ends at a visible edge.
    const far = new THREE.Mesh(
      new THREE.RingGeometry(1, 12, 40, 1).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0x5f7a34 }),
    );
    far.name = 'far'; // unit ring, kept just past the fog around the camera
    this.group.add(far);
    scene.add(this.group);
  }
}
const tmp = newSample();
