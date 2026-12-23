import { useSyncExternalStore } from 'react';
import type { BikeLook } from './vehicles/bikes.ts';
import type { TimeOfDay } from './world/Sky.ts';

export type Screen = 'loading' | 'menu' | 'modes' | 'garage' | 'settings' | 'map' | 'help' | 'play' | 'paused' | 'result';
export type Quality = 'low' | 'medium' | 'high';
export type ModeId = 'free' | 'checkpoint' | 'traffic' | 'trial';
export interface Settings {
  quality: Quality; adaptive: boolean; time: TimeOfDay; /** Time passes while you ride. */ cycle: boolean; rain: boolean; /** Paint and extras, by bike. */ looks: Record<string, BikeLook>; master: number; engine: number; world: number; reduced: boolean; touch: 'auto' | 'on' | 'off'; traffic: 'light' | 'normal' | 'busy';
}
export interface Result {
  mode: ModeId; won: boolean; title: string; medal: 'gold' | 'silver' | 'bronze' | null; stats: [string, string][]; best: boolean;
}
export interface State {
  screen: Screen; back: Screen; loading: { label: string; k: number }; error: string | null;
  mode: ModeId; bike: string; settings: Settings; toast: { id: number; text: string; sub?: string; tone: 'info' | 'good' | 'bad' } | null;
  count: number | null; result: Result | null; found: string[]; best: Partial<Record<ModeId, number>>; waypoint: { x: number; z: number; name: string } | null;
  /** Name of the place whose surroundings are being built, while the rider waits. */
  arriving: string | null;
}

const KEY = 'laksam-rider-v1';
const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const defaults: Settings = { quality: coarse ? 'low' : 'medium', adaptive: true, time: 'day', cycle: true, rain: false, looks: {}, master: 0.8, engine: 0.75, world: 0.85, reduced: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, touch: 'auto', traffic: 'normal' };

/** `best` holds times from the first, invented map. They are kept, but the new routes score separately in `best2`. */
function load(): Partial<Pick<State, 'bike' | 'settings' | 'found' | 'best'>> & { best2?: State['best'] } {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {}; // Corrupt or blocked storage: start fresh.
  }
}
const saved = load();
let state: State = {
  screen: 'loading', back: 'menu', loading: { label: 'Starting', k: 0 }, error: null, mode: 'free', bike: saved.bike ?? 'junction',
  settings: { ...defaults, ...saved.settings }, toast: null, count: null, result: null, found: saved.found ?? [], best: saved.best2 ?? {}, waypoint: null, arriving: null,
};
const subs = new Set<() => void>();

export const store = {
  get: () => state,
  set(p: Partial<State>) {
    state = { ...state, ...p };
    if (p.bike || p.settings || p.found || p.best) {
      try {
        localStorage.setItem(KEY, JSON.stringify({ bike: state.bike, settings: state.settings, found: state.found, best: saved.best, best2: state.best }));
      } catch {
        // Private mode: progress simply is not kept.
      }
    }
    subs.forEach((f) => f());
  },
  sub(f: () => void) {
    subs.add(f);
    return () => void subs.delete(f);
  },
};
export const useStore = () => useSyncExternalStore(store.sub, store.get);
let toastId = 0;
export function toast(text: string, sub?: string, tone: 'info' | 'good' | 'bad' = 'info') {
  store.set({ toast: { id: ++toastId, text, sub, tone } });
}

/** Per-frame numbers the HUD reads directly, bypassing React renders. */
export const hud = {
  kmh: 0, gear: 1 as number | 'R' | 'N', rpm: 0, redline: 9000, x: 0, z: 0, heading: 0, time: 0, limit: 0, cp: 0, cps: 0, safety: 100, passes: 0,
  target: null as { x: number; z: number } | null, dist: 0, bearing: 0, zone: '', union: '', route: [] as { x: number; z: number }[], fps: 0, speedLimit: 0,
};
