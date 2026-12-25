import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Game } from '../game/Game.ts';
import { hud, store, useStore } from '../game/store.ts';
import { BUILT } from '../game/world/derived.ts';
import { countFound, toGeo, UNIONS, X0, X1, Z0, Z1, type Place } from '../game/world/mapData.ts';
import { CHECK, INFO, UNPLACED, type Conf } from '../game/world/institutions.ts';
import type { PlaceKind } from '../game/world/places.ts';
import { Panel } from './kit.tsx';
import { CLOSE, drawMap, drawPlace, drawRider, drawRoute, drawUnions, FILTERS, ICON, KIND, MAP } from './mapDraw.ts';

const FONT = '"Anek Bangla Variable"';
/** Named first when the whole map is on screen. */
const MAJOR = new Set(['station', 'bazar', 'dighi', 'health', 'nawabbari', 'college', 'stadium', 'fatehpur', 'parishad']);
const CX = (X0 + X1) / 2;
const CZ = (Z0 + Z1) / 2;
const fitOf = (c: HTMLCanvasElement) => Math.min(c.clientWidth / (X1 - X0), c.clientHeight / (Z1 - Z0));
const UNION = new Map(UNIONS.map((u) => [u.id as string, u]));
const unionOf = (p: Place) => p.union ?? 'municipality';
const confOf = (p: Place): Conf => INFO[p.id]?.conf ?? (p.osm ? 'exact' : p.ov || p.wd ? 'listed' : 'approximate');
const WHERE: Record<Conf, string> = {
  exact: 'Position from OpenStreetMap.',
  surveyed: 'Position from a government GPS survey at the school.',
  listed: 'Position from public listings, within some tens of metres.',
  approximate: 'Approximate position.',
  village: 'Exact position not known: the marker shows only its village or compound.',
};
function Mark({ kind, conf, on }: { kind: PlaceKind; conf?: Conf; on?: boolean }) {
  const sure = conf === 'exact' || conf === 'surveyed' || conf === 'listed';
  return (
    <span className={`grid size-7 shrink-0 place-items-center border-2 ${conf === 'approximate' ? 'rounded-[3px]' : 'rounded-full'} ${sure ? '' : 'border-dashed'} ${on ? 'border-gold' : 'border-white'}`} style={{ background: KIND[kind][0] }} aria-hidden="true">
      <svg viewBox="0 0 24 24" className="size-4" fill="#fff" fillRule="evenodd"><path d={ICON[kind]} /></svg>
    </span>
  );
}
const fold = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

export function MapScreen({ game }: { game: Game }) {
  const s = useStore();
  const ref = useRef<HTMLCanvasElement>(null);
  /** Centre in metres and zoom in CSS pixels per metre; 0 means "fit". */
  const view = useRef({ x: CX, z: CZ, k: 0 });
  const [pick, setPick] = useState<Place | null>(null);
  const [area, setArea] = useState<string | null>(null);
  const [find, setFind] = useState('');
  const [only, setOnly] = useState<PlaceKind | null>(null);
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
    const fit = fitOf(c);
    v.k = Math.min(1.6, Math.max(fit, v.k));
    // Keep the area on screen; centre any side with room to spare.
    const lx = Math.max(0, (X1 - X0) / 2 - W / 2 / v.k);
    const lz = Math.max(0, (Z1 - Z0) / 2 - H / 2 / v.k);
    v.x = CX + Math.max(-lx, Math.min(lx, v.x - CX));
    v.z = CZ + Math.max(-lz, Math.min(lz, v.z - CZ));
    const x = c.getContext('2d')!;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = MAP.land;
    x.fillRect(0, 0, c.width, c.height);
    x.setTransform(v.k * dpr, 0, 0, v.k * dpr, (W / 2 - v.x * v.k) * dpr, (H / 2 - v.z * v.k) * dpr);
    const u = 1 / v.k; // one CSS pixel
    const ex = { x0: v.x - (W / 2) * u, x1: v.x + (W / 2) * u, z0: v.z - (H / 2) * u, z1: v.z + (H / 2) * u };
    const inView = (px: number, pz: number) => px > ex.x0 && px < ex.x1 && pz > ex.z0 && pz < ex.z1;
    drawMap(x, game.world, ex, v.k, () => ref.current && again.current());
    drawUnions(x, u, area);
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
        if (!inView(o.x, o.z)) continue;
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
    if (v.k < CLOSE) for (const k of UNIONS) {
      const box = k.ring.reduce((m, [a, b]) => [Math.min(m[0], a), Math.min(m[1], b), Math.max(m[2], a), Math.max(m[3], b)], [1e9, 1e9, -1e9, -1e9]);
      const [mx, mz] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
      const label = k.id === 'municipality' ? 'Laksam town' : k.id === 'mudaffarganj' ? 'Mudaffarganj N, S' : k.name;
      x.font = `700 ${15 * u}px ${FONT}`;
      const tw = x.measureText(label).width / 2;
      taken.push([mx - tw, mz - 9 * u, mx + tw, mz + 9 * u]);
      text(label, mx, mz, 15, k.id === area ? '#ffd24a' : '#fff', '#0a1711');
    }
    // From far out only the main places are marked, so the roads stay readable.
    const order = [...places].filter((p) => inView(p.x, p.z) && (only ? p.kind === only || p === pick : v.k >= 0.14 || p === pick || s.found.includes(p.id) || MAJOR.has(p.id) || p.kind === 'market' || p.kind === 'railway')).sort((a, b) => Number(b === pick) - Number(a === pick) || Number(!!b.bn && MAJOR.has(b.id)) - Number(!!a.bn && MAJOR.has(a.id)));
    for (const p of order) {
      const on = s.found.includes(p.id);
      const conf = confOf(p);
      const r = (pick === p ? 14 : v.k < 0.1 ? (only ? 7 : 4.5) : 10) * u;
      if (pick === p && (conf === 'village' || conf === 'approximate')) {
        // How far off the marker may be.
        x.beginPath();
        x.arc(p.x, p.z, INFO[p.id]?.acc ?? 200, 0, 7);
        x.fillStyle = 'rgba(255,255,255,.2)';
        x.fill();
      }
      drawPlace(x, p.x, p.z, r, u, p.kind, conf, on ? '#f5b81c' : '#fff');
      const right = (p.x - v.x) * v.k > W * 0.12;
      x.font = `700 ${14 * u}px ${FONT}`;
      const two = pick === p || v.k > 0.45;
      const tw = Math.max(x.measureText(p.name).width, two ? x.measureText(p.bn).width : 0) + 24 * u;
      const box = [right ? p.x - tw : p.x, p.z - 9 * u, right ? p.x : p.x + tw, p.z + (two ? 25 : 9) * u];
      if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue;
      taken.push(box);
      const tx = p.x + (right ? -1 : 1) * (r + 5 * u);
      text(p.name, tx, p.z, 14, '#fff', '#0a1711', right ? 'right' : 'left');
      if (two) text(p.bn, tx, p.z + 16 * u, 13, '#ffd24a', '#0a1711', right ? 'right' : 'left');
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
    const bar = [5000, 2000, 1000, 500, 200, 100].find((m) => m * v.k < W * 0.4) ?? 100;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.fillStyle = 'rgba(10,23,17,.75)';
    x.fillRect(8, H - 32, bar * v.k + 16, 24);
    x.fillStyle = '#fff';
    x.fillRect(16, H - 14, bar * v.k, 2);
    x.font = `600 12px ${FONT}`;
    x.textAlign = 'left';
    x.textBaseline = 'alphabetic';
    x.fillText(bar >= 1000 ? `${bar / 1000} km` : `${bar} m`, 16, H - 18);
  }, [game, places, s.found, w, riding, pick, area, only]);
  const again = useRef(draw);
  again.current = draw;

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
    v.k = Math.min(1.6, Math.max(fitOf(c), v.k * f));
    v.x += dx / old - dx / v.k;
    v.z += dy / old - dy / v.k;
    draw();
  }, [draw]);

  // Drag to pan, pinch or wheel to zoom, tap to choose.
  const now = useRef({ pick, only });
  now.current = { pick, only };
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
      // Several schools can share one village marker: tapping again goes through them.
      const { pick, only } = now.current;
      const close = places.filter((m) => (!only || m.kind === only) && Math.hypot(m.x - x, m.z - z) * v.k < 22).sort((m, n) => Math.hypot(m.x - x, m.z - z) - Math.hypot(n.x - x, n.z - z));
      const near = close[pick && close.includes(pick) ? (close.indexOf(pick) + 1) % close.length : 0];
      if (near) {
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
  const showUnion = (id: string) => {
    const on = area === id ? null : id;
    setArea(on);
    setPick(null);
    const c = ref.current!;
    if (!on) view.current = { x: CX, z: CZ, k: 0 };
    else {
      const b = UNION.get(id)!.ring.reduce((m, [a, e]) => [Math.min(m[0], a), Math.min(m[1], e), Math.max(m[2], a), Math.max(m[3], e)], [1e9, 1e9, -1e9, -1e9]);
      view.current = { x: (b[0] + b[2]) / 2, z: (b[1] + b[3]) / 2, k: 0.92 * Math.min(c.clientWidth / (b[2] - b[0]), c.clientHeight / (b[3] - b[1])) };
    }
    game.audio.ui('click');
  };
  /** Named roads take part in the search too. */
  const roads = useMemo(() => {
    const m = new Map<string, { x: number; z: number; len: number }>();
    for (const e of game.world.layout.edges) {
      if (!e.name || (m.get(e.name)?.len ?? 0) > e.path.length) continue;
      const o = e.path.at(e.path.length / 2);
      m.set(e.name, { x: o.x, z: o.z, len: e.path.length });
    }
    return [...m].map(([name, o]) => ({ name, x: o.x, z: o.z }));
  }, [game]);
  const words = fold(find).split(' ').filter(Boolean);
  const hit = (t: string) => {
    const f = fold(t);
    return words.every((k) => f.includes(k));
  };
  const shown = places.filter((p) => {
    const u = UNION.get(unionOf(p));
    const i = INFO[p.id];
    return (!only || p.kind === only) && (words.length ? hit(`${p.name} ${p.bn} ${KIND[p.kind][1]} ${u?.name} ${u?.bn} ${i?.loc ?? ''} ${i?.eiin ?? ''}`) : !area || unionOf(p) === area);
  });
  const lost = UNPLACED.filter((p) => {
    const u = UNION.get(p.union);
    return (!only || p.kind === only) && (words.length ? hit(`${p.name} ${p.bn} ${KIND[p.kind][1]} ${u?.name} ${u?.bn} ${p.eiin ?? ''}`) : only || area ? !area || p.union === area : false);
  });
  const roadHits = words.length ? roads.filter((r) => hit(r.name)).slice(0, 8) : [];
  const goRoad = (r: { name: string; x: number; z: number }) => {
    setPick(null);
    Object.assign(view.current, { x: r.x, z: r.z, k: Math.max(0.5, view.current.k) });
    if (canSet) game.setWaypoint(r);
    draw();
  };
  const startAt = (p: { x: number; z: number; name: string }) => (canSet ? game.travel(p) : game.play('free', p));
  const btn = 'plate grid size-11 place-items-center text-2xl font-bold hover:bg-sign';
  const open = riding && s.mode !== 'free';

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
          <p className="mt-1.5 text-base leading-snug text-white/85">Map data © <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>. Buildings: <a className="underline" href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer">Overture Maps Foundation</a>, with Google and Microsoft footprints. Boundaries: BBS and OCHA through geoBoundaries.</p>
        </div>
        <div>
          <label className="flex items-center gap-3 rounded-md border-2 border-white/85 bg-black/25 px-3 focus-within:border-gold">
            <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 6 6" /></svg>
            <span className="sr-only">Search places</span>
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' && shown[0]) show(shown[0]); }} placeholder="Search a place, road or union" className="min-h-12 w-full bg-transparent text-lg outline-none placeholder:text-white/70" />
          </label>
          <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Unions">
            {UNIONS.map((u) => (
              <button key={u.id} aria-pressed={area === u.id} onClick={() => showUnion(u.id)} className={`min-h-11 rounded-md border-2 px-2.5 text-base font-semibold ${area === u.id ? 'border-gold bg-gold text-ink' : 'border-white/60 hover:bg-white/15'}`}>{u.id === 'municipality' ? 'Laksam town' : u.name}</button>
            ))}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Kinds of place">
            {FILTERS.map((k) => (
              <button key={k} aria-pressed={only === k} onClick={() => { setOnly(only === k ? null : k); setPick(null); game.audio.ui('click'); }} className={`flex min-h-11 items-center gap-1.5 rounded-md border-2 px-2 text-base font-semibold ${only === k ? 'border-gold bg-gold text-ink' : 'border-white/60 hover:bg-white/15'}`}><Mark kind={k} conf="exact" />{KIND[k][1]}</button>
            ))}
          </div>
          {area && UNION.has(area) && (
            <p className="mt-2 text-base leading-snug text-white/90">
              <span lang="bn" className="font-semibold text-gold">{UNION.get(area)!.bn}</span>. {UNION.get(area)!.roadKm.toFixed(0)} km of road, {(BUILT[area]?.[0] ?? 0).toLocaleString('en')} mapped buildings.
            </p>
          )}
          <p className="mt-2 text-lg leading-snug">{canSet ? 'Pick a place, or tap the map, to get directions.' : riding ? 'The red line leads to your next checkpoint.' : `${countFound(s.found)} of ${places.length} places found. Ride near one to add it.`}</p>
          {canSet && w && <button onClick={() => { store.set({ back: 'play' }); game.go('play'); }} className="mt-3 min-h-12 w-full rounded-md bg-gold text-xl font-bold text-ink hover:bg-[#ffcb3f]">Ride there</button>}
          {roadHits.length > 0 && (
            <ul className="mt-3 border-t-2 border-white/85" aria-label="Roads">
              {roadHits.map((r) => <li key={r.name} className="border-b border-white/30"><button className="flex min-h-11 w-full items-center gap-3 px-2 text-left text-lg font-semibold hover:bg-white/15" onClick={() => goRoad(r)}><span className="h-1.5 w-4 shrink-0 bg-white" aria-hidden="true" />{r.name}</button></li>)}
            </ul>
          )}
          {!shown.length && !roadHits.length && !lost.length && <p className="mt-3 text-lg">Nothing by that name. Try part of it, in English or Bangla.</p>}
          <ul className="mt-3 border-t-2 border-white/85">
            {shown.map((p) => {
              const on = s.found.includes(p.id);
              const cur = pick === p || w?.name === p.name;
              const [lat, lon] = toGeo(p.x, p.z);
              return (
                <li key={p.id} className={`border-b border-white/30 ${cur ? 'bg-black/30' : ''}`}>
                  <button className="flex min-h-11 w-full items-center gap-3 px-2 text-left hover:bg-white/15" aria-pressed={cur} onClick={() => show(p)}>
                    <Mark kind={p.kind} conf={confOf(p)} on={on} />
                    <span className="text-lg leading-tight font-semibold">{p.name}</span>
                    <span lang="bn" className="ml-auto text-right text-base text-white/85">{p.bn}</span>
                    <span className="sr-only">{on ? 'Found' : 'Not found yet'}</span>
                  </button>
                  {pick === p && (
                    <div className="px-2 pb-2 pl-9 text-base leading-snug">
                      <p>{p.note}</p>
                      <p className="text-white/85">{KIND[p.kind][1]}, {UNION.get(unionOf(p))?.name}. {INFO[p.id]?.loc && `Village or area: ${INFO[p.id].loc}. `}{!!INFO[p.id]?.est && `Founded ${INFO[p.id].est}. `}{!!INFO[p.id]?.eiin && `EIIN ${INFO[p.id].eiin}. `}</p>
                      <p className="font-semibold">{CHECK[p.id] ? `Position verified: ${CHECK[p.id]}.` : 'Position not verified yet.'}</p>
                      <p className="text-white/85">{WHERE[confOf(p)]}{!!INFO[p.id]?.acc && INFO[p.id].conf !== 'exact' && ` May be off by up to about ${INFO[p.id].acc} m.`} <span className="tnum">{['exact', 'surveyed', 'listed'].includes(confOf(p)) ? '' : 'About '}{lat.toFixed(confOf(p) === 'village' ? 3 : 5)}, {lon.toFixed(confOf(p) === 'village' ? 3 : 5)}</span></p>
                      {INFO[p.id]?.note && <p className="text-white/85">{INFO[p.id].note}</p>}
                      {!open && <button onClick={() => startAt(p)} className="mt-2 min-h-11 rounded-md border-2 border-white/85 px-4 text-lg font-bold hover:bg-white/15">Start here</button>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {lost.length > 0 && (
            <>
              <h3 className="mt-4 text-lg font-bold">Position not known</h3>
              <ul className="mt-1 border-t-2 border-white/85" aria-label="Institutions without a known position">
                {lost.map((p) => (
                  <li key={p.id} className="border-b border-white/30 px-2 py-2">
                    <span className="flex items-center gap-3"><span className="text-lg leading-tight font-semibold">{p.name}</span><span lang="bn" className="ml-auto text-right text-base text-white/85">{p.bn}</span></span>
                    <span className="block text-base leading-snug text-white/85">{KIND[p.kind][1]}, {UNION.get(p.union)?.name}. {p.eiin && `EIIN ${p.eiin}. `}{p.note} It is not on the map.</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="mt-3 text-base leading-snug text-white/85">Round, solid markers have a mapped position. A square, dashed marker is approximate. A round, dashed marker shows only the village of a school whose exact place is not known, so nothing is built there for it. A gold ring means you have been there. A red cross is a level crossing. Dark shapes are real building outlines; how each building looks, the trees, the animals and the traffic lights are modelled for the game.</p>
        </div>
      </div>
    </Panel>
  );
}
