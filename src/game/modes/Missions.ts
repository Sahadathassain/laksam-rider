import * as THREE from 'three';
import { newSample, type Path } from '../core/Path.ts';
import { hud, store, toast, type ModeId, type Result } from '../store.ts';
import type { Edge, Layout } from '../world/Layout.ts';
import { placeById, ROUTES } from '../world/mapData.ts';
import type { Traffic } from '../traffic/Traffic.ts';
import type { PlayerBike } from '../vehicles/PlayerBike.ts';

export interface ModeInfo { id: ModeId; name: string; bn: string; text: string; goal: string }
export const MODES: ModeInfo[] = [
  { id: 'free', name: 'Free Ride', bn: 'মুক্ত ভ্রমণ', text: 'No clock and no rules. Ride all of Laksam Upazila and find its towns, villages and landmarks.', goal: 'Every union to explore' },
  { id: 'checkpoint', name: 'Checkpoint Challenge', bn: 'চেকপয়েন্ট', text: 'From the bypass to the Nawab house at Paschimgaon and back.', goal: 'Gold under 3:20' },
  { id: 'traffic', name: 'Traffic Challenge', bn: 'ট্রাফিক', text: 'Rush hour around Jagannath Dighi. Hits and red lights cost safety points.', goal: 'Gold at 90 safety' },
  { id: 'trial', name: 'Time Trial', bn: 'টাইম ট্রায়াল', text: 'Flat out from the southern highway to the northern edge of town.', goal: 'Finish in 4:00' },
];
export const RULES = {
  checkpoint: { cps: 12, gold: 260, silver: 320, limit: 0 },
  traffic: { cps: 8, gold: 90, silver: 70, limit: 0 },
  trial: { cps: 13, gold: 165, silver: 195, limit: 240 },
} as const;
export const COST = { vehicle: 20, wall: 8, person: 25, red: 15 };
export const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

interface Gate { x: number; y: number; z: number; h: number; hw: number }

/** Mission flow: countdown, gates, scoring, medals. */
export class Missions {
  L: Layout;
  mode: ModeId = 'free';
  gates: Gate[] = [];
  path: Path | null = null;
  state: 'idle' | 'count' | 'run' | 'done' = 'idle';
  private t = 0;
  private count = 0;
  private arch: THREE.Group;
  private beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private lastAlong = 1;
  private lastRed = { edge: null as Edge | null, d: 0 };
  onSound: (k: 'check' | 'win' | 'fail' | 'warn' | 'click') => void = () => {};

  constructor(scene: THREE.Scene, L: Layout) {
    this.L = L;
    // A bamboo-and-cloth "toron", the festive gate put up across Bangladeshi roads.
    this.arch = new THREE.Group();
    const cloth = document.createElement('canvas');
    cloth.width = 1024;
    cloth.height = 128;
    const c = cloth.getContext('2d')!;
    c.fillStyle = '#c8352b';
    c.fillRect(0, 0, 1024, 128);
    c.fillStyle = '#f4b81d';
    c.fillRect(0, 0, 1024, 14);
    c.fillRect(0, 114, 1024, 14);
    c.fillStyle = '#fff';
    c.font = '800 76px "Anek Bangla Variable", "Nirmala UI", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('চেকপয়েন্ট', 512, 68);
    const tex = new THREE.CanvasTexture(cloth);
    tex.colorSpace = THREE.SRGBColorSpace;
    const bm = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 });
    const pole = new THREE.MeshLambertMaterial({ color: 0xc9a457 });
    const flower = new THREE.MeshLambertMaterial({ color: 0xf59a12, emissive: 0xf59a12, emissiveIntensity: 0.35 });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.1), bm);
    banner.position.y = 5;
    const back = banner.clone();
    back.rotation.y = Math.PI;
    back.position.z = -0.03;
    this.arch.add(banner, back);
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 6, 8).translate(0, 2.8, 0), pole);
      p.position.x = s;
      p.name = 'pole';
      this.arch.add(p);
    }
    for (let i = 0; i <= 14; i++) {
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), flower);
      f.name = 'flower';
      f.userData.u = (i / 14) * 2 - 1;
      this.arch.add(f);
    }
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 60, 16, 1, true).translate(0, 30, 0),
      new THREE.MeshBasicMaterial({ color: 0xffc232, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }),
    );
    scene.add(this.arch, this.beam);
    this.show(null);
  }

  private show(g: Gate | null) {
    this.arch.visible = this.beam.visible = !!g;
    if (!g) return;
    this.arch.position.set(g.x, g.y, g.z);
    this.arch.rotation.y = g.h + Math.PI;
    const w = g.hw + 1.2;
    for (const m of this.arch.children) {
      if (m.name === 'pole') m.position.x = Math.sign(m.position.x) * w;
      else if (m.name === 'flower') m.position.set(m.userData.u * w, 5.75 - (1 - m.userData.u ** 2) * 0.45, 0);
      else m.scale.x = w;
    }
    this.beam.position.set(g.x, g.y, g.z);
  }

  start(mode: ModeId): { x: number; z: number; h: number } {
    this.mode = mode;
    this.t = 0;
    hud.time = 0;
    hud.safety = 100;
    hud.passes = 0;
    hud.cp = hud.cps = hud.limit = 0;
    hud.target = null;
    hud.route = [];
    this.lastRed.edge = null;
    this.lastAlong = 1;
    this.gates = [];
    this.path = null;
    this.show(null);
    if (mode === 'free') {
      this.state = 'idle';
      store.set({ count: null });
      const st = placeById('station');
      const r = this.L.road(st.x, st.z, 120)!;
      const o = r.path.at(Math.max(r.ref.a.R + 4, Math.min(r.path.length - r.ref.b.R - 4, r.s)));
      return { x: o.x + o.tz * 1.7, z: o.z - o.tx * 1.7, h: o.heading };
    }
    const R = RULES[mode];
    const p = (this.path = this.L.chain(ROUTES[mode]));
    const o = newSample();
    for (let i = 1; i <= R.cps; i++) {
      p.at(Math.min(p.length - 14, (p.length * i) / R.cps), o);
      const near = this.L.road(o.x, o.z, 12);
      this.gates.push({ x: o.x, y: o.y, z: o.z, h: o.heading, hw: near ? near.ref.hw : 4 });
    }
    hud.cps = R.cps;
    hud.limit = R.limit;
    this.state = 'count';
    this.count = 3.99;
    this.aim();
    p.at(16, o);
    return { x: o.x + o.tz * 1.8, z: o.z - o.tx * 1.8, h: o.heading };
  }

  stop() {
    this.state = 'idle';
    this.gates = [];
    this.show(null);
    store.set({ count: null });
  }

  private aim() {
    const g = this.gates[hud.cp];
    this.show(g ?? null);
    hud.target = g ?? null;
  }

  get locked() {
    return this.state === 'count' || this.state === 'done';
  }

  penalty(kind: keyof typeof COST) {
    if (this.state !== 'run' || this.mode !== 'traffic') return;
    hud.safety = Math.max(0, hud.safety - COST[kind]);
    const text = { vehicle: 'Hit a vehicle', wall: 'Clipped something', person: 'Too close to people', red: 'Ran a red light' }[kind];
    toast(text, `Safety −${COST[kind]}`, 'bad');
    this.onSound('warn');
    if (hud.safety <= 0) this.finish(false, 'Safety ran out');
  }

  private finish(won: boolean, why?: string) {
    this.state = 'done';
    this.show(null);
    hud.target = null;
    const m = this.mode as Exclude<ModeId, 'free'>;
    const R = RULES[m];
    const score = m === 'traffic' ? hud.safety + hud.passes : this.t;
    let medal: Result['medal'] = null;
    if (won) medal = m === 'traffic' ? (hud.safety >= R.gold ? 'gold' : hud.safety >= R.silver ? 'silver' : 'bronze') : this.t <= R.gold ? 'gold' : this.t <= R.silver ? 'silver' : 'bronze';
    const old = store.get().best[m];
    const best = won && (old === undefined || (m === 'traffic' ? score > old : score < old));
    const stats: [string, string][] = [['Time', clock(this.t)], ['Checkpoints', `${hud.cp} of ${hud.cps}`]];
    if (m === 'traffic') stats.push(['Safety', String(hud.safety)], ['Clean passes', String(hud.passes)]);
    if (m === 'trial') stats.push(['Limit', clock(R.limit)]);
    const top = best ? score : old;
    if (top !== undefined) stats.push(['Your best', m === 'traffic' ? `${top} points` : clock(top)]);
    this.onSound(won ? 'win' : 'fail');
    store.set({
      result: { mode: m, won, title: won ? 'Route complete' : (why ?? 'Out of time'), medal, stats, best },
      best: best ? { ...store.get().best, [m]: score } : store.get().best,
      screen: 'result',
    });
  }

  update(dt: number, b: PlayerBike, traffic: Traffic) {
    if (this.state === 'count') {
      const was = Math.ceil(this.count - 0.99);
      this.count -= dt;
      const now = Math.ceil(this.count - 0.99);
      if (now !== was || store.get().count === null) {
        store.set({ count: Math.max(0, now) });
        this.onSound(now > 0 ? 'click' : 'check');
      }
      if (this.count <= 0.99) {
        this.state = 'run';
        setTimeout(() => store.set({ count: null }), 700);
      }
      return;
    }
    if (this.state !== 'run') return;
    this.t += dt;
    hud.time = this.t;
    this.beam.material.opacity = 0.13 + 0.05 * Math.sin(this.t * 4);
    const g = this.gates[hud.cp];
    if (g) {
      const dx = b.x - g.x;
      const dz = b.z - g.z;
      const along = dx * Math.sin(g.h) + dz * Math.cos(g.h);
      const across = Math.abs(dx * Math.cos(g.h) - dz * Math.sin(g.h));
      // Also counts a gate passed while sliding or being put back on the road.
      const jumped = this.lastAlong < 0 && along >= 0 && along - this.lastAlong < 25;
      this.lastAlong = along;
      if ((Math.abs(along) < 3.5 || jumped) && across < g.hw + 8) {
        hud.cp++;
        this.onSound('check');
        if (hud.cp >= this.gates.length) {
          this.finish(true);
          return;
        }
        this.aim();
        this.lastAlong = 1;
      }
    }
    if (hud.limit && this.t >= hud.limit) {
      this.finish(false, 'Out of time');
      return;
    }
    if (this.mode === 'traffic') this.watch(b, traffic);
  }

  /** Red lights and clean overtakes. */
  private watch(b: PlayerBike, traffic: Traffic) {
    const r = this.L.road(b.x, b.z, 8);
    if (r) {
      const e = r.ref;
      const o = e.path.at(r.s);
      const fwd = Math.cos(o.heading - b.heading) > 0;
      const n = fwd ? e.b : e.a;
      const d = (fwd ? e.path.length - r.s : r.s) - n.R - 3.4;
      if (n.signal && this.lastRed.edge === e && this.lastRed.d > 0 && d <= 0 && this.lastRed.d < 6 && b.vF > 1.5 && traffic.signal(n, e) === 0) this.penalty('red');
      this.lastRed.edge = e;
      this.lastRed.d = d;
    }
    const sn = Math.sin(b.heading);
    const cs = Math.cos(b.heading);
    for (const c of traffic.cars) {
      if (c.passed) continue;
      const dx = c.x - b.x;
      const dz = c.z - b.z;
      const f = dx * sn + dz * cs;
      const l = Math.abs(dx * cs - dz * sn);
      if (f < -c.type.len / 2 && f > -c.type.len / 2 - 2.5 && l < 4 && c.v > 1 && b.vF > c.v + 1 && Math.cos(c.heading - b.heading) > 0.7 && c.hold <= 0) {
        c.passed = true;
        hud.passes++;
      }
    }
  }
}
