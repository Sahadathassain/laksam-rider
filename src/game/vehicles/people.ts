import * as THREE from 'three';
import { PartKit, T, type Opt } from './parts.ts';

const SKIN = 0x8a5a3c;
const HAIR = 0x17120f;
export type PersonKind = 'shirt' | 'lungi' | 'panjabi' | 'saree' | 'salwar' | 'student' | 'porter' | 'sit';
export const WALKERS: PersonKind[] = ['shirt', 'lungi', 'panjabi', 'saree', 'salwar', 'student', 'porter'];
export const CLOTH = [0x3f74a8, 0xb5473a, 0xe3ddcf, 0x4f8a5b, 0xd6a63d, 0x6f5a8f, 0x2f8a8a, 0xc76f93, 0x7a8790, 0xe07b39].map((c) => new THREE.Color(c));

/** About 1.68 m tall, facing +z. Tinted parts take the per-person cloth colour. */
export function personGeometry(kind: PersonKind) {
  const k = new PartKit();
  const seated = kind === 'sit';
  const dy = seated ? -0.42 : 0;
  const hip = 0.86 + dy;
  k.add(T.ball(0.105, 0, 1.57 + dy, 0.01, 0.88, 1.12, 1), SKIN);
  k.add(T.cyl(0.05, 0.05, 0.1, 0, 1.39 + dy, 0), SKIN);
  if (kind === 'panjabi') k.add(T.cyl(0.102, 0.085, 0.07, 0, 1.62, 0, 10), 0xf4f1e8);
  else k.add(T.ball(0.112, 0, 1.605 + dy, -0.02, 0.92, 1, 1.02), HAIR);
  if (kind === 'saree') {
    k.add(T.ball(0.13, 0, 1.585, -0.035, 0.95, 1.05, 0.95), 0xffffff, { tint: true, matte: true });
    k.add(T.cyl(0.24, 0.15, 0.92, 0, 0.06, 0, 10), 0xffffff, { tint: true, matte: true });
    k.add(T.cyl(0.155, 0.18, 0.45, 0, 0.96, 0, 10), 0xdcc9a8, { tint: true, matte: true });
    k.add(T.box(0.13, 0.56, 0.34, 0.09, 1.16, 0), 0xffffff, { tint: true, matte: true });
  } else if (kind === 'salwar') {
    // Long kameez over loose trousers, with an orna across the shoulders and hair.
    k.add(T.ball(0.127, 0, 1.59, -0.03, 0.95, 1.05, 0.95), 0xf0e0d2, { tint: true, matte: true });
    k.add(T.cyl(0.225, 0.15, 0.62, 0, 0.5, 0, 10).scale(1.05, 1, 0.8), 0xffffff, { tint: true, matte: true });
    k.add(T.cyl(0.15, 0.175, 0.34, 0, 1.08, 0, 10), 0xffffff, { tint: true, matte: true });
    k.add(T.ball(0.18, 0, 1.38, 0, 1.12, 0.42, 0.78), 0xf0e0d2, { tint: true, matte: true });
    k.add(T.box(0.14, 0.5, 0.05, -0.1, 1.12, 0.15), 0xf0e0d2, { tint: true, matte: true });
  } else if (kind === 'student') {
    k.add(T.cyl(0.14, 0.175, 0.54, 0, 0.86, 0, 10).scale(1.1, 1, 0.72), 0xf6f6f2);
    k.add(T.ball(0.18, 0, 1.36, 0, 1.1, 0.5, 0.66), 0xf6f6f2);
    k.add(T.box(0.27, 0.36, 0.15, 0, 1.16, -0.2), 0xffffff, { tint: true, matte: true });
    for (const s of [-1, 1]) k.add(T.box(0.045, 0.4, 0.03, s * 0.11, 1.2, 0.125), 0x23272c);
  } else {
    const long = kind === 'panjabi';
    k.add(T.cyl(long ? 0.2 : 0.145, 0.185, long ? 0.95 : 0.56, 0, (long ? 0.47 : 0.84) + dy, 0, 10).scale(1.12, 1, 0.72), 0xffffff, { tint: true, matte: true });
    k.add(T.ball(0.19, 0, 1.36 + dy, 0, 1.1, 0.5, 0.66), 0xffffff, { tint: true, matte: true });
  }
  if (kind === 'porter') {
    // A shallow bamboo basket of vegetables, balanced on a rolled cloth.
    k.add(T.cyl(0.11, 0.11, 0.05, 0, 1.71, 0, 8), 0xc8352b);
    k.add(T.cyl(0.2, 0.35, 0.17, 0, 1.76, 0, 12), 0xb08a4e);
    for (let i = 0; i < 7; i++) k.add(T.ball(0.105, Math.cos(i * 0.9) * (i ? 0.19 : 0), 1.95, Math.sin(i * 0.9) * (i ? 0.19 : 0), 1, 0.8, 1, 6), [0x5b9a35, 0x7fae3a, 0xc93b2b][i % 3]);
  }
  for (const s of [-1, 1]) {
    const arm = { y: 1.36 + dy, z: 0, swing: seated ? 0 : -0.42 * s };
    if (kind === 'porter' && s > 0) {
      // One hand steadies the basket.
      k.add(T.bar([0.205, 1.37, 0], [0.34, 1.6, 0.03], 0.05, 0.042), 0xffffff, { tint: true, matte: true });
      k.add(T.bar([0.34, 1.6, 0.03], [0.31, 1.85, 0.03], 0.038, 0.032), SKIN);
    } else {
    k.add(T.bar([s * 0.205, 1.37 + dy, 0], [s * 0.245, 1.09 + dy, seated ? 0.05 : 0.01], 0.05, 0.042), kind === 'student' ? 0xf6f6f2 : 0xffffff, { tint: kind !== 'student', matte: true, anim: arm });
    k.add(T.bar([s * 0.245, 1.09 + dy, seated ? 0.05 : 0.01], [s * 0.23, (seated ? 0.98 : 0.84) + dy, seated ? 0.28 : 0.06], 0.038, 0.032), SKIN, { anim: arm });
    }
    if (kind === 'saree') {
      k.add(T.box(0.08, 0.05, 0.2, s * 0.08, 0.03, 0.05), 0x5a3a28, { anim: { y: 0.8, z: 0, swing: 0.2 * s } });
      continue;
    }
    if (seated) {
      k.add(T.bar([s * 0.09, hip, 0], [s * 0.11, hip + 0.03, 0.42], 0.075, 0.06), 0x3b4452);
      k.add(T.bar([s * 0.11, hip + 0.03, 0.42], [s * 0.11, 0.06, 0.4], 0.055, 0.045), 0x3b4452);
      k.add(T.box(0.09, 0.06, 0.24, s * 0.11, 0.03, 0.46), 0x3a2a20);
      continue;
    }
    const leg = { y: hip, z: 0, swing: (kind === 'lungi' || kind === 'porter' ? 0.26 : kind === 'salwar' ? 0.34 : 0.46) * s };
    if (kind === 'lungi' || kind === 'porter') {
      k.add(T.bar([s * 0.07, hip + 0.02, 0], [s * 0.085, 0.24, 0], 0.13, 0.12, 8), s > 0 ? 0x5a7f9c : 0x527592, { anim: leg });
      k.add(T.bar([s * 0.085, 0.26, 0], [s * 0.085, 0.05, 0], 0.045, 0.036), SKIN, { anim: leg });
    } else {
      const c = kind === 'panjabi' ? 0xe9e4d6 : kind === 'salwar' ? 0xeadfd0 : kind === 'student' ? 0x26365c : 0x343b48;
      k.add(T.bar([s * 0.085, hip, 0], [s * 0.09, 0.06, 0], 0.082, 0.06), c, { anim: leg });
    }
    k.add(T.box(0.09, 0.06, 0.24, s * 0.09, 0.03, 0.05), 0x3a2a20, { anim: leg });
  }
  return k.build();
}

/** Riding pose added to NPC two- and three-wheelers. (x, seat height, z) of the hips. */
export function addRider(k: PartKit, x: number, y: number, z: number, o: { bars: number[]; foot: number[]; helmet?: boolean; pedal?: { y: number; z: number; swing: number }; lean?: number }) {
  const l = o.lean ?? 0.16;
  const sh = [x, y + 0.5, z + l];
  k.add(T.bar([x, y - 0.04, z], sh, 0.14, 0.175, 8).scale(1, 1, 1), 0xffffff, { tint: true, matte: true });
  k.add(T.ball(0.18, sh[0], sh[1], sh[2], 1.1, 0.5, 0.7), 0xffffff, { tint: true, matte: true });
  if (o.helmet) {
    k.add(T.ball(0.145, x, y + 0.75, z + l + 0.04, 0.92, 1, 1.05), 0x24272b);
    k.add(T.box(0.2, 0.09, 0.05, x, y + 0.75, z + l + 0.16), 0x0a1016);
  } else {
    k.add(T.ball(0.105, x, y + 0.74, z + l + 0.03, 0.88, 1.12, 1), SKIN);
    k.add(T.ball(0.112, x, y + 0.775, z + l, 0.92, 1, 1.02), HAIR);
  }
  for (const s of [-1, 1]) {
    // Pedalling legs work in opposition.
    const leg: Opt | undefined = o.pedal && { anim: { ...o.pedal, swing: o.pedal.swing * s } };
    const el = [x + s * 0.27, y + 0.24, z + l + 0.16];
    k.add(T.bar([x + s * 0.19, sh[1] - 0.03, sh[2]], el, 0.05, 0.042), 0xffffff, { tint: true, matte: true });
    k.add(T.bar(el, [x + s * o.bars[0], o.bars[1], o.bars[2]], 0.038, 0.032), SKIN);
    const kn = [x + s * 0.13, y - 0.08, z + 0.4];
    k.add(T.bar([x + s * 0.09, y, z], kn, 0.085, 0.065), 0x3b4350, leg);
    k.add(T.bar(kn, [x + s * o.foot[0], o.foot[1], o.foot[2]], 0.06, 0.045), 0x3b4350, leg);
    k.add(T.box(0.08, 0.06, 0.23, x + s * o.foot[0], o.foot[1] - 0.02, o.foot[2] + 0.05), 0x2c211a, leg);
  }
}

/** A passenger sitting upright; (x, y, z) is the middle of the seat. */
export function addPassenger(k: PartKit, x: number, y: number, z: number, cloth: number, back = false, shawl = false) {
  const d = back ? -1 : 1;
  k.add(T.bar([x, y - 0.02, z], [x, y + 0.48, z - 0.05 * d], 0.14, 0.165, 7), cloth);
  k.add(T.ball(0.17, x, y + 0.48, z - 0.05 * d, 1.1, 0.5, 0.7, 7), cloth);
  k.add(T.ball(0.105, x, y + 0.71, z, 0.88, 1.12, 1, 7), SKIN);
  k.add(T.ball(shawl ? 0.135 : 0.112, x, y + 0.745, z - 0.03 * d, 0.92, 1, 1.02, 7), shawl ? cloth : HAIR);
  for (const s of [-1, 1]) {
    k.add(T.bar([x + s * 0.09, y + 0.02, z], [x + s * 0.1, y + 0.03, z + 0.38 * d], 0.075, 0.06, 5), 0x3b4452);
    k.add(T.bar([x + s * 0.1, y + 0.03, z + 0.38 * d], [x + s * 0.1, y - 0.36, z + 0.4 * d], 0.055, 0.045, 5), 0x3b4452);
    k.add(T.bar([x + s * 0.2, y + 0.45, z], [x + s * 0.12, y + 0.1, z + 0.26 * d], 0.045, 0.035, 5), cloth);
  }
}
