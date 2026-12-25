import * as THREE from 'three';
import { ColliderGrid } from '../core/Collision.ts';
import { ActorBatch, actorMaterial, nightUniform } from '../vehicles/parts.ts';
import { CLOTH, personGeometry } from '../vehicles/people.ts';
import { Atlas } from './atlas.ts';
import type { SitSpot } from './buildings.ts';
import type { Pack } from './gen.ts';
import { Layout, type Edge } from './Layout.ts';
import { Life } from './Life.ts';
import { PLACES, type Place } from './mapData.ts';
import { createMaterials, wetUniform, type Mats } from './materials.ts';
import { Props } from './props.ts';
import { Railway } from './Railway.ts';
import { Sky } from './Sky.ts';
import { Stream, type Walk } from './Stream.ts';
import { Terrain, TerrainModel } from './Terrain.ts';
import { createTextures, type Textures } from './textures.ts';
import { Grass, timeUniform, Vegetation } from './Vegetation.ts';

export type Surface = 'road' | 'verge' | 'grass' | 'paddy';
export interface Ground { y: number; surface: Surface; edge: Edge | null; s: number; d: number }

export class World {
  scene = new THREE.Scene();
  layout!: Layout;
  terrain!: Terrain;
  colliders = new ColliderGrid();
  sky!: Sky;
  veg = new Vegetation();
  grass!: Grass;
  props!: Props;
  stream!: Stream;
  /** Footpaths near the rider. */
  walks: Walk[] = [];
  railway!: Railway;
  life!: Life;
  places: Place[] = PLACES.map((p) => ({ ...p }));
  parked: Pack['parked'] = [];
  mats!: Mats;
  atlasUV: Atlas['uv'] = {};
  tex!: Textures;
  private water!: THREE.MeshStandardMaterial;
  private people: { batch: ActorBatch; lite: ActorBatch; spots: SitSpot[]; tints: THREE.Color[] }[] = [];
  private smoke!: THREE.InstancedMesh;
  private smokeSrc: [number, number, number][] = [];
  drawDist = 420;
  private farPlain!: THREE.Mesh;

  /** Builds in stages so the loading bar can repaint between them. */
  async build(renderer: THREE.WebGLRenderer, start: { x: number; z: number; far: number }, step: (label: string, k: number) => Promise<void>) {
    // A second builder only where there are cores and memory to spare.
    const many = (navigator.hardwareConcurrency ?? 4) >= 8 && !matchMedia('(pointer: coarse)').matches;
    const crew = Stream.crew(many ? 2 : 1);
    await step('Surveying the roads', 0.05);
    const L = (this.layout = new Layout());
    const T = (this.terrain = new Terrain(new TerrainModel(L)));
    await step('Painting the shop signs', 0.2);
    this.tex = createTextures();
    const atlas = new Atlas();
    this.atlasUV = atlas.uv;
    this.mats = createMaterials(this.tex, atlas);
    this.mats.dirt.color.setRGB(1.55, 1.6, 1.62);
    T.build(this.scene, this.tex);
    this.veg.build(this.scene, this.tex, renderer);
    this.grass = new Grass(T, this.tex, 15000);
    this.scene.add(this.grass.mesh);
    this.makeWater();
    this.props = new Props(this.scene, L, this.tex);
    await step('Calling the train', 0.34);
    this.railway = new Railway(this.scene, L);
    this.railway.parkedBoxes.forEach((x) => this.colliders.add(x));
    this.life = new Life(this.scene);
    this.makePeople();
    this.makeSmoke();
    this.farPlain = T.group.children.find((c) => c.name === 'far') as THREE.Mesh;
    this.sky = new Sky(this.scene, renderer);
    this.sky.onChange = () => this.applyNight();
    this.stream = new Stream({ scene: this.scene, mats: this.mats, terrain: T, veg: this.veg, col: this.colliders, L, water: this.water, atlas });
    await step('Raising the landmarks', 0.42);
    await this.stream.start(crew);
    const r = Math.min(start.far, 420);
    while (!this.stream.ready(start.x, start.z, r)) {
      this.stream.update(start.x, start.z, start.far, 2);
      await step('Building Laksam around you', 0.45 + 0.42 * this.stream.progress(start.x, start.z, r));
    }
    this.gather(start.x, start.z);
  }

  private gathered = { v: -1, x: 1e9, z: 1e9 };
  /** Collect the people, animals, lamps and parked vehicles of the squares near the rider. */
  gather(x: number, z: number) {
    const g = this.gathered;
    if (g.v === this.stream.version && Math.hypot(g.x - x, g.z - z) < 40) return;
    Object.assign(g, { v: this.stream.version, x, z });
    const near = this.stream.around(x, z, 230);
    const packs = [this.stream.resident!, ...near.map((c) => c.pack)];
    const spots = (k: 'sit' | 'stand') => packs.flatMap((p) => { const out: SitSpot[] = []; for (let a = p[k], i = 0; i < a.length; i += 5) if (Math.abs(a[i] - x) < 400 && Math.abs(a[i + 2] - z) < 400) out.push({ x: a[i], y: a[i + 1], z: a[i + 2], rot: a[i + 3], driver: a[i + 4] > 0 }); return out; });
    this.setPeople(spots('sit'), spots('stand'));
    this.smokeSrc = packs.flatMap((p) => p.smoke);
    this.life.setSpots(near.map((c) => c.pack.herds!));
    this.props.setLamps(near.concat(this.stream.around(x, z, 420).filter((c) => !near.includes(c))).map((c) => c.pack.lamps!));
    this.parked = this.stream.around(x, z, 340).flatMap((c) => c.pack.parked).concat(this.stream.resident!.parked);
    this.walks = near.flatMap((c) => c.walks);
    this.onGather();
  }
  onGather: () => void = () => {};

  private makeWater() {
    this.water = new THREE.MeshStandardMaterial({ color: 0x4c6b5c, roughness: 0.12, metalness: 0.05, normalMap: this.tex.water, normalScale: new THREE.Vector2(0.22, 0.22), envMapIntensity: 1.6, transparent: true, opacity: 0.9 });
    this.water.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = timeUniform;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <normal_fragment_maps>', `
        vec3 n1 = texture2D(normalMap, vNormalMapUv + vec2(uTime * 0.008, uTime * 0.005)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(normalMap, vNormalMapUv * 0.43 - vec2(uTime * 0.005, uTime * 0.007)).xyz * 2.0 - 1.0;
        vec3 mapN = normalize(vec3((n1.xy + n2.xy) * normalScale, 1.0));
        normal = normalize(tbn * mapN);`).replace('#include <opaque_fragment>', `
        // Banks and trees darken what a low view mirrors; steeply down you see the green-brown water itself.
        vec3 eyeV = normalize(vViewPosition);
        float up = (vec4(reflect(-eyeV, normal), 0.0) * viewMatrix).y;
        float bank = 1.0 - smoothstep(0.03, 0.2, up);
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.42, 0.50, 0.36), bank * 0.75);
        #if NUM_DIR_LIGHTS > 0
          outgoingLight += directionalLights[0].color * pow(max(dot(reflect(-eyeV, normal), directionalLights[0].direction), 0.0), 420.0) * 1.6;
        #endif
        #include <opaque_fragment>`);
    };
  }

  private makePeople() {
    const mat = actorMaterial();
    const add = (kind: Parameters<typeof personGeometry>[0]) => {
      const g = personGeometry(kind);
      const batch = new ActorBatch(g, 40, mat);
      const lite = new ActorBatch(g.userData.lite as THREE.BufferGeometry, 70, mat, false);
      batch.mesh.name = `people_${kind}`;
      lite.mesh.name = `people_${kind}_far`;
      this.scene.add(batch.mesh, lite.mesh);
      this.people.push({ batch, lite, spots: [], tints: [] });
    };
    // Everyone but the porters, who are always on the move.
    (['sit', ...KINDS] as const).forEach(add);
  }
  private setPeople(sit: SitSpot[], stand: SitSpot[]) {
    // Clothes follow from where a person stands, so they do not change as squares come and go.
    const of = (s: SitSpot, n: number) => Math.abs(Math.floor(s.x * 7.3 + s.z * 13.7)) % n;
    this.people.forEach((p, i) => {
      p.spots = i ? stand.filter((s) => of(s, s.driver ? 2 : KINDS.length) === i - 1) : sit;
      p.tints = p.spots.map((s) => CLOTH[of(s, CLOTH.length)]);
    });
  }

  private makeSmoke() {
    const m = new THREE.MeshBasicMaterial({ map: this.tex.glow, color: 0xdedad2, transparent: true, opacity: 0.2, depthWrite: false });
    this.smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, 40);
    this.smoke.frustumCulled = false;
    this.scene.add(this.smoke);
  }

  private applyNight() {
    const n = this.sky.night;
    nightUniform.value = n;
    this.mats.lit.emissiveIntensity = n * 0.75;
    this.mats.names.emissiveIntensity = n * 0.5;
    this.mats.windowLit.emissiveIntensity = n * 0.9;
    this.mats.lamp.emissiveIntensity = n * 3.5;
    this.mats.festoon.emissiveIntensity = n * 2.4;
    this.props.setNight(n);
    const wet = this.sky.rain;
    wetUniform.value = wet;
    for (const k of ['road_highway', 'road_town', 'road_rural', 'asphalt', 'road_brick', 'road_earth'] as const) {
      const m = this.mats[k];
      m.roughness = 0.93 - wet * 0.55;
      m.color.setScalar(1 - wet * 0.38);
      m.envMapIntensity = 0.5 + wet * 0.9;
    }
    this.water.color.set(n > 0.8 ? 0x22303c : 0x4c6b5c);
  }

  ground(x: number, z: number, out: Ground): Ground {
    const r = this.layout.road(x, z, 14);
    const ty = this.terrain.height(x, z);
    out.edge = null;
    out.d = 1e9;
    if (r) {
      const e = r.ref;
      out.edge = e;
      out.s = r.s;
      out.d = r.d;
      let on = r.d < e.hw + 0.35;
      if (!on) for (const n of [e.a, e.b]) if (Math.hypot(n.x - x, n.z - z) < n.R * 0.8) on = true;
      const ry = this.layout.roadY(r);
      if (on) {
        out.y = ry;
        out.surface = 'road';
        return out;
      }
      if (r.d < e.hw + 2.7 && this.layout.walkway(e, r.s)) {
        out.y = Math.max(ty, ry + 0.13);
        out.surface = 'verge';
        return out;
      }
      if (r.d < e.hw + 1.9 && !this.layout.onBridge(e, r.s, 0, false)) {
        const t = (r.d - e.hw - 0.35) / 1.55;
        out.y = Math.max(ty, ry + (ty - ry) * t);
        out.surface = 'verge';
        return out;
      }
    }
    out.y = ty;
    out.surface = this.terrain.field(x, z) > 0.5 ? 'paddy' : 'grass';
    return out;
  }

  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private sc = new THREE.Vector3();
  private look = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);

  update(dt: number, cam: THREE.PerspectiveCamera, focus: THREE.Vector3, vel: THREE.Vector3) {
    this.sky.update(dt, cam.position, focus, vel);
    const far = (this.scene.fog as THREE.Fog).far;
    this.stream.update(focus.x, focus.z, far);
    this.gather(focus.x, focus.z);
    this.stream.show(cam.position.x, cam.position.z, far);
    this.terrain.window(cam.position.x, cam.position.z);
    this.farPlain.position.set(cam.position.x, -1.15, cam.position.z);
    this.farPlain.scale.set(far * 0.98, 1, far * 0.98);
    this.veg.update(cam, this.drawDist);
    this.grass.update(cam.position.x, cam.position.z);
    const { x, z } = cam.position;
    const t = timeUniform.value;
    cam.getWorldDirection(this.look);
    for (const p of this.people) {
      p.batch.begin();
      p.lite.begin();
      p.spots.forEach((s, i) => {
        const dx = s.x - x;
        const dz = s.z - z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 140 * 140 || (d2 > 150 && dx * this.look.x + dz * this.look.z < -2)) return;
        // Small shifts of weight and gestures, each person to their own rhythm.
        const w = t * (0.5 + (i % 7) * 0.09) + i * 1.7;
        this.m.compose(this.v.set(s.x, s.y, s.z), this.q.setFromAxisAngle(this.up, s.rot), ONE);
        (d2 < 34 * 34 ? p.batch : p.lite).push(this.m, p.tints[i], Math.sin(w * 1.9) * 0.09 * (0.5 + 0.5 * Math.sin(w * 0.37)), 0, 0, 0, Math.sin(w) * 0.022, Math.sin(w * 0.7 + 1) * 0.02);
      });
      p.batch.end();
      p.lite.end();
    }
    this.life.update(t, cam.position, this.look, this.sky.night);
    let n = 0;
    for (const [sx, sy, sz] of this.smokeSrc) {
      const big = sy > 10;
      if ((sx - x) ** 2 + (sz - z) ** 2 > (big ? 700 : 60) ** 2 || n > 30) continue;
      const k = big ? 12 : 4;
      for (let i = 0; i < k && n < 40; i++, n++) {
        const a = ((t * (big ? 0.05 : 0.25) + i / k) % 1 + 1) % 1;
        const s = big ? 2.5 + a * 15 : 0.15 + a * 0.6;
        this.v.set(sx + a * (big ? 46 : 0.35) + Math.sin(i * 7 + t * 0.4) * a, sy + a * (big ? 22 : 1.3), sz + a * (big ? 12 : 0.1));
        this.m.compose(this.v, cam.quaternion, this.sc.setScalar(s * (a > 0.85 ? (1 - a) / 0.15 : 1)));
        this.smoke.setMatrixAt(n, this.m);
      }
    }
    this.smoke.count = n;
    this.smoke.instanceMatrix.needsUpdate = true;
    if (this.railway) this.railway.update(dt, focus.x, focus.z);
  }
}
const ONE = new THREE.Vector3(1, 1, 1);
const KINDS = ['shirt', 'lungi', 'panjabi', 'saree', 'salwar', 'student'] as const;
