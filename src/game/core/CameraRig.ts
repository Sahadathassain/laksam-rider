import * as THREE from 'three';
import { clamp, damp, wrapAngle } from './math.ts';
import type { Input } from './Input.ts';
import type { PlayerBike } from '../vehicles/PlayerBike.ts';

export const CAMERAS = ['Chase', 'Wide', 'Rider', 'Low'] as const;
const VIEW = [
  { d: 4.7, h: 1.85, look: 1.15, fov: 62 },
  { d: 8.4, h: 3.3, look: 1.1, fov: 60 },
  { d: 0, h: 0, look: 0, fov: 74 },
  { d: 3.5, h: 0.72, look: 0.95, fov: 68 },
];
const want = new THREE.Vector3();
const target = new THREE.Vector3();
const eye = new THREE.Vector3();
const spin = new THREE.Quaternion();
const e = new THREE.Euler(0, 0, 0, 'YXZ');

export class CameraRig {
  cam: THREE.PerspectiveCamera;
  mode = 0;
  yaw = 0;
  private dist = 5;
  private lag = 0;
  private y = 0;
  private trauma = 0;
  /** 1 just after a change of view, falling to 0 as the camera glides to its new place. */
  private glide = 0;
  private from = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  private t = 0;
  reduced = false;
  constructor(cam: THREE.PerspectiveCamera) {
    this.cam = cam;
  }
  next() {
    this.mode = (this.mode + 1) % CAMERAS.length;
    this.glide = 1;
    return CAMERAS[this.mode];
  }
  shake(k: number) {
    if (!this.reduced) this.trauma = Math.min(1, this.trauma + k);
  }
  snap(b: PlayerBike) {
    this.yaw = b.view.h;
    this.y = b.view.y;
    this.lag = 0;
    this.trauma = 0;
    this.glide = 0;
    this.dist = VIEW[this.mode].d;
  }
  update(dt: number, b: PlayerBike, input: Input, blocked: (x: number, z: number, y: number) => boolean) {
    const { cam } = this;
    const v = b.view;
    const V = VIEW[this.mode];
    const speed = Math.abs(b.vF);
    this.t += dt;
    if (!input.look.held) {
      input.look.x = damp(input.look.x, 0, speed > 2 ? 2.4 : 0.6, dt);
      input.look.y = damp(input.look.y, 0, 1.6, dt);
    }
    const fov = V.fov + clamp(speed / 45, 0, 1) * 17;
    if (this.mode === 2) {
      b.model.root.updateWorldMatrix(true, false);
      const seat = b.spec.seat;
      eye.set(0, seat + 0.72, 0.1 + b.spec.lean * 0.55);
      b.model.root.localToWorld(eye);
      cam.position.copy(eye);
      e.set(b.pitch * -0.5 - 0.1 - input.look.y * 0.4, v.h + Math.PI + b.steer * 0.1 + input.look.x, v.lean * 0.55);
      cam.quaternion.setFromEuler(e);
    } else {
      this.yaw += wrapAngle(v.h - this.yaw) * (1 - Math.exp(-(3.4 + speed * 0.13) * dt));
      this.y = damp(this.y, v.y, 12, dt);
      this.lag = damp(this.lag, clamp(speed * 0.03, 0, 1.1), 3, dt);
      const yaw = this.yaw + input.look.x + (b.vF < -0.8 && !input.look.held ? 0 : 0);
      const sn = Math.sin(yaw);
      const cs = Math.cos(yaw);
      let d = V.d + this.lag;
      const h = V.h + input.look.y * 3;
      // Shorten the boom when a building would come between camera and bike.
      let free = d;
      for (let k = 1; k <= 8; k++) {
        const r = (d * k) / 8;
        if (blocked(v.x - sn * r, v.z - cs * r, this.y + h * 0.8)) {
          free = Math.max(1.5, r - d / 8);
          break;
        }
      }
      this.dist = free < this.dist ? damp(this.dist, free, 16, dt) : damp(this.dist, free, 3, dt);
      d = this.dist;
      want.set(v.x - sn * d, this.y + h, v.z - cs * d);
      cam.position.copy(want);
      const ahead = 1.6 + speed * 0.05;
      target.set(v.x + Math.sin(v.h) * ahead * 0.7, this.y + V.look, v.z + Math.cos(v.h) * ahead * 0.7);
      cam.up.set(0, 1, 0);
      cam.lookAt(target);
      cam.rotateZ(v.lean * 0.1);
    }
    // `from` is where the camera sat relative to the bike; blend out of it with an ease.
    if (this.glide > 0) {
      this.glide = this.reduced ? 0 : Math.max(0, this.glide - dt / 0.55);
      const k = this.glide * this.glide * (3 - 2 * this.glide);
      want.copy(this.from.p).applyAxisAngle(cam.up.set(0, 1, 0), v.h).add(target.set(v.x, v.y, v.z));
      cam.position.lerp(want, k);
      spin.setFromAxisAngle(cam.up, v.h).multiply(this.from.q);
      cam.quaternion.slerp(spin, k);
    } else {
      this.from.p.copy(cam.position).sub(target.set(v.x, v.y, v.z)).applyAxisAngle(cam.up.set(0, 1, 0), -v.h);
      this.from.q.setFromAxisAngle(cam.up, -v.h).multiply(cam.quaternion);
    }
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    const s = this.trauma * this.trauma;
    const buzz = this.reduced ? 0 : (b.surface === 'road' ? clamp((speed - 24) / 40, 0, 1) * 0.006 : Math.min(1, speed / 10) * 0.016);
    const n = (k: number) => Math.sin(this.t * 37 + k * 9) * Math.sin(this.t * 23.3 + k * 5);
    cam.position.x += n(1) * (s * 0.4 + buzz);
    cam.position.y += n(2) * (s * 0.4 + buzz);
    cam.rotateZ(n(3) * s * 0.06);
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov = damp(cam.fov, fov, 4, dt);
      cam.updateProjectionMatrix();
    }
  }
}
