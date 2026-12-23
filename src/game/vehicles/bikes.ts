import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { profile, T } from './parts.ts';

export interface BikeSpec {
  id: string; name: string; kind: string; blurb: string;
  /** km/h */ top: number; /** m/s2 off the line */ accel: number; /** W per kg */ power: number; brake: number;
  /** lateral grip, m/s2 */ grip: number; /** steering quickness */ agility: number; /** traction kept off tarmac */ offroad: number;
  gears: number; idle: number; redline: number; cyl: number; color: number; accent: number; style: 'commuter' | 'street' | 'sport' | 'classic' | 'trail';
  seat: number; lean: number; bars: number[]; foot: number[];
}

/** Fictional machines modelled on the classes of bike common in Bangladesh. */
export const BIKES: BikeSpec[] = [
  { id: 'dakatia', name: 'Dakatia 110', kind: 'Commuter', blurb: 'Light, honest and easy to thread through the bazaar.', top: 96, accel: 4.2, power: 62, brake: 7.4, grip: 8.2, agility: 1.12, offroad: 0.7, gears: 4, idle: 1300, redline: 8000, cyl: 1, color: 0xb5202a, accent: 0xf0b429, style: 'commuter', seat: 0.86, lean: 0.06, bars: [0.33, 1.06, 0.36], foot: [0.19, 0.34, 0.04] },
  { id: 'junction', name: 'Junction 160', kind: 'Street', blurb: 'The all-rounder: strong brakes and a planted front end.', top: 128, accel: 5.4, power: 104, brake: 8.6, grip: 9.2, agility: 1.05, offroad: 0.6, gears: 5, idle: 1400, redline: 9500, cyl: 1, color: 0x123f8c, accent: 0x39c0d8, style: 'street', seat: 0.86, lean: 0.16, bars: [0.35, 1.04, 0.4], foot: [0.19, 0.36, -0.08] },
  { id: 'padma', name: 'Padma RR', kind: 'Sport', blurb: 'Fastest on the highway. Needs smooth hands in town.', top: 162, accel: 6.6, power: 178, brake: 9.6, grip: 10.2, agility: 0.92, offroad: 0.42, gears: 6, idle: 1600, redline: 11500, cyl: 2, color: 0x0f7a4b, accent: 0xf4f2ea, style: 'sport', seat: 0.88, lean: 0.36, bars: [0.27, 0.94, 0.46], foot: [0.18, 0.42, -0.22] },
  { id: 'nawab', name: 'Nawab 350', kind: 'Classic', blurb: 'Long-stroke thump and a heavy, unhurried stride.', top: 118, accel: 4.8, power: 92, brake: 7.6, grip: 8.4, agility: 0.86, offroad: 0.62, gears: 5, idle: 950, redline: 6200, cyl: 1, color: 0x2c3a2e, accent: 0xc79a3a, style: 'classic', seat: 0.84, lean: 0.02, bars: [0.36, 1.08, 0.32], foot: [0.2, 0.34, 0.12] },
  { id: 'haor', name: 'Haor 200X', kind: 'Trail', blurb: 'Long travel and knobbly tyres for the paddy tracks.', top: 112, accel: 5.6, power: 96, brake: 8, grip: 8.6, agility: 1.16, offroad: 0.96, gears: 5, idle: 1400, redline: 9000, cyl: 1, color: 0xe0641c, accent: 0xf3f1ea, style: 'trail', seat: 0.94, lean: 0.06, bars: [0.4, 1.18, 0.36], foot: [0.19, 0.42, 0.02] },
];

/** The owner's changes to a bike: colours, helmet, and things bolted on. */
export interface BikeLook { paint?: number; accent?: number; helmet?: number; extras?: Extra[] }
export type Extra = 'rack' | 'box' | 'guard' | 'screen';
export const EXTRAS: [Extra, string][] = [['rack', 'Carrier'], ['box', 'Top box'], ['guard', 'Leg guard'], ['screen', 'Windscreen']];
export const PAINTS = [0xb5202a, 0x123f8c, 0x0f7a4b, 0xe0641c, 0xf0b429, 0x5a2a7a, 0x111417, 0xe9e6dc, 0x7f878c, 0x0e7f8c];
export const ACCENTS = [0xf0b429, 0x39c0d8, 0xf4f2ea, 0xc79a3a, 0xd8402f, 0x7fd14a, 0x1b1d1f];
export const HELMETS = [0x20262c, 0xf0efe9, 0xb5202a, 0x123f8c, 0xf0b429, 0x0f7a4b];

type MatKey = 'paint' | 'accent' | 'black' | 'metal' | 'chrome' | 'rubber' | 'seat' | 'lens' | 'tail';

export interface BikeModel {
  root: THREE.Group; body: THREE.Group; fork: THREE.Group; front: THREE.Group; rear: THREE.Group; rider: THREE.Group; head: THREE.Group;
  tailMat: THREE.MeshStandardMaterial; lensMat: THREE.MeshStandardMaterial; wheelbase: number; wheelR: number; lamp: THREE.Vector3;
  dispose: () => void;
}

class Kit {
  m = new Map<string, THREE.BufferGeometry[]>();
  add(k: MatKey | string, ...g: THREE.BufferGeometry[]) {
    const a = this.m.get(k) ?? [];
    for (const x of g) {
      const n = x.index ? x.toNonIndexed() : x;
      n.deleteAttribute('uv');
      a.push(n);
    }
    this.m.set(k, a);
    return this;
  }
  into(g: THREE.Group, mats: Record<string, THREE.Material>) {
    for (const [k, list] of this.m) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mats[k]);
      mesh.castShadow = true;
      g.add(mesh);
    }
  }
}

/** Narrow a tank or tail towards its rear by scaling x along z. */
function taper(g: THREE.BufferGeometry, z0: number, k0: number, z1: number, k1: number) {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, (p.getZ(i) - z0) / (z1 - z0)));
    p.setX(i, p.getX(i) * (k0 + (k1 - k0) * t));
  }
  g.computeVertexNormals();
  return g;
}

function wheel(r: number, w: number, spoked: boolean, knob: boolean) {
  const k = new Kit();
  k.add('rubber', new THREE.TorusGeometry(r - w * 0.52, w * 0.52, 10, 36).scale(1, 1, 1.05).rotateY(Math.PI / 2));
  if (knob) for (let i = 0; i < 30; i++) k.add('rubber', T.box(w * 0.8, 0.018, 0.03, 0, r - 0.002, 0).rotateX((i / 30) * Math.PI * 2));
  k.add(spoked ? 'chrome' : 'black', new THREE.TorusGeometry(r - w * 1.05, 0.018, 6, 32).scale(1, 1, 2.6).rotateY(Math.PI / 2));
  k.add('metal', T.axle(0.05, 0.15, 0, 0, 0, 12));
  const n = spoked ? 18 : 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (spoked) k.add('chrome', T.bar([i % 2 ? 0.05 : -0.05, Math.sin(a) * 0.04, Math.cos(a) * 0.04], [0, Math.sin(a + 0.22) * (r - w), Math.cos(a + 0.22) * (r - w)], 0.0035, 0.0035, 3));
    else for (const d of [-0.13, 0.13]) k.add('black', T.bar([0, Math.sin(a) * 0.04, Math.cos(a) * 0.04], [0, Math.sin(a + d) * (r - w), Math.cos(a + d) * (r - w)], 0.017, 0.012, 5));
  }
  k.add('metal', new THREE.TorusGeometry(0.115, 0.018, 4, 26).scale(1, 1, 0.25).rotateY(Math.PI / 2).translate(0.075, 0, 0));
  return k;
}

export function createBike(s: BikeSpec, look: BikeLook = {}): BikeModel {
  const has = (e: Extra) => !!look.extras?.includes(e);
  const st = s.style;
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const tailMat = std({ color: 0x7a0d0b, emissive: 0xff2010, emissiveIntensity: 0.15, roughness: 0.4 });
  const lensMat = std({ color: 0xe8eef0, emissive: 0xfff0cc, emissiveIntensity: 0.25, roughness: 0.15 });
  const mats: Record<string, THREE.Material> = {
    paint: new THREE.MeshPhysicalMaterial({ color: look.paint ?? s.color, roughness: 0.34, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.7 }),
    accent: std({ color: look.accent ?? s.accent, roughness: 0.4, metalness: 0.2, envMapIntensity: 1.4 }),
    black: std({ color: 0x191b1d, roughness: 0.5, metalness: 0.45, envMapIntensity: 1.3 }),
    metal: std({ color: 0x8b9094, roughness: 0.42, metalness: 0.85, envMapIntensity: 1.6 }),
    chrome: std({ color: 0xd9dee0, roughness: 0.13, metalness: 1, envMapIntensity: 2 }),
    rubber: std({ color: 0x151515, roughness: 0.92 }),
    seat: std({ color: st === 'classic' ? 0x4a2c1c : 0x1c1c1e, roughness: 0.8 }),
    lens: lensMat,
    tail: tailMat,
    shirt: std({ color: 0x2b5f86, roughness: 0.85 }),
    vest: std({ color: 0xd8892a, roughness: 0.8 }),
    jeans: std({ color: 0x2c3646, roughness: 0.9 }),
    skin: std({ color: 0x8a5a3c, roughness: 0.7 }),
    shoe: std({ color: 0x2b201a, roughness: 0.7 }),
    helmet: new THREE.MeshPhysicalMaterial({ color: look.helmet !== undefined ? look.helmet : st === 'sport' ? 0xf0efe9 : 0x20262c, roughness: 0.25, clearcoat: 1, envMapIntensity: 1.6 }),
    clear: new THREE.MeshStandardMaterial({ color: 0xbfd6dc, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.34, side: THREE.DoubleSide, envMapIntensity: 2 }),
    visor: std({ color: 0x0c1218, roughness: 0.08, metalness: 0.6, envMapIntensity: 2 }),
  };
  const R = st === 'trail' ? 0.335 : 0.305;
  const zf = st === 'classic' ? 0.71 : 0.68;
  const zr = -0.66;
  const root = new THREE.Group();
  const body = new THREE.Group();
  const fork = new THREE.Group();
  const front = new THREE.Group();
  const rear = new THREE.Group();
  const rider = new THREE.Group();
  const head = new THREE.Group();
  root.add(body, rear);
  body.add(rider);
  const k = new Kit();

  // Frame and swingarm
  k.add('black', T.tube([[0, 0.93, 0.44], [0, 0.72, 0.36], [0, 0.32, 0.26], [0, 0.27, -0.1], [0, 0.42, -0.26]], 0.024), T.tube([[0, 0.92, 0.42], [0, 0.8, 0.1], [0, 0.72, -0.3], [0, 0.8, -0.72]], 0.024));
  for (const x of [-0.085, 0.085]) {
    k.add('black', T.bar([x, 0.4, -0.24], [x, R, zr], 0.022));
    k.add(st === 'classic' ? 'chrome' : 'black', T.bar([x * 1.25, 0.76, -0.5], [x * 1.25, R + 0.05, zr + 0.02], 0.016));
    for (let i = 0; i < 6; i++) k.add(st === 'sport' ? 'accent' : 'chrome', new THREE.TorusGeometry(0.031, 0.007, 4, 10).rotateX(Math.PI / 2).translate(x * 1.25, 0.42 + i * 0.045, zr + 0.04 + i * 0.017));
  }
  // Engine: crankcase, finned barrel, head, covers
  k.add('metal', profile([[-0.24, 0.26], [0.2, 0.26], [0.24, 0.4], [0.16, 0.5], [-0.2, 0.5], [-0.28, 0.4]], 0.24, 0.03));
  for (const [x, r, z] of [[0.135, 0.105, 0.08], [-0.135, 0.125, 0.04], [-0.135, 0.06, -0.17]]) k.add(st === 'classic' ? 'chrome' : 'black', T.axle(r, 0.045, x, 0.375, z, 18));
  const tilt = st === 'classic' ? 0.05 : 0.32;
  for (let i = 0; i < 7; i++) {
    const h = 0.52 + i * 0.027;
    k.add(i === 6 ? 'black' : 'metal', T.box(0.19, i === 6 ? 0.05 : 0.012, 0.19, 0, h, 0.08 + (h - 0.5) * tilt));
  }
  // Exhaust on the right-hand side (-x)
  const mz = st === 'sport' ? [-0.3, -0.62] : [-0.32, -0.86];
  const my = st === 'trail' ? 0.62 : st === 'sport' ? 0.42 : 0.34;
  k.add('chrome', T.tube([[0, 0.56, 0.2], [-0.06, 0.44, 0.32], [-0.12, 0.27, 0.2], [-0.15, st === 'trail' ? 0.4 : 0.27, -0.12], [-0.17, my, mz[0]]], 0.021, 20));
  k.add(st === 'classic' ? 'chrome' : 'black', T.bar([-0.17, my, mz[0]], [-0.185, my + 0.04, mz[1]], st === 'sport' ? 0.062 : 0.045, st === 'sport' ? 0.066 : 0.054, 14));
  k.add('metal', T.bar([-0.185, my + 0.04, mz[1]], [-0.186, my + 0.043, mz[1] - 0.03], 0.034, 0.034, 10));
  // Foot pegs, side stand, chain guard
  k.add('black', T.bar([-0.2, 0.31, s.foot[2] - 0.02], [0.2, 0.31, s.foot[2] - 0.02], 0.014), T.bar([0.1, 0.27, -0.14], [0.14, 0.1, -0.32], 0.012), T.box(0.02, 0.05, 0.5, 0.11, 0.42, -0.42));

  // Bodywork by class
  if (st === 'commuter') {
    k.add('paint', taper(profile([[0.4, 0.78], [0.38, 0.95], [0.2, 1.0], [-0.02, 0.93], [-0.12, 0.82], [0, 0.75], [0.25, 0.73]], 0.3, 0.075, true, 3), -0.12, 0.72, 0.3, 1));
    k.add('accent', T.box(0.305, 0.022, 0.32, 0, 0.86, 0.17));
    k.add('paint', taper(profile([[0, 0.62], [-0.02, 0.76], [-0.4, 0.8], [-0.86, 0.88], [-0.8, 0.8], [-0.36, 0.62]], 0.2, 0.03, false, 2), -0.86, 0.5, -0.1, 1));
    k.add('seat', profile([[-0.06, 0.82], [-0.04, 0.89], [-0.3, 0.875], [-0.5, 0.92], [-0.82, 0.95], [-0.86, 0.89]], 0.25, 0.035, false, 2));
    k.add('chrome', T.tube([[-0.13, 0.86, -0.6], [-0.13, 0.95, -0.86], [0, 0.97, -0.98], [0.13, 0.95, -0.86], [0.13, 0.86, -0.6]], 0.012, 20));
    k.add('chrome', T.tube([[0.2, 0.3, 0.33], [0.23, 0.45, 0.4], [0.2, 0.62, 0.36], [0, 0.64, 0.36], [-0.2, 0.62, 0.36], [-0.23, 0.45, 0.4], [-0.2, 0.3, 0.33]], 0.013, 28));
  } else if (st === 'street') {
    k.add('paint', taper(profile([[0.47, 0.78], [0.42, 0.98], [0.2, 1.04], [-0.02, 0.92], [-0.12, 0.8], [0.1, 0.74]], 0.34, 0.07, true, 3), -0.12, 0.6, 0.28, 1));
    for (const x of [-1, 1]) {
      k.add('paint', profile([[0.56, 0.86], [0.3, 0.92], [0.12, 0.72], [0.28, 0.58], [0.42, 0.66]], 0.035, 0.012).translate(x * 0.185, 0, 0));
      k.add('accent', T.box(0.01, 0.03, 0.26, x * 0.208, 0.83, 0.33));
    }
    k.add('paint', taper(profile([[-0.06, 0.66], [-0.08, 0.8], [-0.46, 0.86], [-0.88, 1.0], [-0.84, 0.92], [-0.42, 0.7]], 0.21, 0.03, false, 2), -0.88, 0.36, -0.2, 1));
    k.add('seat', profile([[-0.07, 0.8], [-0.07, 0.88], [-0.36, 0.87], [-0.44, 0.94], [-0.78, 1.0], [-0.72, 0.92]], 0.23, 0.035, false, 2));
    k.add('black', profile([[0.3, 0.3], [0.32, 0.2], [-0.1, 0.18], [-0.16, 0.26]], 0.2, 0.02));
  } else if (st === 'sport') {
    k.add('paint', taper(profile([[0.36, 0.8], [0.34, 0.98], [0.14, 1.02], [-0.08, 0.9], [-0.14, 0.8]], 0.32, 0.07, true, 3), -0.14, 0.6, 0.24, 1));
    for (const x of [-1, 1]) {
      k.add('paint', profile([[0.72, 0.9], [0.4, 1.0], [0.14, 0.8], [0.06, 0.5], [-0.12, 0.26], [0.2, 0.2], [0.42, 0.42], [0.62, 0.74]], 0.04, 0.014).rotateY(x * -0.07).translate(x * 0.17, 0, 0));
      k.add('accent', profile([[0.62, 0.84], [0.34, 0.86], [0.12, 0.56], [0.2, 0.5], [0.42, 0.72]], 0.01, 0.002).rotateY(x * -0.07).translate(x * 0.196, 0, 0));
    }
    k.add('paint', taper(profile([[0.86, 0.84], [0.72, 1.02], [0.52, 1.08], [0.44, 0.96], [0.6, 0.8]], 0.36, 0.06, true, 3), 0.5, 1, 0.9, 0.45));
    k.add('visor', taper(profile([[0.7, 1.03], [0.46, 1.24], [0.43, 1.22], [0.54, 1.02]], 0.26, 0.02, false, 2), 0.44, 1, 0.72, 0.6));
    k.add('paint', taper(profile([[-0.08, 0.7], [-0.12, 0.84], [-0.46, 0.92], [-0.9, 1.1], [-0.84, 1.0], [-0.4, 0.74]], 0.22, 0.03, false, 2), -0.9, 0.3, -0.2, 1));
    k.add('seat', profile([[-0.08, 0.83], [-0.1, 0.9], [-0.38, 0.9], [-0.42, 0.86]], 0.22, 0.03, false, 2), profile([[-0.48, 0.96], [-0.76, 1.08], [-0.78, 1.03], [-0.5, 0.92]], 0.16, 0.025, false, 2));
  } else if (st === 'classic') {
    k.add('paint', taper(profile([[0.42, 0.8], [0.4, 0.97], [0.18, 1.02], [-0.06, 0.92], [-0.12, 0.82], [0.08, 0.76]], 0.33, 0.1, true, 3), -0.12, 0.62, 0.26, 1));
    for (const x of [-1, 1]) {
      k.add('accent', profile([[0.3, 0.86], [0.24, 0.93], [0.02, 0.89], [0.06, 0.83]], 0.01, 0.003, true).translate(x * 0.158, 0, 0));
      k.add('paint', T.ball(0.15, x * 0.1, 0.6, -0.26, 0.45, 0.85, 1.05, 14));
    }
    k.add('seat', T.ball(0.2, 0, 0.88, -0.2, 0.85, 0.32, 1.05, 14), T.box(0.24, 0.07, 0.34, 0, 0.9, -0.62));
    k.add('paint', T.arc(0.37, 0.028, R, zr, 0.35, 3.0, 3.4, 22));
    k.add('chrome', T.tube([[-0.1, 0.8, -0.5], [-0.12, 0.92, -0.86], [0.12, 0.92, -0.86], [0.1, 0.8, -0.5]], 0.012, 20));
    k.add('chrome', T.tube([[0.22, 0.28, 0.36], [0.24, 0.6, 0.42], [0, 0.66, 0.4], [-0.24, 0.6, 0.42], [-0.22, 0.28, 0.36]], 0.015, 26));
  } else {
    k.add('paint', taper(profile([[0.42, 0.84], [0.36, 1.02], [0.12, 1.04], [-0.1, 0.94], [0, 0.84]], 0.27, 0.06, true, 3), -0.1, 0.6, 0.24, 1));
    for (const x of [-1, 1]) {
      k.add('paint', profile([[0.6, 0.92], [0.3, 0.98], [0.1, 0.76], [0.3, 0.62]], 0.03, 0.01).translate(x * 0.17, 0, 0));
      k.add('accent', profile([[-0.1, 0.7], [-0.1, 0.86], [-0.5, 0.92], [-0.4, 0.76]], 0.02, 0.006).translate(x * 0.11, 0, 0));
    }
    k.add('paint', taper(profile([[-0.3, 0.86], [-0.94, 1.02], [-0.98, 0.98], [-0.4, 0.8]], 0.2, 0.02), -1, 0.5, -0.3, 1));
    k.add('seat', profile([[0.06, 0.96], [0.04, 1.01], [-0.3, 0.96], [-0.84, 1.03], [-0.84, 0.98], [-0.2, 0.88]], 0.21, 0.03, false, 2));
    k.add('black', T.tube([[-0.1, 0.94, -0.6], [-0.12, 1.05, -0.95], [0.12, 1.05, -0.95], [0.1, 0.94, -0.6]], 0.012, 18));
  }
  const tz = st === 'sport' ? -0.88 : st === 'street' ? -0.87 : st === 'trail' ? -0.97 : -0.9;
  const ty = st === 'sport' ? 1.02 : st === 'street' ? 0.93 : st === 'trail' ? 0.95 : 0.82;
  k.add('tail', T.box(st === 'classic' ? 0.09 : 0.13, 0.055, 0.045, 0, ty, tz));
  k.add('black', T.box(0.05, 0.02, 0.22, 0, ty - 0.1, tz + 0.02).rotateX(0), T.box(0.19, 0.13, 0.012, 0, ty - 0.2, tz - 0.05));
  k.add('accent', T.box(0.17, 0.11, 0.004, 0, ty - 0.2, tz - 0.058));
  // Things the owner has bolted on.
  const ry = Math.max(ty + 0.07, s.seat + 0.09);
  if (has('rack') || has('box')) {
    for (const x of [-0.1, -0.035, 0.035, 0.1]) k.add('metal', T.bar([x, ry, tz + 0.26], [x, ry, tz - 0.16], 0.008));
    for (const z of [0.26, 0.05, -0.16]) k.add('metal', T.bar([-0.12, ry, tz + z], [0.12, ry, tz + z], 0.009));
    for (const x of [-0.11, 0.11]) k.add('metal', T.bar([x, ry, tz + 0.05], [x * 0.9, ty - 0.12, tz + 0.2], 0.009));
  }
  if (has('box')) {
    k.add('black', profile([[tz - 0.3, ry + 0.02], [tz + 0.16, ry + 0.02], [tz + 0.13, ry + 0.21], [tz - 0.27, ry + 0.21]], 0.42, 0.04, false, 2));
    k.add('paint', profile([[tz - 0.28, ry + 0.2], [tz + 0.13, ry + 0.2], [tz + 0.06, ry + 0.33], [tz - 0.22, ry + 0.33]], 0.41, 0.05, false, 2));
    k.add('tail', T.box(0.2, 0.03, 0.02, 0, ry + 0.17, tz - 0.31));
  }
  if (has('guard')) for (const x of [-1, 1]) k.add('chrome', T.tube([[x * 0.07, 0.3, 0.3], [x * 0.3, 0.32, 0.4], [x * 0.34, 0.52, 0.44], [x * 0.24, 0.66, 0.42], [x * 0.05, 0.7, 0.38]], 0.014, 24));
  if (st !== 'classic') k.add('black', T.arc(R + 0.055, 0.018, R, zr, 0.6, 2.5, 3.6, 16));
  k.into(body, mats);

  // Steering assembly rotates about the raked head axis
  const rake = 0.42;
  fork.position.set(0, 0.95, 0.43);
  fork.rotation.x = -rake;
  body.add(fork);
  const steer = new THREE.Group();
  fork.add(steer);
  const inv = new THREE.Matrix4().makeRotationX(rake).multiply(new THREE.Matrix4().makeTranslation(0, -0.95, -0.43));
  const f = new Kit();
  const hy = s.bars[1] - 0.05;
  for (const x of [-0.095, 0.095]) f.add('chrome', T.bar([x, 1.0, 0.42], [x, R, zf], 0.021, 0.021, 10)).add(st === 'sport' ? 'accent' : 'metal', T.bar([x, 0.58, 0.58], [x, R - 0.02, zf], 0.03, 0.03, 10));
  f.add('black', T.box(0.25, 0.035, 0.09, 0, 0.99, 0.425), T.box(0.25, 0.035, 0.09, 0, 0.82, 0.49));
  if (st === 'sport') for (const x of [-1, 1]) f.add('black', T.bar([x * 0.1, 0.97, 0.42], [x * s.bars[0], s.bars[1] - 0.04, s.bars[2] - 0.08], 0.014), T.bar([x * 0.18, 0.955, 0.4], [x * 0.33, 0.915, 0.36], 0.021));
  else f.add(st === 'classic' ? 'chrome' : 'black', T.tube([[-s.bars[0] - 0.05, hy, s.bars[2] - 0.07], [-0.2, hy + 0.02, s.bars[2]], [-0.07, 1.01, 0.42], [0.07, 1.01, 0.42], [0.2, hy + 0.02, s.bars[2]], [s.bars[0] + 0.05, hy, s.bars[2] - 0.07]], 0.013, 26));
  for (const x of [-1, 1]) {
    if (st !== 'sport') f.add('rubber', T.bar([x * (s.bars[0] - 0.06), hy + 0.004, s.bars[2] - 0.045], [x * (s.bars[0] + 0.06), hy, s.bars[2] - 0.072], 0.019));
    f.add('metal', T.bar([x * 0.2, hy + 0.015, s.bars[2] + 0.04], [x * (s.bars[0] + 0.02), hy, s.bars[2] + 0.01], 0.006));
    f.add('black', T.bar([x * 0.22, hy + 0.02, s.bars[2]], [x * 0.33, hy + 0.2, s.bars[2] + 0.02], 0.007), T.ball(0.06, x * 0.36, hy + 0.22, s.bars[2] + 0.02, 1.15, 0.75, 0.3, 10));
    f.add('chrome', T.ball(0.05, x * 0.36, hy + 0.22, s.bars[2] + 0.008, 1.1, 0.7, 0.2, 10));
    f.add('accent', T.ball(0.028, x * 0.2, 0.88, 0.52, 1.3, 1, 1, 8));
  }
  const lampPos = new THREE.Vector3(0, st === 'sport' ? 0.88 : 0.9, st === 'sport' ? 0.86 : 0.6);
  if (st === 'sport') for (const x of [-0.085, 0.085]) f.add('lens', T.ball(0.05, x, 0.885, 0.79, 1.3, 0.6, 0.7, 10));
  else if (st === 'street' || st === 'trail') {
    f.add(st === 'trail' ? 'paint' : 'black', profile([[0.56, 0.78], [0.66, 0.86], [0.58, 1.06], [0.48, 1.1], [0.48, 0.82]], 0.22, 0.035, false, 2));
    f.add('lens', T.ball(0.075, 0, 0.9, 0.625, 1.1, 0.85, 0.5, 12));
  } else {
    f.add(st === 'classic' ? 'chrome' : 'paint', T.ball(0.115, 0, 0.92, 0.53, 1, 1, 0.95, 14));
    f.add('lens', new THREE.CylinderGeometry(0.098, 0.1, 0.03, 18).rotateX(Math.PI / 2).translate(0, 0.92, 0.625));
  }
  if (has('screen') && st !== 'sport') {
    const g = new THREE.CylinderGeometry(0.3, 0.26, 0.42, 12, 1, true, -0.75, 1.5).scale(0.95, 1, 0.75).rotateX(-0.38).translate(0, 1.27, 0.33);
    f.add('clear', g);
    f.add('metal', T.bar([-0.12, 1.02, 0.46], [-0.15, 1.2, 0.5], 0.007), T.bar([0.12, 1.02, 0.46], [0.15, 1.2, 0.5], 0.007));
  }
  f.add('black', T.axle(0.05, 0.05, 0.055, 1.05, 0.44, 14).rotateY(0), T.box(0.2, 0.05, 0.08, 0, 1.03, 0.46));
  if (st === 'trail') f.add('paint', profile([[1.0, 0.7], [0.6, 0.78], [0.36, 0.72], [0.6, 0.72]], 0.14, 0.012));
  else f.add('paint', T.arc(R + 0.045, 0.02, R, zf, st === 'classic' ? 0.1 : 0.5, 2.7, st === 'classic' ? 4.4 : 3.6, 20));
  for (const g of f.m.values()) g.forEach((x) => x.applyMatrix4(inv));
  f.into(steer, mats);
  front.position.set(0, R, zf).applyMatrix4(inv);
  const unrake = new THREE.Group();
  unrake.position.copy(front.position);
  unrake.rotation.x = rake;
  front.position.set(0, 0, 0);
  unrake.add(front);
  steer.add(unrake);
  wheel(R, 0.095, st === 'classic' || st === 'trail' || st === 'commuter', st === 'trail').into(front, mats);
  rear.position.set(0, R, zr);
  wheel(R, 0.125, st === 'classic' || st === 'trail', st === 'trail').into(rear, mats);

  // Rider
  const y = s.seat + 0.07;
  const zh = -0.2;
  const sh = [0, y + 0.47 - s.lean * 0.18, zh + 0.06 + s.lean * 0.85];
  const p = new Kit();
  p.add('jeans', T.ball(0.155, 0, y - 0.01, zh, 1.12, 0.8, 1, 12));
  p.add('shirt', T.tube([[0, y, zh], [0, y + 0.22, zh + 0.0 + s.lean * 0.3], [0, sh[1] - 0.02, sh[2] - 0.02]], 0.148, 8, 12).scale(1.12, 1, 1), T.ball(0.19, sh[0], sh[1], sh[2], 1.12, 0.58, 0.74, 12));
  p.add('vest', profile([[zh - 0.13, y + 0.1], [zh + 0.1, y + 0.1], [sh[2] + 0.15, sh[1] - 0.02], [sh[2] - 0.13, sh[1] + 0.03]], 0.35, 0.05, false, 2));
  p.add('skin', T.bar([0, sh[1], sh[2]], [0, sh[1] + 0.16, sh[2] + 0.05], 0.052));
  for (const x of [-1, 1]) {
    const hand = [x * s.bars[0], hy + 0.02, s.bars[2] - 0.05];
    const el = [x * (s.bars[0] + 0.0), (sh[1] + hand[1]) / 2 - 0.11, (sh[2] + hand[2]) / 2 - 0.06];
    p.add('shirt', T.bar([x * 0.2, sh[1] - 0.01, sh[2]], el, 0.058, 0.046, 8), T.ball(0.047, ...(el as [number, number, number])));
    p.add('skin', T.bar(el, hand, 0.041, 0.032, 8), T.ball(0.045, hand[0], hand[1], hand[2] + 0.01, 1.2, 0.85, 1.1, 8));
    const kn = [x * 0.175, y - 0.07, zh + 0.44];
    const ft = [x * s.foot[0], s.foot[1] + 0.05, s.foot[2]];
    p.add('jeans', T.bar([x * 0.09, y - 0.01, zh + 0.02], kn, 0.09, 0.068, 9), T.ball(0.069, ...(kn as [number, number, number])), T.bar(kn, ft, 0.066, 0.05, 8));
    p.add('shoe', profile([[-0.1, 0], [0.17, 0], [0.16, 0.05], [0.04, 0.1], [-0.1, 0.1]], 0.09, 0.02).translate(ft[0], ft[1] - 0.07, ft[2]));
  }
  p.into(rider, mats);
  const h = new Kit();
  h.add('helmet', T.ball(0.148, 0, 0.13, 0, 0.92, 1.02, 1.08, 16), profile([[-0.1, -0.02], [0.13, -0.03], [0.16, 0.05], [0.05, 0.07], [-0.1, 0.08]], 0.23, 0.04, false, 2));
  h.add('visor', T.ball(0.142, 0, 0.13, 0.026, 0.9, 0.52, 1.02, 16));
  h.add('accent', T.box(0.034, 0.02, 0.24, 0, 0.277, -0.01));
  head.position.set(0, sh[1] + 0.13, sh[2] + 0.06);
  h.into(head, mats);
  rider.add(head);

  return {
    root, body, fork: steer, front, rear, rider, head, tailMat, lensMat, wheelbase: zf - zr, wheelR: R, lamp: lampPos,
    dispose() {
      root.traverse((q) => (q as THREE.Mesh).geometry?.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    },
  };
}
