import * as THREE from 'three';
import type { Batcher } from '../core/Batcher.ts';
import { INFO } from './institutions.ts';
import { makeBox, type ColliderGrid } from '../core/Collision.ts';
import { newSample } from '../core/Path.ts';
import type { AtlasInfo } from './buildings.ts';
import { isRiver, type Edge, type Layout, type Node } from './Layout.ts';
import { CHUNK, PLACES } from './mapData.ts';
import type { Region } from './region.ts';
import type { TerrainModel } from './Terrain.ts';
import type { Textures } from './textures.ts';

export interface SignalHead { node: Node; edge: Edge; x: number; z: number; rot: number }
interface Sign { x: number; z: number; rot: number; name: string; w: number; h: number; y: number }
const o = newSample();

/** Every road sign and name board, worked out once from the road network. */
export function planSigns(L: Layout, uv: AtlasInfo['uv']): Map<string, Sign[]> {
  const out = new Map<string, Sign[]>();
  /** Sign on the left verge for traffic travelling in direction `dir` at arc length s. */
  const verge = (e: Edge, s: number, dir: number, name: string, w: number, h: number, y: number, off = 2) => {
    if (s < 4 || s > e.path.length - 4 || L.onBridge(e, s, 2) || !uv[name]) return;
    e.path.at(s, o);
    const tx = o.tx * dir;
    const tz = o.tz * dir;
    const x = o.x + tz * (e.hw + off);
    const z = o.z - tx * (e.hw + off);
    const k = `${Math.floor(x / CHUNK)}|${Math.floor(z / CHUNK)}`;
    const l = out.get(k) ?? [];
    if (l.some((q) => Math.hypot(q.x - x, q.z - z) < 1.5)) return;
    l.push({ x, z, rot: Math.atan2(-tx, -tz), name, w, h, y });
    out.set(k, l);
  };
  for (const e of L.edges) {
    for (const c of e.crossings) if (c.gated) for (const d of [1, -1]) verge(e, c.s - d * (c.clear + 40), d, 'rail', 0.9, 0.9, 1.7);
    if (e.path.length > 150 && e.type !== 'lane' && (e.type !== 'rural' || e.path.length > 500)) {
      verge(e, e.a.R + 22, 1, `speed${e.label}`, 0.8, 0.8, 1.8);
      verge(e, e.path.length - e.b.R - 22, -1, `speed${e.label}`, 0.8, 0.8, 1.8);
    }
    for (const br of e.bridges) if (isRiver(br.water) && e.type !== 'lane') for (const d of [1, -1]) verge(e, br.s - d * (br.half + 14), d, 'name_dakatia', 1.9, 0.7, 1.3, 1.9);
  }
  /** Board on arm `e` of junction `n`, facing traffic that is arriving there. */
  const arrive = (n: Node, e: Edge, name: string, w: number, h: number, y: number, back: number) => {
    const atB = e.b === n;
    const k = Math.min(back, e.path.length * 0.4);
    verge(e, atB ? e.path.length - e.b.R - k : e.a.R + k, atB ? 1 : -1, name, w, h, y, 2.9);
  };
  const mor = L.nodeNear(381, 341);
  for (const { e, ang } of mor.arms) {
    if (e.type === 'highway') arrive(mor, e, Math.cos(ang) > 0 ? 'dirN' : 'dirS', 3.2, 1.64, 2.1, 36);
    else arrive(mor, e, Math.sin(ang) > 0 ? 'dirW' : 'dirE', 3.2, 1.64, 2.1, 30);
  }
  for (const e of L.edges) {
    if (e.type !== 'highway') continue;
    if (e.a.exit) verge(e, 150, 1, 'welcome', 3.4, 0.86, 2.3, 2.6);
    if (e.b.exit) verge(e, e.path.length - 150, -1, 'welcome', 3.4, 0.86, 2.3, 2.6);
  }
  for (const p of PLACES) {
    // No board for a school whose place is only known as a village: it would point at the wrong house.
    if (INFO[p.id]?.conf === 'village') continue;
    if (p.union && p.kind !== 'village' && p.kind !== 'market' && p.kind !== 'transport' && p.kind !== 'railway') {
      // A school or hospital is announced on the road that passes it, not at the next junction.
      const r = L.road(p.x, p.z, 150);
      if (r) for (const d of [1, -1]) verge(r.ref, r.s - d * 24, d, `name_${p.id}`, 1.9, 0.7, 1.5, 2.4);
      continue;
    }
    const n = L.nodeNear(p.x, p.z);
    if (Math.hypot(n.x - p.x, n.z - p.z) > 420) continue;
    for (const e of n.arms.map((a) => a.e).filter((e) => e.type !== 'lane' && e.path.length > 60).slice(0, 3)) arrive(n, e, `name_${p.id}`, 1.9, 0.7, 1.5, 55);
  }
  return out;
}

/** Electricity poles and wires, street lamps and signs of one square of the map. */
export function buildProps(b: Batcher, L: Layout, T: TerrainModel, col: ColliderGrid, uv: AtlasInfo['uv'], reg: Region, signs: Sign[]) {
  const wires: number[] = [];
  const lamps: number[] = [];
  const wire = (a: number[], c: number[]) => {
    const N = 5;
    for (let i = 0; i < N; i++) for (const t of [i / N, (i + 1) / N]) wires.push(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - 4 * 0.75 * t * (1 - t), a[2] + (c[2] - a[2]) * t);
  };
  const clearOf = (e: Edge, s: number) => !L.onBridge(e, s, 3) && !e.crossings.some((c) => Math.abs(c.s - s) < c.clear + 5);
  const GAP = 36;
  for (const e of reg.edges) {
    if (e.type === 'lane' && e.id % 2) continue;
    const urban = e.type === 'highway' || e.type === 'town';
    const sd = e.id % 2 ? 1 : -1;
    const n = Math.floor((e.path.length - e.a.R - e.b.R - 16) / GAP);
    const pole = (i: number) => {
      const s = e.a.R + 8 + i * GAP;
      if (i < 0 || !clearOf(e, s)) return null;
      e.path.at(s, o);
      const off = (e.hw + 2.45) * sd;
      const x = o.x + o.tz * off;
      const z = o.z - o.tx * off;
      const r = L.road(x, z, 7);
      if (r && r.d < r.ref.hw + 0.5) return null; // the verge of one road can be the middle of another
      return { x, z, y: Math.max(T.height(x, z), -1.2) - 0.1, ry: o.y, rot: o.heading };
    };
    const tips = (p: NonNullable<ReturnType<typeof pole>>) => [-0.75, 0.75, 0].map((u, k) => [p.x + u * Math.cos(p.rot), p.y + (k === 2 ? 7.78 : 7.74), p.z - u * Math.sin(p.rot)]);
    for (let i = 0; i <= n; i++) {
      const p = pole(i);
      if (!p || !reg.has(p.x, p.z)) continue;
      const { x, y, z, rot } = p;
      col.add(makeBox(x, z, 0.36, 0.36, 0, y, y + 8, 'pole'));
      b.at(x, y, z, rot);
      b.lvl = 'B';
      b.box('plaster', 0, 0, 0, 0.24, 8.2, 0.24, 0xbab6aa);
      b.lvl = 'N';
      b.box('plain', 0, 7.5, 0, 1.7, 0.1, 0.1, 0x5b4632, 0.25, false);
      b.box('plain', 0, 6.7, 0, 1.2, 0.09, 0.09, 0x5b4632, 0.25, false);
      for (const u of [-0.75, 0.75, 0]) b.cyl('plain', u, 7.6, 0, 0.04, 0.05, 0.16, 5, 0xe9ece8);
      if (i % 5 === 2) {
        b.cyl('plain', 0.34 * sd, 5.1, 0, 0.3, 0.3, 0.85, 10, 0x7f8a86);
        b.box('plain', 0.1 * sd, 5.4, 0, 0.3, 0.1, 0.1, 0x444444);
      }
      if (urban || i % 3 === 1) {
        b.bar('plain', [0, 6.1, 0], [-1.9 * sd, 6.6, 0], 0.035, 0x7d8284, 4);
        b.box('plain', -2.05 * sd, 6.56, 0, 0.62, 0.09, 0.2, 0x4c5154);
        b.lvl = 'A';
        b.box('lamp', -2.05 * sd, 6.52, 0, 0.5, 0.05, 0.15, 0xfff4da, 1, false);
        lamps.push(x - Math.cos(rot) * 3.6 * sd, p.ry + 0.04, z + Math.sin(rot) * 3.6 * sd);
      }
      const prev = pole(i - 1);
      if (prev) {
        const pts = tips(p);
        tips(prev).forEach((q, k) => wire(q, pts[k]));
      }
    }
  }
  b.lvl = 'N';
  for (const { x, z, rot, name, w, h, y } of signs) {
    if ([-w / 2, 0, w / 2].some((u) => { const r = L.road(x + u * Math.cos(rot), z - u * Math.sin(rot), 7); return r && r.d < r.ref.hw + 0.2; })) continue;
    const gy = Math.max(T.height(x, z), -0.9);
    b.at(x, gy, z, rot);
    const wide = w > 1.2;
    for (const u of wide ? [-w * 0.38, w * 0.38] : [0]) b.cyl('plain', u, 0, -0.06, 0.05, 0.05, y + h * 0.9, 6, 0x9a9ea0);
    b.lvl = 'B';
    b.quad(name.startsWith('name_') ? 'names' : 'atlas', [-w / 2, y, 0], [w / 2, y, 0], [w / 2, y + h, 0], [-w / 2, y + h, 0], 0xffffff, uv[name]);
    b.quad('plain', [w / 2, y, -0.03], [-w / 2, y, -0.03], [-w / 2, y + h, -0.03], [w / 2, y + h, -0.03], 0x6e7375);
    b.lvl = 'N';
    col.add(makeBox(x, z, wide ? w * 0.85 : 0.3, 0.3, rot, gy, gy + 3, 'pole'));
  }
  b.lvl = 'A';
  b.at(0, 0, 0);
  return { wires, lamps };
}

/** Where the traffic lights stand, with their posts. */
export function signalPosts(L: Layout, each: (x: number, z: number, rot: number, n: Node, e: Edge) => void) {
  for (const n of Object.values(L.nodes)) {
    if (!n.signal) continue;
    for (const { e } of n.arms) {
      if (e.type === 'lane') continue;
      const out = e.a === n;
      e.path.at(out ? n.R + 5 : e.path.length - n.R - 5, o);
      const d = out ? -1 : 1; // travel direction of approaching traffic along the edge
      const tx = o.tx * d;
      const tz = o.tz * d;
      each(o.x + tz * (e.hw + 0.9), o.z - tx * (e.hw + 0.9), Math.atan2(-tx, -tz), n, e);
    }
  }
}
export function buildSignals(b: Batcher, L: Layout, col: ColliderGrid) {
  signalPosts(L, (x, z, rot) => {
    b.at(x, -0.2, z, rot);
    b.cyl('plain', 0, 0, 0, 0.08, 0.11, 4.6, 8, 0x4a5053);
    b.box('plain', 0, 3.3, 0.02, 0.42, 1.22, 0.24, 0x16181a);
    b.box('plain', 0, 3.22, -0.12, 0.6, 1.38, 0.04, 0xe2c12c);
    for (let k = 0; k < 3; k++) b.box('plain', 0, 3.72 + k * 0.38 - 0.24, 0.2, 0.3, 0.03, 0.16, 0x16181a, 0.25, false);
    col.add(makeBox(x, z, 0.4, 0.4, 0, -1, 5, 'pole'));
  });
  b.at(0, 0, 0);
}

/** The parts of the street furniture that change while the game runs: signal bulbs and pools of lamplight. */
export class Props {
  heads: SignalHead[] = [];
  private bulbs: THREE.InstancedMesh;
  private pools: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private last = '';
  static MAX = 1400;

  constructor(scene: THREE.Scene, L: Layout, tex: Textures) {
    signalPosts(L, (x, z, rot, node, edge) => this.heads.push({ node, edge, x, z, rot }));
    this.bulbs = new THREE.InstancedMesh(new THREE.CircleGeometry(0.13, 14), new THREE.MeshBasicMaterial(), this.heads.length * 3);
    const m = new THREE.Matrix4();
    this.heads.forEach((h, i) => {
      for (let k = 0; k < 3; k++) {
        m.makeRotationY(h.rot).setPosition(h.x + Math.sin(h.rot) * 0.15, -0.2 + 3.51 + k * 0.38, h.z + Math.cos(h.rot) * 0.15);
        this.bulbs.setMatrixAt(i * 3 + k, m);
        this.bulbs.setColorAt(i * 3 + k, new THREE.Color(0x111111));
      }
    });
    this.bulbs.computeBoundingSphere();
    scene.add(this.bulbs);
    // Fake light pools: far cheaper than real lamps on integrated GPUs.
    this.pools = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(19, 19).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: tex.glow, color: 0xffc77a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }),
      Props.MAX,
    );
    this.pools.material.onBeforeCompile = (sh) => {
      sh.uniforms.uNoise = { value: tex.ground };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (instanceMatrix * vec4(position, 1.0)).xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWp; uniform sampler2D uNoise;').replace('#include <map_fragment>', `
        float r = length(vMapUv - 0.5) * 2.0;
        float n = texture2D(uNoise, vWp * 0.37).r * 0.6 + texture2D(uNoise, vWp * 0.06).r * 0.4;
        diffuseColor.a *= pow(max(1.0 - r, 0.0), 1.35) * (0.45 + 0.95 * n);`);
    };
    this.pools.count = 0;
    this.pools.frustumCulled = false;
    this.pools.visible = false;
    scene.add(this.pools);
  }

  setLamps(lists: ArrayLike<number>[]) {
    const m = new THREE.Matrix4();
    let n = 0;
    for (const l of lists) for (let i = 0; i < l.length && n < Props.MAX; i += 3) this.pools.setMatrixAt(n++, m.makeTranslation(l[i], l[i + 1], l[i + 2]));
    this.pools.count = n;
    this.pools.instanceMatrix.needsUpdate = true;
  }

  setNight(n: number) {
    this.pools.visible = n > 0.4;
    this.pools.material.opacity = Math.max(0, n - 0.3) * 0.42;
  }

  /** state(node, edge) -> 0 red, 1 amber, 2 green */
  updateSignals(state: (n: Node, e: Edge) => number) {
    const s = this.heads.map((h) => state(h.node, h.edge));
    const key = s.join('');
    if (key === this.last) return;
    this.last = key;
    const c = new THREE.Color();
    s.forEach((v, i) => {
      this.bulbs.setColorAt(i * 3, c.set(v === 2 ? 0x2bff6a : 0x0c2414));
      this.bulbs.setColorAt(i * 3 + 1, c.set(v === 1 ? 0xffb52b : 0x2a2008));
      this.bulbs.setColorAt(i * 3 + 2, c.set(v === 0 ? 0xff3322 : 0x2a0b08));
    });
    this.bulbs.instanceColor!.needsUpdate = true;
  }
}
