import * as THREE from 'three';
import { makeBox, type Box } from '../core/Collision.ts';
import { clamp, damp, makeRng } from '../core/math.ts';
import { newSample } from '../core/Path.ts';
import { ActorBatch, actorMaterial } from '../vehicles/parts.ts';
import { VEHICLES, vehicleById, type VehicleType } from '../vehicles/npcModels.ts';
import type { Edge, Layout, Node, Track } from '../world/Layout.ts';

export interface Car {
  type: VehicleType; color: THREE.Color; track: Track<Car>; next: Track<Car> | null; s: number; v: number; jitter: number; want: number;
  roll: number; brake: number; x: number; y: number; z: number; heading: number; pitch: number; box: Box; hold: number; stuck: number; honk: number;
  granted: boolean; waiting: number; passed: boolean;
  /** Sideways shift from the usual line (+ left, towards the kerb) and where it is heading. */
  shift: number; shiftTo: number;
  /** Vehicle being overtaken, and the roadside stop being made, if any. */
  over: Car | null; halt: { s: number; t: number } | null; think: number;
  /** Seconds spent nose to nose with a stationary rider; past a few seconds the driver eases around. */
  faced: number;
  /** Seen by the renderer: front wheel angle, indicator, and the sprung body's pitch, roll and bounce. */
  steer: number; signal: number; bp: number; bpv: number; bl: number; blv: number; lean: number; heave: number;
}
interface Placed { type: VehicleType; color: THREE.Color; m: THREE.Matrix4; x: number; z: number }
const TWO = new Set(['motorbike', 'bicycle']);
/** Beyond this distance the light model is drawn; its missing parts are a pixel or two by then. */
const FAR = 58;
/** Copies of one model that can be drawn at once, moving and parked together. */
const CAP = 56;
const o = newSample();
const o2 = newSample();
const m = new THREE.Matrix4();
const e = new THREE.Euler(0, 0, 0, 'YXZ');
const q = new THREE.Quaternion();
const p = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const GREEN = 8;
const AMBER = 2.2;
const CLEAR = 1.6;

/**
 * Lane-following traffic. Three rules keep it orderly:
 *  1. car-following (IDM) behind whatever is ahead in the same half of the lane;
 *  2. a junction admits one approach at a time, and only if the exit has room;
 *  3. nobody enters a level crossing that is closed or whose far side is full.
 */
export class Traffic {
  L: Layout;
  cars: Car[] = [];
  boxes: Box[] = [];
  target = 30;
  time = 0;
  /** People on a crossing right now; everyone gives way to them. */
  people: { x: number; z: number }[] = [];
  onHonk: (x: number, z: number, big: boolean) => void = () => {};
  private rng = makeRng(4242);
  private batches: ActorBatch[];
  private lite: ActorBatch[];
  private parked: Placed[];
  private opposite = new Map<Track<Car>, Track<Car>>();
  private active = new Map<Node, Car[]>();
  private asks = new Map<Node, Car[]>();
  private lanes: Track<Car>[];
  /** A point every few metres along every lane, so that spawning can look only at the streets around the rider. */
  private spots: { lane: Track<Car>; s: number; x: number; z: number; w: number }[] = [];
  private around = { x: 1e9, z: 1e9, list: [] as Traffic['spots'], sum: [] as number[] };

  constructor(scene: THREE.Scene, L: Layout, parked: { id: string; x: number; y: number; z: number; rot: number }[] = []) {
    this.L = L;
    this.lanes = L.lanes as Track<Car>[];
    const mat = actorMaterial();
    this.lite = [];
    this.batches = VEHICLES.map((v) => {
      const g = v.build();
      const far = new ActorBatch(g.userData.lite as THREE.BufferGeometry, CAP, mat, false);
      const b = new ActorBatch(g, CAP, mat);
      b.mesh.name = `npc_${v.id}`;
      far.mesh.name = `npc_${v.id}_far`;
      scene.add(b.mesh, far.mesh);
      this.lite.push(far);
      return b;
    });
    this.parked = parked.map((k) => {
      const type = vehicleById(k.id);
      return { type, x: k.x, z: k.z, color: new THREE.Color(this.rng.pick(type.colors)), m: new THREE.Matrix4().makeRotationY(k.rot).setPosition(k.x, k.y, k.z) };
    });
    // Main streets carry most of the traffic; country roads and lanes stay quiet.
    const busy = { highway: 1, town: 1.35, rural: 0.34, lane: 0.12 };
    for (const lane of this.lanes) {
      for (let s = 5; s < lane.path.length - 6; s += 9) {
        lane.path.at(s, o);
        this.spots.push({ lane, s, x: o.x, z: o.z, w: busy[lane.edge.type] });
      }
    }
    for (const a of this.lanes) this.opposite.set(a, this.lanes.find((b) => b.edge === a.edge && b.dir !== a.dir)!);
    for (const n of Object.values(L.nodes)) {
      this.active.set(n, []);
      this.asks.set(n, []);
    }
  }

  /** Which arms share a green. */
  private plan(n: Node): number[] {
    let phase = this.phases.get(n);
    if (!phase) {
      // Opposite arms get their green together.
      phase = [];
      let k = 0;
      n.arms.forEach((arm, i) => {
        const pair = n.arms.findIndex((q, j) => j < i && Math.cos(q.ang - arm.ang) < -0.75 && !n.arms.some((r, h) => h < i && h !== j && phase![h] === phase![j]));
        phase!.push(pair >= 0 ? phase![pair] : k++);
      });
      this.phases.set(n, phase);
    }
    return phase;
  }
  /** Phase showing at each set of lights and the seconds since it began. */
  private lights = new Map<Node, { i: number; u: number; held: number }>();

  /** 0 red, 1 amber, 2 green for traffic arriving at `n` along `edge`. */
  signal(n: Node, edge: Edge): number {
    if (!n.signal) return 2;
    const l = this.lights.get(n) ?? { i: 0, u: 0, held: 0 };
    if (this.plan(n)[n.arms.findIndex((k) => k.e === edge)] !== l.i) return 0;
    return l.u < GREEN ? 2 : l.u < GREEN + AMBER ? 1 : 0;
  }

  /** Every approach gets its turn, but a green ends early once nobody is coming to use it. */
  private runLights(dt: number, pl: { x: number; z: number } | null) {
    for (const n of this.asks.keys()) {
      if (!n.signal) continue;
      const phase = this.plan(n);
      let l = this.lights.get(n);
      if (!l) this.lights.set(n, (l = { i: 0, u: 0, held: 0 }));
      l.u += dt;
      // Hold the green a little for anyone who has already missed a turn.
      if (l.u >= GREEN && l.u - dt < GREEN && l.held < 8 && this.asks.get(n)!.some((c) => c.waiting > 25 && phase[n.arms.findIndex((k) => k.e === c.track.edge)] === l.i)) {
        l.u -= dt;
        l.held += dt;
      }
      if (l.u > 4 && l.u < GREEN) {
        const rider = pl && Math.hypot(pl.x - n.x, pl.z - n.z) < 45 ? this.L.road(pl.x, pl.z, 12)?.ref : null;
        const wanted = n.arms.some(({ e }, k) => phase[k] === l.i && (e === rider || this.lanes.some((t) => t.to === n && t.edge === e && t.cars.some((c) => t.path.length - c.s < 26))));
        if (!wanted) l.u = GREEN;
      }
      if (l.u >= GREEN + AMBER + CLEAR) {
        l.u = l.held = 0;
        l.i = (l.i + 1) % (Math.max(...phase) + 1);
      }
    }
  }

  clear() {
    for (const c of [...this.cars]) this.remove(c);
  }

  private remove(c: Car) {
    this.cars.splice(this.cars.indexOf(c), 1);
    this.boxes.splice(this.boxes.indexOf(c.box), 1);
    c.track.cars.splice(c.track.cars.indexOf(c), 1);
    // Withdraw any junction entry it holds or has asked for, or the junction stays blocked.
    for (const m of [this.active, this.asks]) {
      for (const a of m.values()) {
        const i = a.indexOf(c);
        if (i >= 0) a.splice(i, 1);
      }
    }
  }

  private pickNext(c: Car): Track<Car> | null {
    const opts = c.track.next.filter((k) => !c.type.big || k.out!.edge.type === 'highway');
    if (!opts.length) return null;
    // Long vehicles stay off narrow roads whenever there is another way.
    if (c.type.len > 5.5 && opts.some((k) => k.out!.edge.type !== 'rural')) for (let i = opts.length - 1; i >= 0; i--) if (opts[i].out!.edge.type === 'rural') opts.splice(i, 1);
    const w = opts.map((k) => (k.out!.edge.type === 'highway' ? 1.7 : 1) * (Math.abs(k.turn) < 0.6 ? 1.6 : 1) * (k.out!.to.exit && !c.type.big ? 0.4 : 1) * (c.type.len > 5.5 && Math.abs(k.turn) > 1 ? 0.12 : 1));
    let r = this.rng.next() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < opts.length; i++) if ((r -= w[i]) <= 0) return opts[i];
    return opts[0];
  }

  /** Lateral shift from the lane's fast line; pedal traffic keeps to the edge. */
  private lateral(c: Car): number {
    return this.line(c) + c.shift;
  }
  private line(c: Car): number {
    const t = c.track;
    if (!c.type.slow) return c.jitter;
    if (t.kind === 'lane') return t.edge.slow;
    const k = c.s / t.path.length;
    return t.inLane!.edge.slow * (1 - k) + t.out!.edge.slow * k;
  }

  /** Would these two touch sideways if they drew level? */
  private overlap(a: Car, b: Car, latA = this.lateral(a)): boolean {
    return Math.abs(latA - this.lateral(b)) < (a.type.wid + b.type.wid) / 2 + 0.3;
  }
  /** Is `k` in the way of `c` on the same lane? Normally by stream; by width once either has pulled out. */
  private inWay(c: Car, k: Car): boolean {
    if (c.shift || k.shift || c.shiftTo || k.shiftTo) return this.overlap(c, k) || (c.type.slow === k.type.slow && c.over !== k && !k.halt && Math.abs(c.shift - k.shift) < 0.5);
    return k.type.slow === c.type.slow;
  }
  /** Room beside us to move sideways to `shift`? */
  private roomAt(c: Car, shift: number): boolean {
    const lat = this.line(c) + shift;
    for (const k of c.track.cars) {
      if (k === c) continue;
      const d = k.s - c.s;
      const reach = (k.type.len + c.type.len) / 2;
      if (d < reach + 2 + Math.max(0, c.v - k.v) * 2 && d > -reach - 2.5 - Math.max(0, k.v - c.v) * 2.5 && this.overlap(c, k, lat)) return false;
    }
    return true;
  }

  /** Decide whether the vehicle ahead can be overtaken before the next junction with nothing coming. */
  private tryOvertake(c: Car, k: Car, limit: number, pl: { x: number; z: number; vx: number; vz: number } | null) {
    const t = c.track;
    const e = t.edge;
    const total = t.path.length;
    const shift = this.lateral(k) - (c.type.wid + k.type.wid) / 2 - 0.5 - this.line(c);
    // Distance from the centre line to our far side once pulled out.
    const edge = e.fast + this.line(c) + shift - c.type.wid / 2;
    if (edge < -(e.hw - 0.25)) return;
    const vp = limit * 1.12;
    const time = (k.s - c.s + (k.type.len + c.type.len) / 2 + 5) / Math.max(1.5, vp - k.v) + (c.v < 3 ? 2 : 0.6);
    const D = vp * time;
    if (c.s + D + 26 > total || c.s < 6) return;
    for (const st of t.stops) if (st.s > c.s - 4 && st.s < c.s + D + 24) return;
    for (const j of t.cars) {
      if (j === c || j === k) continue;
      if (j.over && Math.abs(j.s - c.s) < D) return;
      // There must be a gap ahead of it to come back into.
      if (j.s > k.s && j.type.slow === c.type.slow && j.s - j.type.len / 2 - (k.s + k.type.len / 2) < c.type.len + 8) return;
    }
    if (edge < 0.25) {
      const op = this.opposite.get(t)!;
      const r = total / op.path.length;
      for (const j of op.cars) {
        const d = total - j.s * r - c.s;
        if (d > -8 && d < D + Math.max(j.v, op.speed * j.type.speed) * time + 14) return;
      }
      if (c.s + D + op.speed * time + 12 > total) return;
      if (pl) {
        const hx = Math.sin(c.heading);
        const hz = Math.cos(c.heading);
        const f = (pl.x - c.x) * hx + (pl.z - c.z) * hz;
        const l = Math.abs((pl.x - c.x) * hz - (pl.z - c.z) * hx);
        if (l < 9 && f > -14 && f < D + Math.max(0, -(pl.vx * hx + pl.vz * hz)) * time + 14) return;
      }
    }
    if (!this.roomAt(c, shift)) return;
    c.over = k;
    c.shiftTo = shift;
  }

  /** Sideways decisions: overtaking, coming back in, and pulling over for passengers. */
  private manoeuvre(c: Car, dt: number, limit: number, ahead: Car | null, pl: { x: number; z: number; vx: number; vz: number } | null) {
    const t = c.track;
    const e = t.edge;
    c.think -= dt;
    if (c.over) {
      const k = c.over;
      if (k.track !== t || !this.cars.includes(k) || c.s - c.type.len / 2 > k.s + k.type.len / 2 + 2.2) {
        if (this.roomAt(c, 0)) {
          c.over = null;
          c.shiftTo = 0;
        }
      } else if (c.s + c.type.len / 2 < k.s - k.type.len / 2 - 0.6) {
        // Still behind: drop back in if something has appeared.
        const op = this.opposite.get(t)!;
        const r = t.path.length / op.path.length;
        if (e.fast + this.line(c) + c.shiftTo - c.type.wid / 2 < 0.25 && op.cars.some((j) => { const d = t.path.length - j.s * r - c.s; return d > 0 && d < 30 + (c.v + j.v) * 1.5; })) {
          c.over = null;
          c.shiftTo = 0;
        }
      }
      return;
    }
    if (c.halt) {
      const d = c.halt.s - c.s;
      const kerb = e.hw - c.type.wid / 2 - 0.12 - e.fast - this.line(c);
      if (c.halt.t > 0) {
        if (d < 24 && kerb > 0 && !c.shiftTo) {
          if (this.roomAt(c, kerb)) c.shiftTo = kerb;
          else if (d < 7) {
            c.halt = null;
            return;
          }
        }
        if (d < 2.2 && c.v < 0.3) c.halt.t -= dt;
      } else if (this.roomAt(c, 0) || c.halt.t < -9) {
        c.halt = null;
        c.shiftTo = 0;
        c.think = 14;
      } else c.halt.t -= dt;
      return;
    }
    if (c.shiftTo && !c.over) c.shiftTo = 0;
    if (c.think > 0 || c.shift) return;
    c.think = this.rng.range(0.7, 1.5);
    if (ahead && !c.type.slow && !c.granted && ahead.s - c.s < 9 + c.type.len / 2 + ahead.type.len / 2 + c.v * 1.4 && (ahead.v < limit * 0.74 || ahead.halt) && this.rng.chance(c.type.pass)) return this.tryOvertake(c, ahead, limit, pl);
    // Buses, legunas, CNGs and rickshaws pull in for passengers.
    if (c.type.stops && this.rng.chance(c.type.stops * 0.05) && c.s > 22) {
      const s = c.s + (c.v * c.v) / 2.2 + 13 + c.type.len / 2;
      const along = t.dir > 0 ? e.a.R + s : e.path.length - e.b.R - s;
      if (s < t.path.length - 32 && !this.L.onBridge(e, along, 14) && !t.stops.some((k) => Math.abs(k.s - s) < 30) && !t.cars.some((k) => k !== c && k.halt)) c.halt = { s, t: this.rng.range(3, 7) };
    }
  }

  /** Lane points within reach of the rider, weighted towards near, main and currently ridden streets. */
  private nearby(px: number, pz: number) {
    const a = this.around;
    if (Math.hypot(a.x - px, a.z - pz) < 12) return a;
    a.x = px;
    a.z = pz;
    a.list.length = a.sum.length = 0;
    const here = this.L.road(px, pz, 30)?.ref;
    let t = 0;
    for (const k of this.spots) {
      const d = Math.hypot(k.x - px, k.z - pz);
      if (d > 235) continue;
      const e = k.lane.edge;
      const mine = here && (e === here ? 1.9 : e.a === here.a || e.a === here.b || e.b === here.a || e.b === here.b ? 1.5 : 1);
      a.list.push(k);
      a.sum.push((t += k.w * (mine || 1) * (d < 95 ? 1.8 : d < 150 ? 1.3 : 0.9)));
    }
    return a;
  }

  private spawn(px: number, pz: number, near: number, cam: THREE.Vector3 | null): boolean {
    const { rng } = this;
    const { list, sum } = this.nearby(px, pz);
    if (!list.length) return false;
    for (let tries = 0; tries < 24; tries++) {
      const r0 = rng.next() * sum[sum.length - 1];
      let lo = 0;
      let hi = sum.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (sum[mid] < r0) lo = mid + 1;
        else hi = mid;
      }
      const { lane } = list[lo];
      const s = clamp(list[lo].s + rng.range(-4, 4), 4, lane.path.length - 6);
      lane.path.at(s, o);
      const d = Math.hypot(o.x - px, o.z - pz);
      if (d < near || d > 235) continue;
      // Once under way, prefer traffic that is on its way here.
      if (cam && (o.x - px) * o.tx + (o.z - pz) * o.tz > 0 && rng.chance(0.7)) continue;
      if (cam && d < 185 && (o.x - px) * cam.x + (o.z - pz) * cam.z > 0) continue;
      const rural = lane.edge.type === 'rural';
      const ok = VEHICLES.filter((v) => (!v.big || lane.edge.type === 'highway') && (v.len < 5.5 || lane.edge.type !== 'rural') && (!v.slow || lane.edge.type !== 'highway' || rng.chance(0.5)));
      let r = rng.next() * ok.reduce((a, v) => a + v.weight * (rural && (v.slow || v.id === 'cng') ? 1.5 : 1), 0);
      const type = ok.find((v) => (r -= v.weight * (rural && (v.slow || v.id === 'cng') ? 1.5 : 1)) <= 0) ?? ok[0];
      if (this.cars.filter((c) => c.type === type).length >= 28) continue;
      if (lane.cars.some((c) => c.type.slow === type.slow && Math.abs(c.s - s) < (c.type.len + type.len) / 2 + 13)) continue;
      // Never feed a street that is already queueing.
      if (lane.cars.filter((c) => c.v < 1.5).length > 2) continue;
      if (lane.stops.some((k) => Math.abs(k.s - s) < 16)) continue;
      const box = makeBox(o.x, o.z, type.wid, type.len, o.heading, -1, type.h, 'vehicle');
      const c: Car = {
        type, color: new THREE.Color(rng.pick(type.colors)), track: lane, next: null, s, v: lane.speed * type.speed * 0.7, jitter: type.id === 'motorbike' ? rng.range(-0.3, 0.3) : rng.range(-0.05, 0.03), want: rng.range(0.88, 1.08),
        roll: rng.range(0, 9), brake: 0, shift: 0, shiftTo: 0, over: null, halt: null, faced: 0, think: rng.range(0.5, 4), steer: 0, signal: 0, bp: 0, bpv: 0, bl: 0, blv: 0, lean: 0, heave: 0, x: o.x, y: o.y, z: o.z, heading: o.heading, pitch: 0, box, hold: 0, stuck: 0, honk: rng.range(2, 9), granted: false, waiting: 0, passed: false,
      };
      c.next = this.pickNext(c);
      lane.cars.push(c);
      this.cars.push(c);
      this.boxes.push(box);
      return true;
    }
    return false;
  }

  fill(px: number, pz: number) {
    for (let i = 0; i < 500 && this.cars.length < this.target; i++) this.spawn(px, pz, i < 60 ? 16 : 24, null);
  }

  private phases = new Map<Node, number[]>();
  private apart = new Map<number, number>();
  /** Can these two cross the junction together? Only if their paths never come near each other. */
  private clearOf(a: Car, p: Track<Car>, b: Car, q: Track<Car>): boolean {
    if (p.out === q.out) return false;
    const id = Math.min(p.id, q.id) * 100000 + Math.max(p.id, q.id);
    let d = this.apart.get(id);
    if (d === undefined) {
      d = 1e9;
      for (let i = 0; i < p.path.count; i++) for (let j = 0; j < q.path.count; j++) d = Math.min(d, Math.hypot(p.path.px[i] - q.path.px[j], p.path.pz[i] - q.path.pz[j]));
      this.apart.set(id, d);
    }
    // Pedal traffic rides wide of the line, and long vehicles swing.
    return d > (a.type.wid + b.type.wid) / 2 + 0.9 + (a.type.slow || b.type.slow ? 2.6 : 0) + (a.type.len > 5.5 || b.type.len > 5.5 ? 0.7 : 0);
  }

  private exitRoom(c: Car, act: Car[]): boolean {
    const out = c.next!.out!;
    // A barrier just round the corner, with no room to wait in front of it: do not turn in while it is down.
    if (out.stops.some((k) => k.c.closed && k.s - k.c.clear - 1.2 < c.type.len + 1)) return false;
    let min = 1e9;
    for (const k of out.cars) if (k.type.slow === c.type.slow) min = Math.min(min, k.s - k.type.len / 2);
    let used = c.type.len + 2.5;
    for (const k of act) if (k !== c && (k.next ?? k.track).out === out && k.type.slow === c.type.slow) used += k.type.len + 2.5;
    return min > used;
  }

  private junctions(dt: number) {
    for (const [n, list] of this.asks) {
      const act = this.active.get(n)!;
      if (list.length) {
        list.sort((a, b) => b.waiting - a.waiting);
        // Whoever has waited longest goes first, but only among those the lights allow; a driver at red must not hold that turn.
        const first = list.find((c) => this.signal(n, c.track.edge) === 2) ?? list[0];
        for (const c of list) {
          c.waiting += dt;
          if (c !== first && first.waiting > (n.signal ? 28 : 6) && this.signal(n, first.track.edge) === 2) {
            // Faster traffic beside it in the same lane counts too, if the two would cut across each other.
            const clash = c.track === first.track ? c.type.slow !== first.type.slow && c.next !== first.next && first.waiting > 32 : !this.clearOf(c, c.next!, first, first.next!);
            if (clash) continue;
          }
          if (this.signal(n, c.track.edge) !== 2) continue;
          const okay = act.every((k) => {
            const from = k.track.kind === 'conn' ? k.track.inLane : k.track;
            const conn = k.track.kind === 'conn' ? k.track : k.next;
            if (from !== c.track) return !!conn && this.clearOf(c, c.next!, k, conn);
            return k.type.slow === c.type.slow || conn === c.next;
          });
          const room = this.exitRoom(c, act);
          if (okay && room) {
            c.granted = true;
            c.waiting = 0;
            act.push(c);
          } else if (!room && c.waiting > 7 && this.rng.chance(dt * 0.4)) c.next = this.pickNext(c) ?? c.next; // tired of waiting for a full or closed road: go another way
        }
        list.length = 0;
      }
    }
  }

  update(dt: number, pl: { x: number; z: number; vx: number; vz: number } | null, look: THREE.Vector3) {
    this.time += dt;
    if (pl) {
      for (let i = this.cars.length - 1; i >= 0; i--) {
        const c = this.cars[i];
        const d = Math.hypot(c.x - pl.x, c.z - pl.z);
        if (d > 270 || (d > 195 && (c.x - pl.x) * look.x + (c.z - pl.z) * look.z < 0 && (c.x - pl.x) * Math.sin(c.heading) + (c.z - pl.z) * Math.cos(c.heading) > 0)) this.remove(c);
      }
      for (let i = 0; i < 2 && this.cars.length < this.target; i++) this.spawn(pl.x, pl.z, 120, look);
    }
    this.runLights(dt, pl);
    this.junctions(dt);
    for (let i = this.cars.length - 1; i >= 0; i--) this.drive(this.cars[i], dt, pl);
  }

  /** Hand this frame's vehicles to the GPU: full models near the camera, light ones further off, nothing behind it. */
  draw(cam: THREE.Vector3, look: THREE.Vector3, far: number) {
    this.batches.forEach((b) => b.begin());
    this.lite.forEach((b) => b.begin());
    const pick = (x: number, z: number, type: VehicleType) => {
      const dx = x - cam.x;
      const dz = z - cam.z;
      const d = Math.hypot(dx, dz);
      if (d > far || (d > 26 && dx * look.x + dz * look.z < -4)) return null;
      return (d < FAR ? this.batches : this.lite)[VEHICLES.indexOf(type)];
    };
    for (const c of this.cars) {
      const b = pick(c.x, c.z, c.type);
      if (!b) continue;
      e.set(c.pitch, c.heading, c.lean);
      m.compose(p.set(c.x, c.y, c.z), q.setFromEuler(e), ONE);
      b.push(m, c.color, c.roll, c.brake, c.steer, c.signal, c.bp, c.bl, c.heave);
    }
    for (const k of this.parked) pick(k.x, k.z, k.type)?.push(k.m, k.color, 0, 0);
    this.batches.forEach((b) => b.end());
    this.lite.forEach((b) => b.end());
  }

  private drive(c: Car, dt: number, pl: { x: number; z: number; vx: number; vz: number } | null) {
    const t = c.track;
    const half = c.type.len / 2;
    let gap = 1e9;
    let lead = 0;
    const see = (g: number, v: number) => {
      if (g < gap) {
        gap = g;
        lead = v;
      }
    };
    // Someone who has just started to turn off still blocks the mouth of the junction.
    const mouth = t.kind === 'lane' ? t : t.inLane!;
    for (const j of mouth.next) {
      if (j === t || j === c.next) continue;
      for (const k of j.cars) if (k.type.slow === c.type.slow && k.s - k.type.len / 2 < 4.5 && (t.kind === 'lane' || k.s > c.s)) see(Math.max(0.01, (t.kind === 'lane' ? t.path.length - c.s : -c.s) + k.s - half - k.type.len / 2), k.v);
    }
    let ahead: Car | null = null;
    for (const k of t.cars) {
      if (k === c || k.s <= c.s) continue;
      if (this.inWay(c, k)) see(k.s - c.s - half - k.type.len / 2, k.v);
      if (k.type.slow === c.type.slow && k !== c.over && (!ahead || k.s < ahead.s)) ahead = k;
    }
    if (t.kind === 'lane' && t.edge.type !== 'lane') {
      // Someone overtaking towards us in our lane.
      const op = this.opposite.get(t)!;
      for (const k of op.cars) {
        if (k.shift > -0.3 && c.shift > -0.3) continue;
        const d = t.path.length - (k.s * t.path.length) / op.path.length - c.s;
        const mine = t.edge.fast + this.lateral(c);
        const theirs = -(t.edge.fast + this.lateral(k));
        if (d > 0 && Math.abs(mine - theirs) < (c.type.wid + k.type.wid) / 2 + 0.2) see(Math.max(0.01, d - half - k.type.len / 2 - k.v * 0.6), 0);
      }
    }
    if (c.halt && c.halt.t > 0) see(Math.max(0.01, c.halt.s - c.s + 1.5), 0);
    if (c.halt && c.halt.t <= 0) see(0.3, 0);
    const rest = t.path.length - c.s;
    if (t.kind === 'lane') {
      if (c.next) {
        for (const k of c.next.cars) if (k.type.slow === c.type.slow) see(rest + k.s - half - k.type.len / 2, k.v);
        if (c.granted) for (const k of c.next.out!.cars) if (k.type.slow === c.type.slow) see(rest + c.next.path.length + k.s - half - k.type.len / 2, k.v);
        if (!c.granted) {
          const stop = rest - half - (c.next.from.signal ? 5.2 : 2);
          // Only the front vehicle may ask; one stuck behind it would hold the junction without moving.
          const front = !t.cars.some((k) => k !== c && k.s > c.s && k.type.slow === c.type.slow && !k.granted);
          if (front && stop < 6 + c.v * 1.6) this.asks.get(c.next.from)!.push(c);
          see(Math.max(0.01, stop + 1.2), 0);
        }
      }
      for (const st of t.stops) {
        const d = st.s - st.c.clear - 1.2 - c.s - half;
        if (d < -2.2 || d > 40) continue;
        // Anyone who stopped with the nose just over the line, still clear of the rails, also stays put.
        let blocked = st.c.closed && (d > -0.6 || c.v < 1);
        if (blocked && c.granted) {
          // The barrier came down first; give the junction back.
          c.granted = false;
          const act = this.active.get(c.next!.from)!;
          act.splice(act.indexOf(c), 1);
        }
        if (!blocked && d > -0.4) {
          // Everyone ahead must fit between the line and the next stop, with room left for us.
          const room = t.path.length - (c.next?.from.signal ? 5.2 : 2) - st.s - st.c.clear;
          let used = c.type.len + 1.5;
          let halted = false;
          for (const k of t.cars) {
            if (k === c || k.s <= c.s || k.s < st.s - st.c.clear - 2 || !(k.type.slow === c.type.slow || this.overlap(c, k))) continue;
            used += k.type.len + 2.2;
            if (k.v < 6) halted = true;
          }
          if (halted && used > room) blocked = true;
          // Too long to stop between the line and the junction: wait here until the junction lets us straight through.
          if (!c.granted && c.next && c.type.len + 1.5 > room) {
            blocked = true;
            const ask = this.asks.get(c.next.from)!;
            if (d < 2 && used === c.type.len + 1.5 && !ask.includes(c)) ask.push(c);
          }
          for (const k of t.cars) if (k !== c && (k.type.slow === c.type.slow || this.overlap(c, k)) && k.s > c.s && k.v < 2 && k.s - k.type.len / 2 < st.s + st.c.clear + c.type.len + 2 && k.s > st.s - st.c.clear) blocked = true;
        }
        if (blocked) see(Math.max(0.01, d + 1.2), 0);
      }
    } else for (const k of t.out!.cars) if (k.type.slow === c.type.slow) see(rest + k.s - half - k.type.len / 2, k.v);

    if (pl) {
      const dx = pl.x - c.x;
      const dz = pl.z - c.z;
      if (dx * dx + dz * dz < 1600) {
        const hx = Math.sin(c.heading);
        const hz = Math.cos(c.heading);
        const f = dx * hx + dz * hz;
        const side = dx * hz - dz * hx;
        const l = Math.abs(side);
        const wide = c.type.wid / 2 + (c.faced > 5 ? 0.5 : 0.75);
        if (f > 0 && f < half + 5 && l < c.type.wid / 2 + 0.75 && c.v < 1.5 && Math.hypot(pl.vx, pl.vz) < 1) {
          c.faced += dt;
          if (c.faced > 5) c.over = c.halt = null; // whatever was planned has to wait
          if (c.faced > 5) c.shiftTo = clamp(c.shift + (side > 0 ? -1 : 1) * (c.type.wid / 2 + 0.8 - l), -1.9, 1.9);
        } else if (c.faced && (f < -half - 1.5 || f > half + 9)) {
          c.faced = 0;
          c.shiftTo = 0;
        }
        if (f > 0 && l < wide) {
          const pv = Math.max(0, pl.vx * hx + pl.vz * hz);
          see(f - half - 1.1, pv);
          if (f < half + 9 && pv < 1.5 && c.v < 1.5) {
            c.honk -= dt;
            if (c.honk < 0) {
              c.honk = this.rng.range(3, 8);
              this.onHonk(c.x, c.z, c.type.big);
            }
          }
        }
      } else if (c.faced) {
        c.faced = 0;
        c.shiftTo = 0;
      }
    }

    for (const k of this.people) {
      const dx = k.x - c.x;
      const dz = k.z - c.z;
      if (dx * dx + dz * dz > 900) continue;
      const f = dx * Math.sin(c.heading) + dz * Math.cos(c.heading);
      if (f > half - 0.5 && Math.abs(dx * Math.cos(c.heading) - dz * Math.sin(c.heading)) < c.type.wid / 2 + 1) see(Math.max(0.01, f - half - 1), 0);
    }

    c.hold = Math.max(0, c.hold - dt);
    let limit = t.speed * c.want * c.type.speed;
    // Pedal vehicles hurry across junctions instead of holding everyone up.
    if (t.kind === 'conn') limit = Math.max(limit, 4.8);
    if (t.kind === 'lane') {
      limit = t.speed * c.type.speed * c.want;
      if (rest < 26) limit = Math.min(limit, Math.max(6, limit * 0.75));
      for (const st of t.stops) if (Math.abs(st.s - c.s) < 14) limit = Math.min(limit, 6);
    }
    if (c.faced > 5) limit = Math.min(limit, 1.6);
    else if (t.kind === 'lane') this.manoeuvre(c, dt, limit, ahead, pl);
    // On narrow roads pedal traffic edges onto the verge while something wide goes by.
    if (c.type.slow && c.faced <= 5 && t.kind === 'lane' && t.edge.type === 'rural' && !c.over && !c.halt) c.shiftTo = t.cars.some((k) => !k.type.slow && k.type.wid > 1.4 && k.s - c.s < 6 && k.s - c.s > -14) ? 0.3 : 0;
    if (c.over) limit *= 1.15;
    const A = c.type.accel;
    const B = 2.6;
    const s0 = 1.7;
    const star = s0 + Math.max(0, c.v * 1.1 + (c.v * (c.v - lead)) / (2 * Math.sqrt(A * B)));
    let a = A * (1 - (c.v / limit) ** 4 - (gap < 1e8 ? (star / Math.max(0.25, gap)) ** 2 : 0));
    if (c.hold > 0) a = -6;
    a = clamp(a, -9, A);
    const v0 = c.v;
    c.v = Math.max(0, c.v + a * dt);
    if (gap < 0.35) c.v = 0;
    const ax = dt > 0 ? clamp((c.v - v0) / dt, -7, 4) : 0;
    c.brake = damp(c.brake, a < -0.7 || c.v < 0.1 ? 1 : 0, 9, dt);
    // Safety valve: a car wedged for a long time out of sight is recycled.
    c.stuck = c.v < 0.1 ? c.stuck + dt : 0;
    if (c.stuck > 55 && pl && Math.hypot(c.x - pl.x, c.z - pl.z) > 130) return this.remove(c);

    c.s += c.v * dt;
    c.roll += c.v * dt;
    if (c.s >= t.path.length) {
      const nx = t.kind === 'lane' ? (c.granted ? c.next : null) : t.out;
      if (!nx) {
        if (t.kind === 'lane' && !c.next) return this.remove(c);
        c.s = t.path.length;
        c.v = 0;
      } else {
        c.s -= t.path.length;
        if (c.faced <= 5) c.shiftTo = c.shift = 0;
        c.over = c.halt = null;
        t.cars.splice(t.cars.indexOf(c), 1);
        nx.cars.push(c);
        c.track = nx;
        if (nx.kind === 'lane') {
          const act = this.active.get(t.from)!;
          const i = act.indexOf(c);
          if (i >= 0) act.splice(i, 1);
          c.granted = false;
          c.next = this.pickNext(c);
        }
      }
    }
    const was = c.shift;
    const rate = Math.min(1.3, (c.faced > 5 ? 0.35 : 0.16) + c.v * 0.17) * dt;
    const next = c.shift + clamp(c.shiftTo - c.shift, -rate, rate);
    // Never slide into someone who has drawn level since the move was planned.
    const clash = next !== c.shift && c.track.cars.some((k) => k !== c && Math.abs(k.s - c.s) < (k.type.len + c.type.len) / 2 + 0.9 && Math.abs(this.line(c) + next - this.lateral(k)) < (c.type.wid + k.type.wid) / 2 + 0.55 && Math.abs(this.line(c) + next - this.lateral(k)) < Math.abs(this.lateral(c) - this.lateral(k)));
    if (!clash) c.shift = next;
    const slide = dt > 0 ? (c.shift - was) / dt : 0;
    const r = c.track;
    r.path.at(c.s, o);
    const lat = this.lateral(c);
    c.x = o.x + o.tz * lat;
    c.z = o.z - o.tx * lat;
    // Aim along a chord so long vehicles do not pivot on the spot.
    r.path.at(c.s + 1.4, o2);
    c.pitch = damp(c.pitch, -Math.atan2(o2.y - o.y, 1.4), 8, dt);
    c.y = o.y;
    let dh = o.heading - c.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    dh += Math.atan2(slide, Math.max(2.4, c.v)) * 0.8;
    const turn = dh * (1 - Math.exp(-(c.type.big ? 5 : 9) * dt));
    c.heading += turn;
    this.pose(c, dt, ax, o2.heading - o.heading, slide);
    const b = c.box;
    b.x = c.x;
    b.z = c.z;
    b.c = Math.cos(c.heading);
    b.s = Math.sin(c.heading);
    b.vx = o.tx * c.v;
    b.vz = o.tz * c.v;
    b.y0 = c.y - 1;
    b.y1 = c.y + c.type.h;
  }

  /** Everything the eye reads as weight: springs, steering, indicators. */
  private pose(c: Car, dt: number, ax: number, bend: number, slide: number) {
    if (dt <= 0) return;
    const { type } = c;
    const t = c.track;
    let k = bend;
    while (k > Math.PI) k -= Math.PI * 2;
    while (k < -Math.PI) k += Math.PI * 2;
    k /= 1.4;
    c.steer = damp(c.steer, clamp(Math.atan(type.base * k) + Math.atan2(slide, Math.max(3, c.v)), -0.6, 0.6), 7, dt);
    const lat = c.v * c.v * k; // sideways acceleration, + towards the left
    const h = Math.min(dt, 0.05);
    c.bpv += ((clamp(-ax * 0.0085 * type.sway, -0.05, 0.05) - c.bp) * 85 - c.bpv * 8) * h;
    c.bp += c.bpv * h;
    if (TWO.has(type.id)) c.lean = damp(c.lean, -Math.atan(clamp(lat, -6, 6) / 9.81), 6, dt);
    else {
      c.blv += ((clamp(lat * 0.014 * type.sway, -0.075, 0.075) - c.bl) * 70 - c.blv * 7) * h;
      c.bl += c.blv * h;
    }
    const rough = t.edge.type === 'rural' ? 0.016 : 0.007;
    c.heave = (Math.sin(c.roll * 1.7) + Math.sin(c.roll * 0.63 + 1)) * rough * type.sway * Math.min(1, c.v / 6);
    // Pedal vehicles have no indicators; their models carry no such lamps.
    if (c.over) c.signal = c.shift > c.shiftTo + 0.1 || c.shiftTo < 0 ? 1 : -1;
    else if (c.halt) c.signal = c.halt.t > 0 ? -1 : 1;
    else if (c.shift < -0.2) c.signal = -1;
    else if (c.shift > 0.2) c.signal = 1;
    else {
      const j = t.kind === 'conn' ? t : t.path.length - c.s < 34 ? c.next : null;
      c.signal = j && Math.abs(j.turn) > 0.5 ? (j.turn > 0 ? -1 : 1) : 0;
    }
  }

  /** A vehicle the player ran into stays put for a moment. */
  bump(x: number, z: number, hard: boolean) {
    let best: Car | null = null;
    let d = 9;
    for (const c of this.cars) {
      const k = Math.hypot(c.x - x, c.z - z) - c.type.len / 2;
      if (k < d) {
        d = k;
        best = c;
      }
    }
    if (best) {
      if (hard) best.hold = 2.4; // a light touch gets a honk, not a stop, or nudging would pin it there
      this.onHonk(best.x, best.z, best.type.big);
    }
  }
}
