import * as THREE from 'three';
import { Batcher } from '../core/Batcher.ts';
import { ColliderGrid, makeBox } from '../core/Collision.ts';
import { makeRng } from '../core/math.ts';
import { ActorBatch, actorMaterial, nightUniform } from '../vehicles/parts.ts';
import { vehicleById } from '../vehicles/npcModels.ts';
import { CLOTH, personGeometry } from '../vehicles/people.ts';
import { Atlas } from './atlas.ts';
import { Buildings, type SitSpot } from './buildings.ts';
import { Layout, type Edge } from './Layout.ts';
import { Life } from './Life.ts';
import { HX, HZ, PLACES, WATER_LEVEL, type Place } from './mapData.ts';
import { createMaterials, wetUniform, NO_SHADOW, type Mats } from './materials.ts';
import { Props } from './props.ts';
import { Railway } from './Railway.ts';
import { buildRails, buildRoads } from './roads.ts';
import { Sky } from './Sky.ts';
import { placeSites, Terrain, type Pond } from './Terrain.ts';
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
  props = new Props();
  railway!: Railway;
  life!: Life;
  ponds: Pond[] = [];
  places: Place[] = PLACES.map((p) => ({ ...p }));
  parked: Buildings['parked'] = [];
  mats!: Mats;
  atlasUV: Atlas['uv'] = {};
  tex!: Textures;
  private water!: THREE.MeshStandardMaterial;
  private people: { batch: ActorBatch; lite: ActorBatch; spots: SitSpot[]; tints: THREE.Color[] }[] = [];
  private smoke!: THREE.InstancedMesh;
  private smokeSrc: [number, number, number][] = [];
  drawDist = 420;
  private culled: { o: THREE.Object3D; x: number; z: number; r: number; near: number }[] = [];
  private farPlain!: THREE.Mesh;

  /** Builds in stages so the loading bar can repaint between them. */
  async build(renderer: THREE.WebGLRenderer, step: (label: string, k: number) => Promise<void>) {
    await step('Surveying the roads', 0.05);
    const L = (this.layout = new Layout());
    const sites = placeSites(L);
    this.ponds = sites.ponds;
    await step('Flooding the paddies', 0.16);
    const T = (this.terrain = new Terrain(L, sites));
    await step('Painting the shop signs', 0.3);
    this.tex = createTextures();
    const atlas = new Atlas();
    this.atlasUV = atlas.uv;
    this.mats = createMaterials(this.tex, atlas);
    this.mats.dirt.color.setRGB(1.55, 1.6, 1.62);
    T.build(this.scene, this.tex);
    await step('Laying tarmac and track', 0.46);
    const b = new Batcher(250);
    buildRoads(b, L, this.colliders);
    buildRails(b, L, this.colliders);
    await step('Opening the bazaar', 0.56);
    const bl = new Buildings(b, L, T, this.colliders, atlas);
    bl.build();
    this.parked = bl.parked;
    this.props.build(this.scene, b, L, T, this.colliders, atlas, this.tex, this.mats);
    b.build(this.scene, this.mats, NO_SHADOW);
    await step('Planting trees', 0.7);
    this.veg.populate(L, T, this.colliders);
    this.veg.build(this.scene, this.tex);
    this.grass = new Grass(T, this.tex, 15000);
    this.scene.add(this.grass.mesh);
    this.makeWater();
    await step('Calling the train', 0.82);
    this.railway = new Railway(this.scene, L);
    this.railway.parkedBoxes.forEach((x) => this.colliders.add(x));
    for (const k of this.parked) {
      const type = vehicleById(k.id);
      this.colliders.add(makeBox(k.x, k.z, type.wid, type.len, k.rot));
    }
    this.life = new Life(this.scene, L, T, this.colliders, this.ponds);
    this.makePeople(bl.sit, bl.stand);
    this.makeSmoke(bl.smoke);
    // Beyond the fog nothing is visible, so static chunks out there are skipped entirely.
    // Small details (rails, lamps, wires, kerb paint) drop out earlier: they are sub-pixel by then.
    const small: Record<string, number> = { steel: 0.45, paint: 0.4, lamp: 0.6, dark: 0.5, wires: 0.6, dirt: 0.6, track: 0.7, plain: 0.8 };
    this.scene.updateMatrixWorld(true);
    for (const o of [...this.scene.children, ...this.terrain.group.children]) {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments) || o instanceof THREE.InstancedMesh || o.name === 'water' || o.name === 'far') continue;
      o.geometry.computeBoundingSphere();
      const s = o.geometry.boundingSphere!;
      this.culled.push({ o, x: s.center.x, z: s.center.z, r: s.radius, near: small[o.name] ?? 1 });
    }
    this.farPlain = this.terrain.group.children.find((c) => c.name === 'far') as THREE.Mesh;
    this.sky = new Sky(this.scene, renderer);
    this.sky.onChange = () => this.applyNight();
  }

  private makeWater() {
    this.water = new THREE.MeshStandardMaterial({ color: 0x4c6b5c, roughness: 0.12, metalness: 0.05, normalMap: this.tex.water, normalScale: new THREE.Vector2(0.22, 0.22), envMapIntensity: 1.6, transparent: true, opacity: 0.9 });
    this.water.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = timeUniform;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <normal_fragment_maps>', `
        vec3 n1 = texture2D(normalMap, vNormalMapUv + vec2(uTime * 0.008, uTime * 0.005)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(normalMap, vNormalMapUv * 0.43 - vec2(uTime * 0.005, uTime * 0.007)).xyz * 2.0 - 1.0;
        vec3 mapN = normalize(vec3((n1.xy + n2.xy) * normalScale, 1.0));
        normal = normalize(tbn * mapN);`);
    };
    // Cells only where terrain dips below the water line, so nothing is wasted under dry land.
    const S = 40;
    const g: number[] = [];
    const uv: number[] = [];
    for (let x = -HX - 100; x < HX + 100; x += S) {
      for (let z = -HZ - 100; z < HZ + 100; z += S) {
        let wet = false;
        for (let i = 0; i <= 8 && !wet; i++) for (let j = 0; j <= 8 && !wet; j++) wet = this.terrain.height(x + (i * S) / 8, z + (j * S) / 8) < WATER_LEVEL + 0.1;
        if (!wet) continue;
        for (const [u, v] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
          g.push(x + u * S, 0, z + v * S);
          uv.push((x + u * S) / 9, (z + v * S) / 9);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(g, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const w = new THREE.Mesh(geo, this.water);
    w.position.y = WATER_LEVEL;
    w.name = 'water';
    this.scene.add(w);
  }

  private makePeople(sit: SitSpot[], stand: SitSpot[]) {
    const rng = makeRng(31);
    const mat = actorMaterial();
    const add = (kind: Parameters<typeof personGeometry>[0], spots: SitSpot[]) => {
      if (!spots.length) return;
      const g = personGeometry(kind);
      const batch = new ActorBatch(g, Math.min(40, spots.length), mat);
      const lite = new ActorBatch(g.userData.lite as THREE.BufferGeometry, Math.min(70, spots.length), mat, false);
      batch.mesh.name = `people_${kind}`;
      lite.mesh.name = `people_${kind}_far`;
      this.scene.add(batch.mesh, lite.mesh);
      this.people.push({ batch, lite, spots, tints: spots.map(() => rng.pick(CLOTH)) });
    };
    add('sit', sit);
    // Everyone but the porters, who are always on the move.
    const kinds = ['shirt', 'lungi', 'panjabi', 'saree', 'salwar', 'student'] as const;
    kinds.forEach((k, i) => add(k, stand.filter((s, n) => (s.driver ? n % 2 === i : n % kinds.length === i))));
  }

  private makeSmoke(src: [number, number, number][]) {
    this.smokeSrc = src;
    const m = new THREE.MeshBasicMaterial({ map: this.tex.glow, color: 0xdedad2, transparent: true, opacity: 0.2, depthWrite: false });
    this.smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, 40);
    this.smoke.frustumCulled = false;
    this.scene.add(this.smoke);
  }

  private applyNight() {
    const n = this.sky.night;
    nightUniform.value = n;
    this.mats.lit.emissiveIntensity = n * 0.75;
    this.mats.windowLit.emissiveIntensity = n * 0.9;
    this.mats.lamp.emissiveIntensity = n * 3.5;
    this.props.setNight(n);
    const wet = this.sky.rain;
    wetUniform.value = wet;
    for (const k of ['road_highway', 'road_town', 'road_rural', 'asphalt'] as const) {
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
      if (r.d < e.hw + 1.9 && !this.layout.onBridge(e, r.s, 0)) {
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
    for (const c of this.culled) {
      const lim = far * c.near + c.r;
      c.o.visible = (c.x - cam.position.x) ** 2 + (c.z - cam.position.z) ** 2 < lim * lim;
    }
    this.farPlain.position.set(cam.position.x, -1.15, cam.position.z);
    this.farPlain.scale.set(far * 0.98, 1, far * 0.98);
    this.veg.update(cam.position.x, cam.position.z, this.drawDist);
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
