import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeBox, type ColliderGrid } from '../core/Collision.ts';
import { makeRng } from '../core/math.ts';
import { newSample } from '../core/Path.ts';
import type { Layout } from './Layout.ts';
import { HX, HZ, SETTLEMENTS, WATER_LEVEL, zoneAt } from './mapData.ts';
import { PLOT_GLSL } from './shaders.ts';
import { pondDist, type Terrain } from './Terrain.ts';
import type { Textures } from './textures.ts';

export const timeUniform = { value: 0 };
export const windUniform = { value: 1 };

const m4 = new THREE.Matrix4();
const C = (h: number) => new THREE.Color(h);

/** Tag a part as solid wood (leaf = 0) or alpha-cut foliage (leaf = 1). */
function part(g: THREE.BufferGeometry, leaf: number, color: THREE.Color, shade?: (x: number, y: number, z: number) => number) {
  const n = g.index ? g.toNonIndexed() : g;
  const p = n.getAttribute('position');
  const col = new Float32Array(p.count * 3);
  const lf = new Float32Array(p.count).fill(leaf);
  for (let i = 0; i < p.count; i++) {
    const k = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1;
    col[i * 3] = color.r * k;
    col[i * 3 + 1] = color.g * k;
    col[i * 3 + 2] = color.b * k;
  }
  n.setAttribute('color', new THREE.BufferAttribute(col, 3));
  n.setAttribute('aLeaf', new THREE.BufferAttribute(lf, 1));
  return n;
}
const trunk = (r0: number, r1: number, h: number, bend = 0, seg = 6, color = 0x6b5640) => {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, bend ? 5 : 1, true).translate(0, h / 2, 0);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bend * (p.getY(i) / h) ** 2);
  g.computeVertexNormals();
  return part(g, 0, C(color));
};

/** Leaf cards spread through ellipsoidal lobes, with normals bent outward for soft volume shading. */
function crown(lobes: number[][], cards: number, size: number, seed: number, tint: number) {
  const rng = makeRng(seed);
  const out: THREE.BufferGeometry[] = [];
  const top = Math.max(...lobes.map((l) => l[1] + l[4]));
  const bot = Math.min(...lobes.map((l) => l[1] - l[4]));
  for (const [cx, cy, cz, rx, ry] of lobes) {
    for (let i = 0; i < cards; i++) {
      const v = 1 - (2 * (i + 0.5)) / cards;
      const a = i * 2.39996 + seed;
      const q = Math.sqrt(1 - v * v);
      const dx = Math.cos(a) * q;
      const dz = Math.sin(a) * q;
      const k = rng.range(0.55, 0.9);
      const g = new THREE.PlaneGeometry(size, size).toNonIndexed();
      const e = new THREE.Euler(rng.range(-0.7, 0.7) - v * 0.9, Math.atan2(dx, dz) + rng.range(-0.5, 0.5), rng.range(0, 6.3), 'YXZ');
      g.applyMatrix4(m4.makeRotationFromEuler(e).setPosition(cx + dx * rx * k, cy + v * ry * k, cz + dz * rx * k));
      const p = g.getAttribute('position');
      const n = g.getAttribute('normal');
      for (let j = 0; j < p.count; j++) {
        const nx = (p.getX(j) - cx) / rx;
        const ny = (p.getY(j) - cy) / ry + 0.35;
        const nz = (p.getZ(j) - cz) / rx;
        const l = Math.hypot(nx, ny, nz) || 1;
        n.setXYZ(j, nx / l, ny / l, nz / l);
      }
      out.push(part(g, 1, C(tint), (_x, y) => 0.62 + 0.5 * ((y - bot) / (top - bot))));
    }
  }
  return out;
}

/** Curved strip using half of the frond atlas. */
function frond(len: number, width: number, up: number, droop: number, yaw: number, base: number[], right: boolean, tint = 0xffffff) {
  const seg = 4;
  const g = new THREE.PlaneGeometry(width, 1, 1, seg);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const n = g.getAttribute('normal');
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5;
    const w = p.getX(i);
    const out = len * Math.sin(Math.min(1.5, t * 1.35)) * 0.98;
    const y = up * t - droop * t * t - Math.abs(w) * 0.18;
    p.setXYZ(i, base[0] + out * sy + w * cy, base[1] + y, base[2] + out * cy - w * sy);
    uv.setXY(i, (right ? 0.5 : 0) + uv.getX(i) * 0.5, t);
    const nx = sy * 0.4;
    const nz = cy * 0.4;
    const l = Math.hypot(nx, 0.9, nz);
    n.setXYZ(i, nx / l, 0.9 / l, nz / l);
  }
  return part(g, 1, C(tint));
}

function species() {
  const mango = mergeGeometries([
    trunk(0.36, 0.2, 3.4), ...crown([[0, 5.6, 0, 3.1, 2.4], [1.5, 4.7, 0.9, 2, 1.6], [-1.5, 4.9, -0.8, 2.1, 1.6]], 9, 2.9, 3, 0xffffff),
  ]);
  const rain = mergeGeometries([
    trunk(0.45, 0.24, 5.4), ...crown([[0, 8.2, 0, 4.4, 2.1], [2.6, 7.4, 1.2, 2.8, 1.5], [-2.4, 7.6, -1.5, 2.9, 1.5]], 10, 3.7, 9, 0xf4ffd8),
  ]);
  const bush = mergeGeometries(crown([[0, 0.75, 0, 1.3, 0.95]], 9, 1.55, 5, 0xffffff));
  const coco: THREE.BufferGeometry[] = [trunk(0.24, 0.14, 8.6, 0.9, 6, 0x8b7a63)];
  for (let i = 0; i < 13; i++) coco.push(frond(3.5, 1.7, i % 2 ? 1.5 : 0.6, i % 2 ? 2.6 : 2.9, i * 2.4, [0.9, 8.5, 0], false));
  for (let i = 0; i < 5; i++) coco.push(part(new THREE.IcosahedronGeometry(0.17, 0).translate(0.9 + Math.cos(i * 1.3) * 0.28, 8.25, Math.sin(i * 1.3) * 0.28), 0, C(0x7d8b35)));
  const betel: THREE.BufferGeometry[] = [trunk(0.11, 0.08, 9.4, 0.15, 5, 0xa39a84)];
  for (let i = 0; i < 8; i++) betel.push(frond(1.7, 1.05, i % 2 ? 1.3 : 0.7, 1.7, i * 2.4, [0.15, 9.3, 0], false));
  const banana: THREE.BufferGeometry[] = [];
  for (const [bx, bz, s] of [[0, 0, 1], [0.8, 0.5, 0.75], [-0.6, 0.6, 0.85]]) {
    banana.push(trunk(0.14 * s, 0.09 * s, 1.9 * s, 0, 6, 0x8c9a55).translate(bx, 0, bz));
    for (let i = 0; i < 6; i++) banana.push(frond(1.6 * s, 0.75 * s, 1.5 * s, 1.5 * s, i * 2.4 + bx, [bx, 1.8 * s, bz], true));
  }
  const bamboo: THREE.BufferGeometry[] = [];
  const rng = makeRng(8);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const r = 0.25 + i * 0.07;
    const h = rng.range(6, 9);
    const g = new THREE.CylinderGeometry(0.03, 0.055, h, 4, 4, true).translate(0, h / 2, 0);
    const p = g.getAttribute('position');
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) / h;
      p.setXYZ(j, p.getX(j) + Math.cos(a) * (r + 2.1 * t * t), p.getY(j) - t * t * 0.8, p.getZ(j) + Math.sin(a) * (r + 2.1 * t * t));
    }
    bamboo.push(part(g, 0, C(0x8d9a4a)));
  }
  bamboo.push(...crown([[0, 6.2, 0, 2.5, 2.4]], 13, 2.4, 12, 0xeaffc0));
  return { mango, rain, bush, coco: mergeGeometries(coco), betel: mergeGeometries(betel), banana: mergeGeometries(banana), bamboo: mergeGeometries(bamboo) };
}
export type Species = keyof ReturnType<typeof species>;

function foliageMaterial(map: THREE.Texture) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = timeUniform;
    sh.uniforms.uWind = windUniform;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLeaf; varying float vLeaf; uniform float uTime; uniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLeaf = aLeaf;
        #ifdef USE_INSTANCING
          vec2 wp = instanceMatrix[3].xz;
          float sway = sin(uTime * 1.3 + wp.x * 0.08 + wp.y * 0.05) + 0.5 * sin(uTime * 2.9 + wp.x * 0.3);
          float k = position.y * position.y * 0.0012 * uWind;
          transformed.x += sway * k;
          transformed.z += sway * k * 0.6 + aLeaf * uWind * 0.035 * sin(uTime * 5.0 + position.x * 3.0 + position.z * 2.0 + wp.x);
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLeaf;')
      .replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv); diffuseColor *= mix(vec4(1.0), tx, step(0.5, vLeaf));')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  return m;
}

export class Vegetation {
  group = new THREE.Group();
  chunks: { mesh: THREE.InstancedMesh; x: number; z: number; low: boolean }[] = [];
  private items = new Map<string, { sp: Species; m: number[]; c: number[] }>();
  private rng = makeRng(555);

  put(sp: Species, x: number, z: number, y: number, scale = 1, col?: ColliderGrid) {
    const { rng } = this;
    const S = 220;
    const k = `${sp}|${Math.floor(x / S)}|${Math.floor(z / S)}`;
    let it = this.items.get(k);
    if (!it) this.items.set(k, (it = { sp, m: [], c: [] }));
    const s = scale * rng.range(0.8, 1.22);
    const a = rng.range(0, 6.283);
    m4.makeRotationY(a).scale(new THREE.Vector3(s, s * rng.range(0.92, 1.1), s)).setPosition(x, y - 0.06, z);
    it.m.push(...m4.elements);
    const v = rng.range(0.82, 1.12);
    it.c.push(v * rng.range(0.94, 1.08), v, v * rng.range(0.86, 1));
    if (col && sp !== 'bush') {
      const w = sp === 'rain' ? 0.8 : sp === 'bamboo' ? 1.3 : sp === 'banana' ? 0.7 : 0.55;
      col.add(makeBox(x, z, w, w, 0, y - 1, y + 5, 'tree'));
    }
  }

  populate(L: Layout, T: Terrain, col: ColliderGrid) {
    const { rng } = this;
    const o = newSample();
    const tree = (sp: Species, x: number, z: number, scale = 1, gap = 3.2) => {
      const y = T.height(x, z);
      if (y < WATER_LEVEL + 0.3) return false;
      const r = L.road(x, z, 16);
      if (r && r.d < r.ref.hw + gap) return false;
      for (const n of Object.values(L.nodes)) if (Math.hypot(n.x - x, n.z - z) < n.R + 7) return false;
      const rl = L.railIndex.nearest(x, z, 6);
      if (rl) return false;
      if (!col.free(makeBox(x, z, 1, 1, 0), sp === 'bush' ? 0.3 : 0.9)) return false;
      this.put(sp, x, z, y, scale, col);
      return true;
    };
    for (const p of T.sites.pads) {
      const n = Math.round(p.r * 0.75);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + rng.range(-0.12, 0.12);
        const r = p.r + rng.range(-3.5, 2.5);
        tree(rng.pick(['mango', 'mango', 'coco', 'betel', 'betel', 'banana', 'bamboo', 'rain'] as const), p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, rng.range(0.8, 1.05));
      }
      for (let i = 0; i < 7; i++) {
        const a = rng.range(0, 6.283);
        tree(rng.pick(['bush', 'banana', 'bush'] as const), p.x + Math.sin(a) * (p.r + 2), p.z + Math.cos(a) * (p.r + 2));
      }
    }
    for (const s of SETTLEMENTS) {
      const n = Math.round(s.r * (s.kind === 'town' ? 1.25 : 1.7));
      for (let i = 0; i < n; i++) {
        const a = rng.range(0, 6.283);
        const r = Math.sqrt(rng.next()) * (s.r + 18);
        tree(rng.pick(['mango', 'coco', 'betel', 'betel', 'banana', 'bush', 'rain', 'mango', 'coco'] as const), s.x + Math.sin(a) * r, s.z + Math.cos(a) * r, rng.range(0.75, 1));
      }
    }
    for (const p of T.sites.ponds) {
      if (p.poly) {
        p.poly.forEach((a, i) => {
          const c = p.poly![(i + 1) % p.poly!.length];
          const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
          for (let s = 6; s < len; s += rng.range(9, 20)) {
            const nx = (c[1] - a[1]) / len;
            const nz = -(c[0] - a[0]) / len;
            const x = a[0] + ((c[0] - a[0]) * s) / len;
            const z = a[1] + ((c[1] - a[1]) * s) / len;
            const out = pondDist(p, x + nx * 2, z + nz * 2) > 0 ? 4 : -4;
            tree(rng.pick(['coco', 'betel', 'bush', 'coco', 'mango'] as const), x + nx * out, z + nz * out);
          }
        });
        continue;
      }
      for (let i = 0; i < 6; i++) {
        const a = rng.range(0, 6.283);
        tree(rng.pick(['coco', 'betel', 'bush', 'banana'] as const), p.x + Math.sin(a) * (p.r + 3.5), p.z + Math.cos(a) * (p.r + 3.5));
      }
    }
    // Avenue trees: the shaded village road is the signature view of the countryside.
    for (const e of L.edges) {
      const mid = e.path.at(e.path.length / 2, o);
      if (e.type !== 'highway' && zoneAt(mid.x, mid.z)?.kind === 'town') continue;
      const every = e.type === 'highway' ? 17 : 14;
      const kinds = rng.pick([['rain', 'mango', 'rain'], ['mango', 'betel', 'coco'], ['rain', 'bamboo', 'mango'], ['betel', 'betel', 'coco']]) as Species[];
      for (const sd of [1, -1]) {
        for (let s = e.a.R + 10; s < e.path.length - e.b.R - 10; s += every * rng.range(0.7, 1.5)) {
          if (L.onBridge(e, s, 6) || e.crossings.some((c) => Math.abs(c.s - s) < 20) || !rng.chance(0.62)) continue;
          e.path.at(s, o);
          const off = e.hw + rng.range(3.6, 6.2);
          tree(rng.pick(kinds), o.x + o.tz * off * sd, o.z - o.tx * off * sd, rng.range(0.8, 1.1), 3);
          if (rng.chance(0.4)) tree('bush', o.x + o.tz * (off + 1.6) * sd + 1.5, o.z - o.tx * (off + 1.6) * sd, 0.8, 2.6);
        }
      }
    }
    for (const w of L.waters) {
      for (let s = 0; s < w.path.length; s += w.id === 'dakatia' ? 15 : 24) {
        w.path.at(s, o);
        if (Math.abs(o.x) > HX + 50 || Math.abs(o.z) > HZ + 50) continue;
        for (const sd of [1, -1]) {
          if (!rng.chance(0.5)) continue;
          const off = w.hw + w.bank + rng.range(0, 5);
          tree(rng.pick(['bamboo', 'bush', 'coco', 'bush', 'mango'] as const), o.x + o.tz * off * sd, o.z - o.tx * off * sd);
        }
      }
    }
    // Tree line closing the horizon.
    for (let i = 0; i < 1000; i++) {
      const wide = rng.next() * (HX + HZ) < HX;
      const sgn = i % 2 ? 1 : -1;
      const v = rng.range(2, 80);
      const x = wide ? rng.range(-HX - 75, HX + 75) : (HX + v) * sgn;
      const z = wide ? (HZ + v) * sgn : rng.range(-HZ - 75, HZ + 75);
      const y = T.height(x, z);
      if (y < WATER_LEVEL + 0.3 || L.railIndex.nearest(x, z, 7) || L.road(x, z, 9)) continue;
      this.put(rng.pick(['mango', 'rain', 'mango', 'bamboo', 'coco'] as const), x, z, y, 1.25);
    }
  }

  build(scene: THREE.Scene, t: Textures) {
    const geos = species();
    const leaf = foliageMaterial(t.leaves);
    const dark = foliageMaterial(t.leavesDark);
    const palm = foliageMaterial(t.fronds);
    const mat: Record<Species, THREE.Material> = { mango: dark, rain: leaf, bush: leaf, coco: palm, betel: palm, banana: palm, bamboo: leaf };
    const depth = new Map<THREE.Material, THREE.MeshDepthMaterial>();
    for (const [m, map] of [[leaf, t.leaves], [dark, t.leavesDark], [palm, t.fronds]] as const) {
      const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.42 });
      d.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLeaf; varying float vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = aLeaf;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLeaf;').replace('#include <map_fragment>', 'diffuseColor.a = mix(1.0, texture2D(map, vMapUv).a, step(0.5, vLeaf));');
      };
      depth.set(m, d);
    }
    for (const it of this.items.values()) {
      const n = it.m.length / 16;
      const mesh = new THREE.InstancedMesh(geos[it.sp], mat[it.sp], n);
      mesh.instanceMatrix.array.set(it.m);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(it.c), 3);
      mesh.castShadow = true;
      mesh.customDepthMaterial = depth.get(mat[it.sp]);
      mesh.computeBoundingSphere();
      mesh.matrixAutoUpdate = false;
      mesh.name = `veg_${it.sp}`;
      this.group.add(mesh);
      const c = mesh.boundingSphere!.center;
      this.chunks.push({ mesh, x: c.x, z: c.z, low: ['bush', 'banana', 'betel'].includes(it.sp) });
    }
    this.items.clear();
    scene.add(this.group);
  }

  /** Distance culling; the fog hides the transition. */
  update(x: number, z: number, dist: number) {
    for (const c of this.chunks) {
      const lim = (c.low ? dist * 0.55 : dist) + 120;
      c.mesh.visible = (c.x - x) ** 2 + (c.z - z) ** 2 < lim * lim;
    }
  }
}

/** Rice and grass tufts that wrap around the camera; placement is resolved on the GPU. */
export class Grass {
  mesh: THREE.InstancedMesh;
  uCam = { value: new THREE.Vector2() };
  static R = 46;
  constructor(T: Terrain, t: Textures, max: number) {
    const a = new THREE.PlaneGeometry(0.95, 1).translate(0, 0.5, 0);
    const g = mergeGeometries([a, a.clone().rotateY(Math.PI / 2)]);
    const nn = g.getAttribute('normal');
    for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0);
    const mat = new THREE.MeshLambertMaterial({ map: t.tuft, alphaTest: 0.35, side: THREE.DoubleSide });
    const data = T.dataTexture();
    const { ex, ez, cell, nx, nz } = T.texInfo;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = timeUniform;
      sh.uniforms.uWind = windUniform;
      sh.uniforms.uCam = this.uCam;
      sh.uniforms.uData = { value: data };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float uTime; uniform float uWind; uniform vec2 uCam; uniform sampler2D uData; varying vec3 vTint;
          ${PLOT_GLSL}`)
        .replace('#include <begin_vertex>', `
          const float R = ${Grass.R.toFixed(1)};
          vec4 inst = vec4(instanceMatrix[3].x, instanceMatrix[3].z, instanceMatrix[3].y, instanceMatrix[0].x);
          vec2 wp = uCam + mod(inst.xy - uCam + R, 2.0 * R) - R;
          vec4 d = texture2D(uData, ((wp + vec2(${ex.toFixed(1)}, ${ez.toFixed(1)})) / ${cell.toFixed(1)} + 0.5) / vec2(${nx.toFixed(1)}, ${nz.toFixed(1)}));
          vec4 pl = plotInfo(wp);
          float field = step(0.5, d.g) * (1.0 - step(0.3, pl.y)) * step(pl.x, 0.94);
          float wild = (1.0 - step(0.5, d.g)) * step(0.22 + inst.z * 0.4, d.a) + step(0.5, d.g) * step(0.3, pl.y) * step(0.5, inst.z);
          float hgt = field * (pl.x < 0.34 ? 0.42 : pl.x < 0.62 ? 0.62 : 0.8) + wild * (0.2 + 0.3 * inst.z * inst.z);
          float fade = 1.0 - smoothstep(R * 0.62, R * 0.98, distance(wp, uCam));
          hgt *= fade * (0.8 + 0.4 * inst.z);
          float ca = cos(inst.w * 6.283), sa = sin(inst.w * 6.283);
          vec3 transformed = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca);
          transformed.xz *= step(0.02, hgt) * (0.55 + 0.5 * hgt);
          float gust = sin(uTime * 1.7 + wp.x * 0.22 + wp.y * 0.13) + 0.4 * sin(uTime * 4.1 + wp.x);
          transformed.xz += vec2(0.13, 0.08) * gust * uWind * position.y * hgt;
          transformed.y *= hgt;
          transformed += vec3(wp.x, d.r - 0.03, wp.y);
          vec3 base = field > 0.5 ? plotColor(pl) * 1.55 : vec3(0.19, 0.28, 0.06);
          vTint = base * mix(0.55, 1.25, position.y);`)
        .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed, 1.0); gl_Position = projectionMatrix * mvPosition;')
        .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;')
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(transformed, 1.0);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
        .replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv); diffuseColor = vec4(vTint * (0.75 + 0.35 * tx.g), tx.a);')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    const rng = makeRng(99);
    this.mesh = new THREE.InstancedMesh(g, mat, max);
    const arr = this.mesh.instanceMatrix.array;
    for (let i = 0; i < max; i++) {
      arr[i * 16] = rng.next();
      arr[i * 16 + 12] = rng.range(0, Grass.R * 2);
      arr[i * 16 + 13] = rng.next();
      arr[i * 16 + 14] = rng.range(0, Grass.R * 2);
      arr[i * 16 + 15] = 1;
    }
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.name = 'grass';
  }
  update(x: number, z: number) {
    this.uCam.value.set(x, z);
  }
}
