import * as THREE from 'three';
import { makeBox, type Box } from '../core/Collision.ts';
import { makeRng } from '../core/math.ts';
import { newSample } from '../core/Path.ts';
import { ActorBatch, actorMaterial, PartKit, profile, T } from '../vehicles/parts.ts';
import type { Crossing, Layout } from './Layout.ts';

const GAP = 0.9;
const LOCO = 15.5;
const COACH = 17;
const o = newSample();
const m = new THREE.Matrix4();
const e = new THREE.Euler(0, 0, 0, 'YXZ');
const q = new THREE.Quaternion();
const p = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);

function loco() {
  const k = new PartKit();
  k.add(T.box(2.6, 0.5, 15.4, 0, 1.05, 0), 0x23272a);
  k.add(profile([[-7.4, 1.3], [2.6, 1.3], [2.6, 3.35], [-7.4, 3.35]], 1.9, 0.1), 0x1f5a3c);
  k.add(profile([[2.6, 1.3], [5.6, 1.3], [5.5, 3.95], [2.6, 3.95]], 2.6, 0.1), 0x1f5a3c);
  k.add(profile([[5.6, 1.3], [7.5, 1.3], [7.4, 2.75], [5.6, 2.85]], 2.0, 0.12), 0x1f5a3c);
  k.add(T.box(2.64, 0.36, 3.0, 0, 1.9, 4.1), 0xf0c02c);
  k.add(T.box(1.96, 0.3, 10, 0, 1.9, -2.4), 0xf0c02c);
  k.add(T.box(2.02, 0.3, 1.9, 0, 1.9, 6.5), 0xf0c02c);
  k.add(T.box(2.2, 0.75, 0.05, 0, 3.4, 5.6), 0x14202a);
  for (const s of [-1, 1]) {
    k.add(T.box(0.05, 0.7, 1.9, s * 1.31, 3.35, 4.1), 0x14202a);
    for (let i = 0; i < 7; i++) k.add(T.box(0.03, 1.1, 0.9, s * 0.97, 2.75, -6.6 + i * 1.3), 0x184a31);
    k.add(T.bar([s * 1.2, 2.2, -7.4], [s * 1.2, 2.2, 2.6], 0.03), 0xe8e4d6);
    k.add(T.ball(0.16, s * 0.6, 2.1, 7.5, 1, 1, 0.5), 0xfff3d2, { glow: 1 });
  }
  k.add(T.ball(0.24, 0, 3.7, 5.6, 1, 1, 0.6), 0xfff3d2, { glow: 1 });
  k.add(T.box(2.5, 0.5, 0.3, 0, 0.75, 7.75), 0xb7262c);
  for (const z of [-5, 5]) for (const d of [-1.5, 0, 1.5]) for (const s of [-1, 1]) k.add(T.axle(0.46, 0.14, s * 0.55, 0.47, z + d), 0x2b2b2b, { anim: { y: 0.47, z: z + d, rate: 2.1 } });
  for (const z of [-5, 5]) k.add(T.box(2.0, 0.42, 4.4, 0, 0.62, z), 0x17191a);
  for (const z of [-5, -3, -1]) k.add(T.cyl(0.5, 0.5, 0.18, 0, 3.4, z, 12), 0x2f3437);
  return k.build();
}

/** Bangladesh Railway style coach: green body, red band, cream window line. */
function coach() {
  const k = new PartKit();
  k.add(T.box(2.5, 0.35, 16.6, 0, 0.98, 0), 0x202325);
  k.add(profile([[-8.4, 1.12], [8.4, 1.12], [8.4, 3.45], [-8.4, 3.45]], 2.72, 0.08), 0xffffff, { tint: true });
  k.add(T.cyl(1.36, 1.36, 16.7, 0, -8.35, 0, 14).rotateX(Math.PI / 2).scale(1, 0.42, 1).translate(0, 3.4, 0), 0xa8adaf);
  k.add(T.box(2.75, 0.3, 16.6, 0, 1.65, 0), 0xc2302b);
  k.add(T.box(2.76, 0.08, 16.6, 0, 1.86, 0), 0xf0e6c8);
  for (let i = 0; i < 9; i++) k.add(T.box(2.77, 0.78, 0.95, 0, 2.55, -6 + i * 1.5), 0x18242b);
  for (const z of [-7.55, 7.55]) k.add(T.box(2.78, 1.95, 0.75, 0, 2.2, z), 0x123c28);
  for (const z of [-5.8, 5.8]) {
    k.add(T.box(1.9, 0.36, 2.9, 0, 0.6, z), 0x17191a);
    for (const d of [-0.95, 0.95]) for (const s of [-1, 1]) k.add(T.axle(0.43, 0.13, s * 0.55, 0.44, z + d), 0x2b2b2b, { anim: { y: 0.44, z: z + d, rate: 2.3 } });
  }
  return k.build();
}

/** Runs trains and drives the level-crossing gates. */
export class Railway {
  layout: Layout;
  route = 0;
  s = -400;
  speed = 15;
  dir = 1;
  wait = 6;
  cars = 7;
  boxes: Box[] = [];
  nearest = { d: 1e9, x: 0, z: 0 };
  hornAt: Crossing | null = null;
  private rng = makeRng(77);
  private loco: ActorBatch;
  private coach: ActorBatch;
  private arms: { c: Crossing; mesh: THREE.Group; a: number; box: Box; lamps: THREE.Mesh[] }[] = [];
  private roll = 0;
  private red = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
  private off = new THREE.MeshBasicMaterial({ color: 0x3a0f0b });
  private tint = new THREE.Color(0x1d6a45);
  time = 0;
  private age = 0;
  onHorn: (x: number, z: number) => void = () => {};

  constructor(scene: THREE.Scene, layout: Layout) {
    this.layout = layout;
    const mat = actorMaterial();
    this.loco = new ActorBatch(loco(), 1, mat);
    this.coach = new ActorBatch(coach(), 26, mat);
    scene.add(this.loco.mesh, this.coach.mesh);
    for (let i = 0; i < this.cars + 1; i++) this.boxes.push(makeBox(0, 0, 2.9, i ? COACH : LOCO, 0, -1, 4, 'train'));

    const stripes = document.createElement('canvas');
    stripes.width = 256;
    stripes.height = 16;
    const x = stripes.getContext('2d')!;
    for (let i = 0; i < 8; i++) {
      x.fillStyle = i % 2 ? '#f6f3ea' : '#c8281e';
      x.fillRect(i * 32, 0, 32, 16);
    }
    const tex = new THREE.CanvasTexture(stripes);
    tex.colorSpace = THREE.SRGBColorSpace;
    const armMat = new THREE.MeshLambertMaterial({ map: tex });
    for (const c of layout.crossings) {
      if (!c.gated) continue;
      for (const d of [1, -1]) {
        c.edge.path.at(c.s - d * c.clear, o);
        const tx = o.tx * d;
        const tz = o.tz * d;
        const w = c.edge.hw + 0.7;
        const g = new THREE.Group();
        g.position.set(o.x + tz * (c.edge.hw + 0.9), 0.85, o.z - tx * (c.edge.hw + 0.9));
        g.rotation.y = Math.atan2(tx, tz);
        // Local +x is the driver's left, so the arm reaches towards -x over the approach lane.
        const arm = new THREE.Mesh(new THREE.BoxGeometry(w, 0.11, 0.07).translate(-w / 2, 0, 0), armMat);
        arm.castShadow = true;
        arm.name = 'arm';
        const lamps = [-0.3, 0.3].map((u) => {
          const l = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12).rotateY(Math.PI), this.off);
          l.position.set(u, 1.3, -0.17);
          g.add(l);
          return l;
        });
        g.add(arm);
        scene.add(g);
        const bx = o.x + tz * (c.edge.hw + 0.9 - w / 2);
        const bz = o.z - tx * (c.edge.hw + 0.9 - w / 2);
        const box = makeBox(bx, bz, w, 0.25, g.rotation.y, 0, 1.4, 'gate');
        box.active = false;
        this.arms.push({ c, mesh: g, a: 1.35, box, lamps });
      }
    }
    // Wagons resting on the loop line.
    this.parked();
  }

  parkedBoxes: Box[] = [];
  private parked() {
    // Rakes standing in the real yard, on tracks no running train uses.
    let left = 14;
    // The junction's yard first; the lines run on for kilometres beyond it.
    const yard = [...this.layout.rails].sort((a, b) => Math.hypot(a.path.px[0] - 330, a.path.pz[0] + 1479) - Math.hypot(b.path.px[0] - 330, b.path.pz[0] + 1479));
    for (const r of yard) {
      if (r.main || r.path.length < 150 || left <= 0) continue;
      const n = Math.min(left, this.rng.int(2, 4));
      for (let i = 0; i < n; i++) {
        r.path.at(r.path.length * 0.42 + i * (COACH + GAP), o);
        const { x, z } = o;
        const busy = this.layout.trainRoutes.some((t) => { for (let k = 0; k < t.path.count; k++) if (Math.hypot(t.path.px[k] - x, t.path.pz[k] - z) < 11 && Math.abs((x - t.path.px[k]) * t.path.tz[k] - (z - t.path.pz[k]) * t.path.tx[k]) < 3.4) return true; return false; });
        if (busy || this.layout.road(x, z, 22) || this.parkedBoxes.some((b) => Math.hypot(b.x - x, b.z - z) < COACH && Math.abs((x - b.x) * b.c - (z - b.z) * b.s) < 3.2)) continue;
        this.parkedBoxes.push(makeBox(x, z, 2.9, COACH, o.heading, -1, 4, 'train'));
        left--;
      }
    }
  }

  get gates(): Box[] {
    return this.arms.map((a) => a.box);
  }

  get trainLength() {
    return LOCO + this.cars * (COACH + GAP);
  }

  private place(batch: ActorBatch, path: Layout['trainRoutes'][0]['path'], s: number, len: number, box: Box | null, flip: boolean) {
    path.at(s + len * 0.35, o);
    const ax = o.x;
    const az = o.z;
    path.at(s - len * 0.35, o);
    const x = (ax + o.x) / 2;
    const z = (az + o.z) / 2;
    let h = Math.atan2(ax - o.x, az - o.z);
    if (flip) h += Math.PI;
    e.set(0, h, 0);
    m.compose(p.set(x, 0.02, z), q.setFromEuler(e), ONE);
    batch.push(m, this.tint, this.roll, 0);
    if (box) {
      box.x = x;
      box.z = z;
      box.c = Math.cos(h);
      box.s = Math.sin(h);
    }
    return { x, z };
  }

  update(dt: number, px: number, pz: number) {
    this.time += dt;
    const r = this.layout.trainRoutes[this.route];
    const L = r.path.length;
    const len = this.trainLength;
    this.loco.begin();
    this.coach.begin();
    this.nearest.d = 1e9;
    if (this.wait > 0) {
      this.wait -= dt;
      this.boxes.forEach((b) => (b.active = false));
      if (this.wait <= 0) {
        // The lines are long, so a train sets off just out of sight of the rider, on a line that passes near.
        const near = this.layout.trainRoutes.map((t, i) => {
          let best = { i, d: 1e9, s: 0 };
          for (let k = 0; k < t.path.count; k += 2) {
            const d = Math.hypot(t.path.px[k] - px, t.path.pz[k] - pz);
            if (d < best.d) best = { i, d, s: k * t.path.step };
          }
          return best;
        }).filter((k) => k.d < 700);
        if (!near.length) this.wait = 5;
        else {
          const pick = this.rng.pick(near);
          this.route = pick.i;
          this.dir = this.rng.chance(0.5) ? 1 : -1;
          const end = this.layout.trainRoutes[pick.i].path.length;
          this.s = Math.max(0, Math.min(end, pick.s - this.dir * 950));
          this.s += this.dir * (this.dir > 0 ? (this.s > 0 ? 0 : 1) : (this.s < end ? 0 : 1));
          this.age = 0;
        }
      }
    } else {
      this.s += this.speed * this.dir * dt;
      this.age += dt;
      this.roll += this.speed * dt;
      let c = this.s;
      for (let i = 0; i <= this.cars; i++) {
        const l = i ? COACH : LOCO;
        const mid = c - (this.dir * l) / 2;
        const box = this.boxes[i];
        box.active = mid > 8 && mid < L - 8;
        if (box.active) {
          const w = this.place(i ? this.coach : this.loco, r.path, mid, l, box, this.dir < 0);
          box.vx = Math.sin(o.heading) * this.speed * this.dir;
          box.vz = Math.cos(o.heading) * this.speed * this.dir;
          const d = Math.hypot(w.x - px, w.z - pz);
          if (d < this.nearest.d) this.nearest = { d, x: w.x, z: w.z };
        }
        c -= this.dir * (l + GAP);
      }
      if ((this.dir > 0 ? this.s - len > L : this.s + len < 0) || (this.nearest.d > 1250 && this.age > 5)) {
        this.wait = this.rng.range(30, 60);
        this.boxes.forEach((b) => (b.active = false));
      }
    }
    this.parkedBoxes.forEach((b) => {
      if (Math.abs(b.x - px) > 900 || Math.abs(b.z - pz) > 900) return;
      e.set(0, Math.atan2(b.s, b.c), 0);
      m.compose(p.set(b.x, 0.02, b.z), q.setFromEuler(e), ONE);
      this.coach.push(m, this.tint, 0, 0);
    });
    this.loco.end();
    this.coach.end();

    for (const c of this.layout.crossings) c.closed = false;
    if (this.wait <= 0) {
      for (const k of r.crossings) {
        const front = (k.s - this.s) * this.dir;
        if (front < this.speed * 9 && front > -(len + 8)) {
          k.c.closed = true;
          if (front > this.speed * 8.6 && this.hornAt !== k.c) {
            this.hornAt = k.c;
            this.onHorn(this.boxes[0].x, this.boxes[0].z);
          }
        }
      }
    }
    const blink = Math.floor(this.time * 2.4) % 2;
    for (const a of this.arms) {
      a.mesh.visible = Math.hypot(a.box.x - px, a.box.z - pz) < 320;
      a.a += Math.max(-dt * 0.75, Math.min(dt * 0.6, (a.c.closed ? 0 : 1.35) - a.a));
      a.mesh.getObjectByName('arm')!.rotation.z = -a.a;
      a.box.active = a.a < 0.35;
      a.lamps.forEach((l, i) => (l.material = a.c.closed && blink === i ? this.red : this.off));
    }
  }
}
