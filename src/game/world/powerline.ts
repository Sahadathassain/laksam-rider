import type { Batcher } from '../core/Batcher.ts';
import { makeBox, type ColliderGrid } from '../core/Collision.ts';
import { POWER_LINES } from './crossings.ts';
import type { Region } from './region.ts';

type V3 = [number, number, number];
/** Heights and arms are typical for the voltage; the position of every tower is mapped. */
const shape = (kv: number) => (kv > 200 ? { h: 46, foot: 4.6, arms: [[27, 8.5], [34, 7.2], [41, 6]] } : { h: 29, foot: 2.9, arms: [[17.5, 4.4], [21.5, 3.9], [25.5, 3.4]] }) as { h: number; foot: number; arms: [number, number][] };
const STEEL = 0x9aa3a6;

/** Lattice towers and sagging conductors of the 132 and 400 kV lines in one square of the map. */
export function buildPower(b: Batcher, col: ColliderGrid, reg: Region, ground: (x: number, z: number) => number, wires: number[], keep: (x: number, z: number) => boolean) {
  for (const l of POWER_LINES) {
    const t = shape(l.kv);
    const across = (i: number) => {
      const p = l.pts[Math.max(0, i - 1)];
      const q = l.pts[Math.min(l.pts.length - 1, i + 1)];
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [-(q[1] - p[1]) / d, (q[0] - p[0]) / d];
    };
    for (let i = 0; i < l.pts.length; i++) {
      const [x, z] = l.pts[i];
      if (reg.has(x, z) && keep(x, z)) {
        const [ax, az] = across(i);
        const rot = Math.atan2(-az, ax);
        b.lvl = 'A';
        b.at(x, ground(x, z) - 0.4, z, rot);
        const half = (y: number) => 0.45 + (t.foot - 0.45) * Math.max(0, 1 - y / (t.h * 0.62)) ** 1.15;
        const leg = (y: number, k: number): V3 => [half(y) * (k & 1 ? 1 : -1), y, half(y) * (k & 2 ? 1 : -1)];
        const n = 7;
        for (let s = 0; s < n; s++) {
          const y0 = t.h * (s / n) ** 0.9;
          const y1 = t.h * ((s + 1) / n) ** 0.9;
          for (const k of [0, 1, 2, 3]) b.bar('plain', leg(y0, k), leg(y1, k), 0.11, STEEL, 3);
          for (const [k, m] of [[0, 1], [1, 3], [3, 2], [2, 0]]) b.bar('plain', leg(y0, s % 2 ? k : m), leg(y1, s % 2 ? m : k), 0.06, STEEL, 3);
        }
        for (const [y, r] of t.arms) for (const s of [-1, 1]) {
          b.bar('plain', [0, y, 0.4], [s * r, y + 0.25, 0], 0.08, STEEL, 3);
          b.bar('plain', [0, y, -0.4], [s * r, y + 0.25, 0], 0.08, STEEL, 3);
          b.bar('plain', [0, y + 1.5, 0], [s * r, y + 0.25, 0], 0.06, STEEL, 3);
          b.lvl = 'N';
          b.cyl('plain', s * r, y - 1.5, 0, 0.12, 0.12, 1.7, 6, 0x7a4a3a);
          b.lvl = 'A';
        }
        col.add(makeBox(x, z, t.foot * 2, t.foot * 2, rot, -2, 8, 'pole'));
        b.at(0, 0, 0);
      }
      if (i + 1 === l.pts.length) continue;
      const [x1, z1] = l.pts[i + 1];
      const len = Math.hypot(x1 - x, z1 - z);
      if (Math.max(x, x1) < reg.x0 - 12 || Math.min(x, x1) > reg.x1 + 12 || Math.max(z, z1) < reg.z0 - 12 || Math.min(z, z1) > reg.z1 + 12) continue;
      const [a0, a1] = [across(i), across(i + 1)];
      const n = Math.max(4, Math.round(len / 14));
      const sag = Math.min(9, len * 0.028);
      for (const [y, r] of [...t.arms.map(([u, v]) => [u - 1.5, v]), [t.h, 0]]) for (const s of r ? [-1, 1] : [1]) for (let k = 0; k < n; k++) {
        const at = (f: number): V3 => [x + (x1 - x) * f + s * r * (a0[0] + (a1[0] - a0[0]) * f), y - 0.4 - 4 * sag * f * (1 - f), z + (z1 - z) * f + s * r * (a0[1] + (a1[1] - a0[1]) * f)];
        const m = at((k + 0.5) / n);
        if (reg.has(m[0], m[2])) wires.push(...at(k / n), ...at((k + 1) / n));
      }
    }
  }
  b.lvl = 'A';
}
