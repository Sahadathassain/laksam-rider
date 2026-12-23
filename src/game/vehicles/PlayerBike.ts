import * as THREE from 'three';
import { circleBox, type Box, type Hit } from '../core/Collision.ts';
import type { Intents } from '../core/Input.ts';
import { clamp, damp, lerp, wrapAngle } from '../core/math.ts';
import { newSample } from '../core/Path.ts';
import { outsideBy, RIDE_OUT, WATER_LEVEL } from '../world/mapData.ts';
import type { Ground, Surface, World } from '../world/World.ts';
import { createBike, type BikeLook, type BikeModel, type BikeSpec } from './bikes.ts';

const STEP = 1 / 120;
const G = 9.81;
const newGround = (): Ground => ({ y: 0, surface: 'road', edge: null, s: 0, d: 0 });
const SURF: Record<Surface, { grip: number; drag: number; bump: number }> = {
  road: { grip: 1, drag: 0, bump: 0 },
  verge: { grip: 0.82, drag: 0.35, bump: 0.35 },
  grass: { grip: 0.66, drag: 1.1, bump: 0.7 },
  paddy: { grip: 0.52, drag: 2.6, bump: 1 },
};
export type BikeEvent = { type: 'hit'; speed: number; tag: string } | { type: 'crash'; tag: string } | { type: 'splash' } | { type: 'edge' } | { type: 'land'; speed: number } | { type: 'respawn' };

/**
 * Arcade-realistic single-track model on a fixed 120 Hz step.
 * Speed is split into forward and sideways parts: tyres remove the sideways
 * part at a rate set by grip, which gives drift under the handbrake and on mud.
 */
export class PlayerBike {
  world: World;
  spec!: BikeSpec;
  model!: BikeModel;
  group = new THREE.Group();
  shadowless = false;
  x = 0; y = 0; z = 0;
  heading = 0;
  vF = 0;
  vL = 0;
  vy = 0;
  yaw = 0;
  steer = 0;
  lean = 0;
  pitch = 0;
  dive = 0;
  rpm = 1200;
  gear = 1;
  shift = 0;
  throttle = 0;
  braking = false;
  wheel = 0;
  surface: Surface = 'road';
  airborne = false;
  crashed = 0;
  skid = 0;
  distance = 0;
  private fall = 1;
  private acc = 0;
  private gy = 0;
  private bumpT = 0;
  private hit: Hit = { nx: 0, nz: 0, depth: 0, box: null as unknown as Box };
  private g = newGround();
  private g2 = newGround();
  private cool = 0;
  /** Spring travel of the sprung parts, metres. */
  private spring = { y: 0, v: 0, vy: 0 };
  private prev = { x: 0, y: 0, z: 0, h: 0, lean: 0 };
  /** Interpolated state used for rendering. */
  view = { x: 0, y: 0, z: 0, h: 0, lean: 0 };
  vel = new THREE.Vector3();
  dynamic: () => Iterable<Box> = () => [];
  emit: (e: BikeEvent) => void = () => {};

  constructor(world: World) {
    this.world = world;
    this.group.rotation.order = 'YXZ';
  }

  setBike(spec: BikeSpec, look?: BikeLook) {
    if (this.spec === spec) return;
    this.model?.dispose();
    this.group.clear();
    this.spec = spec;
    this.model = createBike(spec, look);
    this.group.add(this.model.root);
  }

  get kmh() {
    return Math.hypot(this.vF, this.vL) * 3.6;
  }

  teleport(x: number, z: number, heading: number) {
    this.world.ground(x, z, this.g);
    Object.assign(this, { x, z, y: this.g.y, heading, vF: 0, vL: 0, vy: 0, yaw: 0, steer: 0, lean: 0, pitch: 0, dive: 0, crashed: 0, gear: 1, skid: 0, airborne: false, acc: 0, shift: 0, throttle: 0 });
    this.rpm = this.spec.idle;
    this.gy = this.y;
    this.surface = this.g.surface;
    this.sync();
    Object.assign(this.view, this.prev);
    this.pose(0);
  }

  /** Back onto the left lane of the nearest road, facing roughly the same way. */
  respawn() {
    const L = this.world.layout;
    const r = L.road(this.x, this.z, 400);
    if (!r) return;
    const e = r.ref;
    let s = clamp(r.s, e.a.R + 3, e.path.length - e.b.R - 3);
    for (const c of e.crossings) if (Math.abs(c.s - s) < c.clear + 6) s = clamp(c.s + (s < c.s ? -1 : 1) * (c.clear + 8), 2, e.path.length - 2);
    const o = e.path.at(s, newSample());
    const d = Math.cos(wrapAngle(o.heading - this.heading)) >= 0 ? 1 : -1;
    const off = (e.hw * 0.62) * d;
    let x = o.x + o.tz * off;
    let z = o.z - o.tx * off;
    // Step backwards along the lane if something is parked on the spot.
    for (let i = 0; i < 12; i++) {
      let busy = false;
      for (const b of this.dynamic()) if (b.active && circleBox(x, z, 1.6, b, this.hit)) busy = true;
      if (!busy) break;
      const q = e.path.at(clamp(s - d * (i + 1) * 4, 1, e.path.length - 1), newSample());
      x = q.x + q.tz * off;
      z = q.z - q.tx * off;
    }
    this.teleport(x, z, d > 0 ? o.heading : o.heading + Math.PI);
    this.emit({ type: 'respawn' });
  }

  private sync() {
    const p = this.prev;
    p.x = this.x;
    p.y = this.y;
    p.z = this.z;
    p.h = this.heading;
    p.lean = this.lean;
  }

  update(dt: number, inp: Intents) {
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= STEP) {
      this.sync();
      this.step(inp);
      this.acc -= STEP;
    }
    const a = this.acc / STEP;
    const { prev: p, view: v } = this;
    v.x = lerp(p.x, this.x, a);
    v.y = lerp(p.y, this.y, a);
    v.z = lerp(p.z, this.z, a);
    v.h = p.h + wrapAngle(this.heading - p.h) * a;
    v.lean = lerp(p.lean, this.lean, a);
    const sn = Math.sin(this.heading);
    const cs = Math.cos(this.heading);
    this.vel.set(sn * this.vF + cs * this.vL, this.vy, cs * this.vF - sn * this.vL);
    this.pose(dt);
  }

  private step(inp: Intents) {
    const S = this.spec;
    const dt = STEP;
    const wet = this.world.sky.rain;
    const live = this.crashed <= 0;
    if (!live) {
      this.crashed -= dt;
      if (this.crashed <= 0) {
        this.respawn();
        return;
      }
    }
    const surf = SURF[this.surface];
    const off = 1 - surf.grip;
    const mu = (1 - off * (1.35 - S.offroad)) * (1 - wet * 0.24);
    const drag = surf.drag * (1.5 - S.offroad);
    const thr = live ? inp.throttle : 0;
    const brk = live ? inp.brake : 0;
    const hand = live && inp.handbrake;
    this.throttle = damp(this.throttle, thr, 14, dt);
    this.braking = brk > 0 && this.vF > 0.3;

    // --- longitudinal ---------------------------------------------------
    const vmax = S.top / 3.6;
    const v = Math.abs(this.vF);
    let a = 0;
    if (!this.airborne) {
      if (thr > 0 && this.shift <= 0) {
        if (this.vF < -0.2) a += S.brake;
        else {
          const cd = (S.power - 0.22 * vmax) / (vmax * vmax * vmax);
          a += Math.min(S.accel, S.power / Math.max(v, 1)) * this.throttle * lerp(1, mu, 0.7) - (this.vF > 1 ? cd * v * v : 0);
        }
      }
      if (brk > 0) a += this.vF > 0.3 ? -S.brake * mu : this.vF > -3.2 ? -2.6 : 0;
      if (hand && v > 0.1) a -= Math.sign(this.vF) * 4.6 * mu;
      if (thr === 0 || this.vF < 0) a -= Math.sign(this.vF) * Math.min(v / dt, (this.vF < 0 ? 1.6 : 0.55) + v * 0.045);
      else a -= 0.22;
      a -= Math.sign(this.vF) * Math.min(v / dt, drag * (0.4 + v * 0.16));
    }
    const before = this.vF;
    this.vF += a * dt;
    if (before > 0 && this.vF < 0 && brk === 0) this.vF = 0;
    this.dive = damp(this.dive, clamp(-a * 0.0085, -0.06, 0.085), 7, dt);

    // --- gearbox ----------------------------------------------------------
    const ratio = (g: number) => vmax * 1.04 * (0.24 + (0.76 * (g - 1)) / (S.gears - 1));
    const lim = ratio(this.gear);
    const target = S.idle + (S.redline - S.idle) * clamp(v / lim, 0, 1.02);
    this.shift -= dt;
    if (this.shift <= 0) {
      if (this.gear < S.gears && v > lim * 0.93 && thr > 0) {
        this.gear++;
        this.shift = 0.14;
      } else if (this.gear > 1 && v < ratio(this.gear - 1) * 0.62) {
        this.gear--;
        this.shift = 0.08;
      }
    }
    const slip = this.gear === 1 && v < 4 ? thr * 0.32 * (S.redline - S.idle) * (1 - v / 4) : 0;
    this.rpm = damp(this.rpm, Math.max(S.idle, target + slip) * (this.airborne && thr ? 1.15 : 1), 13, dt);

    // --- steering ---------------------------------------------------------
    const want = live ? inp.steer : 0;
    this.steer = damp(this.steer, want, want === 0 ? 7.5 : 4.6 * S.agility, dt);
    const maxAng = lerp(0.62, 0.1, clamp(v / 22, 0, 1));
    const wb = this.model.wheelbase;
    let yawT = (this.vF * Math.tan(this.steer * maxAng)) / wb;
    const latMax = S.grip * mu * (hand ? 1.05 : 0.92);
    if (v > 1.5) yawT = clamp(yawT, -latMax / v, latMax / v);
    if (hand && v > 4) yawT *= 1.45;
    if (this.airborne) yawT = this.yaw * 0.98;
    this.yaw = damp(this.yaw, yawT, 9 * S.agility, dt);
    const dh = this.yaw * dt;
    this.heading = wrapAngle(this.heading + dh);
    // Momentum keeps its world direction while the bike rotates beneath it.
    const c = Math.cos(dh);
    const s = Math.sin(dh);
    const f = this.vF * c - this.vL * s * -1;
    const l = this.vL * c - this.vF * s;
    this.vF = f;
    this.vL = l;
    const hold = this.airborne ? 0 : hand ? 1.7 * mu : 11 * mu * mu;
    const energy = Math.hypot(this.vF, this.vL);
    this.vL *= Math.exp(-hold * dt);
    // Rolling tyres redirect most of the sideways momentum forwards; they never add to it.
    if (!hand && live) this.vF += Math.sign(this.vF) * (energy - Math.hypot(this.vF, this.vL)) * 0.6;
    this.skid = this.airborne ? 0 : clamp((Math.abs(this.vL) - 1.1) / 4 + (hand && v > 3 ? 0.35 : 0), 0, 1);
    const leanT = live ? clamp(Math.atan((this.vF * this.yaw) / G) * 1.05, -0.84, 0.84) : 1.36 * this.fall;
    this.lean = damp(this.lean, leanT, live ? 8 : 6, dt);
    if (!live) {
      const k = Math.exp(-2.4 * dt);
      this.vF *= k;
      this.vL *= k;
    }

    // --- integrate ----------------------------------------------------------
    const sn = Math.sin(this.heading);
    const cs = Math.cos(this.heading);
    this.x += (sn * this.vF + cs * this.vL) * dt;
    this.z += (cs * this.vF - sn * this.vL) * dt;
    this.distance += v * dt;
    this.wheel += this.vF * dt;
    this.cool -= dt;
    this.collide(sn, cs);

    const over = outsideBy(this.x, this.z) - RIDE_OUT;
    if (over > 0) {
      // Slide back along the boundary instead of stopping dead.
      const gx = outsideBy(this.x + 1, this.z) - outsideBy(this.x - 1, this.z);
      const gz = outsideBy(this.x, this.z + 1) - outsideBy(this.x, this.z - 1);
      const g = Math.hypot(gx, gz) || 1;
      this.x -= (gx / g) * over;
      this.z -= (gz / g) * over;
      this.vF *= 0.9;
      if (this.cool <= 0) {
        this.cool = 3;
        this.emit({ type: 'edge' });
      }
    }

    // --- ride height ----------------------------------------------------------
    const h = wb / 2;
    const front = this.world.ground(this.x + sn * h, this.z + cs * h, this.g2).y;
    const mid = this.world.ground(this.x, this.z, this.g);
    const rear = this.world.ground(this.x - sn * h, this.z - cs * h, this.g2).y;
    this.surface = mid.surface;
    this.bumpT += v * dt;
    const rough = surf.bump * Math.min(1, v / 9) * 0.028;
    const gy = Math.max(mid.y, (front + rear) / 2) + rough * (Math.sin(this.bumpT * 2.3) + Math.sin(this.bumpT * 5.1) * 0.6);
    const climb = clamp((gy - this.gy) / dt, -9, 9);
    this.gy = gy;
    if (this.airborne) {
      this.vy -= G * dt;
      this.y += this.vy * dt;
      if (this.y <= gy) {
        this.airborne = false;
        this.emit({ type: 'land', speed: climb - this.vy });
        this.y = gy;
        this.vy = climb;
      }
    } else {
      const fallTo = this.y + (this.vy - G * dt) * dt;
      if (fallTo > gy + 0.035 && v > 6) this.airborne = true;
      else {
        this.y = gy > this.y ? damp(this.y, gy, 40, dt) : Math.max(gy, fallTo);
        this.vy = climb;
      }
    }
    if (!this.airborne) this.vF -= clamp(Math.atan2(front - rear, wb), -0.5, 0.5) * 3.2 * dt;
    this.pitch = damp(this.pitch, this.airborne ? this.pitch * 0.98 : -Math.atan2(front - rear, wb), 14, dt);
    if (this.y < WATER_LEVEL - 0.25 && live) {
      this.emit({ type: 'splash' });
      this.vF *= 0.2;
      this.vL = 0;
      this.crashed = 1.1;
      this.fall = this.lean >= 0 ? 0.25 : -0.25;
    }
  }

  private collide(sn: number, cs: number) {
    for (const k of [0.52, -0.5]) {
      const px = this.x + sn * k;
      const pz = this.z + cs * k;
      for (const b of this.world.colliders.near(px, pz)) this.resolve(px, pz, b);
      for (const b of this.dynamic()) this.resolve(px, pz, b);
    }
  }

  private resolve(px: number, pz: number, b: Box) {
    if (!b.active || this.y > b.y1 || this.y + 1.2 < b.y0) return;
    if (!circleBox(px, pz, 0.36, b, this.hit)) return;
    const { nx, nz, depth } = this.hit;
    this.x += nx * depth;
    this.z += nz * depth;
    const sn = Math.sin(this.heading);
    const cs = Math.cos(this.heading);
    let vx = sn * this.vF + cs * this.vL;
    let vz = cs * this.vF - sn * this.vL;
    const vn = (vx - b.vx) * nx + (vz - b.vz) * nz;
    if (vn >= 0) return;
    vx -= nx * vn * 1.18;
    vz -= nz * vn * 1.18;
    const scrape = 1 - Math.min(0.25, -vn * 0.05);
    vx *= scrape;
    vz *= scrape;
    this.vF = vx * sn + vz * cs;
    this.vL = vx * cs - vz * sn;
    if (this.crashed > 0) return;
    if (-vn > (b.tag === 'gate' ? 12 : b.tag === 'train' ? 3 : 7.6)) {
      this.crashed = 1.7;
      const side = nx * cs - nz * sn;
      this.fall = side >= 0 ? 1 : -1;
      this.emit({ type: 'crash', tag: b.tag });
    } else if (-vn > 1.4) {
      // Glance: nudge the nose away from the obstacle.
      this.heading += clamp((nx * cs - nz * sn) * 0.05, -0.05, 0.05);
      if (this.cool <= 0) {
        this.cool = 0.45;
        this.emit({ type: 'hit', speed: -vn, tag: b.tag });
      }
    }
  }

  private pose(dt: number) {
    const { model: m, view: v } = this;
    this.group.position.set(v.x, v.y, v.z);
    this.group.rotation.set(this.pitch, v.h, -v.lean);
    // Tyres have width: lift slightly as the bike rolls onto its edge.
    this.group.position.y += Math.abs(Math.sin(v.lean)) * 0.06;
    // Suspension: the body floats on its springs over bumps, crests and landings; the wheels stay on the road.
    const sp = this.spring;
    if (dt > 0) {
      const h = Math.min(dt, 0.04);
      const kick = clamp((this.vy - sp.vy) * 0.35, -1.2, 1.2);
      sp.vy = this.vy;
      const rough = this.surface === 'road' ? 0.5 : 2.6;
      const buzz = this.airborne ? 0 : Math.sin(this.wheel * 2.3) * Math.sin(this.wheel * 0.71 + 1) * rough * Math.min(1, Math.abs(this.vF) / 9);
      sp.v += (-sp.y * 260 - sp.v * 17 + buzz) * h - kick;
      sp.y = clamp(sp.y + sp.v * h, -0.07, 0.05);
    } else sp.y = sp.v = sp.vy = 0;
    const drop = -Math.abs(this.dive) * 0.12 + sp.y;
    m.body.rotation.x = this.dive;
    m.body.position.y = drop;
    m.front.position.y = clamp(Math.sin(this.dive) * m.wheelbase * 0.5 - drop, -0.05, 0.09);
    m.front.rotation.x = this.wheel / m.wheelR;
    m.rear.rotation.x = this.wheel / m.wheelR;
    m.fork.rotation.y = this.steer * lerp(0.5, 0.045, clamp(Math.abs(this.vF) / 14, 0, 1));
    // The rider hangs into the turn and looks through the corner.
    m.rider.rotation.z = damp(m.rider.rotation.z, -v.lean * 0.16, 8, dt);
    m.head.rotation.set(this.dive * -0.6, damp(m.head.rotation.y, this.steer * 0.42, 7, dt), v.lean * 0.42);
    m.tailMat.emissiveIntensity = this.braking ? 3.2 : 0.2 + this.world.sky.night * 0.9;
    m.lensMat.emissiveIntensity = 0.5 + this.world.sky.night * 4;
  }
}
