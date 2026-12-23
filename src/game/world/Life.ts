import * as THREE from 'three';
import { makeBox, type ColliderGrid } from '../core/Collision.ts';
import { makeRng } from '../core/math.ts';
import { newSample } from '../core/Path.ts';
import { ActorBatch, actorMaterial, PartKit, profile, T as G } from '../vehicles/parts.ts';
import { addPassenger } from '../vehicles/people.ts';
import type { Layout } from './Layout.ts';
import { WATER_LEVEL, zoneAt } from './mapData.ts';
import type { Region } from './region.ts';
import { pondDist, type TerrainModel } from './Terrain.ts';

const W = 0xffffff;
const tint = { tint: true, matte: true };

/** Grazing cow or goat: the head dips on a slow swing and the tail flicks. */
function grazer(goat: boolean) {
  const k = new PartKit();
  const s = goat ? 0.5 : 1;
  const leg = (goat ? 0.72 : 0.58) * s;
  const fat = goat ? 1 : 1.24;
  k.add(G.ball(0.34 * s, 0, leg + 0.24 * s, 0, 0.95 * fat, 0.98 * fat, 2.1, 10), W, tint);
  k.add(G.ball(0.3 * s, 0, leg + 0.36 * s, 0.5 * s, 0.85 * fat, 1.05, 0.9, 9), W, tint);
  if (!goat) {
    // The shoulder hump and hanging dewlap of the local zebu.
    k.add(G.ball(0.17, 0, leg + 0.63, 0.4, 0.75, 0.75, 1.6, 8), W, tint);
    k.add(G.box(0.05, 0.36, 0.34, 0, leg + 0.06, 0.78), W, tint);
  }
  k.add(G.ball(0.29 * s, 0, leg + 0.28 * s, -0.55 * s, 0.95 * fat, 1.12, 0.85, 9), W, tint);
  for (const x of [-1, 1]) for (const z of [-0.56, 0.52]) {
    k.add(G.bar([x * 0.17 * s, leg + 0.1 * s, z * s], [x * 0.17 * s, 0.05, z * s], 0.1 * s, 0.055 * s), W, tint);
    k.add(G.box(0.1 * s, 0.08 * s, 0.13 * s, x * 0.17 * s, 0.04 * s, z * s + 0.01), 0x241c16);
  }
  const neck = { anim: { y: leg + 0.42 * s, z: 0.62 * s, swing: 0.34 } };
  k.add(G.bar([0, leg + 0.42 * s, 0.62 * s], [0, leg + 0.12 * s, 1.1 * s], 0.17 * s, 0.11 * s), W, { ...tint, ...neck });
  k.add(G.ball(0.13 * s, 0, leg + 0.02 * s, 1.24 * s, 0.9, 0.95, 1.65, 8), W, { ...tint, ...neck });
  k.add(G.ball(0.085 * s, 0, leg - 0.07 * s, 1.4 * s, 1, 0.8, 0.9, 7), 0x4a372c, neck);
  for (const x of [-1, 1]) {
    k.add(G.ball(0.08 * s, x * 0.17 * s, leg + 0.14 * s, 1.12 * s, 1.5, 0.6, 0.5, 6), W, { ...tint, ...neck });
    k.add(G.bar([x * 0.07 * s, leg + 0.14 * s, 1.12 * s], [x * 0.12 * s, leg + 0.34 * s, 1.1 * s], 0.026 * s, 0.01), 0xd8cfb8, neck);
  }
  k.add(G.bar([0, leg + 0.42 * s, -0.8 * s], [0, leg - (goat ? -0.28 : 0.2) * s, -0.9 * s], 0.025 * s, 0.035 * s), W, { ...tint, anim: { y: leg + 0.42 * s, z: -0.8 * s, swing: -0.4 } });
  return k.build();
}

function duck() {
  const k = new PartKit();
  k.add(G.ball(0.13, 0, 0.06, 0, 0.9, 0.75, 1.6, 8), W, tint);
  k.add(G.bar([0, 0.1, 0.15], [0, 0.27, 0.2], 0.05, 0.04), W, tint);
  k.add(G.ball(0.06, 0, 0.3, 0.22, 1, 1, 1.1, 7), W, tint);
  k.add(G.box(0.05, 0.025, 0.08, 0, 0.29, 0.31), 0xe08a2a);
  k.add(G.bar([0, 0.1, -0.18], [0, 0.18, -0.27], 0.05, 0.015), W, tint);
  return k.build();
}

function egret() {
  const k = new PartKit();
  k.add(G.ball(0.12, 0, 0.55, 0, 0.8, 0.85, 1.7, 8), 0xfbfbf6);
  k.add(G.tube([[0, 0.6, 0.16], [0, 0.74, 0.27], [0, 0.86, 0.2], [0, 0.98, 0.26]], 0.026, 8, 5), 0xfbfbf6);
  k.add(G.ball(0.045, 0, 1.0, 0.28, 0.9, 0.9, 1.3, 6), 0xfbfbf6);
  k.add(G.bar([0, 1.0, 0.32], [0, 0.98, 0.47], 0.016, 0.004), 0xe0b23a);
  for (const s of [-1, 1]) k.add(G.bar([s * 0.04, 0.5, 0], [s * 0.04, 0, 0.01], 0.012), 0x23231f);
  return k.build();
}

/** Country boat with raised ends and a woven bamboo shelter amidships. */
function nouka() {
  const k = new PartKit();
  const side = [[-3.6, 0.75], [-2.4, 0.28], [0, 0.14], [2.4, 0.28], [3.9, 0.9], [3.6, 0.62], [2.3, -0.12], [0, -0.28], [-2.3, -0.12], [-3.4, 0.5]];
  k.add(profile(side, 1.25, 0.05, true), 0x3b2a1e);
  k.add(G.box(1.05, 0.05, 4.4, 0, 0.27, 0), 0x8a6a42);
  for (let i = 0; i < 6; i++) k.add(G.box(1.3, 0.05, 0.07, 0, 0.3, -1.9 + i * 0.78), 0x5b4128);
  k.add(new THREE.CylinderGeometry(0.72, 0.72, 1.9, 10, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, 0.32, -0.5), 0xb8935a);
  k.add(new THREE.CylinderGeometry(0.69, 0.69, 1.88, 10, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(-1, 1, 1).translate(0, 0.32, -0.5), 0x6e5330);
  addPassenger(k, 0, 0.72, -2.2, 0x3f74a8);
  k.add(G.bar([0.35, 1.25, -1.9], [1.35, -0.35, -2.9], 0.025), 0x8a6a42);
  k.add(G.box(0.24, 0.6, 0.03, 1.33, -0.3, -2.88), 0x8a6a42);
  return k.build();
}

interface Spot { x: number; y: number; z: number; rot: number; c: THREE.Color; r?: number; p: number }
interface Herd { name: keyof Herds; near: ActorBatch; far: ActorBatch; spots: Spot[]; reach: number; lod: number; motion: 'graze' | 'float' | 'swim' | 'still' }
const COATS = [0x9a6a48, 0x6e4a33, 0xe4dccd, 0x2f2722, 0xb99877, 0xeee9de].map((c) => new THREE.Color(c));
const o = newSample();
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const p = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);
const FLOCKS = 4;
const BIRDS = 13;

/** Seven numbers each: x, y, z, heading, coat, wander radius, phase. */
export interface Herds { cow: number[]; goat: number[]; egret: number[]; duck: number[]; boat: number[] }
/** Puts animals and boats into one square of the map. */
export function populateLife(L: Layout, T: TerrainModel, col: ColliderGrid, reg: Region, seed: number): Herds {
  const rng = makeRng(seed);
  const spot = (x: number, y: number, z: number, c = 0, r = 0) => [x, y, z, rng.range(0, 6.283), c, r, rng.range(0, 50)];

  const cows: number[] = [];
  const goats: number[] = [];
  const egrets: number[] = [];
  for (const e of reg.edges) {
    for (let s = e.a.R + 14; s < e.path.length - e.b.R - 14; s += rng.range(16, 44)) {
      e.path.at(s, o);
      if (!reg.has(o.x, o.z) || L.onBridge(e, s, 12)) continue;
      const zone = zoneAt(o.x, o.z);
      const sd = rng.chance(0.5) ? 1 : -1;
      const at = (off: number, along = 0) => [o.x + o.tz * off * sd + o.tx * along, o.z - o.tx * off * sd + o.tz * along];
      if (zone?.kind !== 'town' && rng.chance(0.42)) {
        const goat = rng.chance(zone ? 0.6 : 0.3);
        for (let i = 0, n = rng.int(1, 3); i < n; i++) {
          const [x, z] = at(e.hw + rng.range(4.5, 10), i * rng.range(2.4, 4));
          const y = T.height(x, z);
          const r = L.road(x, z, 14);
          if (!reg.has(x, z, 1) || y < -1.3 || (r && r.d < r.ref.hw + 3) || L.railIndex.nearest(x, z, 6)) continue;
          const box = makeBox(x, z, goat ? 0.7 : 1.4, goat ? 0.7 : 1.4, 0, y - 1, y + (goat ? 0.9 : 1.5), 'animal');
          if (!col.free(box, 0.6)) continue;
          col.add(box);
          (goat ? goats : cows).push(...spot(x, y - 0.02, z, rng.int(0, COATS.length - 1)));
        }
      }
      if (!zone) {
        for (let i = 0, n = rng.int(0, 3); i < n; i++) {
          const [x, z] = at(e.hw + rng.range(14, 60), rng.range(-9, 9));
          if (T.field(x, z) > 0.8) egrets.push(...spot(x, T.height(x, z), z));
        }
      }
    }
  }
  const ducks: number[] = [];
  for (const d of T.ponds) {
    if (!reg.has(d.x, d.z) || d.r < 9 || !rng.chance(0.75)) continue;
    for (let t = 0; t < 14; t++) {
      const a = rng.range(0, 6.283);
      const k = rng.range(0, 0.7) * d.r;
      const x = d.x + Math.sin(a) * k;
      const z = d.z + Math.cos(a) * k;
      if (pondDist(d, x, z) > -6) continue;
      for (let i = 0, n = rng.int(3, 6); i < n; i++) ducks.push(...spot(x + rng.range(-1.6, 1.6), WATER_LEVEL, z + rng.range(-1.6, 1.6), rng.pick([0, 2, 5, 5]), rng.range(0.8, 2.6)));
      break;
    }
  }
  const boats: number[] = [];
  for (const w of reg.waters) {
    if (w.hw < 7) continue;
    for (let s = 40; s < w.path.length - 40; s += rng.range(70, 150)) {
      w.path.at(s, o);
      if (!reg.has(o.x, o.z)) continue;
      if (L.bridges.some((k) => Math.hypot(k.x - o.x, k.z - o.z) < 26) || L.railIndex.nearest(o.x, o.z, 16)) continue;
      const moored = rng.chance(0.55);
      const off = (moored ? Math.max(0, w.hw - 3.2) : rng.range(-0.3, 0.3) * w.hw) * (rng.chance(0.5) ? 1 : -1);
      const b = spot(o.x + o.tz * off, WATER_LEVEL + 0.12, o.z - o.tx * off, 0, moored ? 0 : 5);
      b[3] = o.heading + (rng.chance(0.5) ? Math.PI : 0) + rng.range(-0.12, 0.12);
      boats.push(...b);
    }
  }
  return { cow: cows, goat: goats, egret: egrets, duck: ducks, boat: boats };
}

/** Animals, boats and birds. All of it is decoration spread by our own rules, not surveyed data. */
export class Life {
  private herds: Herd[] = [];
  private birds: THREE.InstancedMesh;
  private birdTime = { value: 0 };

  constructor(scene: THREE.Scene) {
    const mat = actorMaterial(1);
    const herd = (name: keyof Herds, g: THREE.BufferGeometry, reach: number, lod: number, motion: Herd['motion']) => {
      const near = new ActorBatch(g, 24, mat);
      const far = new ActorBatch(g.userData.lite as THREE.BufferGeometry, 48, mat, false);
      near.mesh.name = `life_${name}`;
      far.mesh.name = `life_${name}_far`;
      scene.add(near.mesh, far.mesh);
      this.herds.push({ name, near, far, spots: [], reach, lod, motion });
    };
    herd('cow', grazer(false), 190, 45, 'graze');
    herd('goat', grazer(true), 110, 30, 'graze');
    herd('egret', egret(), 170, 30, 'still');
    herd('duck', duck(), 85, 30, 'swim');
    herd('boat', nouka(), 260, 70, 'float');

    // A bird is two wings that beat about its spine; every flock circles its own patch of sky.
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0.46, 0, -0.06, 0, 0, -0.14, 0, 0, 0.16, 0, 0, -0.14, -0.46, 0, -0.06], 3));
    const bm = new THREE.MeshBasicMaterial({ color: 0x2c302f, side: THREE.DoubleSide });
    bm.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.birdTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `vec3 transformed = position;
        float ph = float(gl_InstanceID) * 1.7;
        transformed.y += abs(position.x) * (0.25 + 0.85 * sin(uT * (8.0 + mod(ph, 2.0)) + ph) * smoothstep(-0.5, 0.2, sin(uT * 0.7 + ph)));`);
    };
    this.birds = new THREE.InstancedMesh(g, bm, FLOCKS * BIRDS);
    this.birds.frustumCulled = false;
    this.birds.name = 'life_birds';
    scene.add(this.birds);
  }

  /** The animals of the squares around the rider. */
  setSpots(lists: Herds[]) {
    for (const h of this.herds) {
      h.spots = [];
      for (const l of lists) for (let a = l[h.name], i = 0; i < a.length; i += 7) h.spots.push({ x: a[i], y: a[i + 1], z: a[i + 2], rot: a[i + 3], c: COATS[a[i + 4]], r: a[i + 5], p: a[i + 6] });
    }
  }

  update(t: number, cam: THREE.Vector3, look: THREE.Vector3, night: number) {
    for (const h of this.herds) {
      h.near.begin();
      h.far.begin();
      for (const s of h.spots) {
        const dx = s.x - cam.x;
        const dz = s.z - cam.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > h.reach * h.reach || (d2 > 200 && dx * look.x + dz * look.z < -4)) continue;
        let { x, y, z, rot } = s;
        let roll = 0;
        let pitch = 0;
        let lean = 0;
        if (h.motion === 'graze') roll = (t + s.p) * 0.55 + Math.sin((t + s.p) * 0.31) * 1.6;
        else if (h.motion === 'swim') {
          const a = ((t + s.p) * 0.22) / s.r!;
          x += Math.sin(a) * s.r!;
          z += Math.cos(a) * s.r!;
          rot = a + Math.PI / 2;
          y += Math.sin((t + s.p) * 2.1) * 0.012;
        } else if (h.motion === 'float') {
          y += Math.sin((t + s.p) * 0.9) * 0.035;
          pitch = Math.sin((t + s.p) * 0.7) * 0.012;
          lean = Math.sin((t + s.p) * 1.1) * 0.03;
          const v = Math.sin((t + s.p) * 0.05) * s.r!;
          x += Math.sin(rot) * v;
          z += Math.cos(rot) * v;
        }
        m.compose(p.set(x, y, z), q.setFromAxisAngle(UP, rot), ONE);
        (d2 < h.lod * h.lod ? h.near : h.far).push(m, s.c, roll, 0, 0, 0, pitch, lean);
      }
      h.near.end();
      h.far.end();
    }
    // Birds roost at night.
    this.birds.visible = night < 0.6;
    if (!this.birds.visible) return;
    this.birdTime.value = t;
    const S = 420;
    for (let f = 0; f < FLOCKS; f++) {
      const w = t * (0.09 + f * 0.017) + f * 2.1;
      const R = 34 + f * 13;
      // Each flock belongs to a cell of a coarse grid around the camera, so it stays put while the rider passes.
      const cx = Math.round((cam.x - (f % 2) * 200) / S) * S + (f % 2) * 200;
      const cz = Math.round((cam.z - (f >> 1) * 200) / S) * S + (f >> 1) * 200;
      for (let i = 0; i < BIRDS; i++) {
        const a = w - i * 0.045 - (i % 3) * 0.02;
        const r = R + ((i * 7) % 5) * 1.7;
        m.makeRotationY(a + Math.PI / 2).setPosition(cx + Math.sin(a) * r, 24 + f * 7 + ((i * 5) % 7) * 0.8 + Math.sin(w * 3 + i) * 1.2, cz + Math.cos(a) * r);
        this.birds.setMatrixAt(f * BIRDS + i, m);
      }
    }
    this.birds.instanceMatrix.needsUpdate = true;
  }
}
