import * as THREE from 'three';
import { AudioEngine } from './audio/AudioEngine.ts';
import { CameraRig } from './core/CameraRig.ts';
import { Particles } from './core/Particles.ts';
import { Input, type Action } from './core/Input.ts';
import { clamp, damp, wrapAngle } from './core/math.ts';
import { Missions } from './modes/Missions.ts';
import { hud, store, toast, type ModeId, type Quality, type Screen, type Settings } from './store.ts';
import { Pedestrians } from './traffic/Pedestrians.ts';
import { Traffic } from './traffic/Traffic.ts';
import { BIKES, createBike, type BikeLook, type BikeModel } from './vehicles/bikes.ts';
import { PlayerBike } from './vehicles/PlayerBike.ts';
import { GarageSet } from './world/GarageSet.ts';
import { countFound, SETTLEMENTS, unionAt, zoneAt } from './world/mapData.ts';
import { INFO } from './world/institutions.ts';
import { blinkUniform } from './vehicles/parts.ts';
import type { TimeOfDay } from './world/Sky.ts';
import { World } from './world/World.ts';
import { setRelief } from './world/materials.ts';
import { Finish } from './Finish.ts';

const Q: Record<Quality, { pr: number; shadow: number; half: number; grass: number; draw: number; fog: number; cars: number; peds: number }> = {
  low: { pr: 0.8, shadow: 1024, half: 26, grass: 0, draw: 250, fog: 430, cars: 34, peds: 30 },
  medium: { pr: 1, shadow: 1536, half: 42, grass: 6500, draw: 370, fog: 620, cars: 54, peds: 60 },
  high: { pr: 1.5, shadow: 2048, half: 62, grass: 15000, draw: 560, fog: 900, cars: 74, peds: 90 },
};
const TIMES: TimeOfDay[] = ['day', 'sunset', 'evening', 'night'];
const DENSITY = { light: 0.5, normal: 1, busy: 1.5 };
/** Missions keep the vehicle counts their safety rules and medal times were set with; Free Ride is busier. */
const MISSION: Record<ModeId, number> = { free: 1, checkpoint: 0.75, traffic: 1, trial: 0.45 };
const HOME = { x: 355, z: -1483 }; // station forecourt

/** Owns the renderer, the single animation loop, and the screen/state transitions. */
export class Game {
  renderer: THREE.WebGLRenderer;
  camera = new THREE.PerspectiveCamera(60, 1, 0.12, 2400);
  world = new World();
  bike!: PlayerBike;
  traffic!: Traffic;
  peds!: Pedestrians;
  missions!: Missions;
  rig = new CameraRig(this.camera);
  audio = new AudioEngine();
  puffs = new Particles(this.world.scene);
  private puffT = 0;
  input: Input;
  garage!: GarageSet;
  private lamp = new THREE.SpotLight(0xfff0d0, 0, 70, 0.4, 0.8, 0.9);
  private show: BikeModel | null = null;
  private showId = '';
  private spin = 0.6;
  private last = 0;
  private t = 0;
  private routeT = 0;
  private slow = 0;
  private scale = 1;
  private ft = 16;
  private ftT = 0;
  private hitstop = 0;
  private statics: (() => void) | null = null;
  private ro: ResizeObserver;
  private ped = { x: 0, z: 0, vx: 0, vz: 0 };
  private look = new THREE.Vector3();
  private settle = 0;
  frozen = false;
  /** Waiting for the world to be built around a new position. */
  private hold: { x: number; z: number; go: () => void } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: store.get().settings.quality !== 'low', powerPreference: 'high-performance' });
    const r = this.renderer;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.input = new Input(canvas);
    this.input.onAction = (a) => this.action(a);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement!);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      store.set({ error: 'The graphics driver reset. Reload the page to continue.' });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && store.get().screen === 'play') this.pause();
    });
  }

  async init() {
    const tick = () => new Promise<void>((r) => setTimeout(r, 16));
    // Bangla glyphs must be ready before they are painted onto signs.
    await Promise.all([document.fonts.load('800 40px "Anek Bangla Variable"', 'লাকসাম'), document.fonts.load('800 40px "Anek Bangla Variable"', 'Laksam')]).catch(() => undefined);
    await this.world.build(this.renderer, { ...HOME, far: Q[store.get().settings.quality].fog }, async (label, k) => {
      store.set({ loading: { label, k } });
      await tick();
    });
    const { world: w } = this;
    store.set({ loading: { label: 'Starting the traffic', k: 0.9 } });
    await tick();
    this.bike = new PlayerBike(w);
    w.scene.add(this.bike.group, this.lamp, this.lamp.target);
    this.traffic = new Traffic(w.scene, w.layout);
    this.peds = new Pedestrians(w);
    w.onGather = () => {
      this.traffic.setParked(w.parked);
      this.peds.setWalks(w.walks);
    };
    w.onGather();
    this.traffic.people = this.peds.crossing;
    this.peds.cars = this.traffic.cars;
    this.missions = new Missions(w.scene, w.layout);
    this.garage = new GarageSet(w, this.renderer);
    const gates = w.railway.gates;
    const dyn = [this.traffic.boxes, w.railway.boxes, gates];
    const dynList = function* () {
      for (const l of dyn) yield* l;
    };
    this.bike.dynamic = dynList;
    this.bike.emit = (e) => {
      if (e.type === 'crash') {
        this.audio.thump(1);
        this.rig.shake(0.85);
        this.hitstop = store.get().settings.reduced ? 0 : 0.09;
        if (e.tag === 'vehicle') this.traffic.bump(this.bike.x, this.bike.z, true);
        this.missions.penalty(e.tag === 'vehicle' || e.tag === 'train' ? 'vehicle' : 'wall');
        if (this.missions.mode !== 'traffic') toast('You came off', 'Back on the road in a moment', 'bad');
      } else if (e.type === 'hit') {
        this.audio.thump(clamp(e.speed / 9, 0.15, 0.7));
        this.rig.shake(clamp(e.speed / 14, 0.1, 0.45));
        if (e.tag === 'vehicle') this.traffic.bump(this.bike.x, this.bike.z, e.speed > 4);
        if (e.tag !== 'platform') this.missions.penalty(e.tag === 'vehicle' ? 'vehicle' : 'wall');
      } else if (e.type === 'splash') {
        this.audio.thump(0.5);
        toast('Into the water', 'Pulling the bike out', 'bad');
      } else if (e.type === 'edge') toast('End of the map', 'Turn back towards Laksam');
      else if (e.type === 'land' && e.speed > 1.5) {
        this.audio.thump(clamp(e.speed / 12, 0.1, 0.5));
        this.rig.shake(clamp(e.speed / 20, 0.05, 0.35));
      } else if (e.type === 'respawn') this.rig.snap(this.bike);
    };
    this.peds.onBump = () => {
      this.bike.vF *= 0.25;
      this.audio.thump(0.2);
      if (this.missions.mode === 'traffic') this.missions.penalty('person');
      else toast('Careful', 'Give people on the verge some room', 'bad');
    };
    this.traffic.onHonk = (x, z, big) => this.honk(x, z, big ? 'big' : 'small');
    w.railway.onHorn = (x, z) => this.honk(x, z, 'train');
    this.missions.onSound = (k) => this.audio.ui(k);

    this.applySettings(store.get().settings, null);
    this.chooseBike(store.get().bike);
    this.toMenuPose();
    this.traffic.fill(HOME.x, HOME.z);
    this.peds.fill(HOME.x, HOME.z);
    // Compile every shader before the first interactive frame.
    store.set({ loading: { label: 'Checking the brakes', k: 0.96 } });
    await tick();
    this.resize();
    // The driver can compile them side by side if it is asked for all of them before any is needed.
    await Promise.all([this.world.scene, this.garage.scene].map((s) => this.renderer.compileAsync(s, this.camera).catch(() => undefined)));
    this.warm();
    await tick();
    this.frame(performance.now());
    store.set({ loading: { label: 'Ready', k: 1 }, screen: 'menu' });
    this.last = performance.now();
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }

  /** Draw everything once, seen or not: drivers finish their work on a material only at its first use, and that must not happen mid-ride. */
  private warm() {
    const gl = this.renderer.getContext();
    // One small square of every surface, so that those not near the start are ready too.
    const g = new THREE.PlaneGeometry(0.1, 0.1);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3));
    const samples = new THREE.Group();
    for (const m of Object.values(this.world.mats)) for (const shade of [true, false]) {
      const q = new THREE.Mesh(g, m);
      q.receiveShadow = shade;
      q.frustumCulled = false;
      samples.add(q);
    }
    this.world.scene.add(samples);
    for (const s of [this.world.scene, this.garage.scene]) {
      const was: [THREE.Object3D, boolean, boolean][] = [];
      s.traverse((o) => {
        was.push([o, o.visible, o.frustumCulled]);
        o.visible = true;
        o.frustumCulled = false;
      });
      this.draw(s);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      for (const [o, v, f] of was) {
        o.visible = v;
        o.frustumCulled = f;
      }
    }
    this.world.scene.remove(samples);
    g.dispose();
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.ro.disconnect();
    this.renderer.dispose();
  }

  private honk(x: number, z: number, kind: 'small' | 'big' | 'train') {
    const c = this.camera.position;
    const d = Math.hypot(x - c.x, z - c.z);
    this.audio.honk(d, this.pan(x, z), kind);
  }
  private pan(x: number, z: number) {
    const c = this.camera;
    this.look.set(1, 0, 0).applyQuaternion(c.quaternion);
    const dx = x - c.position.x;
    const dz = z - c.position.z;
    return clamp((dx * this.look.x + dz * this.look.z) / (Math.hypot(dx, dz) || 1), -1, 1) * 0.8;
  }

  // --- screens ---------------------------------------------------------------
  go(screen: Screen) {
    this.audio.start();
    this.audio.ui('click');
    const s = store.get();
    const root = ['menu', 'paused', 'play', 'modes'].includes(s.screen) ? s.screen : s.back;
    store.set({ screen, back: root });
    if (screen === 'garage') this.showBike(s.bike);
    this.input.enabled = screen === 'play';
    if (screen !== 'play') this.input.clear();
  }
  closePanel() {
    const { back } = store.get();
    this.go(back === 'play' ? 'play' : back);
  }
  /** `at` starts a free ride somewhere other than the station. */
  play(mode: ModeId, at?: { x: number; z: number; name: string }) {
    this.audio.start();
    this.audio.setBike(this.bike.spec);
    this.statics = null;
    const s = this.missions.start(mode);
    this.traffic.target = Math.round(this.density() * MISSION[mode]);
    this.routeT = 0;
    this.input.look.x = this.input.look.y = 0;
    this.settle = this.t;
    store.set({ mode, screen: 'play', result: null, waypoint: null, toast: null });
    this.arrive((at && this.kerb(at.x, at.z)) || s, at?.name ?? 'the start');
    this.input.clear();
    this.input.enabled = true;
    if (mode === 'free') toast('Free Ride', `${countFound(store.get().found)} of ${this.world.places.length} places found`);
  }
  /** Carry the rider to another part of the map, in Free Ride only. */
  travel(p: { x: number; z: number; name: string }) {
    const s = this.kerb(p.x, p.z);
    if (!s || store.get().mode !== 'free') return;
    this.setWaypoint(null);
    store.set({ screen: 'play', back: 'play' });
    this.input.clear();
    this.input.enabled = true;
    this.statics = null;
    this.arrive(s, p.name);
  }
  /** The left side of the road nearest to a point. */
  private kerb(x: number, z: number) {
    const r = this.world.layout.road(x, z, 600);
    if (!r) return null;
    const { ref: e, path } = r;
    let s = clamp(r.s, e.a.R + 4, Math.max(e.a.R + 4, path.length - e.b.R - 4));
    for (let i = 0; i < 12 && (this.world.layout.onBridge(e, s, 6) || e.crossings.some((c) => Math.abs(c.s - s) < c.clear + 6)); i++) s = clamp(s + 8, 4, path.length - 4);
    const o = path.at(s);
    return { x: o.x + o.tz * e.hw * 0.55, z: o.z - o.tx * e.hw * 0.55, h: o.heading };
  }
  /** Put the rider down, and hold still until the surroundings stand. */
  private arrive(s: { x: number; z: number; h: number }, name: string) {
    this.bike.teleport(s.x, s.z, s.h);
    this.rig.snap(this.bike);
    this.traffic.clear();
    this.peds.peds.length = 0;
    this.hold = {
      x: s.x,
      z: s.z,
      go: () => {
        this.world.gather(s.x, s.z);
        this.traffic.fill(s.x, s.z);
        this.peds.fill(s.x, s.z);
        this.settle = this.t;
        if (store.get().arriving) store.set({ arriving: null });
      },
    };
    if (!this.settled()) store.set({ arriving: name });
  }
  /** True once nothing is being waited for. */
  settled() {
    const h = this.hold;
    if (!h) return true;
    if (!this.world.stream.ready(h.x, h.z, 250)) return false;
    this.hold = null;
    h.go();
    return true;
  }
  pause() {
    if (store.get().screen !== 'play') return;
    this.input.clear();
    this.input.enabled = false;
    store.set({ screen: 'paused' });
  }
  resume() {
    this.audio.start();
    this.audio.ui('click');
    store.set({ screen: 'play' });
    this.input.enabled = true;
  }
  restart() {
    this.play(store.get().mode);
  }
  quit() {
    this.missions.stop();
    this.audio.ui('click');
    this.input.enabled = false;
    store.set({ screen: 'menu', back: 'menu', result: null, waypoint: null, toast: null, count: null });
    hud.target = null;
    hud.route = [];
    this.toMenuPose();
  }

  private toMenuPose() {
    this.arrive({ ...HOME, h: 2.35 }, 'the station');
    this.statics = () => {
      const a = 0.35 + Math.sin(this.t * 0.07) * 0.32;
      const b = this.bike;
      const wide = this.camera.aspect > 1.1;
      const d = wide ? 4.3 : 5.8;
      const c = this.camera;
      c.position.set(b.x - Math.cos(a) * d, 1.12 + Math.sin(this.t * 0.11) * 0.14, b.z + Math.sin(a) * d);
      // Keep the bike right of the menu column on wide screens, above it on tall ones.
      this.look.set(b.x, wide ? 1.25 : 0.1, b.z);
      c.up.set(0, 1, 0);
      c.lookAt(this.look);
      if (wide) c.rotateY(0.27);
      if (c.fov !== 52) {
        c.fov = 52;
        c.updateProjectionMatrix();
      }
    };
  }

  // --- bikes -------------------------------------------------------------------
  chooseBike(id: string) {
    const spec = BIKES.find((b) => b.id === id) ?? BIKES[1];
    const { x, z, heading } = this.bike;
    this.bike.setBike(spec, store.get().settings.looks[spec.id]);
    this.bike.teleport(x, z, heading);
    hud.redline = spec.redline;
    this.audio.setBike(spec);
    if (store.get().bike !== spec.id) store.set({ bike: spec.id });
  }
  /** Paint and extras. Shown at once in the garage and on the road. */
  setLook(id: string, look: BikeLook) {
    const { settings } = store.get();
    store.set({ settings: { ...settings, looks: { ...settings.looks, [id]: look } } });
    this.showId = '';
    this.showBike(id);
    if (this.bike.spec.id === id) this.chooseBike(id);
  }
  showBike(id: string) {
    if (this.showId === id) return;
    this.show?.dispose();
    this.garage.stand.clear();
    const spec = BIKES.find((b) => b.id === id)!;
    this.show = createBike(spec, store.get().settings.looks[id]);
    this.show.rider.visible = false;
    this.show.root.rotation.z = 0.13; // on its side stand, which is on the left
    this.show.fork.rotation.y = 0.35;
    this.garage.stand.add(this.show.root);
    this.showId = id;
  }

  // --- settings ------------------------------------------------------------------
  setSettings(p: Partial<Settings>) {
    const old = store.get().settings;
    const s = { ...old, ...p };
    store.set({ settings: s });
    this.applySettings(s, old);
  }
  /** Vehicles around the rider at the chosen quality and traffic setting. */
  private density() {
    const { quality, traffic } = store.get().settings;
    return Math.round(Q[quality].cars * DENSITY[traffic]);
  }
  private applySettings(s: Settings, old: Settings | null) {
    const q = Q[s.quality];
    if (!old || old.quality !== s.quality) {
      this.scale = 1;
      this.world.drawDist = q.draw;
      setRelief(this.world.mats, this.world.tex, s.quality !== 'low');
      this.world.sky.fogFar = q.fog;
      this.world.sky.shadows(true, q.shadow, q.half);
      this.world.grass.mesh.count = q.grass;
      this.world.grass.mesh.visible = q.grass > 0;
      this.camera.far = 2400;
      this.resize();
    }
    if (!old || old.quality !== s.quality || old.traffic !== s.traffic) {
      const { mode } = store.get();
      this.traffic.target = Math.round(this.density() * MISSION[mode]);
      this.peds.target = Math.round(q.peds * DENSITY[s.traffic]);
    }
    if (!old || old.quality !== s.quality || old.time !== s.time || old.cycle !== s.cycle || old.rain !== s.rain) this.world.sky.set(s.time, s.rain, !old, s.cycle);
    this.audio.setVolumes({ master: s.master, engine: s.engine, world: s.world });
    this.rig.reduced = s.reduced;
    if (old && old.adaptive !== s.adaptive) {
      this.scale = 1;
      this.resize();
    }
  }

  private action(a: Action) {
    const s = store.get();
    if (a === 'pause') {
      if (s.screen === 'play') this.pause();
      else if (s.screen === 'paused') this.resume();
      else if (['garage', 'settings', 'map', 'help'].includes(s.screen)) this.closePanel();
      else if (s.screen === 'modes') this.go('menu');
      return;
    }
    if (a === 'map' && (s.screen === 'play' || s.screen === 'map')) {
      if (s.screen === 'map') this.closePanel();
      else this.go('map');
      return;
    }
    if (s.screen !== 'play') return;
    if (a === 'camera') toast(`${this.rig.next()} camera`);
    if (a === 'reset' && !this.missions.locked) this.bike.respawn();
    if (a === 'time') this.setSettings({ time: TIMES[(TIMES.indexOf(s.settings.time) + 1) % 3] });
    if (a === 'weather') this.setSettings({ rain: !s.settings.rain });
  }
  press(a: Action) {
    this.action(a);
  }

  setWaypoint(w: { x: number; z: number; name: string } | null) {
    store.set({ waypoint: w });
    this.routeT = 0;
    if (!w && store.get().mode === 'free') {
      hud.target = null;
      hud.route = [];
    }
  }

  // --- frame -----------------------------------------------------------------------
  resize() {
    const p = this.renderer.domElement.parentElement!;
    const w = Math.max(1, p.clientWidth);
    const h = Math.max(1, p.clientHeight);
    const q = Q[store.get().settings.quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.pr * (w * h < 520000 ? 1.4 : 1)) * this.scale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Trade resolution for frame rate when the GPU cannot keep up. */
  private adapt(ms: number) {
    if (this.t - this.settle < 2.5) return; // loading hitches say nothing about frame rate
    this.ft = damp(this.ft, Math.min(ms, 120), 1.6, ms / 1000);
    hud.fps = 1000 / this.ft;
    this.ftT += ms;
    if (this.ftT < 1600 || !store.get().settings.adaptive) return;
    this.ftT = 0;
    const was = this.scale;
    if (this.ft > 27 && this.scale > 0.62) this.scale = Math.max(0.6, this.scale - 0.1);
    else if (this.ft < 17.5 && this.scale < 1) {
      this.slow++;
      if (this.slow > 5) {
        this.slow = 0;
        this.scale = Math.min(1, this.scale + 0.1);
      }
    } else this.slow = 0;
    if (was !== this.scale) this.resize();
  }

  private frame(now: number) {
    const ms = Math.max(0.1, now - this.last);
    this.last = now;
    if (this.frozen) {
      this.draw(this.world.scene);
      return;
    }
    this.adapt(ms);
    this.tick(Math.min(ms / 1000, 0.1));
    const garage = store.get().screen === 'garage';
    this.draw(garage ? this.garage.scene : this.world.scene);
  }

  private finish: Finish | null = null;
  private draw(scene: THREE.Scene) {
    const want = store.get().settings.quality === 'high' && !this.plain;
    if (want !== !!this.finish) {
      this.finish?.dispose();
      this.finish = want ? new Finish() : null;
    }
    if (this.finish && scene === this.world.scene) this.finish.render(this.renderer, scene, this.camera, this.world.sky.night, this.world.sky.sun, this.world.sky.dir);
    else this.renderer.render(scene, this.camera);
  }
  /** Leave out the finishing pass, for comparisons. */
  plain = false;

  /** Advance everything by dt seconds. Public so tests can step deterministically. */
  tick(real: number) {
    const s = store.get();
    this.t += real;
    if (s.screen === 'garage') return this.garageFrame(real);
    const playing = s.screen === 'play' || s.screen === 'result';
    const idle = this.statics !== null;
    let dt = playing || idle ? real : 0;
    if (!this.settled()) {
      dt = 0;
      this.world.stream.update(this.bike.x, this.bike.z, (this.world.scene.fog as THREE.Fog).far, 3);
    }
    if (this.hitstop > 0) {
      this.hitstop -= real;
      dt *= 0.08;
    }
    const b = this.bike;
    const intents = this.input.read();
    if (playing && !idle && !this.hold) {
      if (this.missions.locked) {
        intents.throttle = 0;
        intents.steer = 0;
        intents.brake = s.screen === 'result' && b.vF > 0.5 ? 1 : 0;
        intents.handbrake = false;
      }
      b.update(dt, intents);
      this.missions.update(dt, b, this.traffic);
    }
    const { ped } = this;
    ped.x = b.x;
    ped.z = b.z;
    ped.vx = b.vel.x;
    ped.vz = b.vel.z;
    this.camera.getWorldDirection(this.look);
    if (dt > 0) {
      this.traffic.update(dt, ped, this.look);
      this.peds.update(dt, ped, this.look);
      this.world.props.updateSignals((n, e) => this.traffic.signal(n, e));
    }
    if (idle) this.statics!();
    else if (dt > 0 || s.screen === 'play') this.rig.update(real, b, this.input, (x, z, y) => this.world.colliders.blocked(x, z, y));
    b.model.rider.visible = this.rig.mode !== 2 || idle;
    this.effects(dt);
    blinkUniform.value = this.t;
    this.camera.getWorldDirection(this.look);
    this.lampUpdate();
    this.world.update(dt, this.camera, b.group.position, b.vel);
    this.traffic.draw(this.camera.position, this.look, Math.min(330, this.world.drawDist), idle || this.rig.mode === 2 ? undefined : b.view);
    this.peds.draw(this.camera.position, this.look);
    this.telemetry(dt, s.screen);
    this.sound(real, intents.horn, playing && !idle);
  }

  /** Dust off the tarmac, tyre smoke in a slide, spray in the rain, and diesel puffs from working engines. */
  private effects(dt: number) {
    const b = this.bike;
    const wet = this.world.sky.rain;
    this.puffT += dt;
    if (dt > 0 && this.puffT > 0.045) {
      this.puffT = 0;
      const sp = Math.abs(b.vF);
      const back = b.model.wheelbase * 0.55;
      const sn = Math.sin(b.view.h);
      const cs = Math.cos(b.view.h);
      const x = b.view.x - sn * back;
      const z = b.view.z - cs * back;
      const y = b.view.y + 0.12;
      if (!b.airborne && sp > 3) {
        const vx = b.vel.x * 0.25;
        const vz = b.vel.z * 0.25;
        if (b.skid > 0.25 && wet < 0.5) this.puffs.emit(b.surface === 'road' ? 'smoke' : 'dust', x, y, z, vx, vz, 0.7 + b.skid * 0.5);
        else if (wet > 0.5 && sp > 6) this.puffs.emit('spray', x, y, z, vx, vz, Math.min(1.6, sp / 16));
        else if (b.surface !== 'road' && wet < 0.5) this.puffs.emit('dust', x, y, z, vx, vz, Math.min(1.5, 0.5 + sp / 16));
      }
      const c = this.camera.position;
      for (const k of this.traffic.cars) {
        if (Math.abs(k.x - c.x) > 55 || Math.abs(k.z - c.z) > 55) continue;
        const r = k.type.len / 2;
        const kx = k.x - Math.sin(k.heading) * r;
        const kz = k.z - Math.cos(k.heading) * r;
        if (wet > 0.5) {
          if (k.v > 5 && Math.random() < 0.3) this.puffs.emit('spray', kx, k.y + 0.2, kz, 0, 0, k.type.wid * 0.7);
        } else if (k.type.big && k.v > 0.3 && k.brake < 0.2 && Math.random() < 0.3) this.puffs.emit('exhaust', kx, k.y + 0.5, kz);
      }
    }
    this.puffs.update(dt, this.renderer.domElement.height, this.camera.fov, this.world.sky.night);
  }

  private lampUpdate() {
    const b = this.bike;
    const n = this.world.sky.night;
    this.lamp.intensity = n > 0.3 ? 80 * n : 0;
    b.model.root.updateWorldMatrix(true, false);
    this.lamp.position.copy(b.model.lamp);
    b.model.root.localToWorld(this.lamp.position);
    this.lamp.target.position.set(b.view.x + Math.sin(b.view.h) * 24, b.view.y - 0.4, b.view.z + Math.cos(b.view.h) * 24);
  }

  private telemetry(dt: number, screen: Screen) {
    const b = this.bike;
    hud.kmh = b.kmh;
    hud.rpm = b.rpm;
    hud.gear = b.vF < -0.3 ? 'R' : b.vF < 0.3 && b.throttle < 0.1 ? 'N' : b.gear;
    hud.x = b.view.x;
    hud.z = b.view.z;
    hud.heading = b.view.h;
    if (screen !== 'play') return;
    const s = store.get();
    if (s.mode === 'free') {
      hud.target = s.waypoint;
      for (const p of this.world.places) {
        if (Math.hypot(p.x - b.x, p.z - b.z) > p.r || s.found.includes(p.id)) continue;
        const found = [...s.found, p.id];
        store.set({ found });
        toast(INFO[p.id]?.conf === 'village' ? `${p.name} (its village)` : p.name, `${p.bn} · ${countFound(found)} of ${this.world.places.length} found`, 'good');
        this.audio.ui('find');
        break;
      }
      if (s.waypoint && Math.hypot(s.waypoint.x - b.x, s.waypoint.z - b.z) < 28) {
        toast('You have arrived', s.waypoint.name, 'good');
        this.audio.ui('check');
        this.setWaypoint(null);
      }
    }
    this.routeT -= dt;
    if (this.routeT <= 0) {
      this.routeT = 0.7;
      const t = hud.target;
      hud.route = t ? this.world.layout.route(b.x, b.z, t.x, t.z) : [];
      const z = zoneAt(b.x, b.z, 15);
      const r = this.world.layout.road(b.x, b.z, 12);
      hud.zone = r?.ref.name || (z ? z.name : r ? 'Village road' : 'Open country');
      const u = unionAt(b.x, b.z);
      hud.union = u ? (u.id === 'municipality' ? u.name : `${u.name} Union`) : 'Outside Laksam Upazila';
      hud.speedLimit = r ? r.ref.label : 0;
    }
    if (hud.target) {
      hud.dist = Math.hypot(hud.target.x - b.x, hud.target.z - b.z);
      // Point along the route a little way ahead rather than straight through houses.
      let aim: { x: number; z: number } = hud.target;
      let best = 1e9;
      let bi = -1;
      hud.route.forEach((p, i) => {
        const d = (p.x - b.x) ** 2 + (p.z - b.z) ** 2;
        if (d < best) {
          best = d;
          bi = i;
        }
      });
      if (bi >= 0 && hud.dist > 25) aim = hud.route[Math.min(hud.route.length - 1, bi + 4)];
      const want = wrapAngle(Math.atan2(aim.x - b.x, aim.z - b.z) - b.view.h);
      hud.bearing += wrapAngle(want - hud.bearing) * Math.min(1, dt * 6);
    }
  }

  private sound(dt: number, horn: boolean, on: boolean) {
    const b = this.bike;
    const r = this.world.railway;
    let bell = 0;
    for (const c of this.world.layout.crossings) if (c.closed) bell = Math.max(bell, 1 - Math.hypot(c.x - b.x, c.z - b.z) / 95);
    const town = Math.max(0, ...SETTLEMENTS.map((k) => (k.kind === 'town' ? clamp(1.25 - Math.hypot(b.x - k.x, b.z - k.z) / (k.r * 1.3), 0, 1) : 0)));
    this.audio.update(dt, {
      rpm: on ? b.rpm : b.spec.idle, load: on ? b.throttle : 0, speed: Math.abs(b.vF), skid: b.skid, horn, rain: this.world.sky.rain, night: this.world.sky.night, town,
      trainD: r.nearest.d, trainPan: this.pan(r.nearest.x, r.nearest.z), bell: Math.max(0, bell), paused: !on,
    });
  }

  private garageFrame(dt: number) {
    if (!this.input.look.held) this.spin += dt * 0.22;
    const c = this.camera;
    const tall = c.aspect < 1.1;
    const d = tall ? 4.6 : 3.3;
    const a = this.spin * 0.6;
    const swing = Math.sin(a) * 0.75 + 0.35;
    c.position.set(Math.sin(swing) * d, 1.25, Math.cos(swing) * d);
    c.up.set(0, 1, 0);
    c.lookAt(this.look.set(0, tall ? 0.15 : 0.45, 0));
    // The spec sheet sits left on desktop and right on short phone screens.
    if (!tall) c.rotateY(this.renderer.domElement.clientHeight <= 560 ? -0.3 : 0.24);
    this.garage.stand.rotation.y = Math.PI / 2 + 0.35;
    if (c.fov !== 46) {
      c.fov = 46;
      c.updateProjectionMatrix();
    }
    this.sound(dt, false, false);
  }

  /** Renderer and simulation numbers for tests and the evidence report. */
  diagnostics() {
    const i = this.renderer.info;
    return {
      calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length ?? 0,
      fps: Math.round(hud.fps), scale: this.scale, pixelRatio: this.renderer.getPixelRatio(),
      colliders: this.world.colliders.all.size, chunks: this.world.stream.chunks.size, cars: this.traffic.cars.length, peds: this.peds.peds.length,
      physics: { engine: 'custom', timestep: 1 / 120 },
    };
  }
}
