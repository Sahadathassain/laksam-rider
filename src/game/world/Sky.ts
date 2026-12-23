import * as THREE from 'three';
import { skyUniforms } from '../vehicles/parts.ts';
import { damp } from '../core/math.ts';
import { timeUniform, windUniform } from './Vegetation.ts';

export type TimeOfDay = 'day' | 'sunset' | 'evening';
interface Preset {
  el: number; az: number; top: number; hor: number; sun: number; sunI: number; hemiSky: number; hemiGround: number; hemiI: number;
  fog: number; cloud: number; cloudDark: number; cover: number; night: number; exposure: number;
}
export const PRESETS: Record<TimeOfDay, Preset> = {
  day: { el: 47, az: 215, top: 0x2d74c4, hor: 0xc3dcec, sun: 0xfff0d4, sunI: 3.3, hemiSky: 0xbddcff, hemiGround: 0x8a7f4c, hemiI: 1.55, fog: 0xc6dae2, cloud: 0xffffff, cloudDark: 0xa9bccb, cover: 0.46, night: 0, exposure: 1 },
  sunset: { el: 11, az: 262, top: 0x4a6fa8, hor: 0xffc27a, sun: 0xffb163, sunI: 3.0, hemiSky: 0xc6b8d8, hemiGround: 0x7a6040, hemiI: 1.2, fog: 0xe8bf95, cloud: 0xffd9b0, cloudDark: 0xa87f8c, cover: 0.52, night: 0.45, exposure: 1.05 },
  evening: { el: 22, az: 120, top: 0x0f1c3d, hor: 0x56608a, sun: 0x9db6ff, sunI: 0.55, hemiSky: 0x6f86c4, hemiGround: 0x3a3a48, hemiI: 1.35, fog: 0x3c4668, cloud: 0x59658c, cloudDark: 0x27304d, cover: 0.44, night: 1, exposure: 1.12 },
};

const DAWN: Preset = { ...PRESETS.sunset, az: 98 };
/** One full day in seconds, and what the sky does during it: [share of the day, look at its end]. */
export const DAY = 720;
const HOURS: [number, Preset][] = [[0.36, PRESETS.day], [0.1, PRESETS.sunset], [0.07, PRESETS.sunset], [0.08, PRESETS.evening], [0.23, PRESETS.evening], [0.06, DAWN], [0.1, PRESETS.day]];
const START: Record<TimeOfDay, number> = { day: 0, sunset: 0.46, evening: 0.61 };
const ca = new THREE.Color();
const cb = new THREE.Color();
const COLOURS = ['top', 'hor', 'hemiSky', 'hemiGround', 'fog', 'cloud', 'cloudDark'] as const;
const NUMBERS = ['hemiI', 'cover', 'night', 'exposure'] as const;
/** The look between two presets. Sun and moon never swap places in the sky: one sets before the other rises. */
export function mixSky(a: Preset, b: Preset, k: number): Preset {
  if (a === b || k <= 0) return a;
  const out = { ...b };
  for (const c of COLOURS) out[c] = ca.set(a[c]).lerp(cb.set(b[c]), k).getHex();
  for (const n of NUMBERS) out[n] = a[n] + (b[n] - a[n]) * k;
  if (a.night > 0.9 === b.night > 0.9) {
    for (const n of ['el', 'az', 'sunI'] as const) out[n] = a[n] + (b[n] - a[n]) * k;
    out.sun = ca.set(a.sun).lerp(cb.set(b.sun), k).getHex();
    return out;
  }
  const p = k < 0.5 ? a : b;
  const h = Math.abs(k - 0.5) * 2;
  out.el = 3 + (p.el - 3) * h;
  out.az = p.az;
  out.sun = p.sun;
  out.sunI = p.sunI * h;
  return out;
}

/** Sky dome, sun, ambient light, fog and rain, driven by one preset. */
export class Sky {
  scene: THREE.Scene;
  sun = new THREE.DirectionalLight(0xffffff, 3);
  hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
  dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  dir = new THREE.Vector3();
  night = 0;
  rain = 0;
  rainTarget = 0;
  time: TimeOfDay = 'day';
  /** Where in the day we are, 0 to 1, and whether time passes. */
  clock = 0;
  cycle = false;
  private look: Preset = PRESETS.day;
  private since = 0;
  private baked = { night: -1, el: -1 };
  fogFar = 760;
  rainMesh: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private envScene = new THREE.Scene();
  onChange: () => void = () => {};

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uDark: { value: new THREE.Color() },
        uSun: { value: this.dir }, uCover: { value: 0.5 }, uNight: { value: 0 }, uRain: { value: 0 }, uTime: timeUniform,
      },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */ `
        varying vec3 vD; uniform vec3 uTop, uHor, uSunCol, uCloud, uDark, uSun; uniform float uCover, uNight, uRain, uTime;
        float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
        void main(){
          vec3 d = normalize(vD);
          float y = max(d.y, 0.0);
          vec3 c = mix(uHor, uTop, 1.0 - exp(-y * 3.6));
          float sd = max(dot(d, uSun), 0.0);
          c += uSunCol * (pow(max(sd, 1e-4), 900.0) * 9.0 * (1.0 - uNight * 0.75) + pow(max(sd, 1e-4), 14.0) * 0.22 * (1.0 - uNight * 0.6)) * (1.0 - uRain);
          if (d.y > 0.015) {
            vec2 p = d.xz / (d.y + 0.12) * 1.25 + vec2(uTime * 0.006, uTime * 0.0025);
            float f = fbm(p);
            float cov = mix(uCover, 0.24, uRain);
            float m = smoothstep(cov, cov + 0.24, f);
            if (m > 0.004) {
              float shade = fbm(p + uSun.xz * 0.16 + 0.05);
              vec3 cc = mix(uCloud, uDark, smoothstep(0.35, 0.75, shade) * 0.8);
              cc += uSunCol * pow(max(sd, 1e-4), 6.0) * 0.3 * (1.0 - uRain) * (1.0 - uNight);
              c = mix(c, cc, m * smoothstep(0.015, 0.16, d.y) * 0.94);
            }
            float st = step(0.9975, h(floor(d.xz / (d.y + 0.4) * 190.0)));
            c += st * (1.0 - m) * smoothstep(0.7, 1.0, uNight) * 0.8;
          }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = 10; // last of the solid things, so hidden sky costs nothing
    scene.add(this.dome, this.sun, this.sun.target, this.hemi);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    scene.fog = new THREE.Fog(0xffffff, 100, this.fogFar);
    this.rainMesh = this.makeRain();
    scene.add(this.rainMesh);
  }

  private makeRain() {
    const N = 2600;
    const pos = new Float32Array(N * 6);
    const end = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const x = Math.random() * 40;
      const y = Math.random() * 22;
      const z = Math.random() * 40;
      pos.set([x, y, z, x, y, z], i * 6);
      end[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: timeUniform, uCam: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uA: { value: 0 } },
      vertexShader: `attribute float aEnd; uniform float uTime; uniform vec3 uCam, uVel; varying float vA;
        void main(){ vec3 p = position; p.y -= uTime * 19.0; p.x += uTime * 1.6;
          vec3 b = vec3(20.0, 11.0, 20.0); p = uCam + mod(p - uCam + b, 2.0 * b) - b;
          p += aEnd * (vec3(-0.08, 1.0, 0.0) * 0.62 + uVel * 0.022);
          vA = 1.0 - aEnd * 0.8; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: 'uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(0.78, 0.85, 0.92, 0.34 * uA * vA); }',
    });
    const r = new THREE.LineSegments(g, m);
    r.frustumCulled = false;
    r.visible = false;
    return r;
  }

  set(time: TimeOfDay, rain: boolean, instant = false, cycle = this.cycle) {
    if (instant || time !== this.time || !cycle) this.clock = START[time];
    this.time = time;
    this.cycle = cycle;
    this.look = this.at();
    this.rainTarget = rain ? 1 : 0;
    if (instant) this.rain = this.rainTarget;
    this.apply();
    this.bakeEnv();
    this.onChange();
  }

  /** The look for the current moment. */
  private at(): Preset {
    if (!this.cycle) return PRESETS[this.time];
    let u = this.clock % 1;
    let from: Preset = PRESETS.day;
    for (const [len, to] of HOURS) {
      if (u < len) return mixSky(from, to, u / len);
      u -= len;
      from = to;
    }
    return PRESETS.day;
  }

  private apply() {
    const p = this.look;
    const r = this.rain;
    const u = this.dome.material.uniforms;
    const el = (p.el * Math.PI) / 180;
    const az = (p.az * Math.PI) / 180;
    this.dir.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az));
    const grey = new THREE.Color(p.fog).lerp(new THREE.Color(p.night > 0.8 ? 0x20283a : 0x8d9aa2), 0.85);
    u.uTop.value.set(p.top).lerp(grey, r * 0.85);
    u.uHor.value.set(p.hor).lerp(grey, r * 0.85);
    skyUniforms.top.value.copy(u.uTop.value as THREE.Color);
    skyUniforms.hor.value.copy(u.uHor.value as THREE.Color);
    u.uSunCol.value.set(p.sun);
    u.uCloud.value.set(p.cloud).lerp(grey, r * 0.75);
    u.uDark.value.set(p.cloudDark).lerp(grey, r * 0.4).multiplyScalar(1 - r * 0.3);
    u.uCover.value = p.cover;
    u.uNight.value = p.night;
    u.uRain.value = r;
    this.night = Math.max(p.night, r * 0.35);
    this.sun.color.set(p.sun);
    this.sun.intensity = p.sunI * (1 - r * 0.78);
    this.hemi.color.set(p.hemiSky).lerp(grey, r * 0.6);
    this.hemi.groundColor.set(p.hemiGround);
    this.hemi.intensity = p.hemiI * (1 + r * 0.25);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(p.fog).lerp(grey, r * 0.85);
    fog.near = 70 * (1 - r * 0.6);
    fog.far = this.fogFar * (1 - r * 0.38);
    windUniform.value = 1 + r * 1.6;
  }

  private bakeEnv() {
    this.envScene.add(this.dome);
    const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 2000);
    this.scene.add(this.dome);
    this.envRT?.dispose();
    this.envRT = rt;
    this.scene.environment = rt.texture;
    this.scene.environmentIntensity = 0.55 + 0.25 * Math.max(0, (this.look.night - 0.45) / 0.55);
    this.baked = { night: this.look.night, el: this.look.el };
  }

  update(dt: number, cam: THREE.Vector3, focus: THREE.Vector3, vel: THREE.Vector3) {
    timeUniform.value += dt;
    this.since += dt;
    if (this.cycle) {
      this.clock = (this.clock + dt / DAY) % 1;
      if (this.since > 0.2) {
        this.since = 0;
        const p = this.at();
        if (p !== this.look) {
          this.look = p;
          this.apply();
          this.onChange();
          // Reflections follow in a few steps; redrawing them is too dear for every change.
          if (Math.abs(p.night - this.baked.night) > 0.14 || Math.abs(p.el - this.baked.el) > 9) this.bakeEnv();
        }
      }
    }
    if (Math.abs(this.rain - this.rainTarget) > 0.002) {
      this.rain = damp(this.rain, this.rainTarget, 0.9, dt);
      this.apply();
      this.onChange();
    }
    this.dome.position.copy(cam);
    const u = this.rainMesh.material.uniforms;
    this.rainMesh.visible = this.rain > 0.03;
    u.uCam.value.copy(cam);
    u.uVel.value.copy(vel);
    u.uA.value = this.rain;
    // Snap the shadow frustum to whole texels to stop edges crawling.
    const s = this.sun.shadow;
    const texel = (s.camera.right - s.camera.left) / s.mapSize.x;
    const x = Math.round(focus.x / texel) * texel;
    const z = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(x, focus.y, z);
    this.sun.position.set(x, focus.y, z).addScaledVector(this.dir, 140);
  }

  shadows(on: boolean, size: number, half: number) {
    this.sun.castShadow = on;
    const s = this.sun.shadow;
    s.mapSize.set(size, size);
    const c = s.camera;
    c.left = c.bottom = -half;
    c.right = c.top = half;
    c.near = 10;
    c.far = 300;
    c.updateProjectionMatrix();
    s.map?.dispose();
    s.map = null;
  }
}
