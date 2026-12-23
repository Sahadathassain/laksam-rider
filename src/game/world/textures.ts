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
  const [c, x] = canvas(W, H);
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
  const img = x.getImageData(0, 0, W, H);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rng.next() - 0.5) * 34;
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

/** Plaster with monsoon streaks: vital for the Bangladeshi concrete look. */
function plaster() {
  const c = greyDetail(21, 212, 252, 8);
  const x = c.getContext('2d')!;
  const rng = makeRng(4);
  for (let i = 0; i < 60; i++) {
    const px = rng.range(0, 512);
    const h = rng.range(40, 260);
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(70,72,62,${rng.range(0.08, 0.26)})`);
    g.addColorStop(1, 'rgba(70,72,62,0)');
    x.fillStyle = g;
    x.fillRect(px, 0, rng.range(3, 20), h);
  }
  return wrapTex(c);
}

function brick() {
  const [c, x] = canvas(256, 256);
  const rng = makeRng(31);
  x.fillStyle = '#b9aa98';
  x.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 16; r++) {
    for (let k = -1; k < 5; k++) {
      const s = rng.range(0.8, 1.12);
      x.fillStyle = `rgb(${165 * s},${78 * s},${56 * s})`;
      x.fillRect(k * 64 + (r % 2) * 32 + 2, r * 16 + 2, 60, 12);
    }
  }
  return wrapTex(c);
}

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

function leafCluster(seed: number, hueSet: string[]) {
  const [c, x] = canvas(256, 256);
  const rng = makeRng(seed);
  for (let i = 0; i < 230; i++) {
    const a = rng.range(0, 6.283);
    const r = Math.sqrt(rng.next()) * 104;
    const px = 128 + Math.cos(a) * r;
    const py = 128 + Math.sin(a) * r;
    x.save();
    x.translate(px, py);
    x.rotate(rng.range(0, 6.28));
    x.fillStyle = rng.pick(hueSet);
    x.globalAlpha = 1;
    const l = rng.range(11, 21);
    x.beginPath();
    x.moveTo(-l, 0);
    x.quadraticCurveTo(0, -l * 0.55, l, 0);
    x.quadraticCurveTo(0, l * 0.55, -l, 0);
    x.fill();
    x.restore();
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
      x.strokeStyle = rng.pick(['#5d8a2f', '#4b7a28', '#6f9a3a', '#3f6a22']);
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
  g.addColorStop(0, '#5f9a2e');
  g.addColorStop(0.48, '#7fb544');
  g.addColorStop(0.52, '#6aa336');
  g.addColorStop(1, '#4f8a28');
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
    leaves: leafCluster(6, ['#4c7a26', '#3d6a20', '#5f8c30', '#2f5519', '#6f9a3a', '#3a6420']),
    leavesDark: leafCluster(16, ['#2f5a1f', '#264c1a', '#3e6b26', '#1f3f15', '#4a7a2c']),
    fronds: fronds(),
    tuft: grassTuft(),
    water: normalFromField(256, waterF, 9),
    glow: glow(),
  };
}
