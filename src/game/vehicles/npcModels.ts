import * as THREE from 'three';
import { addPassenger, addRider } from './people.ts';
import { PartKit, profile, T } from './parts.ts';

/**
 * How a vehicle type behaves in traffic.
 *  body: soft (sways on its springs) to stiff. turn: comfortable cornering speed factor.
 *  pass: willingness to overtake. stops: picks up passengers at the roadside.
 */
export interface VehicleType {
  id: string; name: string; len: number; wid: number; h: number; speed: number; slow: boolean; big: boolean; weight: number; colors: number[];
  base: number; sway: number; pass: number; stops: number; accel: number; build: () => THREE.BufferGeometry;
}
const GLASS = 0x22343e;
const W = 0xffffff;
const TRIM = 0x202326;
const CHROME = 0xc9ced1;
const PLATE = 0xe9e6d8;
const AMBER = 0xff9a1e;
const RED = 0xd01c18;
const LAMP = 0xfff3d2;
const paint = { tint: true };
const glass = { glass: true };

/** Head, tail and indicator lamps, mirrored left and right. Left is +x. */
function lights(k: PartKit, o: { x: number; y: number; z: number; w?: number; h?: number; rx?: number; ry: number; rz: number; rw?: number; rh?: number }) {
  const { x, y, z, w = 0.26, h = 0.13 } = o;
  const { rx = x, ry, rz, rw = w * 0.7, rh = h * 1.2 } = o;
  for (const s of [-1, 1]) {
    const sig = s > 0 ? 3 : 4;
    k.add(T.box(w, h, 0.05, s * x, y, z), LAMP, { glow: 1 });
    k.add(T.box(0.09, h * 0.8, 0.06, s * (x + w / 2 + 0.05), y, z - 0.03), AMBER, { glow: sig });
    k.add(T.box(rw, rh, 0.05, s * rx, ry, rz), RED, { glow: 2 });
    k.add(T.box(rw, 0.07, 0.05, s * rx, ry - rh / 2 - 0.05, rz), AMBER, { glow: sig });
  }
}
/** Dark wheel housing behind each wheel so the body reads as having arches. */
function wheels(k: PartKit, x: number, r: number, front: number, rear: number[], w = 0.2, hub = 0xa9adb0) {
  for (const s of [-1, 1]) {
    for (const z of [front, ...rear]) {
      k.add(T.axle(r * 1.2, 0.03, s * (x + w / 2 - 0.045), r * 1.02, z, 14), 0x101112);
      k.wheel(s * x, r, z, r, w, false, z === front, hub);
    }
  }
}
const mirrors = (k: PartKit, x: number, y: number, z: number, o = paint as object) => [-1, 1].forEach((s) => k.add(T.box(0.16, 0.11, 0.08, s * x, y, z), W, o));
const plates = (k: PartKit, zf: number, yf: number, zr: number, yr: number) => {
  k.add(T.box(0.44, 0.12, 0.02, 0, yf, zf), PLATE);
  k.add(T.box(0.44, 0.13, 0.02, 0, yr, zr), PLATE);
};
/** Shut lines and handles for doors at the given z edges. */
function doors(k: PartKit, x: number, y0: number, y1: number, edges: number[], handles: number[]) {
  for (const s of [-1, 1]) {
    for (const z of edges) k.add(T.box(0.012, y1 - y0, 0.022, s * x, (y0 + y1) / 2, z), 0x15171a);
    for (const z of handles) k.add(T.box(0.03, 0.03, 0.14, s * (x + 0.005), y1 - 0.09, z), CHROME);
  }
}

/** Three-box saloon. */
function sedan() {
  const k = new PartKit();
  k.add(profile([[-2.2, 0.34], [2.1, 0.32], [2.24, 0.52], [2.16, 0.74], [1.05, 0.9], [-1.25, 0.94], [-2.18, 0.96], [-2.27, 0.8], [-2.27, 0.5]], 1.72, 0.1, false, 2), W, paint);
  k.add(profile([[-1.55, 0.94], [1.12, 0.88], [0.5, 1.34], [0.2, 1.4], [-0.72, 1.4], [-1.02, 1.34]], 1.5, 0.08), GLASS, glass);
  k.add(profile([[0.46, 1.37], [0.18, 1.45], [-0.72, 1.45], [-1.02, 1.36], [-0.72, 1.39], [0.18, 1.39]], 1.4, 0.03), W, paint);
  for (const s of [-1, 1]) for (const [z, y] of [[-0.12, 1.15], [-1.18, 1.12]]) k.add(T.box(0.03, 0.44, 0.09, s * 0.735, y, z), W, paint);
  mirrors(k, 0.94, 0.98, 0.78);
  doors(k, 0.862, 0.4, 0.92, [0.92, -0.14, -1.16], [0.1, -0.9]);
  k.add(T.box(0.85, 0.12, 0.03, 0, 0.6, 2.22), TRIM);
  k.add(T.box(0.8, 0.02, 0.04, 0, 0.62, 2.23), CHROME);
  k.add(T.box(1.62, 0.12, 0.06, 0, 0.4, 2.18), 0x35383a);
  k.add(T.box(1.62, 0.12, 0.06, 0, 0.42, -2.25), 0x35383a);
  wheels(k, 0.76, 0.32, 1.38, [-1.36]);
  lights(k, { x: 0.64, y: 0.67, z: 2.17, w: 0.3, ry: 0.8, rz: -2.27, rw: 0.34, rh: 0.14 });
  plates(k, 2.235, 0.44, -2.29, 0.62);
  return k.build();
}

/** Small private hatchback. */
function hatch() {
  const k = new PartKit();
  k.add(profile([[-1.72, 0.34], [1.62, 0.32], [1.78, 0.52], [1.7, 0.78], [1.0, 0.94], [-1.72, 1.0], [-1.83, 0.82], [-1.83, 0.5]], 1.62, 0.11, false, 2), W, paint);
  k.add(profile([[-1.74, 1.0], [1.08, 0.92], [0.5, 1.42], [0.2, 1.5], [-1.2, 1.5], [-1.52, 1.42]], 1.46, 0.09), GLASS, glass);
  k.add(profile([[0.46, 1.46], [0.18, 1.55], [-1.24, 1.55], [-1.62, 1.44], [-1.2, 1.49], [0.18, 1.49]], 1.36, 0.03), W, paint);
  for (const s of [-1, 1]) {
    k.add(T.box(0.03, 0.5, 0.08, s * 0.715, 1.2, -0.18), W, paint);
    k.add(T.box(0.03, 0.46, 0.26, s * 0.71, 1.2, -1.3), W, paint);
  }
  mirrors(k, 0.88, 1.03, 0.72);
  doors(k, 0.812, 0.4, 0.95, [0.85, -0.18, -1.05], [0.02, -0.86]);
  k.add(T.box(0.62, 0.1, 0.03, 0, 0.66, 1.75), TRIM);
  k.add(T.box(1.5, 0.14, 0.06, 0, 0.4, 1.73), 0x2b2e30);
  k.add(T.box(1.5, 0.16, 0.06, 0, 0.42, -1.82), 0x2b2e30);
  wheels(k, 0.71, 0.3, 1.12, [-1.18], 0.18);
  lights(k, { x: 0.58, y: 0.74, z: 1.71, w: 0.28, h: 0.17, ry: 0.98, rz: -1.82, rx: 0.68, rw: 0.13, rh: 0.3 });
  plates(k, 1.785, 0.46, -1.85, 0.6);
  return k.build();
}

/** Tall five-door SUV: roof rails, spare wheel, cladding. */
function suv() {
  const k = new PartKit();
  k.add(profile([[-2.2, 0.5], [2.1, 0.48], [2.22, 0.72], [2.16, 1.04], [1.12, 1.16], [-2.2, 1.2], [-2.28, 0.9]], 1.84, 0.09, false, 2), W, paint);
  k.add(profile([[-2.2, 1.18], [1.08, 1.12], [0.62, 1.7], [0.4, 1.78], [-2.0, 1.78], [-2.18, 1.7]], 1.66, 0.07), GLASS, glass);
  k.add(profile([[0.6, 1.74], [0.36, 1.86], [-2.02, 1.86], [-2.22, 1.76], [-2.0, 1.77], [0.36, 1.77]], 1.6, 0.03), W, paint);
  for (const s of [-1, 1]) {
    for (const [z, d] of [[-0.05, 0.1], [-1.05, 0.12], [-2.02, 0.2]]) k.add(T.box(0.03, 0.62, d, s * 0.825, 1.46, z), W, paint);
    k.add(T.bar([s * 0.68, 1.92, 0.2], [s * 0.68, 1.92, -1.9], 0.025), CHROME);
    k.add(T.box(0.06, 0.16, 4.1, s * 0.91, 0.56, 0), TRIM);
    k.add(T.box(0.2, 0.05, 1.9, s * 0.95, 0.42, 0.05), 0x5a5f62);
  }
  mirrors(k, 1.02, 1.26, 0.82);
  doors(k, 0.922, 0.62, 1.16, [0.98, -0.05, -1.05], [0.12, -0.84]);
  k.add(T.box(1.05, 0.24, 0.04, 0, 0.88, 2.2), TRIM);
  for (let i = 0; i < 6; i++) k.add(T.box(0.05, 0.22, 0.05, -0.42 + i * 0.168, 0.88, 2.215), CHROME);
  k.add(T.box(1.8, 0.2, 0.1, 0, 0.56, 2.18), 0x3a3e40);
  k.add(T.box(1.8, 0.2, 0.1, 0, 0.58, -2.24), 0x3a3e40);
  k.add(T.axle(0.35, 0.18, 0, 0, 0, 16).rotateY(Math.PI / 2).translate(0, 1.05, -2.36), 0x1b1b1c);
  k.add(T.axle(0.26, 0.2, 0, 0, 0, 12).rotateY(Math.PI / 2).translate(0, 1.05, -2.37), W, paint);
  wheels(k, 0.8, 0.38, 1.36, [-1.34], 0.24, 0x8d9396);
  lights(k, { x: 0.7, y: 0.94, z: 2.17, w: 0.26, h: 0.18, ry: 1.06, rz: -2.27, rx: 0.82, rw: 0.13, rh: 0.36 });
  plates(k, 2.24, 0.6, -2.3, 0.64);
  return k.build();
}

/** High-roof microbus, the shared taxi of district roads. */
function microbus() {
  const k = new PartKit();
  k.add(profile([[-2.35, 0.36], [2.2, 0.34], [2.36, 0.6], [2.28, 0.98], [1.72, 1.14], [1.08, 1.96], [0.7, 2.06], [-2.2, 2.06], [-2.38, 1.86]], 1.72, 0.09, false, 2), W, paint);
  k.add(profile([[1.68, 1.16], [1.1, 1.9], [1.14, 1.93], [1.74, 1.17]], 1.56, 0.0), GLASS, glass);
  k.add(profile([[0.98, 1.18], [0.92, 1.84], [-2.15, 1.84], [-2.15, 1.18]], 1.75, 0.01), GLASS, glass);
  for (const s of [-1, 1]) {
    for (const z of [0.18, -0.95, -1.95]) k.add(T.box(0.03, 0.72, 0.09, s * 0.87, 1.5, z), W, paint);
    k.add(T.box(0.02, 0.03, 1.5, s * 0.872, 1.08, -1.2), 0x4a5054);
    k.add(T.box(0.015, 0.16, 4.3, s * 0.868, 0.7, -0.05), 0x2f6fa8);
  }
  mirrors(k, 1.0, 1.36, 1.42, {});
  doors(k, 0.868, 0.44, 1.14, [1.3, 0.22, -0.95], [0.4, -0.72]);
  k.add(T.box(1.5, 0.66, 0.03, 0, 1.5, -2.38), GLASS, glass);
  k.add(T.box(1.02, 0.2, 0.04, 0, 0.76, 2.35), 0x26292b);
  k.add(T.box(1.66, 0.16, 0.08, 0, 0.44, 2.33), 0x3a3e40);
  wheels(k, 0.77, 0.33, 1.5, [-1.5]);
  lights(k, { x: 0.66, y: 0.8, z: 2.33, w: 0.28, h: 0.18, ry: 1.0, rz: -2.39, rx: 0.76, rw: 0.14, rh: 0.36 });
  plates(k, 2.38, 0.52, -2.4, 0.66);
  for (const [x, c] of [[-0.42, 0xb5473a], [0.42, 0xe3ddcf]]) k.add(T.ball(0.13, x, 1.52, 0.9, 0.9, 1.1, 1, 7), c);
  return k.build();
}

/** Double-cab pickup with an open load bed. */
function pickup() {
  const k = new PartKit();
  k.add(profile([[-0.7, 0.52], [2.42, 0.5], [2.56, 0.74], [2.48, 1.04], [1.42, 1.14], [-0.7, 1.16]], 1.8, 0.09, false, 2), W, paint);
  k.add(profile([[-0.72, 1.14], [1.38, 1.1], [0.86, 1.68], [0.62, 1.74], [-0.42, 1.74], [-0.66, 1.68]], 1.62, 0.07), GLASS, glass);
  k.add(profile([[0.84, 1.71], [0.6, 1.8], [-0.44, 1.8], [-0.7, 1.72], [-0.42, 1.73], [0.6, 1.73]], 1.54, 0.03), W, paint);
  for (const s of [-1, 1]) {
    k.add(T.box(0.03, 0.56, 0.1, s * 0.805, 1.42, 0.24), W, paint);
    k.add(T.box(0.08, 0.6, 1.92, s * 0.87, 0.86, -1.68), W, paint);
    k.add(T.box(0.1, 0.05, 1.92, s * 0.87, 1.17, -1.68), TRIM);
    k.add(T.bar([s * 0.74, 1.15, -0.86], [s * 0.6, 1.76, -0.8], 0.03), CHROME);
  }
  k.add(T.bar([-0.6, 1.76, -0.8], [0.6, 1.76, -0.8], 0.03), CHROME);
  k.add(T.box(1.7, 0.08, 1.95, 0, 0.62, -1.68), 0x2c2f31);
  k.add(T.box(1.8, 0.58, 0.08, 0, 0.87, -2.64), W, paint);
  k.add(T.box(0.75, 0.14, 0.02, 0, 0.98, -2.69), TRIM);
  // Load: sacks and a jerrycan
  for (const [x, z, r] of [[-0.4, -1.3, 0.4], [0.35, -1.35, 0.38], [-0.1, -2.0, 0.42]]) k.add(T.ball(r, x, 0.86, z, 1, 0.55, 0.8, 8), 0xd8c79a);
  k.add(T.box(0.3, 0.42, 0.2, 0.55, 0.88, -2.3), 0x2f6fb0);
  mirrors(k, 1.0, 1.26, 1.1);
  doors(k, 0.902, 0.6, 1.12, [1.28, 0.24, -0.62], [0.42, -0.42]);
  k.add(T.box(1.0, 0.22, 0.04, 0, 0.88, 2.55), TRIM);
  k.add(T.box(1.78, 0.18, 0.1, 0, 0.6, 2.52), 0x3a3e40);
  k.add(T.box(1.6, 0.12, 0.12, 0, 0.54, -2.7), 0x6f7577);
  wheels(k, 0.79, 0.37, 1.62, [-1.6], 0.23, 0x8d9396);
  lights(k, { x: 0.7, y: 0.92, z: 2.5, w: 0.26, h: 0.18, ry: 0.92, rz: -2.68, rx: 0.82, rw: 0.13, rh: 0.3 });
  plates(k, 2.58, 0.62, -2.77, 0.55);
  return k.build();
}

/** Compact delivery van: short nose, blank panel sides with a courier band. */
function van() {
  const k = new PartKit();
  k.add(profile([[-1.85, 0.36], [1.72, 0.34], [1.9, 0.6], [1.86, 0.92], [1.5, 1.08], [1.02, 1.74], [0.72, 1.86], [-1.75, 1.88], [-1.88, 1.7]], 1.58, 0.07, false, 2), W, paint);
  k.add(profile([[1.46, 1.1], [1.02, 1.7], [1.06, 1.73], [1.52, 1.11]], 1.42, 0), GLASS, glass);
  k.add(profile([[1.18, 1.08], [0.82, 1.66], [0.3, 1.66], [0.3, 1.08]], 1.6, 0), GLASS, glass);
  for (const s of [-1, 1]) {
    k.add(T.box(0.012, 0.34, 1.9, s * 0.795, 1.3, -0.8), 0xc8352b);
    k.add(T.box(0.014, 0.1, 1.9, s * 0.797, 1.06, -0.8), 0xf0b429);
    k.add(T.box(0.016, 0.12, 1.1, s * 0.799, 1.3, -0.8), W);
    k.add(T.box(0.02, 0.03, 1.4, s * 0.8, 0.98, -0.75), 0x4a5054);
  }
  for (const s of [-1, 1]) k.add(T.box(0.55, 0.5, 0.03, s * 0.33, 1.42, -1.88), GLASS, glass);
  k.add(T.box(0.02, 1.35, 0.02, 0, 1.1, -1.895), 0x15171a);
  mirrors(k, 0.92, 1.2, 1.12, {});
  doors(k, 0.797, 0.42, 1.06, [1.2, 0.26], [0.44]);
  k.add(T.box(1.5, 0.16, 0.07, 0, 0.42, 1.88), 0x2b2e30);
  wheels(k, 0.7, 0.29, 1.18, [-1.2], 0.17);
  lights(k, { x: 0.58, y: 0.76, z: 1.88, w: 0.24, h: 0.2, ry: 0.94, rz: -1.89, rx: 0.7, rw: 0.12, rh: 0.34 });
  plates(k, 1.92, 0.5, -1.91, 0.56);
  return k.build();
}

/** Box-bodied covered van for goods. */
function coveredvan() {
  const k = new PartKit();
  k.add(profile([[1.3, 0.55], [2.9, 0.53], [3.02, 0.9], [2.94, 1.28], [2.62, 2.12], [1.32, 2.2]], 1.86, 0.07), W, paint);
  k.add(profile([[2.92, 1.32], [2.66, 2.02], [2.72, 2.04], [2.98, 1.33]], 1.66, 0), GLASS, glass);
  for (const s of [-1, 1]) k.add(T.box(0.03, 0.5, 0.75, s * 0.94, 1.7, 2.05), GLASS, glass);
  k.add(T.box(1.7, 0.2, 5.6, 0, 0.68, -0.1), 0x26292b);
  k.add(T.box(2.1, 2.15, 4.3, 0, 1.93, -0.98), 0xeceade);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) k.add(T.box(0.03, 2.05, 0.05, s * 1.06, 1.93, -2.95 + i * 0.5), 0xcfccbe);
    k.add(T.box(0.015, 0.5, 2.6, s * 1.08, 2.1, -1), W, paint);
    for (const y of [0.88, 2.98]) k.add(T.box(0.05, 0.08, 4.32, s * 1.05, y, -0.98), 0x8b9093);
    k.add(T.bar([s * 0.3, 0.95, -3.16], [s * 0.3, 2.9, -3.16], 0.025), 0x7d8285);
  }
  k.add(T.box(0.03, 2.0, 0.03, 0, 1.93, -3.14), 0x55595b);
  k.add(T.box(1.0, 0.3, 0.05, 0, 0.98, 3.0), TRIM);
  k.add(T.box(1.86, 0.2, 0.12, 0, 0.6, 2.98), 0x3a3e40);
  mirrors(k, 1.1, 1.72, 2.62, {});
  wheels(k, 0.82, 0.4, 2.15, [-1.75], 0.24, 0xb8453a);
  lights(k, { x: 0.74, y: 0.98, z: 3.0, w: 0.26, h: 0.2, ry: 0.72, rz: -3.16, rw: 0.24 });
  plates(k, 3.06, 0.66, -3.17, 0.56);
  return k.build();
}

function busBody(k: PartKit, L: number, w: number, h: number, floor: number, nose: number) {
  k.add(profile([[-L, floor], [L - 0.05, floor - 0.02], [L + nose, floor + 0.6], [L - 0.02, h - 0.3], [L - 0.32, h], [-L + 0.1, h], [-L, h - 0.2]], w, 0.09, false, 2), W, paint);
}

/** Local bus: hand-painted bands, roof rack with luggage, helper at the open door. */
function bus() {
  const k = new PartKit();
  const L = 4.75;
  busBody(k, L, 2.36, 3.0, 0.5, 0.1);
  k.add(T.box(2.39, 0.78, 8.1, 0, 2.05, -0.35), GLASS, glass);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.add(T.box(0.03, 0.82, 0.12, s * 1.2, 2.05, -4.3 + i * 0.98), W, paint);
  for (const s of [-1, 1]) k.add(T.box(0.03, 0.04, 8.1, s * 1.2, 2.1, -0.35), 0xc9ccce);
  k.add(T.box(2.41, 0.13, 9.2, 0, 1.42, 0), 0xf2c230);
  k.add(T.box(2.41, 0.1, 9.2, 0, 1.22, 0), 0xf4f0e6);
  k.add(T.box(2.41, 0.18, 9.0, 0, 0.72, 0), 0xc2362b);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) k.add(T.ball(0.16, s * 1.2, 1.0, -3.4 + i * 1.1, 0.12, 1, 1, 7), i % 2 ? 0xf2c230 : 0xf4f0e6);
  k.add(T.box(2.0, 1.05, 0.05, 0, 2.05, L + 0.02), 0x1c2c35, glass);
  k.add(T.box(0.05, 1.05, 0.07, 0, 2.05, L + 0.03), W, paint);
  k.add(T.box(1.6, 0.32, 0.05, 0, 2.76, L - 0.02), 0xf6e9b0, { glow: 1 });
  k.add(T.box(1.3, 0.4, 0.05, 0, 1.0, L + 0.09), 0x2a2d2f);
  for (let i = 0; i < 6; i++) k.add(T.box(1.2, 0.03, 0.06, 0, 0.86 + i * 0.06, L + 0.11), CHROME);
  k.add(T.box(2.3, 0.18, 0.16, 0, 0.56, L + 0.1), CHROME);
  k.add(T.box(1.9, 0.8, 0.04, 0, 2.15, -L - 0.02), GLASS, glass);
  // Open door on the left (kerb) side, with the helper leaning out.
  k.add(T.box(0.04, 1.75, 0.82, 1.2, 1.42, 3.95), 0x14181a);
  addPassenger(k, 1.12, 1.35, 3.95, 0xe07b39);
  wheels(k, 1.02, 0.5, 2.75, [-2.9], 0.28, 0xb8453a);
  for (const s of [-1, 1]) {
    k.add(T.bar([s * 1.0, 3.2, -4], [s * 1.0, 3.2, 1.6], 0.025), 0xb9bcbd);
    for (let i = 0; i < 5; i++) k.add(T.bar([s * 1.0, 2.98, -4 + i * 1.4], [s * 1.0, 3.2, -4 + i * 1.4], 0.022), 0xb9bcbd);
    k.add(T.box(0.08, 0.34, 0.14, s * 1.34, 2.2, L - 0.1), 0x1c1c1c);
    k.add(T.bar([s * 0.45, 3.0, -L - 0.05], [s * 0.45, 0.8, -L - 0.08], 0.02), 0xb9bcbd);
  }
  for (let i = 0; i < 6; i++) k.add(T.bar([-0.45, 0.95 + i * 0.35, -L - 0.08], [0.45, 0.95 + i * 0.35, -L - 0.08], 0.015), 0xb9bcbd);
  for (const [x, z, w, c] of [[-0.4, -3, 0.9, 0x5a7d3a], [0.4, -2, 0.8, 0xa9713a], [-0.2, -0.9, 1.1, 0x3b6d94], [0.35, 0.3, 0.7, 0xc9b27a]]) k.add(T.box(w, 0.42, w * 0.8, x, 3.2, z), c);
  lights(k, { x: 0.86, y: 0.9, z: L + 0.1, ry: 1.0, rz: -L - 0.04, rx: 0.95, rh: 0.26 });
  plates(k, L + 0.19, 0.56, -L - 0.03, 0.66);
  return k.build();
}

/** Long-distance coach: high floor, sealed tinted glass, luggage hatches, swept stripes. */
function coach() {
  const k = new PartKit();
  const L = 5.6;
  k.add(profile([[-L, 0.46], [L - 0.1, 0.44], [L + 0.12, 0.8], [L + 0.1, 1.5], [L - 0.42, 3.1], [L - 0.8, 3.36], [-L + 0.15, 3.36], [-L, 3.1]], 2.44, 0.12, false, 2), W, paint);
  k.add(T.box(2.46, 1.0, 9.6, 0, 2.42, -0.7), 0x141d24, glass);
  k.add(profile([[L + 0.1, 1.52], [L - 0.36, 3.0], [L - 0.3, 3.02], [L + 0.18, 1.5]], 2.2, 0), 0x141d24, glass);
  for (const s of [-1, 1]) {
    // Swept livery
    for (const [z, c, y] of [[-3.6, 0xc8352b, 1.3], [-3.0, 0xf0b429, 1.22], [-2.4, 0x1d5fa8, 1.14]]) k.add(profile([[z - 1.9, 0.6], [z - 1.3, 0.6], [z + 1.5, y + 0.55], [z + 0.9, y + 0.55]], 0.02, 0).translate(s * 1.23, 0, 0), c);
    for (let i = 0; i < 5; i++) k.add(T.box(0.015, 0.62, 0.02, s * 1.228, 0.92, -1.6 + i * 0.86), 0x20262a);
    k.add(T.bar([s * 1.2, 2.72, L - 0.3], [s * 1.48, 2.3, L + 0.3], 0.03), TRIM);
    k.add(T.box(0.12, 0.42, 0.14, s * 1.5, 2.14, L + 0.32), TRIM);
  }
  k.add(T.box(1.7, 0.3, 2.6, 0, 3.46, -1.8), 0xe4e6e4);
  k.add(T.box(1.6, 0.26, 0.05, 0, 3.12, L - 0.5).rotateX(-0.1), 0xf6e9b0, { glow: 1 });
  k.add(T.box(1.5, 0.12, 0.06, 0, 0.98, L + 0.13), TRIM);
  k.add(T.box(2.3, 0.24, 0.12, 0, 0.56, L + 0.08), 0x3a3e40);
  k.add(T.box(2.0, 0.8, 0.04, 0, 2.5, -L - 0.01), 0x141d24, glass);
  for (let i = 0; i < 5; i++) k.add(T.box(1.3, 0.04, 0.03, 0, 0.95 + i * 0.1, -L - 0.01), TRIM);
  wheels(k, 1.05, 0.52, 3.35, [-3.1], 0.3, CHROME);
  lights(k, { x: 0.86, y: 0.98, z: L + 0.13, w: 0.36, h: 0.16, ry: 1.3, rz: -L - 0.02, rx: 1.02, rw: 0.16, rh: 0.5 });
  plates(k, L + 0.16, 0.58, -L - 0.03, 0.72);
  return k.build();
}

/** Short 26-seat minibus with a bonnetless flat front. */
function minibus() {
  const k = new PartKit();
  const L = 3.2;
  busBody(k, L, 2.02, 2.55, 0.44, 0.08);
  k.add(T.box(2.05, 0.68, 5.2, 0, 1.78, -0.3), GLASS, glass);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.add(T.box(0.03, 0.7, 0.1, s * 1.03, 1.78, -2.7 + i * 0.98), W, paint);
  k.add(T.box(1.74, 0.86, 0.05, 0, 1.78, L + 0.01), 0x1c2c35, glass);
  k.add(T.box(2.055, 0.26, 6.1, 0, 1.1, 0), 0x1f8a5c);
  k.add(T.box(2.06, 0.05, 6.1, 0, 1.28, 0), 0xf0b429);
  k.add(T.box(1.2, 0.24, 0.05, 0, 2.34, L - 0.06), 0xf6e9b0, { glow: 1 });
  k.add(T.box(1.1, 0.24, 0.04, 0, 0.92, L + 0.08), TRIM);
  k.add(T.box(2.0, 0.18, 0.12, 0, 0.5, L + 0.08), 0x3a3e40);
  k.add(T.box(0.04, 1.6, 0.74, 1.02, 1.22, 1.6), 0x14181a);
  k.add(T.box(1.6, 0.66, 0.04, 0, 1.82, -L - 0.01), GLASS, glass);
  mirrors(k, 1.16, 1.72, L - 0.05, {});
  wheels(k, 0.88, 0.4, 2.0, [-1.9], 0.24, 0xd8d2c0);
  lights(k, { x: 0.76, y: 0.86, z: L + 0.09, w: 0.24, h: 0.2, ry: 0.9, rz: -L - 0.03, rx: 0.86, rw: 0.16, rh: 0.3 });
  plates(k, L + 0.15, 0.5, -L - 0.03, 0.58);
  return k.build();
}

/** "Leguna" human hauler: a small truck with bench seats and an open back full of passengers. */
function leguna() {
  const k = new PartKit();
  k.add(profile([[0.55, 0.45], [1.85, 0.42], [2.02, 0.7], [1.94, 1.02], [1.5, 1.14], [1.08, 1.7], [0.58, 1.74]], 1.46, 0.07), W, paint);
  k.add(profile([[1.48, 1.16], [1.1, 1.64], [1.14, 1.67], [1.54, 1.17]], 1.3, 0), GLASS, glass);
  for (const s of [-1, 1]) k.add(T.box(0.03, 0.4, 0.42, s * 0.735, 1.38, 0.86), GLASS, glass);
  k.add(T.box(1.5, 0.1, 2.5, 0, 0.62, -0.75), 0x3a3e40);
  for (const s of [-1, 1]) {
    k.add(T.box(0.06, 0.52, 2.45, s * 0.74, 0.92, -0.75), W, paint);
    k.add(T.box(0.07, 0.09, 2.45, s * 0.75, 0.98, -0.75), 0xf0b429);
    for (let i = 0; i < 4; i++) k.add(T.bar([s * 0.74, 1.15, -1.95 + i * 0.8], [s * 0.72, 1.94, -1.95 + i * 0.8], 0.024), 0xc9ccce);
    k.add(T.box(0.34, 0.08, 2.3, s * 0.5, 0.98, -0.78), 0x7a2430);
  }
  k.add(profile([[-2.08, 1.92], [0.62, 1.92], [0.55, 2.04], [-2.0, 2.06]], 1.56, 0.03), W, paint);
  k.add(T.box(1.3, 0.05, 0.4, 0, 0.42, -2.15), 0x8a8f92);
  const c = [0x3f74a8, 0xb5473a, 0xe3ddcf, 0x4f8a5b, 0xd6a63d, 0xc76f93];
  for (let i = 0; i < 3; i++) {
    addPassenger(k, -0.42, 1.02, -1.6 + i * 0.75, c[i]);
    addPassenger(k, 0.42, 1.02, -1.55 + i * 0.75, c[i + 3], false, i === 2);
  }
  k.add(T.box(0.8, 0.14, 0.03, 0, 0.72, 2.01), TRIM);
  mirrors(k, 0.86, 1.24, 1.3, {});
  wheels(k, 0.65, 0.29, 1.32, [-1.3], 0.17);
  lights(k, { x: 0.54, y: 0.76, z: 1.98, w: 0.2, h: 0.17, ry: 0.86, rz: -2.0, rx: 0.68, rw: 0.12 });
  plates(k, 2.04, 0.5, -2.02, 0.66);
  return k.build();
}

/** Hand-painted goods truck. */
function truck() {
  const k = new PartKit();
  k.add(profile([[1.45, 0.62], [3.25, 0.6], [3.35, 1.35], [3.1, 1.5], [2.88, 2.35], [1.5, 2.4]], 2.1, 0.08), W, paint);
  k.add(profile([[3.12, 1.52], [2.92, 2.25], [2.98, 2.25], [3.2, 1.52]], 1.8, 0), GLASS, glass);
  for (const s of [-1, 1]) k.add(T.box(0.03, 0.55, 0.8, s * 1.06, 1.85, 2.3), GLASS, glass);
  k.add(T.box(2.1, 0.5, 0.9, 0, 2.62, 2.0), 0xf0c02c);
  k.add(T.box(1.7, 0.26, 0.04, 0, 2.62, 2.47), 0xb7262c);
  k.add(T.box(2.0, 0.24, 6.2, 0, 0.75, -0.2), 0x2c2c2c);
  k.add(T.box(2.3, 0.12, 4.6, 0, 1.0, -1.0), 0x6b4a2c);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) k.add(T.box(0.06, 0.3, 4.6, s * 1.13, 1.25 + i * 0.34, -1.0), [0xb7262c, 0xf0c02c, 0x2b6da8][i]);
    for (let i = 0; i < 6; i++) k.add(T.box(0.1, 1.15, 0.1, s * 1.16, 1.55, -3.25 + i * 0.9), 0x2b7a4b);
  }
  for (const z of [1.28, -3.28]) k.add(T.box(2.3, 1.1, 0.08, 0, 1.55, z), z > 0 ? 0x2b6da8 : 0xb7262c);
  k.add(T.ball(1, 0, 1.5, -1.0, 1.02, 0.95, 2.05, 9), 0xb89a55);
  k.add(T.box(1.2, 0.4, 0.05, 0, 1.0, 3.34), TRIM);
  k.add(T.box(2.1, 0.22, 0.14, 0, 0.62, 3.34), 0xf0c02c);
  mirrors(k, 1.24, 1.95, 2.9, {});
  wheels(k, 0.92, 0.48, 2.35, [-2.0], 0.3, 0xb8453a);
  lights(k, { x: 0.75, y: 0.95, z: 3.36, ry: 0.85, rz: -3.34, w: 0.24 });
  plates(k, 3.42, 0.62, -3.35, 0.6);
  return k.build();
}

/** The green CNG auto-rickshaw: canvas hood, caged sides, single front wheel. */
function cng() {
  const k = new PartKit();
  k.add(profile([[-1.2, 0.32], [0.55, 0.3], [0.62, 0.42], [0.98, 0.5], [1.28, 0.72], [1.2, 1.12], [0.92, 1.16], [0.62, 0.62], [-0.1, 0.55], [-0.3, 0.95], [-1.24, 1.02]], 1.24, 0.06), W, paint);
  k.add(profile([[-1.24, 1.0], [-1.18, 1.62], [-0.6, 1.78], [0.45, 1.74], [0.86, 1.6], [0.84, 1.5], [0.4, 1.62], [-0.55, 1.65], [-1.02, 1.5], [-1.08, 1.0]], 1.26, 0.05), 0x1f2422);
  k.add(profile([[0.92, 1.14], [0.8, 1.58], [0.85, 1.58], [0.98, 1.14]], 1.08, 0), GLASS, glass);
  for (const s of [-1, 1]) {
    for (const [z0, z1] of [[0.92, 0.8], [0.3, 0.3], [-0.3, -0.35]]) k.add(T.bar([s * 0.6, 0.55, z0], [s * 0.6, 1.62, z1], 0.022), 0x1d6b42);
    for (let i = 0; i < 5; i++) k.add(T.bar([s * 0.61, 0.62 + i * 0.09, -0.3], [s * 0.61, 0.62 + i * 0.09, 0.3], 0.01, 0.01, 3), 0x1d6b42);
    k.wheel(s * 0.54, 0.24, -0.78, 0.24, 0.12);
    k.add(T.box(0.06, 0.12, 0.03, s * 0.66, 1.2, 0.9), 0x222222);
    k.add(T.box(0.14, 0.12, 0.04, s * 0.48, 0.72, -1.26), RED, { glow: 2 });
    k.add(T.box(0.1, 0.08, 0.04, s * 0.48, 0.6, -1.26), AMBER, { glow: s > 0 ? 3 : 4 });
    k.add(T.ball(0.05, s * 0.42, 0.88, 1.2), AMBER, { glow: s > 0 ? 3 : 4 });
  }
  k.add(T.box(1.0, 0.12, 0.45, 0, 0.72, -0.72), 0x2b2b2b);
  k.add(T.box(1.0, 0.55, 0.1, 0, 1.05, -1.02), 0x353535);
  k.wheel(0, 0.24, 0.98, 0.24, 0.12, false, true);
  k.add(T.arc(0.29, 0.05, 0.24, 0.98, 0.2, 2.9, 2), W, { tint: true, steer: { x: 0, z: 0.98 } });
  k.add(T.ball(0.1, 0, 0.86, 1.3, 1, 1, 0.5), LAMP, { glow: 1 });
  k.add(T.box(0.42, 0.13, 0.02, 0, 0.5, -1.26), PLATE);
  addPassenger(k, 0.22, 0.78, -0.72, 0xd6a63d);
  addRider(k, 0, 0.72, 0.12, { bars: [0.24, 1.02, 0.72], foot: [0.16, 0.42, 0.55], lean: 0.06 });
  return k.build();
}

/** Older "baby taxi" auto-rickshaw: yellow hood over a black tub, open sides, rounded nose. */
function babytaxi() {
  const k = new PartKit();
  k.add(profile([[-1.15, 0.34], [0.5, 0.3], [0.7, 0.44], [1.0, 0.62], [1.1, 0.96], [0.98, 1.1], [0.8, 0.98], [0.6, 0.56], [-0.15, 0.52], [-0.28, 0.88], [-1.2, 0.92]], 1.14, 0.12, true), 0x1c1f22);
  k.add(T.ball(0.5, 0, 0.72, 0.86, 0.95, 0.72, 0.62, 12), W, paint);
  k.add(profile([[-1.24, 0.92], [-1.2, 1.5], [-0.95, 1.7], [-0.2, 1.74], [0.7, 1.66], [0.92, 1.52], [0.66, 1.58], [-0.2, 1.65], [-0.88, 1.6], [-1.08, 1.4], [-1.1, 0.92]], 1.2, 0.05), W, paint);
  k.add(T.box(0.96, 0.44, 0.02, 0, 1.3, 0.86), GLASS, glass);
  for (const s of [-1, 1]) {
    k.add(T.bar([s * 0.5, 0.95, 0.9], [s * 0.54, 1.6, 0.72], 0.022), 0x1c1f22);
    k.add(T.bar([s * 0.56, 0.86, -0.25], [s * 0.56, 1.64, -0.3], 0.022), 0x1c1f22);
    k.add(T.box(0.02, 0.18, 0.7, s * 0.6, 0.78, -0.75), W, paint);
    k.wheel(s * 0.5, 0.23, -0.74, 0.23, 0.11);
    k.add(T.ball(0.07, s * 0.26, 0.84, 1.12, 1, 1, 0.5), LAMP, { glow: 1 });
    k.add(T.ball(0.045, s * 0.42, 0.78, 1.06), AMBER, { glow: s > 0 ? 3 : 4 });
    k.add(T.ball(0.055, s * 0.44, 0.7, -1.2), RED, { glow: 2 });
    k.add(T.ball(0.045, s * 0.32, 0.7, -1.2), AMBER, { glow: s > 0 ? 3 : 4 });
  }
  k.add(T.box(0.98, 0.12, 0.42, 0, 0.74, -0.7), 0x7a2430);
  k.wheel(0, 0.23, 0.92, 0.23, 0.11, false, true);
  k.add(T.box(0.4, 0.12, 0.02, 0, 0.52, -1.22), PLATE);
  addPassenger(k, -0.22, 0.8, -0.7, 0x4f8a5b);
  addPassenger(k, 0.22, 0.8, -0.7, 0xc76f93, false, true);
  addRider(k, 0, 0.72, 0.08, { bars: [0.24, 1.0, 0.62], foot: [0.16, 0.42, 0.48], lean: 0.06 });
  return k.build();
}

/** Battery easy bike: long, open, two facing benches under a flat canopy. */
function easybike() {
  const k = new PartKit();
  k.add(profile([[-1.4, 0.35], [0.9, 0.33], [1.3, 0.5], [1.45, 0.8], [1.25, 1.12], [1.02, 1.12], [0.85, 0.6], [-1.42, 0.62]], 1.1, 0.06), W, paint);
  k.add(profile([[-1.5, 1.82], [0.9, 1.86], [1.15, 1.76], [0.9, 1.94], [-1.5, 1.92]], 1.26, 0.04), W, paint);
  k.add(profile([[1.12, 1.12], [0.98, 1.8], [1.02, 1.8], [1.2, 1.12]], 1.0, 0), GLASS, glass);
  for (const s of [-1, 1]) {
    for (const z of [-1.4, -0.4, 0.55]) k.add(T.bar([s * 0.52, 0.6, z], [s * 0.56, 1.86, z], 0.024), 0xd7d9d6);
    k.wheel(s * 0.5, 0.25, -0.95, 0.25, 0.1);
    k.add(T.box(0.02, 0.05, 2.2, s * 0.57, 0.52, -0.3), 0xf0b429);
    k.add(T.box(0.3, 0.02, 0.5, s * 0.6, 1.8, -0.5), 0xf4efe2);
  }
  for (const [z, r] of [[-1.1, 0], [-0.3, 1]]) {
    k.add(T.box(1.0, 0.12, 0.4, 0, 0.86, z), 0x7a2430);
    k.add(T.box(1.0, 0.46, 0.08, 0, 1.12, z + (r ? 0.2 : -0.22)), 0x7a2430);
  }
  k.wheel(0, 0.25, 1.12, 0.25, 0.1, false, true);
  k.add(T.arc(0.3, 0.045, 0.25, 1.12, 0.2, 2.9, 2), W, { tint: true, steer: { x: 0, z: 1.12 } });
  lights(k, { x: 0.3, y: 0.82, z: 1.44, w: 0.16, ry: 0.55, rz: -1.44, rx: 0.4 });
  addPassenger(k, -0.24, 0.92, -1.08, 0x3f74a8);
  addPassenger(k, 0.24, 0.92, -1.08, 0xe07b39, false, true);
  addPassenger(k, 0.2, 0.92, -0.32, 0xe3ddcf, true);
  addRider(k, 0, 0.84, 0.36, { bars: [0.22, 1.08, 0.92], foot: [0.16, 0.42, 0.8], lean: 0.06 });
  return k.build();
}

/** Battery three-wheeler: a motor-rickshaw with a glazed front, handlebars and a two-seat cabin. */
function mishuk() {
  const k = new PartKit();
  k.add(profile([[-1.05, 0.42], [-0.1, 0.38], [0.45, 0.36], [0.5, 0.44], [-0.12, 0.5], [-0.2, 0.86], [-1.05, 0.92], [-1.12, 0.7]], 1.0, 0.05), W, paint);
  k.add(profile([[0.48, 0.38], [0.86, 0.52], [1.0, 0.92], [0.92, 1.06], [0.76, 0.98], [0.58, 0.56]], 0.62, 0.08), W, paint);
  k.add(profile([[0.92, 1.04], [0.72, 1.7], [0.77, 1.7], [0.98, 1.05]], 0.62, 0), GLASS, glass);
  k.add(profile([[-1.16, 0.95], [-1.14, 1.5], [-0.92, 1.76], [0.74, 1.78], [0.86, 1.7], [-0.84, 1.66], [-1.02, 1.44], [-1.04, 0.95]], 1.02, 0.04), W, paint);
  k.add(T.box(0.98, 0.1, 0.42, 0, 0.8, -0.62), 0x1f7d8c);
  k.add(T.box(0.98, 0.44, 0.08, 0, 1.06, -0.9), 0x1f7d8c);
  for (const s of [-1, 1]) {
    k.add(T.bar([s * 0.48, 0.86, -0.18], [s * 0.48, 1.72, -0.2], 0.02), CHROME);
    k.add(T.bar([s * 0.3, 1.0, 0.92], [s * 0.42, 1.74, 0.72], 0.02), CHROME);
    k.add(T.bar([s * 0.52, 0.9, -1.0], [s * 0.52, 0.98, -0.2], 0.018), CHROME);
    k.wheel(s * 0.47, 0.27, -0.68, 0.27, 0.08);
    k.add(T.arc(0.32, 0.03, 0.27, -0.68, 0.3, 2.8, 2.4).translate(s * 0.47, 0, 0), 0x1c1f22);
    k.add(T.ball(0.045, s * 0.3, 0.86, 0.98), AMBER, { glow: s > 0 ? 3 : 4 });
    k.add(T.box(0.1, 0.08, 0.03, s * 0.4, 0.74, -1.13), RED, { glow: 2 });
    k.add(T.box(0.07, 0.06, 0.03, s * 0.28, 0.74, -1.13), AMBER, { glow: s > 0 ? 3 : 4 });
  }
  k.add(T.ball(0.09, 0, 0.92, 1.02, 1, 1, 0.5), LAMP, { glow: 1 });
  k.add(T.box(0.5, 0.2, 0.7, 0, 0.5, -0.62), 0x24282a);
  k.wheel(0, 0.27, 0.95, 0.27, 0.08, false, true);
  k.add(T.arc(0.32, 0.035, 0.27, 0.95, 0.3, 2.7, 2), 0x1c1f22, { steer: { x: 0, z: 0.95 } });
  addPassenger(k, 0.2, 0.86, -0.6, 0x6f5a8f);
  addRider(k, 0, 0.74, 0.12, { bars: [0.23, 1.02, 0.7], foot: [0.14, 0.42, 0.45], lean: 0.08 });
  return k.build();
}

/** Crank, pedals and chain line for anything that is pedalled. */
function crank(k: PartKit, y: number, z: number, wheelR: number) {
  const anim = { y, z, rate: 0.42 / wheelR };
  k.add(T.axle(0.085, 0.02, 0.05, y, z, 12), CHROME, { anim });
  for (const s of [-1, 1]) {
    k.add(T.bar([s * 0.07, y, z], [s * 0.08, y + s * 0.16, z], 0.012), CHROME, { anim });
    k.add(T.box(0.1, 0.02, 0.07, s * 0.13, y + s * 0.16, z), 0x222222, { anim });
  }
}

/** Cycle rickshaw with a painted folding hood, raised or folded back. */
function rickshawWith(hoodUp: boolean, empty = false) {
  const k = new PartKit();
  const front = { x: 0, z: 1.05 };
  k.wheel(0, 0.36, 1.05, 0.36, 0.045, true, true);
  for (const s of [-1, 1]) k.wheel(s * 0.46, 0.36, -0.72, 0.36, 0.045, true);
  for (const s of [-1, 1]) k.add(T.bar([s * 0.05, 0.92, 0.92], [s * 0.05, 0.36, 1.05], 0.014), 0x20242a, { steer: front });
  k.add(T.bar([0, 0.86, 0.86], [0, 0.62, 0.2], 0.022), 0x20242a);
  k.add(T.bar([0, 0.34, 0.35], [0, 0.82, 0.86], 0.022), 0x20242a);
  k.add(T.bar([0, 0.34, 0.35], [0, 0.36, -0.72], 0.022), 0x20242a);
  k.add(T.bar([-0.46, 0.36, -0.72], [0.46, 0.36, -0.72], 0.018), 0x55595c);
  k.add(T.bar([-0.26, 1.02, 0.78], [0.26, 1.02, 0.78], 0.015), 0xc5c8ca);
  k.add(T.ball(0.05, 0, 1.0, 0.9), 0xd9b13a);
  k.add(T.box(0.16, 0.06, 0.26, 0, 0.86, 0.16), 0x3a2620);
  crank(k, 0.36, 0.36, 0.36);
  k.add(profile([[-0.98, 0.5], [-0.3, 0.46], [-0.1, 0.42], [-0.12, 0.5], [-0.34, 0.76], [-0.86, 0.78], [-1.02, 1.12], [-1.06, 1.1]], 0.92, 0.03), hoodUp ? 0xc22b45 : 0x1f6f5a);
  k.add(T.box(0.86, 0.1, 0.46, 0, 0.82, -0.58), hoodUp ? 0x1f7d8c : 0x8a2f5a);
  k.add(T.box(0.86, 0.42, 0.08, 0, 1.04, -0.86), hoodUp ? 0x1f7d8c : 0x8a2f5a);
  k.add(T.box(0.8, 0.3, 0.03, 0, 0.62, -1.0), 0xf0c02c);
  for (let i = 0; i < 4; i++) k.add(T.ball(0.06, -0.3 + i * 0.2, 0.62, -1.02, 1, 1, 0.3, 6), [0xc8352b, 0x2f7fc1, 0xf4efe2, 0x2f8a5a][i]);
  // Hood: a fan of ribs from the seat back over the passengers, or a stack behind the seat.
  const n = hoodUp ? 6 : 3;
  if (hoodUp) {
    // Canvas cheeks close the hood down to the seat, so it reads as one folding shell.
    const rim = Array.from({ length: 7 }, (_, i) => -0.12 + i * 0.36).map((a) => [-0.66 - Math.cos(a) * 0.5, 0.98 + Math.sin(a) * 0.86]);
    for (const s of [-1, 1]) k.add(profile([[-0.7, 0.86], [-0.42, 0.95], ...rim.slice().reverse()], 0.02, 0).translate(s * 0.485, 0, 0), W, paint);
  }
  for (let i = 0; i < n; i++) {
    const step = hoodUp ? 0.36 : 0.2;
    const a = (hoodUp ? -0.12 : -0.35) + i * step;
    const [r0, r1] = hoodUp ? [0.86, 0.5] : [0.4, 0.34];
    const y = 0.98 + Math.sin(a) * r0;
    const z = -0.66 - Math.cos(a) * r1;
    const y2 = 0.98 + Math.sin(a + step) * r0;
    const z2 = -0.66 - Math.cos(a + step) * r1;
    k.add(T.box(0.98, Math.hypot(y2 - y, z2 - z) + 0.03, hoodUp ? 0.035 : 0.09).rotateX(Math.atan2(z2 - z, y2 - y)).translate(0, (y + y2) / 2, (z + z2) / 2), i % 2 ? W : 0xf2d04a, i % 2 ? paint : {});
  }
  if (empty) return k.build();
  if (hoodUp) addPassenger(k, 0, 0.88, -0.55, 0xc76f93, false, true);
  else {
    addPassenger(k, -0.21, 0.88, -0.55, 0xe3ddcf);
    addPassenger(k, 0.21, 0.88, -0.55, 0x3f74a8);
  }
  addRider(k, 0, 0.92, 0.14, { bars: [0.23, 1.02, 0.76], foot: [0.12, 0.36, 0.42], pedal: { y: 0.92, z: 0.14, swing: 0.2 }, lean: 0.3 });
  return k.build();
}

/** Flat pedal van carrying straw and sacks. */
function vangari() {
  const k = new PartKit();
  k.wheel(0, 0.36, 1.25, 0.36, 0.045, true, true);
  for (const s of [-1, 1]) k.wheel(s * 0.52, 0.36, -0.7, 0.36, 0.05, true);
  for (const s of [-1, 1]) k.add(T.bar([s * 0.05, 0.92, 1.1], [s * 0.05, 0.36, 1.25], 0.015), 0x20242a, { steer: { x: 0, z: 1.25 } });
  k.add(T.bar([0, 0.4, 0.5], [0, 0.82, 1.06], 0.022), 0x20242a);
  k.add(T.bar([-0.28, 1.0, 0.98], [0.28, 1.0, 0.98], 0.016), 0xc5c8ca);
  k.add(T.box(0.16, 0.06, 0.26, 0, 0.88, 0.36), 0x3a2620);
  k.add(T.bar([0, 0.4, 0.5], [0, 0.88, 0.36], 0.02), 0x20242a);
  crank(k, 0.38, 0.55, 0.36);
  k.add(T.box(1.02, 0.07, 1.55, 0, 0.72, -0.75), 0x8a6238);
  for (let i = 0; i < 6; i++) k.add(T.box(1.04, 0.02, 0.03, 0, 0.765, -1.4 + i * 0.26), 0x5e4022);
  for (const [x, y, z, w, h, d, c] of [[-0.22, 0.95, -0.5, 0.5, 0.36, 0.75, 0xd9c08a], [0.26, 0.95, -0.55, 0.46, 0.36, 0.7, 0xcbb279], [0, 0.95, -1.18, 0.95, 0.36, 0.5, 0xe2cd98], [0, 1.28, -0.8, 0.8, 0.3, 0.7, 0xd3b96f]]) k.add(T.ball(0.5, x, y, z, w, h, d, 8), c);
  addRider(k, 0, 0.94, 0.34, { bars: [0.24, 1.0, 0.96], foot: [0.12, 0.36, 0.6], pedal: { y: 0.94, z: 0.34, swing: 0.2 }, lean: 0.3 });
  return k.build();
}

function bicycle() {
  const k = new PartKit();
  const front = { x: 0, z: 0.54 };
  k.wheel(0, 0.34, 0.54, 0.34, 0.04, true, true);
  k.wheel(0, 0.34, -0.52, 0.34, 0.04, true);
  for (const s of [-1, 1]) k.add(T.bar([s * 0.045, 0.9, 0.42], [s * 0.045, 0.34, 0.54], 0.012), 0x24303c, { steer: front });
  for (const [a, b] of [[[0, 0.82, 0.38], [0, 0.32, -0.02]], [[0, 0.84, 0.38], [0, 0.82, -0.16]], [[0, 0.86, -0.18], [0, 0.32, -0.02]], [[0, 0.32, -0.02], [0, 0.34, -0.52]], [[0, 0.78, -0.16], [0, 0.34, -0.52]]]) k.add(T.bar(a, b, 0.017), 0x24303c);
  k.add(T.bar([-0.26, 0.98, 0.34], [0.26, 0.98, 0.34], 0.014), 0xc5c8ca);
  k.add(T.box(0.14, 0.05, 0.24, 0, 0.88, -0.2), 0x2a1c16);
  k.add(T.box(0.2, 0.02, 0.36, 0, 0.72, -0.55), 0x7c8084);
  k.add(T.arc(0.37, 0.018, 0.34, -0.52, 0.7, 2.9, 1.6), 0x20262c);
  k.add(T.box(0.28, 0.2, 0.24, 0, 0.84, -0.6), 0xb58a4a);
  crank(k, 0.32, -0.02, 0.34);
  addRider(k, 0, 0.94, -0.18, { bars: [0.23, 0.98, 0.32], foot: [0.11, 0.3, 0.08], pedal: { y: 0.94, z: -0.18, swing: 0.22 }, lean: 0.24 });
  return k.build();
}

function motorbike(empty = false) {
  const k = new PartKit();
  const front = { x: 0, z: 0.64 };
  k.wheel(0, 0.3, 0.64, 0.3, 0.09, false, true);
  k.wheel(0, 0.3, -0.62, 0.3, 0.1);
  k.add(profile([[0.42, 0.74], [0.38, 0.94], [0.08, 0.96], [-0.16, 0.8], [-0.12, 0.7]], 0.27, 0.06), W, paint);
  k.add(profile([[-0.1, 0.78], [-0.1, 0.86], [-0.72, 0.9], [-0.84, 0.84], [-0.6, 0.76]], 0.24, 0.04), 0x1a1a1a);
  k.add(T.box(0.26, 0.32, 0.36, 0, 0.42, 0.04), 0x54585b);
  for (const s of [-1, 1]) {
    k.add(T.bar([s * 0.08, 0.98, 0.42], [s * 0.08, 0.3, 0.64], 0.022), 0x9a9ea0, { steer: front });
    k.add(T.bar([s * 0.12, 0.34, -0.6], [s * 0.12, 0.74, -0.46], 0.025), 0x2b2b2b);
    k.add(T.ball(0.035, s * 0.18, 0.84, 0.5), AMBER, { glow: s > 0 ? 3 : 4 });
    k.add(T.ball(0.035, s * 0.14, 0.76, -0.84), AMBER, { glow: s > 0 ? 3 : 4 });
    k.add(T.bar([s * 0.24, 1.02, 0.36], [s * 0.3, 1.2, 0.36], 0.008), 0x222222);
    k.add(T.ball(0.055, s * 0.3, 1.22, 0.36, 1, 0.8, 0.3), 0x1a1a1a);
  }
  k.add(T.bar([-0.34, 1.02, 0.34], [0.34, 1.02, 0.34], 0.016), 0x222222);
  k.add(T.bar([-0.16, 0.3, -0.1], [-0.18, 0.36, -0.86], 0.045, 0.055), 0xb9bdc0);
  k.add(T.ball(0.1, 0, 0.88, 0.56, 1, 1, 0.7), LAMP, { glow: 1 });
  k.add(T.box(0.14, 0.08, 0.04, 0, 0.8, -0.84), RED, { glow: 2 });
  k.add(T.arc(0.34, 0.03, 0.3, 0.64, 0.5, 2.6, 2.4), W, { tint: true, steer: front });
  k.add(T.arc(0.34, 0.03, 0.3, -0.62, 0.6, 2.8, 2.6), 0x202020);
  if (!empty) addRider(k, 0, 0.88, -0.2, { bars: [0.3, 1.02, 0.32], foot: [0.18, 0.32, 0.02], helmet: true, lean: 0.12 });
  return k.build();
}

const V = (id: string, name: string, len: number, wid: number, h: number, base: number, p: Partial<VehicleType>, colors: number[], build: () => THREE.BufferGeometry): VehicleType => ({
  id, name, len, wid, h, base, speed: 1, slow: false, big: false, weight: 5, sway: 1, pass: 0.5, stops: 0, accel: 1.8, ...p, colors, build,
});
export const VEHICLES: VehicleType[] = [
  V('sedan', 'Saloon car', 4.5, 1.76, 1.5, 2.74, { speed: 1.06, weight: 5, pass: 0.7, accel: 2.1 }, [0xf0f0ee, 0xb8bcc0, 0x30363d, 0x7c1f26, 0x2a4a6e], sedan),
  V('hatch', 'Private car', 3.65, 1.66, 1.55, 2.3, { speed: 1.0, weight: 5, pass: 0.6, accel: 1.9 }, [0xc0392b, 0xe9e7df, 0x2f7fb8, 0x8f979c, 0xd9b13a], hatch),
  V('suv', 'SUV', 4.6, 1.95, 1.95, 2.7, { speed: 1.08, weight: 4, sway: 1.3, pass: 0.8, accel: 2.1 }, [0x23282c, 0xeceae4, 0x5d6a5a, 0x7e8488], suv),
  V('microbus', 'Microbus', 4.8, 1.78, 2.1, 3.0, { speed: 1.02, weight: 5, sway: 1.2, pass: 0.7, stops: 0.25 }, [0xf2f2f0, 0xe6e3da, 0xaeb4b8], microbus),
  V('pickup', 'Pickup', 5.35, 1.86, 1.85, 3.22, { speed: 1, weight: 4, sway: 1.15 }, [0xe8e6e0, 0x2f5f8a, 0x7c1f26, 0x3c4246], pickup),
  V('van', 'Delivery van', 3.85, 1.64, 1.9, 2.38, { speed: 0.96, weight: 4, sway: 1.1, stops: 0.3 }, [0xf6f4ec, 0xeae6da, 0xdfe6ea], van),
  V('coveredvan', 'Covered van', 6.3, 2.15, 3.05, 3.9, { speed: 0.86, big: true, weight: 4, sway: 1.5, pass: 0.25, accel: 1.3 }, [0x2f6fa8, 0xd9b13a, 0x3f8a5a], coveredvan),
  V('truck', 'Goods truck', 6.8, 2.36, 2.9, 4.35, { speed: 0.8, big: true, weight: 5, sway: 1.6, pass: 0.15, accel: 1.1 }, [0xe2b22a, 0x2f7fa8, 0xc9502c], truck),
  V('bus', 'Local bus', 9.8, 2.42, 3.4, 5.65, { speed: 0.9, big: true, weight: 5, sway: 1.8, pass: 0.5, stops: 0.7, accel: 1.2 }, [0x2f7fb8, 0x3f9a5c, 0xe8e2cf, 0xd8662b], bus),
  V('coach', 'Long-distance coach', 11.5, 2.5, 3.6, 6.45, { speed: 1.04, big: true, weight: 4, sway: 1.5, pass: 0.7, accel: 1.3 }, [0xf4f4f0, 0x1c3f74, 0xb3202a], coach),
  V('minibus', 'Minibus', 6.6, 2.1, 2.6, 3.9, { speed: 0.95, big: false, weight: 4, sway: 1.5, pass: 0.45, stops: 0.6, accel: 1.5 }, [0xf2efe4, 0xdfe6df, 0xe8d9a8], minibus),
  V('leguna', 'Leguna', 4.15, 1.6, 2.1, 2.62, { speed: 0.88, weight: 7, sway: 1.4, stops: 0.6 }, [0x1f7a8c, 0xc23b33, 0x3a5fc0, 0x2f8a5a], leguna),
  V('cng', 'CNG auto-rickshaw', 2.7, 1.3, 1.8, 1.76, { speed: 0.92, weight: 20, sway: 1.7, pass: 0.7, stops: 0.35 }, [0x1f8a4c, 0x1a7d44, 0x26955a], cng),
  V('babytaxi', 'Auto-rickshaw', 2.5, 1.25, 1.75, 1.66, { speed: 0.8, weight: 6, sway: 1.7, stops: 0.35 }, [0xe3a91c, 0x2f8a5a, 0xd8662b], babytaxi),
  V('easybike', 'Easy bike', 3.0, 1.26, 1.95, 2.07, { speed: 0.72, weight: 13, sway: 1.5, pass: 0.35, stops: 0.5, accel: 1.3 }, [0x2f8fc4, 0xc23b33, 0x2b9a72, 0xe0a22b], easybike),
  V('mishuk', 'Battery three-wheeler', 2.4, 1.05, 1.8, 1.63, { speed: 0.66, weight: 10, sway: 1.5, pass: 0.35, stops: 0.4, accel: 1.4 }, [0xd23b6b, 0x2f8fc4, 0xd85a2a, 0x3f9a5c], mishuk),
  V('motorbike', 'Motorcycle', 2, 0.75, 1.7, 1.26, { speed: 1.12, weight: 13, sway: 0.6, pass: 1, accel: 2.4 }, [0xb3202a, 0x1f4f9a, 0x202226, 0xd9d9d6], () => motorbike()),
  V('rickshaw', 'Rickshaw', 2.5, 1.0, 1.9, 1.77, { speed: 0.43, slow: true, weight: 10, sway: 0.7, stops: 0.3, accel: 0.9 }, [0xd23b6b, 0x2f9a8c, 0x3a5fc0, 0xd85a2a], () => rickshawWith(true)),
  V('rickshawopen', 'Rickshaw, hood down', 2.5, 1.0, 1.8, 1.77, { speed: 0.45, slow: true, weight: 6, sway: 0.7, stops: 0.3, accel: 0.9 }, [0x2f9a8c, 0xc8352b, 0x7b3f8f], () => rickshawWith(false)),
  V('bicycle', 'Bicycle', 1.8, 0.6, 1.7, 1.06, { speed: 0.52, slow: true, weight: 9, sway: 0.5, accel: 1.1 }, [0x3f74a8, 0xb5473a, 0xe3ddcf, 0x4f8a5b], bicycle),
  V('vangari', 'Pedal van', 3.1, 1.05, 1.7, 1.95, { speed: 0.38, slow: true, weight: 6, sway: 0.5, accel: 0.8 }, [0x6a7f8c, 0xa8573a, 0xd8cfb4], vangari),
  // Standing at a rank or outside a shop, with nobody aboard. Weight 0: never part of moving traffic.
  V('rickshawidle', 'Rickshaw, waiting', 2.5, 1.0, 1.9, 1.77, { slow: true, weight: 0 }, [0xd23b6b, 0x2f9a8c, 0x3a5fc0, 0xd85a2a], () => rickshawWith(true, true)),
  V('motorbikeidle', 'Motorcycle, parked', 2, 0.75, 1.3, 1.26, { weight: 0 }, [0xb3202a, 0x1f4f9a, 0x202226, 0xd9d9d6, 0x2f7f4a], () => motorbike(true)),
];
export const vehicleById = (id: string) => VEHICLES.find((v) => v.id === id)!;
