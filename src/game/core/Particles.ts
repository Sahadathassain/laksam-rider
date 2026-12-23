import * as THREE from 'three';
import { makeRng } from './math.ts';

const MAX = 260;
/** colour, start size, end size (m), life (s), opacity, rise (m/s) */
const KIND = {
  dust: [0xb59b72, 0.35, 2.1, 1.1, 0.34, 0.5],
  smoke: [0xd9d9d6, 0.3, 2.0, 0.9, 0.4, 0.7],
  exhaust: [0x4a4a48, 0.18, 1.1, 0.8, 0.28, 0.8],
  spray: [0xcfdbe2, 0.25, 1.3, 0.5, 0.3, 1.1],
} as const;
export type Puff = keyof typeof KIND;

/** One fixed pool of soft puffs in one draw call. The oldest puff is reused when the pool is full. */
export class Particles {
  points: THREE.Points;
  private i = 0;
  private life = new Float32Array(MAX);
  private span = new Float32Array(MAX).fill(1);
  private vel = new Float32Array(MAX * 3);
  private grow = new Float32Array(MAX * 2);
  private alpha = new Float32Array(MAX);
  private pos = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3);
  private col = new THREE.BufferAttribute(new Float32Array(MAX * 4), 4);
  private size = new THREE.BufferAttribute(new Float32Array(MAX), 1);
  private mat: THREE.ShaderMaterial;
  private rng = makeRng(31);
  private c = new THREE.Color();
  private live = 0;

  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.pos);
    g.setAttribute('aCol', this.col);
    g.setAttribute('aSize', this.size);
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uScale: { value: 500 }, uLight: { value: 1 } },
      vertexShader: /* glsl */ `attribute vec4 aCol; attribute float aSize; uniform float uScale; varying vec4 vC;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize <= 0.0 ? 0.0 : min(220.0, aSize * uScale / max(0.4, -mv.z)); vC = aCol; vC.a *= smoothstep(0.5, 2.0, -mv.z); }`,
      fragmentShader: /* glsl */ `varying vec4 vC; uniform float uLight;
        void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.1, 1.0, d)) * vC.a; if (a < 0.01) discard;
          gl_FragColor = vec4(vC.rgb * uLight, a); #include <colorspace_fragment>
        }`.replace('#include', '\n#include'),
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.points.name = 'puffs';
    scene.add(this.points);
  }

  emit(kind: Puff, x: number, y: number, z: number, vx = 0, vz = 0, k = 1) {
    const [color, s0, s1, life, a, rise] = KIND[kind];
    const { rng } = this;
    const i = (this.i = (this.i + 1) % MAX);
    this.pos.setXYZ(i, x + rng.range(-0.12, 0.12), y, z + rng.range(-0.12, 0.12));
    this.vel.set([vx + rng.range(-0.5, 0.5), rise * rng.range(0.5, 1.3), vz + rng.range(-0.5, 0.5)], i * 3);
    this.grow.set([s0 * k, s1 * k], i * 2);
    this.life[i] = this.span[i] = life * rng.range(0.7, 1.2);
    this.alpha[i] = a;
    this.c.set(color);
    this.col.setXYZW(i, this.c.r, this.c.g, this.c.b, a);
    this.live = 1;
  }

  update(dt: number, height: number, fov: number, night: number) {
    if (!this.live) {
      this.points.visible = false;
      return;
    }
    this.points.visible = true;
    this.mat.uniforms.uScale.value = height / (2 * Math.tan((fov * Math.PI) / 360));
    this.mat.uniforms.uLight.value = 1 - night * 0.72;
    this.live = 0;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) {
        this.size.setX(i, 0);
        continue;
      }
      this.live++;
      this.life[i] -= dt;
      const k = 1 - Math.max(0, this.life[i]) / this.span[i];
      const drag = Math.exp(-2.2 * dt);
      for (let j = 0; j < 3; j++) {
        this.vel[i * 3 + j] *= drag;
        this.pos.array[i * 3 + j] += this.vel[i * 3 + j] * dt;
      }
      this.size.setX(i, this.grow[i * 2] + (this.grow[i * 2 + 1] - this.grow[i * 2]) * Math.sqrt(k));
      this.col.setW(i, this.alpha[i] * (1 - k) * Math.min(1, k * 8));
    }
    this.pos.needsUpdate = this.col.needsUpdate = this.size.needsUpdate = true;
  }
}
