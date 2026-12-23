import * as THREE from 'three';
import { clamp, damp, makeRng } from '../core/math.ts';
import { newSample } from '../core/Path.ts';
import { ActorBatch, actorMaterial } from '../vehicles/parts.ts';
import { CLOTH, personGeometry, WALKERS } from '../vehicles/people.ts';
import { zoneAt } from '../world/mapData.ts';
import type { Edge, Node } from '../world/Layout.ts';
import type { World } from '../world/World.ts';

/** x0/x1: where a zebra crossing sits just beyond the start or end of this footpath, if one does. */
interface Walk { e: Edge; s0: number; s1: number; side: number; x0?: number; x1?: number; twin?: Walk }
interface Ped { w: Walk; s: number; dir: number; v: number; off: number; shy: number; kind: number; color: THREE.Color; roll: number; x: number; y: number; z: number; h: number; pause: number; cross: { s: number; k: number; from: number; to: Walk } | null }
/** Which clothes turn up how often. */
const MIX = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6];
const NEAR = 38;
const REACH = 190;
const o = newSample();
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const p = new THREE.Vector3();
const sc = new THREE.Vector3();

/** People use the verge beside built-up roads only; they never step into a lane. */
export class Pedestrians {
  world: World;
  walks: Walk[] = [];
  peds: Ped[] = [];
  target = 34;
  /** Those on a zebra crossing; traffic gives way to them. */
  crossing: { x: number; z: number }[] = [];
  cars: { x: number; z: number; v: number; heading: number }[] = [];
  onBump: () => void = () => {};
  private cool = 0;
  private rng = makeRng(909);
  private batches: ActorBatch[];
  private lite: ActorBatch[];
  private spots: { w: Walk; s: number; x: number; z: number; k: number }[] = [];
  private around = { x: 1e9, z: 1e9, list: [] as Pedestrians['spots'] };

  constructor(world: World) {
    this.world = world;
    const mat = actorMaterial(4.1);
    this.lite = [];
    this.batches = WALKERS.map((k) => {
      const g = personGeometry(k);
      const b = new ActorBatch(g, 40, mat);
      const far = new ActorBatch(g.userData.lite as THREE.BufferGeometry, 60, mat, false);
      b.mesh.name = `ped_${k}`;
      far.mesh.name = `ped_${k}_far`;
      world.scene.add(b.mesh, far.mesh);
      this.lite.push(far);
      return b;
    });
    const L = world.layout;
    const zebra = (n: Node, e: Edge) => n.signal || (e.type === 'town' && n.arms.length > 2 && n.arms.every((k) => k.e.type === 'town' || k.e.type === 'highway'));
    for (const e of L.edges) {
      if (e.type === 'lane') continue;
      for (const side of [1, -1]) {
        let start = -1;
        const end = e.path.length - e.b.R - 4;
        for (let s = e.a.R + 4; s <= end + 3; s += 3) {
          e.path.at(s, o);
          const off = (e.hw + 1.45) * side;
          const x = o.x + o.tz * off;
          const z = o.z - o.tx * off;
          const good = s <= end && !!zoneAt(o.x, o.z) && !L.onBridge(e, s, 5) && !e.crossings.some((c) => Math.abs(c.s - s) < c.clear + 5) && !world.colliders.near(x, z).some((b) => b.r > 0.6 && Math.abs((x - b.x) * b.c - (z - b.z) * b.s) < b.hx + 0.35 && Math.abs((x - b.x) * b.s + (z - b.z) * b.c) < b.hz + 0.35);
          if (good && start < 0) start = s;
          if (!good && start >= 0) {
            if (s - start > 18) {
              const w: Walk = { e, s0: start, s1: s - 3, side };
              if (w.s0 < e.a.R + 8 && zebra(e.a, e)) w.x0 = e.a.R + 1.9;
              if (w.s1 > end - 5 && zebra(e.b, e)) w.x1 = e.path.length - e.b.R - 1.9;
              this.walks.push(w);
            }
            start = -1;
          }
        }
      }
    }
    for (const w of this.walks) if (w.x0 !== undefined || w.x1 !== undefined) w.twin = this.walks.find((k) => k.e === w.e && k.side !== w.side && ((w.x0 !== undefined && k.x0 !== undefined) || (w.x1 !== undefined && k.x1 !== undefined)));
    for (const w of this.walks) {
      if (w.twin?.x0 === undefined) w.x0 = undefined;
      if (w.twin?.x1 === undefined) w.x1 = undefined;
      // Shopping streets are crowded; village roads have the odd walker.
      for (let s = w.s0; s < w.s1; s += 6) {
        w.e.path.at(s, o);
        const z = zoneAt(o.x, o.z);
        const core = z?.kind === 'town' && Math.hypot(z.x - o.x, z.z - o.z) < z.r * 0.75;
        this.spots.push({ w, s, x: o.x, z: o.z, k: core ? (w.e.type === 'rural' ? 0.6 : 1) : z?.kind === 'town' ? 0.55 : 0.3 });
      }
    }
  }

  /** Nothing close enough to reach the crossing before we are over it. */
  private safe(x: number, z: number, half: number, pl: { x: number; z: number; vx: number; vz: number }) {
    if (Math.hypot(pl.x - x, pl.z - z) < 7 + half + Math.hypot(pl.vx, pl.vz) * 4) return false;
    return !this.cars.some((c) => {
      const dx = x - c.x;
      const dz = z - c.z;
      const d = Math.hypot(dx, dz);
      if (d < half + 6) return true;
      return d < half + 7 + c.v * 5 && dx * Math.sin(c.heading) + dz * Math.cos(c.heading) > 0;
    });
  }

  private spawn(px: number, pz: number, min: number, max: number, look?: THREE.Vector3) {
    const { rng, around: a } = this;
    if (Math.hypot(a.x - px, a.z - pz) > 10) {
      a.x = px;
      a.z = pz;
      const here = this.world.layout.road(px, pz, 30)?.ref;
      const seen = (e: Edge) => here && (e === here || e.a === here.a || e.a === here.b || e.b === here.a || e.b === here.b);
      a.list = [];
      for (const k of this.spots) if (Math.hypot(k.x - px, k.z - pz) < 160) for (let n = k.w.e === here ? 5 : seen(k.w.e) ? 2 : 1; n > 0; n--) a.list.push(k);
    }
    if (!a.list.length) return;
    // A quiet road stays quiet: the number of people follows how much footpath there is.
    if (this.peds.length > a.list.length * 0.5) return;
    for (let i = 0; i < 20; i++) {
      const c = rng.pick(a.list);
      if (!rng.chance(c.k)) continue;
      const { w } = c;
      const s = Math.min(w.s1, c.s + rng.range(0, 6));
      w.e.path.at(s, o);
      const d = Math.hypot(o.x - px, o.z - pz);
      if (d < min || d > max) continue;
      // Nobody materialises in plain view.
      if (look && d < 112 && (o.x - px) * look.x + (o.z - pz) * look.z > 0) continue;
      this.peds.push({ w, s, dir: rng.chance(0.5) ? 1 : -1, v: rng.range(0.95, 1.45), off: rng.range(1.15, 1.75), shy: 0, kind: rng.pick(MIX), color: rng.pick(CLOTH), roll: rng.range(0, 6), x: o.x, y: o.y, z: o.z, h: 0, pause: 0, cross: null });
      return;
    }
  }

  fill(px: number, pz: number) {
    this.peds.length = 0;
    for (let i = 0; i < 700 && this.peds.length < this.target; i++) this.spawn(px, pz, 6, i % 3 ? 75 : 145);
  }

  update(dt: number, pl: { x: number; z: number; vx: number; vz: number }, look: THREE.Vector3) {
    this.cool -= dt;
    for (let i = this.peds.length - 1; i >= 0; i--) if (Math.hypot(this.peds[i].x - pl.x, this.peds[i].z - pl.z) > 155) this.peds.splice(i, 1);
    for (let i = 0; i < 2 && this.peds.length < this.target; i++) this.spawn(pl.x, pl.z, 34, 148, look);
    this.crossing.length = 0;
    const sp = Math.hypot(pl.vx, pl.vz);
    for (const k of this.peds) {
      const dx = k.x - pl.x;
      const dz = k.z - pl.z;
      const d = Math.hypot(dx, dz);
      const danger = d < 2.2 + sp * 0.75 && sp > 2 && (dx * pl.vx + dz * pl.vz) / (d * sp || 1) > 0.55;
      k.shy = damp(k.shy, danger ? 0.72 : 0, danger ? 9 : 1.5, dt);
      k.pause = Math.max(0, k.pause - dt);
      if (this.rng.next() < dt * 0.02) k.pause = this.rng.range(1, 4);
      const v = k.pause > 0 || danger ? 0 : k.v;
      const hw = k.w.e.hw;
      const x = k.cross;
      if (x) {
        // On the zebra: walk briskly across, waiting only for a rider who does not stop.
        const near = d < 3 + sp * 0.9 && sp > 2 && danger;
        const step = near ? 0 : 1.6 * dt;
        k.roll += step;
        k.s = damp(k.s, x.s, 2.5, dt);
        x.k += step / (2 * (hw + k.off));
        if (x.k >= 1) {
          k.w = x.to;
          k.dir = x.s < (k.w.s0 + k.w.s1) / 2 ? 1 : -1;
          k.cross = null;
        }
      } else {
        k.s += v * k.dir * dt;
        k.roll += v * dt;
        if (k.s > k.w.s1 || k.s < k.w.s0) {
          const zebra = k.s > k.w.s1 ? k.w.x1 : k.w.x0;
          k.s = clamp(k.s, k.w.s0, k.w.s1);
          let go = false;
          if (zebra !== undefined && k.w.twin && this.rng.chance(0.7)) {
            k.w.e.path.at(zebra, o);
            go = this.safe(o.x, o.z, hw, pl);
            // Not clear yet: stand at the kerb and look again.
            if (!go && this.rng.chance(0.8)) k.pause = 0.8;
            else if (go) k.cross = { s: zebra, k: 0, from: k.w.side, to: k.w.twin };
          }
          if (!go && k.pause <= 0) k.dir *= -1;
        }
      }
      k.w.e.path.at(k.s, o);
      const off = k.cross ? (hw + k.off) * k.cross.from * (1 - 2 * k.cross.k) : (hw + k.off + k.shy) * k.w.side;
      k.x = o.x + o.tz * off;
      k.z = o.z - o.tx * off;
      if (k.cross) this.crossing.push({ x: k.x, z: k.z });
      const ht = k.cross ? Math.atan2(-o.tz * k.cross.from, o.tx * k.cross.from) : danger ? Math.atan2(-dx, -dz) : o.heading + (k.dir > 0 ? 0 : Math.PI);
      let dh = ht - k.h;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      k.h += dh * Math.min(1, dt * 6);
      if (d < 0.62 && this.cool <= 0) {
        this.cool = 1.5;
        this.onBump();
      }
      k.y = k.cross ? o.y + 0.02 : k.w.e.type !== 'rural' && this.world.layout.walkway(k.w.e, k.s) ? 0.14 : Math.max(this.world.terrain.height(k.x, k.z), -0.24);
    }
  }

  draw(cam: THREE.Vector3, look: THREE.Vector3) {
    this.batches.forEach((b) => b.begin());
    this.lite.forEach((b) => b.begin());
    for (const k of this.peds) {
      const dx = k.x - cam.x;
      const dz = k.z - cam.z;
      const d = Math.hypot(dx, dz);
      if (d > REACH || (d > 12 && dx * look.x + dz * look.z < -2)) continue;
      m.compose(p.set(k.x, k.y, k.z), q.setFromAxisAngle(UP, k.h), sc.setScalar((WALKERS[k.kind] === 'student' ? 0.82 : 0.94) + ((k.kind * 7 + k.off * 10) % 1) * 0.1));
      (d < NEAR ? this.batches : this.lite)[k.kind].push(m, k.color, k.roll, 0);
    }
    this.batches.forEach((b) => b.end());
    this.lite.forEach((b) => b.end());
  }
}
