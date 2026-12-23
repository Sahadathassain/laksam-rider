import { useCallback, useEffect, useRef, useState } from 'react';
import type { Game } from '../game/Game.ts';
import { hud, store, useStore } from '../game/store.ts';
import { countFound, HX, HZ, toGeo, type Place } from '../game/world/mapData.ts';
import { Panel } from './kit.tsx';
import { baseMap, drawRider, drawRoute, KIND, MAP } from './mapDraw.ts';

const FONT = '"Anek Bangla Variable"';
/** Named first when the whole map is on screen. */
const MAJOR = new Set(['station', 'bazar', 'dighi', 'health', 'nawabbari', 'college', 'stadium', 'fatehpur', 'parishad']);

export function MapScreen({ game }: { game: Game }) {
  const s = useStore();
  const ref = useRef<HTMLCanvasElement>(null);
  /** Centre in metres and zoom in CSS pixels per metre; 0 means "fit". */
  const view = useRef({ x: 0, z: 0, k: 0 });
  const [pick, setPick] = useState<Place | null>(null);
  const places = game.world.places;
  const riding = s.back === 'paused' || s.back === 'play';
  const canSet = riding && s.mode === 'free';
  const w = s.waypoint;

  const draw = useCallback(() => {
    const c = ref.current;
    if (!c || !c.clientWidth) return;
    const dpr = Math.min(2, devicePixelRatio);
    const W = c.clientWidth;
    const H = c.clientHeight;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    const v = view.current;
    const fit = Math.min(W / (HX * 2), H / (HZ * 2));
    v.k = Math.min(1.6, Math.max(fit, v.k));
    // Keep the area on screen; centre any side with room to spare.
    const lx = Math.max(0, HX - W / 2 / v.k);
    const lz = Math.max(0, HZ - H / 2 / v.k);
    v.x = Math.max(-lx, Math.min(lx, v.x));
    v.z = Math.max(-lz, Math.min(lz, v.z));
    const x = c.getContext('2d')!;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = MAP.land;
    x.fillRect(0, 0, c.width, c.height);
    x.setTransform(v.k * dpr, 0, 0, v.k * dpr, (W / 2 - v.x * v.k) * dpr, (H / 2 - v.z * v.k) * dpr);
    x.drawImage(baseMap(game.world), -HX, -HZ, HX * 2, HZ * 2);
    const u = 1 / v.k; // one CSS pixel
    const text = (t: string, px: number, pz: number, size: number, fill: string, edge: string, align: CanvasTextAlign = 'center') => {
      x.font = `700 ${size * u}px ${FONT}`;
      x.textAlign = align;
      x.textBaseline = 'middle';
      x.lineJoin = 'round';
      x.lineWidth = size * 0.3 * u;
      x.strokeStyle = edge;
      x.setLineDash([]);
      x.strokeText(t, px, pz);
      x.fillStyle = fill;
      x.fillText(t, px, pz);
    };
    // Street names, once there is room for them.
    if (v.k > 0.3) {
      const seen = new Map<string, number[]>();
      for (const e of [...game.world.layout.edges].sort((a, b) => b.path.length - a.path.length)) {
        if (!e.name || e.path.length * v.k < 60) continue;
        const o = e.path.at(e.path.length / 2);
        const at = seen.get(e.name) ?? [];
        if (at.some((d, i) => i % 2 === 0 && Math.hypot(d - o.x, at[i + 1] - o.z) < 420)) continue;
        seen.set(e.name, [...at, o.x, o.z]);
        let a = Math.atan2(o.tz, o.tx);
        if (Math.abs(a) > Math.PI / 2) a += Math.PI;
        x.save();
        x.translate(o.x, o.z);
        x.rotate(a);
        text(e.name, 0, 0, 12, '#1a221c', 'rgba(255,255,255,.85)');
        x.restore();
      }
    }
    const b = game.bike;
    const goal = riding ? (w ?? hud.target) : null;
    if (goal) drawRoute(x, game.world.layout.route(b.x, b.z, goal.x, goal.z), 5 * u);
    // Names are placed in order of importance and dropped where they would overlap; zooming in brings them back.
    const taken: number[][] = [];
    const order = [...places].sort((a, b) => Number(b === pick) - Number(a === pick) || Number(!!b.bn && MAJOR.has(b.id)) - Number(!!a.bn && MAJOR.has(a.id)));
    for (const p of order) {
      const on = s.found.includes(p.id);
      const r = (pick === p ? 10 : 7) * u;
      x.beginPath();
      if (p.osm) x.arc(p.x, p.z, r, 0, 7);
      else x.rect(p.x - r, p.z - r, r * 2, r * 2);
      x.fillStyle = KIND[p.kind][0];
      x.fill();
      x.lineWidth = 3 * u;
      x.strokeStyle = on ? '#f5b81c' : '#fff';
      x.setLineDash(p.osm ? [] : [4 * u, 3 * u]);
      x.stroke();
      const right = (p.x - v.x) * v.k > W * 0.12;
      x.font = `700 ${14 * u}px ${FONT}`;
      const tw = x.measureText(p.name).width + 20 * u;
      const box = [right ? p.x - tw : p.x, p.z - 9 * u, right ? p.x : p.x + tw, p.z + 9 * u];
      if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue;
      taken.push(box);
      text(p.name, p.x + (right ? -13 : 13) * u, p.z, 14, '#fff', '#0a1711', right ? 'right' : 'left');
    }
    if (goal) {
      x.beginPath();
      x.setLineDash([]);
      x.arc(goal.x, goal.z, 13 * u, 0, 7);
      x.lineWidth = 4 * u;
      x.strokeStyle = '#d8402f';
      x.stroke();
    }
    if (riding) drawRider(x, b.x, b.z, b.heading, 14 * u);
    // Scale bar
    const bar = [1000, 500, 200, 100].find((m) => m * v.k < W * 0.4) ?? 100;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.fillStyle = 'rgba(10,23,17,.75)';
    x.fillRect(8, H - 32, bar * v.k + 16, 24);
    x.fillStyle = '#fff';
    x.fillRect(16, H - 14, bar * v.k, 2);
    x.font = `600 12px ${FONT}`;
    x.textAlign = 'left';
    x.textBaseline = 'alphabetic';
    x.fillText(bar >= 1000 ? '1 km' : `${bar} m`, 16, H - 18);
  }, [game, places, s.found, w, riding, pick]);

  useEffect(() => {
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, [draw]);

  const zoom = useCallback((f: number, px?: number, py?: number) => {
    const c = ref.current!;
    const v = view.current;
    const dx = (px ?? c.clientWidth / 2) - c.clientWidth / 2;
    const dy = (py ?? c.clientHeight / 2) - c.clientHeight / 2;
    const old = v.k;
    v.k = Math.min(1.6, Math.max(Math.min(c.clientWidth / (HX * 2), c.clientHeight / (HZ * 2)), v.k * f));
    v.x += dx / old - dx / v.k;
    v.z += dy / old - dy / v.k;
    draw();
  }, [draw]);

  // Drag to pan, pinch or wheel to zoom, tap to choose.
  useEffect(() => {
    const c = ref.current!;
    const pts = new Map<number, { x: number; y: number }>();
    let moved = 0;
    const at = (e: PointerEvent | WheelEvent) => {
      const r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const down = (e: PointerEvent) => {
      c.setPointerCapture(e.pointerId);
      if (!pts.size) moved = 0;
      pts.set(e.pointerId, at(e));
    };
    const move = (e: PointerEvent) => {
      const a = pts.get(e.pointerId);
      if (!a) return;
      const b = at(e);
      const other = [...pts.entries()].find(([id]) => id !== e.pointerId)?.[1];
      moved += Math.hypot(b.x - a.x, b.y - a.y);
      pts.set(e.pointerId, b);
      if (other) {
        moved = 99;
        const d0 = Math.hypot(a.x - other.x, a.y - other.y) || 1;
        zoom(Math.hypot(b.x - other.x, b.y - other.y) / d0, (b.x + other.x) / 2, (b.y + other.y) / 2);
      } else {
        view.current.x -= (b.x - a.x) / view.current.k;
        view.current.z -= (b.y - a.y) / view.current.k;
        draw();
      }
    };
    const up = (e: PointerEvent) => {
      const had = pts.delete(e.pointerId);
      if (!had || moved > 6 || pts.size || e.type === 'pointercancel') return;
      const v = view.current;
      const q = at(e);
      const x = v.x + (q.x - c.clientWidth / 2) / v.k;
      const z = v.z + (q.y - c.clientHeight / 2) / v.k;
      const near = [...places].sort((m, n) => Math.hypot(m.x - x, m.z - z) - Math.hypot(n.x - x, n.z - z))[0];
      if (Math.hypot(near.x - x, near.z - z) * v.k < 22) {
        setPick(near);
        if (canSet) game.setWaypoint({ x: near.x, z: near.z, name: near.name });
        return;
      }
      setPick(null);
      if (!canSet) return;
      const road = game.world.layout.road(x, z, 200);
      if (road) {
        const o = road.ref.path.at(road.s);
        game.setWaypoint({ x: o.x, z: o.z, name: road.ref.name || 'Marked spot' });
      }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const q = at(e);
      zoom(Math.exp(-e.deltaY * 0.0016), q.x, q.y);
    };
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', wheel, { passive: false });
    return () => {
      c.removeEventListener('pointerdown', down);
      c.removeEventListener('pointermove', move);
      c.removeEventListener('pointerup', up);
      c.removeEventListener('pointercancel', up);
      c.removeEventListener('wheel', wheel);
    };
  }, [canSet, draw, game, places, zoom]);

  const show = (p: Place) => {
    const cur = pick === p;
    setPick(cur ? null : p);
    if (canSet) game.setWaypoint(cur ? null : { x: p.x, z: p.z, name: p.name });
    if (!cur) {
      const v = view.current;
      v.k = Math.max(v.k, 0.35);
      v.x = p.x;
      v.z = p.z;
    }
    game.audio.ui('click');
  };
  const btn = 'plate grid size-11 place-items-center text-2xl font-bold hover:bg-sign';

  return (
    <Panel title="Map" bn="মানচিত্র" onBack={() => game.closePanel()} wide>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <div className="relative">
            <canvas ref={ref} role="img" aria-label="Map of the riding area" className={`block h-[min(68vh,46rem)] w-full touch-none rounded-md border-2 border-white/85 ${canSet ? 'cursor-crosshair' : 'cursor-grab'}`} />
            <div className="absolute top-2 right-2 flex flex-col gap-1.5">
              <button className={btn} aria-label="Zoom in" onClick={() => zoom(1.6)}>+</button>
              <button className={btn} aria-label="Zoom out" onClick={() => zoom(1 / 1.6)}>−</button>
              {riding && <button className={btn} aria-label="Show my position" onClick={() => { view.current = { x: game.bike.x, z: game.bike.z, k: Math.max(0.5, view.current.k) }; draw(); }}><svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></svg></button>}
            </div>
          </div>
          <p className="mt-1.5 text-base text-white/85">Map data © <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></p>
        </div>
        <div>
          <p className="text-lg leading-snug">{canSet ? 'Pick a place, or tap the map, to get directions.' : riding ? 'The red line leads to your next checkpoint.' : `${countFound(s.found)} of ${places.length} places found. Ride near one to add it.`}</p>
          {canSet && w && <button onClick={() => { store.set({ back: 'play' }); game.go('play'); }} className="mt-3 min-h-12 w-full rounded-md bg-gold text-xl font-bold text-ink hover:bg-[#ffcb3f]">Ride there</button>}
          <ul className="mt-3 border-t-2 border-white/85">
            {places.map((p) => {
              const on = s.found.includes(p.id);
              const cur = pick === p || w?.name === p.name;
              const [lat, lon] = toGeo(p.x, p.z);
              return (
                <li key={p.id} className={`border-b border-white/30 ${cur ? 'bg-black/30' : ''}`}>
                  <button className="flex min-h-11 w-full items-center gap-3 px-2 text-left hover:bg-white/15" aria-pressed={cur} onClick={() => show(p)}>
                    <span className={`size-4 shrink-0 border-[3px] ${p.osm ? 'rounded-full' : ''} ${on ? 'border-gold' : 'border-white'}`} style={{ background: KIND[p.kind][0] }} aria-hidden="true" />
                    <span className="text-lg leading-tight font-semibold">{p.name}</span>
                    <span lang="bn" className="ml-auto text-right text-base text-white/85">{p.bn}</span>
                    <span className="sr-only">{on ? 'Found' : 'Not found yet'}</span>
                  </button>
                  {pick === p && (
                    <div className="px-2 pb-2 pl-9 text-base leading-snug">
                      <p>{p.note}</p>
                      <p className="text-white/85">{KIND[p.kind][1]}. {p.osm ? 'Position from OpenStreetMap.' : 'Approximate position.'} <span className="tnum">{lat.toFixed(5)}, {lon.toFixed(5)}</span></p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-base leading-snug text-white/85">Round markers come from OpenStreetMap. A square, dashed marker is approximate. A gold ring means you have been there. A red cross is a level crossing. Dark shapes are mapped buildings; the other buildings, the animals and the traffic lights are modelled for the game.</p>
        </div>
      </div>
    </Panel>
  );
}
