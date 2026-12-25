import * as THREE from 'three';
import { makeRng } from '../core/math.ts';

const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
};
const wrapTex = (c: HTMLCanvasElement, { srgb = true, repeat = true, aniso = 8 } = {}) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
};

/** Tileable value-noise fBm, 0..1. */
function fbmField(size: number, base: number, octaves: number, seed: number) {
  const out = new Float32Array(size * size);
  const rng = makeRng(seed);
  let amp = 1;
  let sum = 0;
  for (let o = 0; o < octaves; o++) {
    const n = base << o;
    if (n > size) break;
    const g = Float32Array.from({ length: n * n }, () => rng.next());
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * n;
      const y0 = Math.floor(fy);
      let v = fy - y0;
      v = v * v * (3 - 2 * v);
      const r0 = (y0 % n) * n;
      const r1 = ((y0 + 1) % n) * n;
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * n;
        const x0 = Math.floor(fx);
        let u = fx - x0;
        u = u * u * (3 - 2 * u);
        const x1 = (x0 + 1) % n;
        const a = g[r0 + x0] + (g[r0 + x1] - g[r0 + x0]) * u;
        const b = g[r1 + x0] + (g[r1 + x1] - g[r1 + x0]) * u;
        out[y * size + x] += (a + (b - a) * v) * amp;
      }
    }
    sum += amp;
    amp *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

const paintField = (ctx: CanvasRenderingContext2D, size: number, field: Float32Array, fn: (v: number, x: number, y: number) => number[]) => {
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const c = fn(field[i], i % size, (i / size) | 0);
    d[i * 4] = c[0];
    d[i * 4 + 1] = c[1];
    d[i * 4 + 2] = c[2];
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
};

function normalFromField(size: number, f: Float32Array, strength: number) {
  const [c, ctx] = canvas(size, size);
  const at = (x: number, y: number) => f[((y + size) % size) * size + ((x + size) % size)];
  paintField(ctx, size, f, (_, x, y) => {
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
    const dy = (at(x, y - 1) - at(x, y + 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    return [(dx / l) * 127 + 128, (-dy / l) * 127 + 128, (1 / l) * 127 + 128];
  });
  return wrapTex(c, { srgb: false });
}

/** Road surface. u runs across the full width; v is along (1 repeat = 12 m). */
function road(kind: string, seed: number) {
  const W = 512;
  const H = 1024;
  // Drawn at twice the size of the layout, so the surface holds up right in front of the wheel.
  const [c, x] = canvas(W * 2, H * 2);
  x.scale(2, 2);
  const rng = makeRng(seed);
  const rural = kind === 'rural';
  x.fillStyle = rural ? '#6d675d' : kind === 'town' ? '#5f5e5b' : '#55565a';
  x.fillRect(0, 0, W, H);
  // Wheel-worn bands
  for (const u of [0.18, 0.36, 0.64, 0.82]) {
    const g = x.createLinearGradient((u - 0.09) * W, 0, (u + 0.09) * W, 0);
    g.addColorStop(0, 'rgba(30,29,28,0)');
    g.addColorStop(0.5, 'rgba(30,29,28,.26)');
    g.addColorStop(1, 'rgba(30,29,28,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
  }
  // Patches and cracks
  for (let i = 0; i < (rural ? 16 : 6); i++) {
    x.fillStyle = `rgba(${rng.pick(['32,32,33', '125,115,98', '48,46,44'])},${rng.range(0.15, 0.4)})`;
    const w = rng.range(30, 120);
    const h = rng.range(40, 160);
    const px = rng.range(0, W - w);
    const py = rng.range(0, H - h);
    x.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * 6.283;
      x.lineTo(px + w / 2 + Math.cos(a) * w * rng.range(0.34, 0.52), py + h / 2 + Math.sin(a) * h * rng.range(0.34, 0.52));
    }
    x.fill();
  }
  x.lineWidth = 1.4;
  for (let i = 0; i < (rural ? 34 : 16); i++) {
    x.strokeStyle = `rgba(20,20,20,${rng.range(0.2, 0.5)})`;
    x.beginPath();
    let px = rng.range(0, W);
    let py = rng.range(0, H);
    x.moveTo(px, py);
    for (let k = 0; k < 7; k++) x.lineTo((px += rng.range(-18, 18)), (py += rng.range(-6, 34)));
    x.stroke();
  }
  // Aggregate
  const img = x.getImageData(0, 0, W * 2, H * 2);
  const chips = new Float32Array(W * 4);
  for (let k = 0; k < chips.length; k++) chips[k] = rng.next();
  let run = 0;
  for (let i = 0; i < img.data.length; i += 4) {
    // Mostly fine grit, now and then a pale or black stone two pixels wide.
    if (run <= 0 && rng.next() < 0.03) run = 2;
    const n = run-- > 0 ? (chips[(i >> 3) % chips.length] - 0.45) * 78 : (rng.next() - 0.5) * 30;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  x.putImageData(img, 0, 0);
  // Dusty broken edges
  for (const side of [0, 1]) {
    const g = x.createLinearGradient(side ? W : 0, 0, side ? W - 60 : 60, 0);
    g.addColorStop(0, 'rgba(150,125,92,.95)');
    g.addColorStop(1, 'rgba(150,125,92,0)');
    x.fillStyle = g;
    x.fillRect(side ? W - 60 : 0, 0, 60, H);
    x.fillStyle = 'rgba(146,121,88,.9)';
    for (let i = 0; i < 46; i++) {
      const r = rng.range(4, rural ? 26 : 13);
      x.beginPath();
      x.ellipse(side ? W : 0, rng.range(0, H), r, r * 1.6, 0, 0, 7);
      x.fill();
    }
  }
  // Paint
  if (kind !== 'rural') {
    const worn = (px: number, py: number, w: number, h: number, col: string) => {
      x.fillStyle = col;
      x.fillRect(px, py, w, h);
      x.fillStyle = 'rgba(80,80,80,.45)';
      for (let i = 0; i < (w * h) / 60; i++) x.fillRect(px + rng.range(0, w), py + rng.range(0, h), rng.range(1, 4), rng.range(1, 5));
    };
    const lw = kind === 'highway' ? 7 : 7;
    for (let i = 0; i < 2; i++) worn(W / 2 - lw / 2, i * 512 + 80, lw, 260, '#dcdad0');
    if (kind === 'highway') {
      worn(W * 0.075, 0, 7, H, '#dcdad0');
      worn(W * 0.925 - 7, 0, 7, H, '#dcdad0');
    }
  }
  return wrapTex(c);
}

function asphaltPlain() {
  const [c, x] = canvas(512, 512);
  const f = fbmField(512, 8, 6, 5);
  const rng = makeRng(8);
  paintField(x, 512, f, (v) => {
    const n = 70 + v * 36 + (rng.next() - 0.5) * 30;
    return [n, n * 0.99, n * 0.97];
  });
  return wrapTex(c);
}

/** Ballast with concrete sleepers, 1 repeat = 3.4 m of track. */
function track() {
  const [c, x] = canvas(256, 256);
  const rng = makeRng(23);
  x.fillStyle = '#6f675f';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const v = rng.range(70, 165);
    x.fillStyle = `rgb(${v},${v * 0.94},${v * 0.88})`;
    x.fillRect(rng.range(0, 256), rng.range(0, 256), rng.range(2, 5), rng.range(2, 5));
  }
  for (let k = 0; k < 5; k++) {
    const y = k * 51.2 + 14;
    x.fillStyle = 'rgba(20,16,12,.5)';
    x.fillRect(38, y - 2, 182, 25);
    x.fillStyle = '#a39b8e';
    x.fillRect(40, y, 176, 19);
    x.fillStyle = '#5d4a3b';
    for (const u of [82, 162]) x.fillRect(u, y + 2, 14, 15);
  }
  return wrapTex(c);
}

function dirtStrip() {
  const [c, x] = canvas(256, 256);
  const f = fbmField(256, 8, 5, 12);
  const rng = makeRng(9);
  paintField(x, 256, f, (v) => {
    const n = 0.72 + v * 0.5 + (rng.next() - 0.5) * 0.16;
    return [150 * n, 124 * n, 90 * n];
  });
  return wrapTex(c);
}

function greyDetail(seed: number, lo: number, hi: number, grain: number) {
  const [c, x] = canvas(512, 512);
  const f = fbmField(512, 4, 8, seed);
  const rng = makeRng(seed);
  paintField(x, 512, f, (v) => {
    const n = lo + (hi - lo) * Math.min(1, Math.max(0, (v - 0.25) * 2)) + (rng.next() - 0.5) * grain;
    return [n, n, n];
  });
  return c;
}

/** Limewash over cement render, 1 repeat = 4 m: trowel marks, hairline cracks, flaked patches and damp bloom. */
function plaster() {
  const c = greyDetail(21, 218, 250, 9);
  const x = c.getContext('2d')!;
  const rng = makeRng(4);
  // Every mark is drawn at both edges as well, so the sheet repeats without a seam.
  const tiled = (r: number, px: number, py: number, draw: () => void) => {
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      if (px + ox + r < 0 || px + ox - r > 512 || py + oy + r < 0 || py + oy - r > 512) continue;
      x.save();
      x.translate(px + ox, py + oy);
      draw();
      x.restore();
    }
  };
  for (let i = 0; i < 26; i++) {
    const r = rng.range(20, 80);
    const a = rng.range(0.03, 0.1);
    const col = rng.pick(['96,98,84', '120,108,88', '80,88,76']);
    tiled(r, rng.range(0, 512), rng.range(0, 512), () => {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, `rgba(${col},${a})`);
      g.addColorStop(0.7, `rgba(${col},${a * 0.8})`);
      g.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = g;
      x.fillRect(-r, -r, 2 * r, 2 * r);
    });
  }
  // Paint flaked off down to grey render.
  for (let i = 0; i < 5; i++) {
    const r = rng.range(3, 9);
    const pts = Array.from({ length: 12 }, (_, k) => [Math.cos(k * 0.5236) * r * rng.range(0.5, 1.2), Math.sin(k * 0.5236) * r * rng.range(0.5, 1.2)]);
    tiled(r * 1.3, rng.range(0, 512), rng.range(0, 512), () => {
      for (const [o, col] of [[1.2, 'rgba(255,255,250,.35)'], [0, 'rgba(186,181,168,.7)']] as const) {
        x.fillStyle = col;
        x.beginPath();
        for (const [px, py] of pts) x.lineTo(px, py + o);
        x.fill();
      }
    });
  }
  x.lineWidth = 0.9;
  for (let i = 0; i < 12; i++) {
    const pts = [[0, 0]];
    for (let k = 0; k < 9; k++) pts.push([pts[k][0] + rng.range(-10, 10), pts[k][1] + rng.range(2, 16)]);
    x.strokeStyle = `rgba(70,66,58,${rng.range(0.16, 0.36)})`;
    tiled(150, rng.range(0, 512), rng.range(0, 512), () => {
      x.beginPath();
      for (const [px, py] of pts) x.lineTo(px, py);
      x.stroke();
    });
  }
  return wrapTex(c);
}

/** The ground close up. Short, trodden, patchy turf as in the photographs: clover, dry blades and bare specks. 1 repeat = 3.2 m. */
function turf() {
  const [c, x] = canvas(512, 512);
  const f = fbmField(512, 6, 6, 91);
  const rng = makeRng(33);
  paintField(x, 512, f, (v) => {
    const n = 0.62 + v * 0.55;
    return [104 * n, 118 * n, 58 * n];
  });
  for (let i = 0; i < 15000; i++) {
    const px = rng.range(0, 512);
    const py = rng.range(0, 512);
    const v = f[((py | 0) * 512 + (px | 0)) % f.length];
    x.strokeStyle = v < 0.42 && rng.chance(0.5) ? rng.pick(['#a5946a', '#8f8259', '#b6a57c']) : rng.pick(['#5e7a2c', '#6f8f38', '#4c6825', '#86a14a', '#3f5a20', '#7a8b45']);
    x.lineWidth = rng.range(0.8, 1.8);
    const a = rng.range(0, 6.283);
    const l = rng.range(3, 9);
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
    x.stroke();
  }
  for (let i = 0; i < 90; i++) {
    x.fillStyle = rng.pick(['#9a7a4c', '#c4b184', '#7d5f3a', '#d8d2bd']);
    x.beginPath();
    x.ellipse(rng.range(0, 512), rng.range(0, 512), rng.range(1, 3.6), rng.range(0.8, 2), rng.range(0, 3), 0, 7);
    x.fill();
  }
  return wrapTex(c);
}

/** Pale silty earth, trodden smooth, with crumbs, straw and brick chips. 1 repeat = 3.2 m. */
function soil() {
  const [c, x] = canvas(512, 512);
  const f = fbmField(512, 5, 7, 64);
  const rng = makeRng(35);
  paintField(x, 512, f, (v) => {
    const n = 0.74 + v * 0.42 + (rng.next() - 0.5) * 0.1;
    return [150 * n, 130 * n, 101 * n];
  });
  for (let i = 0; i < 1500; i++) {
    const s = rng.range(0.6, 2.6);
    const [px, py] = [rng.range(0, 512), rng.range(0, 512)];
    x.fillStyle = 'rgba(60,46,32,.4)';
    x.fillRect(px + 0.8, py + 1, s, s);
    x.fillStyle = rng.pick(['#b9a27e', '#cdbb98', '#9b8262', '#a65f42', '#8d8576']);
    x.fillRect(px, py, s, s);
  }
  for (let i = 0; i < 150; i++) {
    x.strokeStyle = rng.pick(['rgba(214,192,130,.8)', 'rgba(140,116,72,.7)', 'rgba(98,110,52,.8)']);
    x.lineWidth = rng.range(0.7, 1.4);
    const a = rng.range(0, 6.283);
    const l = rng.range(6, 22);
    const [px, py] = [rng.range(0, 512), rng.range(0, 512)];
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
    x.stroke();
  }
  return wrapTex(c);
}

/** Village lane laid in bricks on edge, herringbone, half buried in earth. u across, 1 repeat of v = 4 m. */
function brickLane() {
  const [c, x] = canvas(512, 512);
  const rng = makeRng(53);
  const f = fbmField(512, 4, 6, 48);
  x.fillStyle = '#8d7a5e';
  x.fillRect(0, 0, 512, 512);
  const B = 32;
  for (let j = -2; j < 18; j++) for (let i = -2; i < 18; i++) {
    const k = (((i - j) % 4) + 4) % 4;
    if (k !== 0 && k !== 2) continue;
    const s = rng.range(0.78, 1.1);
    x.fillStyle = `rgb(${150 * s},${88 * s},${66 * s})`;
    if (k === 0) x.fillRect(i * B + 1.5, j * B + 1.5, B * 2 - 3, B - 3);
    else x.fillRect(i * B + 1.5, j * B + 1.5, B - 3, B * 2 - 3);
  }
  const img = x.getImageData(0, 0, 512, 512);
  for (let i = 0; i < 512 * 512; i++) {
    const u = (i % 512) / 512;
    const edge = Math.min(u, 1 - u);
    const k = Math.min(1, Math.max(0, (f[i] - 0.42) * 3.4 + Math.max(0, 0.16 - edge) * 7));
    const n = (rng.next() - 0.5) * 16;
    for (const [q, e] of [[0, 164], [1, 142], [2, 110]]) img.data[i * 4 + q] = img.data[i * 4 + q] * (1 - k) + e * k + n;
  }
  x.putImageData(img, 0, 0);
  return wrapTex(c);
}

/** Beaten earth lane: two pale wheel tracks, a grassier crown, straw. 1 repeat of v = 8 m. */
function earthLane() {
  const [c, x] = canvas(512, 1024);
  const rng = makeRng(57);
  const f = fbmField(512, 5, 7, 49);
  const g = fbmField(512, 9, 5, 50);
  const img = x.createImageData(512, 1024);
  for (let y = 0; y < 1024; y++) for (let px = 0; px < 512; px++) {
    const v = f[(y % 512) * 512 + px];
    const w = g[(y % 512) * 512 + px];
    const u = px / 512;
    const track = Math.exp(-(((u - 0.29) / 0.1) ** 2)) + Math.exp(-(((u - 0.71) / 0.1) ** 2));
    const green = Math.max(0, Math.min(1, (w - 0.5) * 5 + (0.09 - Math.min(u, 1 - u)) * 11 + (Math.abs(u - 0.5) < 0.09 ? 0.32 : 0) - track * 1.4));
    const n = 0.72 + v * 0.36 + track * 0.13 + (rng.next() - 0.5) * 0.09;
    const i = (y * 512 + px) * 4;
    img.data[i] = 184 * n * (1 - green) + 96 * n * green;
    img.data[i + 1] = 163 * n * (1 - green) + 108 * n * green;
    img.data[i + 2] = 131 * n * (1 - green) + 52 * n * green;
    img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  for (let i = 0; i < 160; i++) {
    x.strokeStyle = rng.pick(['rgba(214,192,130,.75)', 'rgba(120,98,62,.6)']);
    x.beginPath();
    const [px, py, a, l] = [rng.range(0, 512), rng.range(0, 1024), rng.range(0, 6.283), rng.range(6, 26)];
    x.moveTo(px, py);
    x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
    x.stroke();
  }
  return wrapTex(c);
}

function brick() {
  const [c, x] = canvas(512, 512);
  const rng = makeRng(31);
  const f = fbmField(512, 4, 7, 32);
  x.fillStyle = '#a89c8a';
  x.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 16; r++) {
    const tone = Array.from({ length: 4 }, () => [rng.range(0.72, 1.12), rng.range(-10, 12)]);
    for (let k = -1; k < 4; k++) {
      const [s, h] = tone[(k + 4) % 4];
      x.fillStyle = `rgb(${158 * s},${(80 + h) * s},${(60 + h * 0.6) * s})`;
      x.fillRect(k * 128 + (r % 2) * 64 + 3, r * 32 + 3, 122, 26);
    }
  }
  const img = x.getImageData(0, 0, 512, 512);
  for (let i = 0; i < f.length; i++) {
    const k = 0.72 + f[i] * 0.52 + (rng.next() - 0.5) * 0.12;
    for (let q = 0; q < 3; q++) img.data[i * 4 + q] *= k;
  }
  x.putImageData(img, 0, 0);
  return wrapTex(c);
}
/** Relief for the materials seen up close. Heights from 0 to 1. */
const relief = (size: number, strength: number, h: (x: number, y: number) => number) => {
  const f = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) f[y * size + x] = h(x, y);
  return normalFromField(size, f, strength);
};

/** Corrugated iron sheet, 1 repeat = 1.6 m. */
function tin() {
  const [c, x] = canvas(256, 256);
  const rng = makeRng(17);
  const f = fbmField(256, 4, 6, 77);
  paintField(x, 256, f, (v, px, py) => {
    const w = Math.sin((px / 256) * Math.PI * 2 * 12) * 0.5 + 0.5;
    const n = 0.55 + 0.45 * w + (rng.next() - 0.5) * 0.05;
    const rust = Math.min(1, Math.max(0, (v - 0.5) * 2.6)) * 0.4;
    const seam = py % 128 < 3 ? 0.75 : 1;
    return [(232 * (1 - rust) + 158 * rust) * n * seam, (236 * (1 - rust) + 96 * rust) * n * seam, (238 * (1 - rust) + 62 * rust) * n * seam];
  });
  return wrapTex(c);
}

/** A spray of leaves on twigs, built up from shaded leaves behind to sunlit ones in front, with an open, uneven edge. */
function leafCluster(seed: number, hue: number, sat: number, long: number, N = 430) {
  const [c, x] = canvas(512, 512);
  const rng = makeRng(seed);
  const sprays = Array.from({ length: 11 }, (_, i) => {
    const a = i * 2.4 + rng.range(-0.3, 0.3);
    const r = i ? rng.range(70, 158) : 0;
    return [256 + Math.cos(a) * r, 256 + Math.sin(a) * r, rng.range(52, 92)];
  });
  x.strokeStyle = '#4a3d28';
  for (const [sx, sy] of sprays) {
    x.lineWidth = rng.range(2.5, 5);
    x.beginPath();
    x.moveTo(256, 256);
    x.quadraticCurveTo((256 + sx) / 2 + rng.range(-20, 20), (256 + sy) / 2 + rng.range(-20, 20), sx, sy);
    x.stroke();
  }
  for (let i = 0; i < N; i++) {
    const t = i / N;
    const [sx, sy, sr] = sprays[i % sprays.length];
    const a = rng.range(0, 6.283);
    const r = Math.sqrt(rng.next()) * sr;
    x.save();
    x.translate(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
    x.rotate(a + rng.range(-0.8, 0.8));
    const l = rng.range(12, 22) * long;
    const w = l * rng.range(0.3, 0.42) / long;
    const li = 16 + t * 21 + rng.range(-4, 5);
    const h = hue + rng.range(-9, 7) - t * 5;
    x.fillStyle = `hsl(${h},${sat + rng.range(-8, 6)}%,${li}%)`;
    x.beginPath();
    x.moveTo(-l, 0);
    x.quadraticCurveTo(-l * 0.1, -w * 1.7, l, 0);
    x.quadraticCurveTo(-l * 0.1, w * 1.7, -l, 0);
    x.fill();
    // The upper half of a leaf catches the light.
    x.fillStyle = `hsla(${h - 4},${sat - 6}%,${li + 9}%,.75)`;
    x.beginPath();
    x.moveTo(-l, 0);
    x.quadraticCurveTo(-l * 0.1, -w * 1.6, l, 0);
    x.fill();
    x.restore();
  }
  return bleed(c, x);
}

/** One round fan leaf of the palmyra, ribs running out from the stalk to ragged tips. */
function fan() {
  const [c, x] = canvas(256, 256);
  const rng = makeRng(71);
  for (let i = 0; i < 46; i++) {
    const a = -Math.PI / 2 + ((i / 45) * 2 - 1) * 2.5;
    const l = rng.range(104, 124);
    const li = rng.range(27, 41);
    x.fillStyle = `hsl(${rng.range(78, 96)},32%,${li}%)`;
    x.beginPath();
    x.moveTo(128, 134);
    x.lineTo(128 + Math.cos(a - 0.062) * l * 0.68, 134 + Math.sin(a - 0.062) * l * 0.68);
    x.lineTo(128 + Math.cos(a) * l, 134 + Math.sin(a) * l);
    x.lineTo(128 + Math.cos(a + 0.062) * l * 0.68, 134 + Math.sin(a + 0.062) * l * 0.68);
    x.fill();
    x.strokeStyle = 'rgba(170,176,110,.5)';
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(128, 134);
    x.lineTo(128 + Math.cos(a) * l * 0.9, 134 + Math.sin(a) * l * 0.9);
    x.stroke();
  }
  return bleed(c, x);
}

/** Fill transparent texels with nearby colour so mipmaps do not get dark fringes. */
function bleed(c: HTMLCanvasElement, x: CanvasRenderingContext2D) {
  const img = x.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] > 200) {
      r += d[i];
      g += d[i + 1];
      b += d[i + 2];
      n++;
    }
  }
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) {
      d[i] = r / n;
      d[i + 1] = g / n;
      d[i + 2] = b / n;
      d[i + 3] = Math.min(d[i + 3], 2);
    }
  }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), c.width, c.height, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.flipY = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Atlas: left half palm frond, right half banana leaf. v = 0 at the stem. */
function fronds() {
  const [c, x] = canvas(256, 512);
  const rng = makeRng(3);
  x.lineCap = 'round';
  for (let i = 0; i < 92; i++) {
    const t = i / 92;
    const y = 508 - t * 496;
    const l = 60 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86)) ** 0.6;
    for (const s of [-1, 1]) {
      x.strokeStyle = rng.pick(['#56722f', '#465f28', '#6b8440', '#384f20', '#7d8a48']);
      x.lineWidth = rng.range(3.4, 5);
      x.beginPath();
      x.moveTo(64, y);
      x.quadraticCurveTo(64 + s * l * 0.6, y - 12, 64 + s * l, y - 30 + rng.range(-5, 5) + 34 * t);
      x.stroke();
    }
  }
  x.strokeStyle = '#8f9a4c';
  x.lineWidth = 5;
  x.beginPath();
  x.moveTo(64, 511);
  x.lineTo(64, 12);
  x.stroke();
  const g = x.createLinearGradient(132, 0, 252, 0);
  g.addColorStop(0, '#5a8233');
  g.addColorStop(0.48, '#7a9c48');
  g.addColorStop(0.52, '#64893a');
  g.addColorStop(1, '#4a7029');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(192, 510);
  x.bezierCurveTo(118, 420, 122, 90, 192, 6);
  x.bezierCurveTo(262, 90, 266, 420, 192, 510);
  x.fill();
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9; i++) {
    const s = rng.chance(0.5) ? 1 : -1;
    const y = rng.range(60, 440);
    x.beginPath();
    x.moveTo(192 + s * 64, y);
    x.lineTo(192 + s * 12, y + 16);
    x.lineTo(192 + s * 64, y + 9);
    x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  x.strokeStyle = '#c3d28a';
  x.lineWidth = 4;
  x.beginPath();
  x.moveTo(192, 510);
  x.lineTo(192, 10);
  x.stroke();
  return bleed(c, x);
}

function grassTuft() {
  const [c, x] = canvas(128, 128);
  const rng = makeRng(14);
  for (let i = 0; i < 34; i++) {
    const b = rng.range(24, 104);
    const tip = b + rng.range(-34, 34);
    const h = rng.range(58, 122);
    const v = rng.range(150, 250);
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.beginPath();
    x.moveTo(b - 3.4, 128);
    x.quadraticCurveTo(b, 128 - h * 0.6, tip, 128 - h);
    x.quadraticCurveTo(b + 4, 128 - h * 0.5, b + 3.4, 128);
    x.fill();
  }
  return bleed(c, x);
}

function glow() {
  const [c, x] = canvas(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return wrapTex(c, { repeat: false });
}

/** Interlocking concrete pavers, 1 repeat = 1.75 m. */
function paving() {
  const [c, x] = canvas(256, 256);
  const rng = makeRng(77);
  x.fillStyle = '#6f6a60';
  x.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 8; j++) {
    for (let i = -1; i < 4; i++) {
      const v = rng.range(-14, 14);
      const red = (i + j) % 3 === 0;
      x.fillStyle = red ? `rgb(${158 + v},${96 + v},${78 + v})` : `rgb(${164 + v},${158 + v},${144 + v})`;
      x.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 28);
    }
  }
  x.fillStyle = 'rgba(70,55,40,.16)';
  for (let i = 0; i < 30; i++) {
    x.beginPath();
    x.ellipse(rng.range(0, 256), rng.range(0, 256), rng.range(4, 26), rng.range(3, 16), 0, 0, 7);
    x.fill();
  }
  return wrapTex(c);
}

export type Textures = ReturnType<typeof createTextures>;
export function createTextures() {
  const g = wrapTex(greyDetail(2, 30, 235, 60), { srgb: false });
  const waterF = fbmField(256, 8, 4, 55);
  return {
    ground: g,
    highway: road('highway', 1),
    town: road('town', 2),
    rural: road('rural', 3),
    asphalt: asphaltPlain(),
    dirt: dirtStrip(),
    track: track(),
    paving: paving(),
    plaster: plaster(),
    brick: brick(),
    tin: tin(),
    leaves: leafCluster(6, 86, 42, 0.95),
    leavesDark: leafCluster(16, 98, 36, 1.35),
    fan: fan(),
    turf: turf(),
    soil: soil(),
    brickLane: brickLane(),
    earthLane: earthLane(),
    /** Relief, only used at medium quality and above. */
    brickN: relief(256, 2.2, (px, py) => { const r = Math.floor(py / 16); const u = (((px + (r % 2) * 32) % 64) + 64) % 64; return u < 2 || u > 62 || py % 16 < 2 ? 0 : 0.7; }),
    tinN: relief(256, 5, (px) => Math.sin((px / 256) * Math.PI * 2 * 12) * 0.5 + 0.5),
    pavingN: relief(256, 1.8, (px, py) => { const r = Math.floor(py / 32); const u = (((px + (r % 2) * 32) % 64) + 64) % 64; return u < 2 || u > 62 || py % 32 < 2 ? 0 : 0.7; }),
    /** Relief of stones in tar, two metres and a bit across. */
    grain: normalFromField(512, fbmField(512, 64, 3, 91), 2.6),
    plasterN: normalFromField(256, fbmField(256, 8, 6, 23), 1.7),
    fronds: fronds(),
    tuft: grassTuft(),
    water: normalFromField(256, waterF, 9),
    glow: glow(),
  };
}
