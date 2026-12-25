import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeBox, type ColliderGrid } from '../core/Collision.ts';
import { makeRng } from '../core/math.ts';
import { newSample } from '../core/Path.ts';
import type { Layout } from './Layout.ts';
import { CHUNK, outsideBy, WATER_LEVEL, zoneAt } from './mapData.ts';
import type { Region } from './region.ts';
import { PLOT_GLSL } from './shaders.ts';
import { pondDist, Terrain, type Plot, type TerrainModel } from './Terrain.ts';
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
      // Light falls off towards the heart and the underside of the crown.
      const seen = 0.62 + 0.42 * k;
      out.push(part(g, 1, C(tint), (_x, y) => seen * (0.5 + 0.72 * ((y - bot) / (top - bot)))));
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

/** `lite` versions keep the outline with a third of the leaves, for trees too far off to count them. */
function species(lite: boolean) {
  const few = (n: number) => (lite ? Math.ceil(n * 0.36) : n);
  const big = lite ? 1.5 : 1;
  /** Limbs from the fork of the trunk into each part of the crown. */
  const limbs = (from: number[], to: number[][], r: number, color = 0x6b5a45) =>
    lite ? [] : to.map((q) => {
      const d = new THREE.Vector3(q[0] - from[0], q[1] - from[1], q[2] - from[2]);
      const g = new THREE.CylinderGeometry(r * 0.4, r, d.length(), 5, 1, true).translate(0, d.length() / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(from[0], from[1], from[2]);
      return part(g, 0, C(color));
    });
  // Mango, jackfruit and their like: a broad, dark, low dome.
  const mango = mergeGeometries([
    trunk(0.34, 0.22, 2.9, 0.12, 7, 0x5f5342), ...limbs([0.1, 2.5, 0], [[0, 5, 0], [1.6, 4.4, 1], [-1.6, 4.5, -0.9]], 0.17, 0x5f5342),
    ...crown([[0, 5.7, 0, 2.7, 2.1], [1.8, 4.6, 1.1, 2, 1.5], [-1.8, 4.7, -0.9, 2.1, 1.6], [-0.7, 4.3, 1.8, 1.8, 1.4], [0.9, 4.8, -1.8, 1.9, 1.5]], few(10), 2.2 * big, 3, 0xffffff),
  ]);
  // Rain tree (shil koroi) over the main roads: a high spreading umbrella on long limbs.
  const rain = mergeGeometries([
    trunk(0.44, 0.27, 5, 0.2, 7, 0x6e6250), ...limbs([0.2, 4.7, 0], [[0, 7.8, 0], [3, 7.2, 1.3], [-2.9, 7.4, -1.6], [-1.4, 7.1, 2.7], [1.5, 7.3, -2.8]], 0.2, 0x6e6250),
    ...crown([[0, 8.7, 0, 3.3, 1.5], [3.1, 7.7, 1.4, 2.6, 1.3], [-3, 7.9, -1.7, 2.7, 1.3], [-1.6, 7.6, 2.9, 2.4, 1.2], [1.6, 7.8, -3, 2.5, 1.3]], few(10), 2.6 * big, 9, 0xeef4d4),
  ]);
  // Mahogany and the other timber trees planted in rows round ponds and along lanes: slim stem, tall narrow head.
  const timber = mergeGeometries([
    trunk(0.17, 0.09, 6.4, 0.35, 6, 0x8a7a62), ...crown([[0.35, 7.9, 0, 1.55, 2.2], [0.1, 6, 0.4, 1.35, 1.2], [0.6, 9.6, -0.1, 1, 1.2]], few(9), 1.9 * big, 17, 0xf6fbe6),
  ]);
  const bush = mergeGeometries(crown([[0, 0.7, 0, 1.3, 0.8], [0.9, 0.45, 0.5, 0.8, 0.5]], few(8), 1.15 * big, 5, 0xffffff));
  const coco: THREE.BufferGeometry[] = [trunk(0.22, 0.13, 8.6, 0.9, 6, 0x857863)];
  for (let i = 0; i < (lite ? 8 : 15); i++) coco.push(frond(3.4, 1.5, i % 3 ? (i % 3 === 1 ? 1.2 : 0.35) : 2, i % 3 ? 2.9 : 2.4, i * 2.4, [0.9, 8.5, 0], false, i % 5 === 4 ? 0xd9b277 : 0xffffff));
  if (!lite) for (let i = 0; i < 5; i++) coco.push(part(new THREE.IcosahedronGeometry(0.17, 0).translate(0.9 + Math.cos(i * 1.3) * 0.28, 8.25, Math.sin(i * 1.3) * 0.28), 0, C(0x7d8b35)));
  const betel: THREE.BufferGeometry[] = [trunk(0.1, 0.07, 9.4, 0.25, 5, 0xa39a84), trunk(0.1, 0.13, 0.9, 0, 5, 0x7f9a4a).translate(0.24, 9, 0)];
  for (let i = 0; i < 8; i++) betel.push(frond(1.7, 1.05, i % 2 ? 1.3 : 0.7, 1.7, i * 2.4, [0.25, 9.7, 0], false));
  // Palmyra (tal): straight dark pillar with a round head of fans, in rows along field paths.
  const tal: THREE.BufferGeometry[] = [trunk(0.27, 0.21, 9.6, 0.1, 7, 0x55504a)];
  for (let i = 0; i < (lite ? 9 : 22); i++) {
    const v = 1 - (2 * (i + 0.5)) / (lite ? 9 : 22);
    const a = i * 2.4;
    const q = Math.sqrt(1 - v * v);
    const g = new THREE.PlaneGeometry(2.1 * big ** 0.5, 2.1 * big ** 0.5).toNonIndexed();
    const d = new THREE.Vector3(Math.cos(a) * q, v * 0.8 + 0.12, Math.sin(a) * q).normalize();
    g.applyMatrix4(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(-d.z * 0.8 + d.x * 0.4, 0.75, d.x * 0.8 + d.z * 0.4), d).setPosition(d.x * 1.35 + 0.1, 10 + d.y * 1.25, d.z * 1.35));
    const n = g.getAttribute('normal');
    for (let j = 0; j < n.count; j++) n.setXYZ(j, d.x, Math.abs(d.y) * 0.6 + 0.4, d.z);
    tal.push(part(g, 1, C(v < -0.45 ? 0xb99c6a : 0xffffff), () => 1.25 + 0.4 * v));
  }
  // Date palm (khejur) of the field edges: rough grey stem, a mop of stiff arching fronds, old ones hanging.
  const date: THREE.BufferGeometry[] = [trunk(0.2, 0.17, 5.4, 0.35, 7, 0x6a5f50)];
  if (!lite) for (let i = 0; i < 9; i++) date.push(trunk(0.27 - (i % 2) * 0.03, 0.2, 0.16, 0, 6, i % 2 ? 0x5a4f42 : 0x776a58).translate(0.35 * ((0.5 + i * 0.56) / 5.4) ** 2, 0.5 + i * 0.56, 0));
  for (let i = 0; i < (lite ? 10 : 22); i++) {
    const old = i % 5 === 4;
    date.push(frond(old ? 1.7 : 2.3, 0.85 * big ** 0.5, old ? 0.1 : [2.2, 1.5, 0.8][i % 3], old ? 2 : [1.5, 1.8, 1.9][i % 3], i * 2.4, [0.35, 5.35, 0], false, old ? 0xb59a6a : 0xd3dcc4));
  }
  const banana: THREE.BufferGeometry[] = [];
  for (const [bx, bz, s] of [[0, 0, 1], [0.9, 0.5, 0.75], [-0.7, 0.7, 0.85], [0.2, -0.9, 0.6]]) {
    banana.push(trunk(0.14 * s, 0.09 * s, 1.9 * s, 0, 6, 0x8c9a55).translate(bx, 0, bz));
    for (let i = 0; i < 7; i++) banana.push(frond(1.9 * s, 0.72 * s, (i < 3 ? 2.1 : 1.3) * s, (i < 3 ? 0.9 : 1.6) * s, i * 2.4 + bx, [bx, 1.8 * s, bz], true, i === 6 ? 0xc9a873 : 0xffffff));
  }
  const bamboo: THREE.BufferGeometry[] = [];
  const rng = makeRng(8);
  for (let i = 0; i < (lite ? 5 : 16); i++) {
    const a = i * 2.4;
    const r = 0.25 + i * 0.06;
    const h = rng.range(6, 9.5);
    const g = new THREE.CylinderGeometry(0.025, 0.05, h, 4, 4, true).translate(0, h / 2, 0);
    const p = g.getAttribute('position');
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) / h;
      p.setXYZ(j, p.getX(j) + Math.cos(a) * (r + 2.2 * t * t), p.getY(j) - t * t * 0.9, p.getZ(j) + Math.sin(a) * (r + 2.2 * t * t));
    }
    bamboo.push(part(g, 0, C(i % 3 ? 0x7f8a45 : 0xa09a5a)));
  }
  bamboo.push(...crown([[0, 6.6, 0, 2.5, 1.9], [0.8, 4.6, 0.4, 1.9, 1.5]], few(12), 1.9 * big, 12, 0xeef6c8));
  // Water hyacinth: a raft of thick round leaves with a few mauve flower spikes.
  const hyacinth: THREE.BufferGeometry[] = [];
  for (let i = 0; i < (lite ? 8 : 20); i++) {
    const a = i * 2.4;
    const r = Math.sqrt((i + 0.5) / 20) * 1.7;
    const g = new THREE.PlaneGeometry(0.95 * big, 0.95 * big).toNonIndexed().rotateX(-0.75 - 0.5 * ((i * 0.37) % 1)).rotateY(a * 1.7).translate(Math.cos(a) * r, 0.16 + 0.12 * ((i * 0.61) % 1), Math.sin(a) * r);
    const n = g.getAttribute('normal');
    for (let j = 0; j < n.count; j++) n.setXYZ(j, 0, 1, 0);
    hyacinth.push(part(g, 1, C(0xe6ffb4), () => 1.15));
    if (!lite && i % 6 === 2) hyacinth.push(part(new THREE.IcosahedronGeometry(0.085, 0).scale(1, 1.8, 1).translate(Math.cos(a) * r, 0.5, Math.sin(a) * r), 0, C(0xb39ad6)));
  }
  return { mango, rain, timber, bush, coco: mergeGeometries(coco), betel: mergeGeometries(betel), tal: mergeGeometries(tal), date: mergeGeometries(date), banana: mergeGeometries(banana), bamboo: mergeGeometries(bamboo), hyacinth: mergeGeometries(hyacinth) };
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
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      // Sun shining through the leaves when you look towards it.
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          vec3 toSun = directionalLights[0].direction;
          outgoingLight += diffuseColor.rgb * vec3(1.05, 1.1, 0.4) * directionalLights[0].color * 0.09 * vLeaf * pow(max(dot(-normalize(vViewPosition), toSun), 0.0), 3.0);
        #endif
        #include <opaque_fragment>`);
  };
  return m;
}

/** Pictures of each tree, taken once at start-up from the near model, for the far ones: two crossed cards instead of a mesh. */
function portraits(r: THREE.WebGLRenderer, full: Record<Species, THREE.BufferGeometry>, map: (s: Species) => THREE.Texture) {
  const out = {} as Record<Species, { g: THREE.BufferGeometry; m: THREE.MeshLambertMaterial }>;
  const shot = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { map: { value: null } },
    vertexShader: 'attribute float aLeaf; attribute vec3 color; varying float vL; varying vec3 vC; varying vec2 vU; void main(){ vL = aLeaf; vC = color; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; varying float vL; varying vec3 vC; varying vec2 vU; void main(){ vec4 t = mix(vec4(1.0), texture2D(map, vU), step(0.5, vL)); if (t.a < 0.42) discard; gl_FragColor = vec4(vC * t.rgb, 1.0); }',
  });
  const was = r.getRenderTarget();
  const clear = r.getClearColor(new THREE.Color());
  const alpha = r.getClearAlpha();
  r.setClearColor(0x000000, 0);
  for (const sp of Object.keys(full) as Species[]) {
    const g = full[sp];
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    const w = Math.max(-bb.min.x, bb.max.x, -bb.min.z, bb.max.z);
    const h = bb.max.y;
    const cam = new THREE.OrthographicCamera(-w, w, h, 0, 0.1, 60);
    cam.position.set(0, 0, 30);
    const rt = new THREE.WebGLRenderTarget(128, 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    shot.uniforms.map.value = map(sp);
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(g, shot));
    r.setRenderTarget(rt);
    r.clear();
    r.render(scene, cam);
    const card = new THREE.PlaneGeometry(2 * w, h).translate(0, h / 2, 0);
    const both = mergeGeometries([card, card.clone().rotateY(Math.PI / 2)]);
    const n = both.getAttribute('normal');
    const p = both.getAttribute('position');
    for (let i = 0; i < n.count; i++) {
      const v = new THREE.Vector3(p.getX(i) / w, p.getY(i) / h + 0.15, p.getZ(i) / w).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
    const m = new THREE.MeshLambertMaterial({ map: rt.texture, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv); if (tx.a < 0.3) discard; diffuseColor.rgb *= tx.rgb / tx.a;')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    out[sp] = { g: both, m };
  }
  r.setRenderTarget(was);
  r.setClearColor(clear, alpha);
  shot.dispose();
  return out;
}

/** Trees of one chunk, per species: x, y, z, size, stretch, turn, then a colour. */
export type Trees = Partial<Record<Species, number[] | Float32Array>>;
const STEP = 9;

/** Height of each model as drawn at size 1, metres. */
const TALL: Record<Species, number> = { mango: 6.6, rain: 9.6, timber: 10.8, bush: 1.8, coco: 10.2, betel: 9.6, tal: 11, date: 7.4, banana: 3.8, bamboo: 9, hyacinth: 0.3 };

/**
 * Decides what grows in one square of the map. Where the canopy height map (Meta and WRI, 10 m cells) covers the square, a tree
 * stands where one was measured, as tall as it was measured; which kind it is follows our own rules. Elsewhere all of it is ours.
 */
export function plant(L: Layout, T: TerrainModel, col: ColliderGrid, reg: Region, homes: Plot[], seed: number, canopy: (x: number, z: number) => number = () => -1): Trees {
  const rng = makeRng(seed);
  const o = newSample();
  const out: Record<string, number[]> = {};
  const put = (sp: Species, x: number, z: number, y: number, scale: number) => {
    const s = scale * rng.range(0.8, 1.22);
    const v = rng.range(0.82, 1.12);
    (out[sp] ??= []).push(x, y - 0.06, z, s, s * rng.range(0.92, 1.1), rng.range(0, 6.283), v * rng.range(0.94, 1.08), v, v * rng.range(0.86, 1));
    if (sp !== 'bush' && sp !== 'hyacinth') {
      const w = sp === 'rain' ? 0.8 : sp === 'bamboo' ? 1.3 : sp === 'banana' ? 0.7 : sp === 'timber' ? 0.4 : 0.55;
      col.add(makeBox(x, z, w, w, 0, y - 1, y + 5, 'tree'));
    }
  };
  const tree = (sp: Species, x: number, z: number, scale = 1, gap = 3.2) => {
    if (!reg.has(x, z, 0.8)) return false;
    const y = T.height(x, z);
    if (y < WATER_LEVEL + 0.3) return false;
    const r = L.road(x, z, 30);
    if (r && (r.d < r.ref.hw + gap || [r.ref.a, r.ref.b].some((n) => Math.hypot(n.x - x, n.z - z) < n.R + 7))) return false;
    if (L.railIndex.nearest(x, z, 6)) return false;
    if (!col.free(makeBox(x, z, 1, 1, 0), sp === 'bush' ? 0.3 : 0.7)) return false;
    put(sp, x, z, y, scale);
    return true;
  };
  /** A raft of water hyacinth, wherever the ground lies well under water. */
  const float = (x: number, z: number) => {
    if (reg.has(x, z, 1.8) && T.height(x, z) < WATER_LEVEL - 0.45) put('hyacinth', x, z, WATER_LEVEL + 0.06, rng.range(0.8, 1.5));
  };
  const real = canopy((reg.x0 + reg.x1) / 2, (reg.z0 + reg.z1) / 2) >= 0;
  if (real) grove();
  /** One tree per measured cell. Neighbouring cells lean to the same kinds, so that bamboo, palms and orchards form stands. */
  function grove() {
    for (let cx = Math.floor(reg.x0 / 10) * 10; cx < reg.x1; cx += 10) for (let cz = Math.floor(reg.z0 / 10) * 10; cz < reg.z1; cz += 10) {
      const h = canopy(cx + 5, cz + 5);
      if (h <= 0) continue;
      const open = [[10, 0], [-10, 0], [0, 10], [0, -10]].filter(([u, v]) => canopy(cx + 5 + u, cz + 5 + v) <= 0).length;
      const patch = Math.sin(cx * 0.031 + Math.sin(cz * 0.023) * 2.1) + Math.sin(cz * 0.037 - cx * 0.013);
      const r = L.road(cx + 5, cz + 5, 16);
      const kinds: readonly Species[] = h < 5 ? ['banana', 'mango', 'bush', 'banana', 'date']
        : open >= 3 ? ['tal', 'date', 'timber', 'coco']
        : r ? ['timber', 'rain', 'timber', 'mango', 'timber']
        : patch > 0.95 ? ['bamboo', 'bamboo', 'bamboo', 'mango']
        : patch < -0.95 ? ['betel', 'betel', 'coco', 'mango']
        : h > 10.5 ? ['timber', 'rain', 'timber', 'betel', 'coco', 'rain'] : ['mango', 'timber', 'mango', 'betel', 'coco', 'mango'];
      for (let k = 0; k < 4; k++) {
        const sp = rng.pick(kinds);
        const size = Math.max(0.72, Math.min(sp === 'mango' || sp === 'rain' ? 1.5 : 1.4, h / TALL[sp]));
        if (!tree(sp, cx + rng.range(0.8, 9.2), cz + rng.range(0.8, 9.2), size)) continue;
        // Undergrowth at the edge of a grove, where light gets in.
        if (open && rng.chance(0.4)) tree('bush', cx + rng.range(0, 10), cz + rng.range(0, 10), rng.range(0.6, 1.1));
        break;
      }
    }
  }
  // A home stands in its own grove: fruit trees, palms and bamboo behind, bananas and bushes at the sides.
  for (const p of homes) {
    const town = zoneAt(p.x, p.z)?.kind === 'town';
    const n = real ? (town ? 0 : rng.int(0, 2)) : town ? rng.int(1, 3) : rng.int(6, 11);
    for (let i = 0; i < n; i++) {
      const u = rng.range(-1, 1) * (p.w / 2 + 9);
      const back = Math.abs(u) > p.w / 2 + 2 ? rng.range(-1, 0.8) * (p.d / 2 + 5) : -(p.d / 2 + rng.range(2.4, 13));
      tree(real ? rng.pick(['banana', 'bush'] as const) : rng.pick(['mango', 'mango', 'timber', 'coco', 'betel', 'betel', 'betel', 'banana', 'bamboo', 'timber', 'bush', 'mango'] as const), p.x + u * p.c + back * p.s, p.z - u * p.s + back * p.c, rng.range(0.75, 1.1));
    }
  }
  for (const p of T.ponds) {
    if (p.x + p.r + 6 < reg.x0 || p.x - p.r - 6 > reg.x1 || p.z + p.r + 6 < reg.z0 || p.z - p.r - 6 > reg.z1) continue;
    if (p.poly) {
      p.poly.forEach((a, i) => {
        const c = p.poly![(i + 1) % p.poly!.length];
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
        // A bank is planted as one row: timber trees on some, palms on others.
        const row = (['timber', 'timber', 'coco', 'mango', 'betel'] as const)[Math.floor(Math.abs(a[0] * 7 + a[1] * 3)) % 5];
        for (let s = 3; s < len; s += rng.range(3.4, 8)) {
          const nx = (c[1] - a[1]) / len;
          const nz = -(c[0] - a[0]) / len;
          const x = a[0] + ((c[0] - a[0]) * s) / len;
          const z = a[1] + ((c[1] - a[1]) * s) / len;
          if (!reg.has(x, z)) continue;
          const side = pondDist(p, x + nx * 2, z + nz * 2) > 0 ? rng.range(3.4, 5) : -rng.range(3.4, 5);
          if (!real && rng.chance(0.72)) tree(rng.chance(0.7) ? row : rng.pick(['coco', 'betel', 'bush', 'banana', 'mango'] as const), x + nx * side, z + nz * side, rng.range(0.8, 1.1), 3.2);
          if (rng.chance(0.3)) float(x - nx * side * rng.range(0.7, 1.3), z - nz * side * rng.range(0.7, 1.3));
        }
      });
      continue;
    }
    for (let i = 0; i < 12; i++) {
      const a = rng.range(0, 6.283);
      if (i < 3) float(p.x + Math.sin(a) * p.r * 0.6, p.z + Math.cos(a) * p.r * 0.6);
      tree(rng.pick(['coco', 'betel', 'bush', 'banana', 'timber', 'mango', 'bamboo'] as const), p.x + Math.sin(a) * (p.r + 3.5), p.z + Math.cos(a) * (p.r + 3.5));
    }
  }
  // Avenue trees: the shaded village road is the signature view of the countryside.
  for (const e of reg.edges) {
    const lane = e.type === 'lane';
    const every = e.type === 'highway' ? 13 : lane ? 6.5 : 8;
    const kinds = (e.type === 'highway' ? [['rain', 'rain', 'mango'], ['rain', 'timber', 'timber'], ['rain', 'mango', 'tal'], ['timber', 'rain', 'rain']] : [['timber', 'timber', 'rain'], ['mango', 'betel', 'timber'], ['timber', 'bamboo', 'mango'], ['tal', 'tal', 'timber'], ['rain', 'timber', 'mango']] as Species[][])[e.id % (e.type === 'highway' ? 4 : 5)] as Species[];
    for (const sd of [1, -1]) {
      for (let s = e.a.R + 10; s < e.path.length - e.b.R - 10; s += every * rng.range(0.7, 1.5)) {
        e.path.at(s, o);
        if (!reg.has(o.x, o.z) || L.onBridge(e, s, 6) || e.crossings.some((c) => Math.abs(c.s - s) < 20) || !rng.chance(0.74)) continue;
        // Gaps where the road runs open between fields; closed-in shade near the villages.
        const wood = Math.sin(o.x * 0.011 + e.id) + Math.sin(o.z * 0.013 - e.id * 0.7);
        if (wood < -0.7 || (e.type !== 'highway' && zoneAt(o.x, o.z)?.kind === 'town' && !rng.chance(0.16))) continue;
        const off = e.hw + rng.range(3.6, 6.2);
        const { x, z, tx, tz } = o;
        if (!real) tree(rng.pick(kinds), x + tz * off * sd, z - tx * off * sd, rng.range(0.8, 1.1), 3);
        if (rng.chance(0.55)) tree('bush', x + tz * (off + 1.6) * sd + 1.5, z - tx * (off + 1.6) * sd, rng.range(0.55, 1), 2.6);
      }
    }
  }
  for (const w of reg.waters) {
    for (let s = 0; s < w.path.length; s += w.hw > 8 ? 8 : 10) {
      w.path.at(s, o);
      if (!reg.has(o.x, o.z)) continue;
      const { x, z, tx, tz } = o;
      for (const sd of [1, -1]) {
        if (rng.chance(0.42)) float(x + tz * w.hw * rng.range(0.35, 0.95) * sd, z - tx * w.hw * rng.range(0.35, 0.95) * sd);
        if (!rng.chance(0.5)) continue;
        const off = w.hw + w.bank + rng.range(0, 5);
        tree(real ? 'bush' : rng.pick(['bamboo', 'bush', 'coco', 'bush', 'mango', 'timber'] as const), x + tz * off * sd, z - tx * off * sd);
      }
    }
  }
  // Homestead woods: every village sits inside a belt of trees, which is what closes the view across the fields.
  const seedAt = homes.filter((p) => zoneAt(p.x, p.z)?.kind !== 'town');
  for (let k = 0, m = real ? 0 : Math.min(16, Math.ceil(seedAt.length * 0.5)); k < m; k++) {
    const p = rng.pick(seedAt);
    const a = rng.range(0, 6.283);
    const [cx, cz] = [p.x + Math.cos(a) * rng.range(14, 34), p.z + Math.sin(a) * rng.range(14, 34)];
    const main = rng.pick(['timber', 'mango', 'bamboo', 'betel', 'timber'] as const);
    for (let i = 0, q = rng.int(7, 14); i < q; i++) {
      const b = rng.range(0, 6.283);
      const r = Math.sqrt(rng.next()) * 13;
      tree(rng.chance(0.55) ? main : rng.pick(['mango', 'coco', 'betel', 'bush', 'rain', 'banana', 'bush'] as const), cx + Math.cos(b) * r, cz + Math.sin(b) * r, rng.range(0.8, 1.2));
    }
  }
  // Rows of palmyra on the banks between fields.
  if (!real && hashRow(reg) % 5 === 0) {
    const a = rng.range(0, 3.14);
    const [cx, cz] = [rng.range(reg.x0 + 60, reg.x1 - 60), rng.range(reg.z0 + 60, reg.z1 - 60)];
    for (let k = -9; k <= 9; k++) if (rng.chance(0.8)) tree(k % 4 === 2 ? 'date' : 'tal', cx + Math.cos(a) * k * 5.5, cz + Math.sin(a) * k * 5.5, rng.range(0.8, 1.15));
  }
  // Two or three date palms together at a field corner.
  for (let i = 0; i < (real ? 0 : 2); i++) {
    const [cx, cz] = [rng.range(reg.x0 + 12, reg.x1 - 12), rng.range(reg.z0 + 12, reg.z1 - 12)];
    for (let k = rng.int(1, 4); k > 0; k--) tree('date', cx + rng.range(-7, 7), cz + rng.range(-7, 7), rng.range(0.8, 1.25));
  }
  // The garden of the Nawab's house, as photographed in 2017: clipped trees by the steps, areca palms at the edge of the lawn.
  for (const [sp, x, z, s, up] of GARDEN) if (reg.has(x, z, 0.8)) put(sp, x, z, up || T.height(x, z), s);
  // Beyond the mapped upazila: groves that close the horizon.
  const beyond = outsideBy((reg.x0 + reg.x1) / 2, (reg.z0 + reg.z1) / 2) > 560;
  for (let i = 0; i < (beyond && !real ? 90 : real ? 0 : 4); i++) tree(rng.pick(['mango', 'rain', 'mango', 'bamboo', 'timber', 'coco'] as const), rng.range(reg.x0, reg.x1), rng.range(reg.z0, reg.z1), beyond ? 1.25 : 1);
  return out;
}

/** Species, position, size and, for the weeds that grow on the old roofs, height. */
const GARDEN: [Species, number, number, number, number?][] = [['mango', -657.6, 1291.5, 0.55], ['bush', -653.5, 1290.4, 1.3], ['bush', -650.4, 1290.2, 1.3], ['bush', -632.4, 1295.5, 0.9], ['betel', -640.5, 1306.4, 1], ['betel', -637.6, 1306, 1.05], ['coco', -616.5, 1293, 1], ['coco', -668, 1285, 0.9], ['bamboo', -650, 1254, 1],
  ['bush', -638.6, 1290.6, 0.45, 4.9], ['bush', -636, 1291.6, 0.35, 4.9], ['bush', -634.6, 1288, 0.4, 4.9], ['bush', -653.2, 1285.6, 0.3, 9.9], ['bush', -635.4, 1284.9, 0.32, 9.9], ['bush', -648.8, 1285.8, 0.22, 9.9],
  ['bush', -666.4, 1291.4, 0.5, 6.9], ['bush', -667, 1295, 0.35, 7.6], ['bush', -666.2, 1305.6, 0.55, 7.2], ['bush', -668.6, 1308, 0.45, 6.9], ['bush', -673, 1293, 0.5, 6.8], ['bush', -661.5, 1284.5, 0.35, 4]];
const hashRow = (r: Region) => (Math.imul(r.x0 / CHUNK + 700, 40503) ^ Math.imul(r.z0 / CHUNK + 900, 30011)) >>> 4;

interface Stand { mesh: THREE.InstancedMesh; low: THREE.InstancedMesh; card: THREE.InstancedMesh }
/** All trees in view, drawn as one batch per species and distance. */
export class Vegetation {
  group = new THREE.Group();
  private stands = {} as Record<Species, Stand>;
  private chunks = new Map<string, { x: number; z: number; trees: Record<string, { m: Float32Array; c: Float32Array; n: number }> }>();
  private stale = true;
  private at = { x: 1e9, z: 1e9, h: 9, d: 0 };

  build(scene: THREE.Scene, t: Textures, renderer: THREE.WebGLRenderer) {
    const full = species(false);
    const lite = species(true);
    const leaf = foliageMaterial(t.leaves);
    const dark = foliageMaterial(t.leavesDark);
    const palm = foliageMaterial(t.fronds);
    const fans = foliageMaterial(t.fan);
    const mat: Record<Species, THREE.MeshLambertMaterial> = { mango: dark, rain: leaf, timber: dark, bush: leaf, coco: palm, betel: palm, tal: fans, date: palm, banana: palm, bamboo: leaf, hyacinth: leaf };
    const cards = portraits(renderer, full, (sp) => mat[sp].map!);
    const depth = new Map<THREE.Material, THREE.MeshDepthMaterial>();
    for (const [m, map] of [[leaf, t.leaves], [dark, t.leavesDark], [palm, t.fronds], [fans, t.fan]] as const) {
      const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.42 });
      d.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLeaf; varying float vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = aLeaf;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLeaf;').replace('#include <map_fragment>', 'diffuseColor.a = mix(1.0, texture2D(map, vMapUv).a, step(0.5, vLeaf));');
      };
      depth.set(m, d);
    }
    for (const sp of Object.keys(full) as Species[]) {
      const make = (g: THREE.BufferGeometry, n: number, near: boolean, m: THREE.Material = mat[sp]) => {
        const mesh = new THREE.InstancedMesh(g, m, n);
        mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
        mesh.castShadow = near;
        mesh.receiveShadow = near;
        mesh.customDepthMaterial = depth.get(mat[sp]);
        mesh.frustumCulled = false;
        mesh.matrixAutoUpdate = false;
        mesh.count = 0;
        mesh.name = `veg_${sp}${near ? '' : m === mat[sp] ? '_mid' : '_far'}`;
        this.group.add(mesh);
        return mesh;
      };
      this.stands[sp] = { mesh: make(full[sp], 900, true), low: make(lite[sp], 1600, false), card: make(cards[sp].g, 8000, false, cards[sp].m) };
    }
    scene.add(this.group);
  }

  add(key: string, x: number, z: number, t: Trees) {
    const trees: Record<string, { m: Float32Array; c: Float32Array; n: number }> = {};
    for (const [sp, a] of Object.entries(t)) {
      const n = a.length / STEP;
      const m = new Float32Array(n * 16);
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const k = i * STEP;
        const s = a[k + 3];
        m4.makeRotationY(a[k + 5]).scale(scl.set(s, a[k + 4], s)).setPosition(a[k], a[k + 1], a[k + 2]).toArray(m, i * 16);
        c.set([a[k + 6], a[k + 7], a[k + 8]], i * 3);
      }
      trees[sp] = { m, c, n };
    }
    this.chunks.set(key, { x, z, trees });
    this.stale = true;
  }
  remove(key: string) {
    this.chunks.delete(key);
    this.stale = true;
  }

  /** Refill the batches when the view has changed enough to matter; the fog hides the outer edge. */
  update(cam: THREE.Camera, dist: number) {
    const { x, z } = cam.position;
    cam.getWorldDirection(dir);
    const h = Math.atan2(dir.x, dir.z);
    const { at } = this;
    if (!this.stale && Math.hypot(at.x - x, at.z - z) < 12 && Math.abs(Math.atan2(Math.sin(h - at.h), Math.cos(h - at.h))) < 0.16 && at.d === dist) return;
    this.stale = false;
    at.x = x;
    at.z = z;
    at.h = h;
    at.d = dist;
    const flat = Math.hypot(dir.x, dir.z) || 1;
    // Nearest squares first, so that if a batch ever fills up it is the farthest trees that go missing.
    const order = [...this.chunks.values()].map((c) => {
      const d = Math.hypot(Math.max(0, Math.abs(c.x - x) - CHUNK / 2), Math.max(0, Math.abs(c.z - z) - CHUNK / 2));
      // Squares wholly behind the camera are skipped, unless close enough to throw a shadow into view.
      const behind = d >= 30 && ((c.x - x) * dir.x + (c.z - z) * dir.z) / flat < -CHUNK * 0.75;
      return { c, d, behind };
    }).filter((k) => k.d <= dist && !k.behind).sort((a, b) => a.d - b.d);
    for (const sp in this.stands) {
      const s = this.stands[sp as Species];
      const small = sp === 'bush' || sp === 'banana' || sp === 'hyacinth';
      const n = new Map<THREE.InstancedMesh, number>([[s.mesh, 0], [s.low, 0], [s.card, 0]]);
      for (const { c, d } of order) {
        const t = c.trees[sp];
        if (!t || d > (small ? dist * 0.5 : dist)) continue;
        // Close to the rider each tree is judged by itself; whole squares switch further out.
        if (d < MID) {
          for (let i = 0; i < t.n; i++) {
            const dx = t.m[i * 16 + 12] - x;
            const dz = t.m[i * 16 + 14] - z;
            const e = Math.hypot(dx, dz);
            if (e > 24 && dx * dir.x + dz * dir.z < -12) continue;
            const to = e < 62 ? s.mesh : e < MID + 30 ? s.low : s.card;
            const q = n.get(to)!;
            if (q >= to.instanceMatrix.count) continue;
            to.instanceMatrix.array.set(t.m.subarray(i * 16, i * 16 + 16), q * 16);
            to.instanceColor!.array.set(t.c.subarray(i * 3, i * 3 + 3), q * 3);
            n.set(to, q + 1);
          }
          continue;
        }
        const to = s.card;
        const q = n.get(to)!;
        const k = Math.min(t.n, to.instanceMatrix.count - q);
        to.instanceMatrix.array.set(k < t.n ? t.m.subarray(0, k * 16) : t.m, q * 16);
        to.instanceColor!.array.set(k < t.n ? t.c.subarray(0, k * 3) : t.c, q * 3);
        n.set(to, q + k);
      }
      for (const [m, k] of n) {
        m.count = k;
        m.visible = k > 0;
        for (const [a, w] of [[m.instanceMatrix, 16], [m.instanceColor!, 3]] as const) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, k * w);
          a.needsUpdate = k > 0;
        }
      }
    }
  }
}
/** Metres up to which trees are real models; beyond, they are cards. */
const MID = 130;
const scl = new THREE.Vector3();
const dir = new THREE.Vector3();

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
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = timeUniform;
      sh.uniforms.uWind = windUniform;
      sh.uniforms.uCam = this.uCam;
      sh.uniforms.uData = { value: T.data };
      sh.uniforms.uOrg = T.uOrigin;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float uTime; uniform float uWind; uniform vec2 uCam; uniform vec2 uOrg; uniform sampler2D uData; varying vec3 vTint;
          ${PLOT_GLSL}`)
        .replace('#include <begin_vertex>', `
          const float R = ${Grass.R.toFixed(1)};
          vec4 inst = vec4(instanceMatrix[3].x, instanceMatrix[3].z, instanceMatrix[3].y, instanceMatrix[0].x);
          vec2 wp = uCam + mod(inst.xy - uCam + R, 2.0 * R) - R;
          vec4 d = texture2D(uData, ((wp - uOrg) / 5.0 + 0.5) / ${Terrain.WIN.toFixed(1)});
          vec4 pl = plotInfo(wp);
          float crop = step(pl.x, 0.70) + step(0.80, pl.x) * step(pl.x, 0.94);
          float field = step(0.5, d.g) * (1.0 - step(0.3, pl.y)) * crop;
          float wild = (1.0 - step(0.5, d.g)) * step(0.22 + inst.z * 0.4, d.a) + step(0.5, d.g) * max(step(0.3, pl.y) * step(0.4, inst.z), (1.0 - crop) * step(0.86, inst.z));
          float hgt = field * (pl.x < 0.34 ? 0.34 : pl.x < 0.58 ? 0.58 : 0.8) + wild * (0.13 + 0.42 * inst.z * inst.z * inst.z);
          float fade = 1.0 - smoothstep(R * 0.62, R * 0.98, distance(wp, uCam));
          hgt *= fade * (0.8 + 0.4 * inst.z);
          float ca = cos(inst.w * 6.283), sa = sin(inst.w * 6.283);
          vec3 transformed = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca);
          transformed.xz *= step(0.02, hgt) * (0.55 + 0.5 * hgt);
          float gust = sin(uTime * 1.7 + wp.x * 0.22 + wp.y * 0.13) + 0.4 * sin(uTime * 4.1 + wp.x);
          transformed.xz += vec2(0.13, 0.08) * gust * uWind * position.y * hgt;
          transformed.y *= hgt;
          transformed += vec3(wp.x, d.r - 0.03, wp.y);
          vec3 base = field > 0.5 ? plotColor(pl) * 1.45 : mix(vec3(0.115, 0.165, 0.036), vec3(0.235, 0.215, 0.085), step(0.72, fract(inst.z * 7.3)) * 0.8);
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
