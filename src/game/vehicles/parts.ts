import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** How a part moves. Pivot is in model space; wheels roll, limbs swing. */
export interface Anim { y: number; z: number; rate?: number; swing?: number }
/**
 * tint: takes the per-vehicle colour. matte: cloth, not paintwork. glass: strong sky reflection.
 * glow: 1 headlight, 2 tail and brake, 3 left indicator, 4 right indicator.
 * steer: turns with the front wheel about the vertical line through (steer.x, steer.z).
 */
export interface Opt { tint?: boolean; matte?: boolean; glass?: boolean; anim?: Anim; glow?: number; steer?: { x: number; z: number } }

/** Side profile in [z, y] extruded across the width (x), with rounded edges. */
export function profile(pts: number[][], width: number, bevel = 0.04, smooth = false, seg = 1): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const P = pts.map(([z, y]) => new THREE.Vector2(z, y));
  if (smooth) {
    const c = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(p.x, p.y, 0)), true, 'centripetal');
    c.getPoints(P.length * 4).forEach((p, i) => (i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y)));
  } else P.forEach((p, i) => (i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, width - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, steps: 1, curveSegments: 4 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}

export const T = {
  box: (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z),
  /** Cylinder along x. */
  axle: (r: number, w: number, x: number, y: number, z: number, seg = 14) => new THREE.CylinderGeometry(r, r, w, seg).rotateZ(Math.PI / 2).translate(x, y, z),
  cyl: (r0: number, r1: number, h: number, x = 0, y = 0, z = 0, seg = 8) => new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y + h / 2, z),
  ball: (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 10) => new THREE.SphereGeometry(r, seg, Math.max(5, seg - 3)).scale(sx, sy, sz).translate(x, y, z),
  bar(a: number[], b: number[], r: number, r2 = r, seg = 6) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const d = B.clone().sub(A);
    const g = new THREE.CylinderGeometry(r2, r, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  },
  tube: (pts: number[][], r: number, seg = 14, rad = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, rad),
  /** Partial ring in the y-z plane; angles measured from +z towards +y. */
  arc(r: number, t: number, y: number, z: number, a0: number, a1: number, w = 1, seg = 14) {
    const g = new THREE.TorusGeometry(r, t, 6, seg, a1 - a0).rotateZ(a0);
    g.scale(1, 1, w).rotateY(-Math.PI / 2);
    return g.translate(0, y, z);
  },
};

export class PartKit {
  private list: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: number, o: Opt = {}) {
    const n = g.index ? g.toNonIndexed() : g;
    const c = new THREE.Color(color);
    const k = n.getAttribute('position').count;
    const col = new Float32Array(k * 3);
    const fx = new Float32Array(k * 4);
    const an = new Float32Array(k * 4);
    for (let i = 0; i < k; i++) {
      c.toArray(col, i * 3);
      fx.set([o.tint ? (o.matte ? 2 : 1) : 0, o.glass ? -1 : (o.glow ?? 0), o.steer ? 1 : 0, o.steer?.x ?? 0], i * 4);
      an.set([o.anim?.y ?? 0, o.anim?.z ?? o.steer?.z ?? 0, o.anim?.rate ?? 0, o.anim?.swing ?? 0], i * 4);
    }
    n.deleteAttribute('uv');
    n.setAttribute('color', new THREE.BufferAttribute(col, 3));
    n.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));
    n.setAttribute('aAnim', new THREE.BufferAttribute(an, 4));
    this.list.push(n);
    return this;
  }
  wheel(x: number, y: number, z: number, r: number, w: number, thin = false, steers = false, hub = 0xa9adb0) {
    const anim = { y, z, rate: 1 / r };
    const steer = steers ? { x, z } : undefined;
    if (thin) {
      this.add(new THREE.TorusGeometry(r - w / 2, w / 2, 5, 18).rotateY(Math.PI / 2).translate(x, y, z), 0x1d1d1d, { anim, steer });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI;
        this.add(T.bar([x, y - Math.sin(a) * (r - w), z - Math.cos(a) * (r - w)], [x, y + Math.sin(a) * (r - w), z + Math.cos(a) * (r - w)], 0.008, 0.008, 3), 0xb5b9bb, { anim, steer });
      }
    } else {
      this.add(T.axle(r, w, x, y, z), 0x1b1b1c, { anim, steer });
      const s = Math.sign(x) || 1;
      this.add(T.axle(r * 0.58, 0.02, x + (s * w) / 2, y, z, 8), hub, { anim, steer });
      this.add(T.box(0.03, r * 1.0, r * 0.22, x + (s * w) / 2, y, z), 0x55595c, { anim, steer });
    }
    return this;
  }
  /** The merged model. `userData.lite` holds a version without the small parts, for vehicles far away. */
  build() {
    const g = mergeGeometries(this.list);
    // What counts as small depends on the model: a mirror on a bus, a beak on a duck.
    g.computeBoundingSphere();
    const cut = Math.min(0.24, g.boundingSphere!.radius * 0.17);
    g.userData.lite = mergeGeometries(this.list.filter((p) => {
      p.computeBoundingSphere();
      return p.boundingSphere!.radius > cut || Math.abs(p.getAttribute('aFx').getY(0)) > 0.5;
    }));
    return g;
  }
}

/** Values shared by every vehicle: night factor, clock for the indicators, and sky colours to reflect. */
export const nightUniform = { value: 0 };
export const blinkUniform = { value: 0 };
export const skyUniforms = { top: { value: new THREE.Color(0x2d74c4) }, hor: { value: new THREE.Color(0xc3dcec) } };

export function actorMaterial(swingRate = 3.4) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = nightUniform;
    sh.uniforms.uBlink = blinkUniform;
    sh.uniforms.uTop = skyUniforms.top;
    sh.uniforms.uHor = skyUniforms.hor;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aFx; attribute vec4 aAnim; attribute vec4 aState; attribute vec3 aBody; attribute vec3 aCol;
        varying vec3 vGlow; varying float vGloss; varying vec3 vWN; varying vec3 vWP; uniform float uNight, uBlink;
        float actorAngle(){ return aAnim.z * aState.x + aAnim.w * sin(aState.x * ${swingRate.toFixed(2)}); }
        vec3 rotX(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
        vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); }
        vec3 rotZ(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        vColor.rgb = color.rgb * mix(vec3(1.0), aCol, min(aFx.x, 1.0));
        float g = 0.0;
        if (aFx.y > 2.5) g = (aFx.y < 3.5 ? step(0.5, -aState.w) + step(1.5, aState.w) : step(0.5, aState.w)) * step(0.5, fract(uBlink * 1.45)) * 2.6;
        else if (aFx.y > 1.5) g = 0.35 * uNight + aState.y * 1.6;
        else if (aFx.y > 0.5) g = uNight * 2.4;
        vGlow = color.rgb * g;
        vGloss = aFx.y < -0.5 ? 1.0 : (aFx.x > 0.5 && aFx.x < 1.5 ? 0.42 : 0.0);`)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = rotX(normal, actorAngle());
        if (aFx.z > 0.5) objectNormal = rotY(objectNormal, aState.z);
        vWN = mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal;`)
      .replace('#include <begin_vertex>', `vec3 pv = vec3(0.0, aAnim.x, aAnim.y);
        vec3 transformed = rotX(position - pv, actorAngle()) + pv;
        if (aFx.z > 0.5) { vec3 sv = vec3(aFx.w, 0.0, aAnim.y); transformed = rotY(transformed - sv, aState.z) + sv; }
        // Everything but the wheels rides on the springs.
        if (aAnim.z == 0.0) { vec3 bv = vec3(0.0, 0.35, 0.0); transformed = rotZ(rotX(transformed - bv, aBody.x), aBody.y) + bv; transformed.y += aBody.z; }
        vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlow; varying float vGloss; varying vec3 vWN; varying vec3 vWP; uniform vec3 uTop, uHor;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vGlow;
        if (vGloss > 0.01) {
          // A cheap stand-in for a reflection probe: the sky as seen in the paint and glass.
          vec3 vv = normalize(vWP - cameraPosition), nn = normalize(vWN), rr = reflect(vv, nn);
          float fr = 0.06 + 0.94 * pow(1.0 - clamp(-dot(vv, nn), 0.0, 1.0), 4.0);
          vec3 sky = rr.y > 0.0 ? mix(uHor, uTop, smoothstep(0.0, 0.75, rr.y)) : uHor * vec3(0.32, 0.31, 0.27);
          totalEmissiveRadiance += sky * fr * vGloss * 0.75;
        }`);
  };
  return m;
}

/** All copies of one model in a single draw call. */
export class ActorBatch {
  mesh: THREE.InstancedMesh;
  state: THREE.InstancedBufferAttribute;
  tint: THREE.InstancedBufferAttribute;
  body: THREE.InstancedBufferAttribute;
  n = 0;
  constructor(geo: THREE.BufferGeometry, max: number, mat: THREE.Material, shadow = true) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.body = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    geo.setAttribute('aState', this.state);
    geo.setAttribute('aCol', this.tint);
    geo.setAttribute('aBody', this.body);
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }
  begin() {
    this.n = 0;
  }
  /** steer in radians (+ left); signal -1 left, 1 right, 2 hazard; pitch, lean and heave move the sprung body. */
  push(m: THREE.Matrix4, color: THREE.Color, roll: number, brake: number, steer = 0, signal = 0, pitch = 0, lean = 0, heave = 0) {
    if (this.n >= this.mesh.instanceMatrix.count) return;
    m.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    this.state.setXYZW(this.n, roll, brake, steer, signal);
    this.body.setXYZ(this.n, pitch, lean, heave);
    color.toArray(this.tint.array, this.n * 3);
    this.n++;
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = this.state.needsUpdate = this.tint.needsUpdate = this.body.needsUpdate = true;
  }
}
