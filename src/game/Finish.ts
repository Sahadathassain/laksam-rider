import * as THREE from 'three';

/**
 * The finishing pass of the high setting: soft shade where surfaces meet (ambient occlusion worked out from depth at half
 * size), a glow round bright lights after dark, then tone mapping, a gentle grade and dithering.
 * Lower settings draw straight to the screen.
 */
export class Finish {
  private scene: THREE.WebGLRenderTarget;
  private ao: THREE.WebGLRenderTarget;
  private glow: THREE.WebGLRenderTarget[];
  private quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)));
  private stage = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mAo: THREE.ShaderMaterial;
  private mGlow: THREE.ShaderMaterial;
  private mOut: THREE.ShaderMaterial;
  private mRays: THREE.ShaderMaterial;
  private rays: THREE.WebGLRenderTarget;
  private size = new THREE.Vector2();
  private v = new THREE.Vector3();

  constructor() {
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.ao = new THREE.WebGLRenderTarget(4, 4, { format: THREE.RGBAFormat, depthBuffer: false });
    this.glow = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.rays = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);
    const vertexShader = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const mk = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    const lin = 'float lin(float d){ return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }';
    this.mAo = mk(`
      varying vec2 vUv; uniform sampler2D tDepth; uniform vec2 uNF, uTan, uPx; ${lin}
      vec3 at(vec2 uv){ float z = lin(texture2D(tDepth, uv).x); return vec3((uv * 2.0 - 1.0) * uTan * z, -z); }
      void main(){
        float d0 = texture2D(tDepth, vUv).x;
        vec3 p = at(vUv);
        float z = -p.z;
        if (d0 >= 1.0 || z > 160.0) { gl_FragColor = vec4(1.0, min(z / 200.0, 1.0), 0.0, 1.0); return; }
        // Normal from the nearer neighbour on each axis, so edges stay clean.
        vec3 r = at(vUv + vec2(uPx.x, 0.0)) - p, l = p - at(vUv - vec2(uPx.x, 0.0));
        vec3 u = at(vUv + vec2(0.0, uPx.y)) - p, d = p - at(vUv - vec2(0.0, uPx.y));
        vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
        float R = clamp(0.35 + z * 0.02, 0.4, 1.7);
        vec2 rad = min(R / (z * uTan), vec2(0.16));
        float turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float o = 0.0;
        for (int i = 0; i < 9; i++) {
          float f = (float(i) + 0.6) / 9.0;
          float a = turn + float(i) * 2.39996;
          vec3 v = at(vUv + vec2(cos(a), sin(a)) * rad * f) - p;
          float len2 = dot(v, v);
          o += max(dot(v, n) - 0.012 * z * 0.12 - 0.02, 0.0) / (len2 + 0.05) * (1.0 - smoothstep(R * R * 0.6, R * R * 2.0, len2)) * R;
        }
        float ao = clamp(1.0 - o / 9.0 * 1.9, 0.0, 1.0);
        gl_FragColor = vec4(mix(ao, 1.0, smoothstep(90.0, 160.0, z)), min(z / 200.0, 1.0), 0.0, 1.0);
      }`, { tDepth: { value: this.scene.depthTexture }, uNF: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() } });
    // Light streaming past roofs and crowns: how much open sky lies between a pixel and the sun.
    this.mRays = mk(`
      varying vec2 vUv; uniform sampler2D tDepth; uniform vec2 uSun; uniform float uAsp;
      void main(){
        vec2 to = uSun - vUv; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); float s = 0.0;
        for (int i = 0; i < 20; i++) { float f = (float(i) + j) / 20.0; s += step(1.0, texture2D(tDepth, vUv + to * f * 0.9).x) * (0.4 + f); }
        float r = length(to * vec2(uAsp, 1.0));
        gl_FragColor = vec4(s / 18.0 * exp(-r * 2.3), 0.0, 0.0, 1.0);
      }`, { tDepth: { value: this.scene.depthTexture }, uSun: { value: new THREE.Vector2() }, uAsp: { value: 1 } });
    this.mGlow = mk(`
      varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uStep; uniform float uCut;
      void main(){
        vec3 s = vec3(0.0); float w = 0.0;
        for (int i = -5; i <= 5; i++) { float k = exp(-float(i * i) / 11.0); vec3 c = min(texture2D(tMap, vUv + uStep * float(i)).rgb, vec3(6.0)); float b = max(c.r, max(c.g, c.b)); s += c * (uCut > 0.0 ? smoothstep(uCut, uCut + 1.4, b) : 1.0) * k; w += k; }
        gl_FragColor = vec4(s / w, 1.0);
      }`, { tMap: { value: null }, uStep: { value: new THREE.Vector2() }, uCut: { value: 0 } });
    this.mOut = mk(`
      varying vec2 vUv; uniform sampler2D tMap, tAo, tGlow, tDepth, tRays; uniform vec3 uRay; uniform vec2 uPx; uniform vec2 uAoPx, uNF; uniform float uGlow; ${lin}
      void main(){
        vec3 c = texture2D(tMap, vUv).rgb;
        // A little sharpening, held back at strong edges so that nothing gets a halo.
        vec3 e0 = texture2D(tMap, vUv + vec2(uPx.x, 0.0)).rgb, e1 = texture2D(tMap, vUv - vec2(uPx.x, 0.0)).rgb, e2 = texture2D(tMap, vUv + vec2(0.0, uPx.y)).rgb, e3 = texture2D(tMap, vUv - vec2(0.0, uPx.y)).rgb;
        vec3 lo = min(c, min(min(e0, e1), min(e2, e3))), hi = max(c, max(max(e0, e1), max(e2, e3)));
        c = clamp(c + (c - (e0 + e1 + e2 + e3) * 0.25) * 0.55, lo, hi);
        float z = min(lin(texture2D(tDepth, vUv).x) / 200.0, 1.0);
        float s = 0.0, w = 1e-4;
        for (int i = -1; i <= 2; i++) for (int j = -1; j <= 2; j++) {
          vec2 q = texture2D(tAo, vUv + (vec2(float(i), float(j)) - 0.5) * uAoPx).rg;
          float k = 1.0 / (0.0008 + abs(q.y - z) * (4.0 / max(z, 0.01)) * 0.05);
          s += q.x * k; w += k;
        }
        float ao = s / w;
        // Bright, sunlit pixels keep more of their light: occlusion is about the sky's share.
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c *= mix(vec3(1.0), mix(vec3(0.12, 0.13, 0.17), vec3(1.0), ao), mix(1.0, 0.55, smoothstep(0.3, 1.0, lum)));
        c += texture2D(tGlow, vUv).rgb * uGlow;
        float ray = texture2D(tRays, vUv).r;
        c += uRay * ray * ray;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        c = gl_FragColor.rgb;
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
        c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.05);
        vec2 e = vUv - 0.5;
        c *= 1.0 - dot(e, e) * 0.22;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
      }`, { tMap: { value: this.scene.texture }, tAo: { value: this.ao.texture }, tGlow: { value: this.glow[1].texture }, tDepth: { value: this.scene.depthTexture }, uAoPx: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() }, tRays: { value: this.rays.texture }, uRay: { value: new THREE.Vector3() }, uPx: { value: new THREE.Vector2() }, uGlow: { value: 0 } });
    this.mOut.toneMapped = true;
  }

  private pass(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    r.setRenderTarget(to);
    r.render(this.stage, this.cam);
  }

  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, night: number, sun: THREE.DirectionalLight, dir: THREE.Vector3) {
    r.getDrawingBufferSize(this.size);
    const { x: w, y: h } = this.size;
    const [hw, hh] = [Math.ceil(w / 2), Math.ceil(h / 2)];
    if (this.scene.width !== w || this.scene.height !== h) {
      this.scene.setSize(w, h);
      this.ao.setSize(hw, hh);
      this.rays.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
      this.glow.forEach((g) => g.setSize(Math.ceil(w / 4), Math.ceil(h / 4)));
    }
    const info = r.info.autoReset;
    r.info.autoReset = false;
    if (info) r.info.reset();
    r.setRenderTarget(this.scene);
    r.render(scene, cam);
    const u = this.mAo.uniforms;
    u.uNF.value.set(cam.near, cam.far);
    const t = Math.tan((cam.fov * Math.PI) / 360);
    u.uTan.value.set(t * cam.aspect, t);
    u.uPx.value.set(1 / hw, 1 / hh);
    this.pass(r, this.mAo, this.ao);
    const o = this.mOut.uniforms;
    o.uGlow.value = night * 0.5;
    // The sun must be in front of the camera and strong enough.
    const p = this.v.copy(cam.position).addScaledVector(dir, 100).project(cam);
    const ahead = cam.getWorldDirection(new THREE.Vector3()).dot(dir);
    const k = Math.max(0, Math.min(1, (ahead - 0.35) * 2.2)) * Math.min(1, sun.intensity / 3) * (night > 0.9 ? 0 : 1) * (1.25 - dir.y) * 0.5;
    (o.uRay.value as THREE.Vector3).set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(k);
    (o.uPx.value as THREE.Vector2).set(1 / w, 1 / h);
    if (k > 0.004) {
      this.mRays.uniforms.uSun.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
      this.mRays.uniforms.uAsp.value = w / h;
      this.pass(r, this.mRays, this.rays);
    }
    if (night > 0.05) {
      const g = this.mGlow.uniforms;
      g.tMap.value = this.scene.texture;
      g.uCut.value = 0.75;
      g.uStep.value.set(5 / w, 0);
      this.pass(r, this.mGlow, this.glow[0]);
      g.tMap.value = this.glow[0].texture;
      g.uCut.value = 0;
      g.uStep.value.set(0, 5 / h);
      this.pass(r, this.mGlow, this.glow[1]);
    }
    o.uAoPx.value.set(1 / hw, 1 / hh);
    o.uNF.value.set(cam.near, cam.far);
    this.pass(r, this.mOut, null);
    r.info.autoReset = info;
  }
  dispose() {
    for (const k of [this.scene, this.ao, this.rays, ...this.glow]) k.dispose();
    this.scene.depthTexture?.dispose();
    for (const m of [this.mAo, this.mRays, this.mGlow, this.mOut]) m.dispose();
  }
}
