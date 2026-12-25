import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Game } from '../game/Game.ts';
import { clock } from '../game/modes/Missions.ts';
import { hud, store, useStore } from '../game/store.ts';
import { Arrow } from './kit.tsx';
import { INFO } from '../game/world/institutions.ts';
import { drawMap, drawPlace, drawRider, drawRoute } from './mapDraw.ts';

const A0 = -220;
const SWEEP = 260;
const polar = (r: number, deg: number) => [100 + r * Math.cos((deg * Math.PI) / 180), 100 + r * Math.sin((deg * Math.PI) / 180)];
const arc = (r: number, a: number, b: number) => {
  const [x0, y0] = polar(r, a);
  const [x1, y1] = polar(r, b);
  return `M${x0} ${y0}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x1} ${y1}`;
};
const DIAL = 180;

export function Hud({ game, live }: { game: Game; live: boolean }) {
  const s = useStore();
  const root = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLCanvasElement>(null);
  const [coarse] = useState(() => matchMedia('(pointer: coarse)').matches);
  const touch = s.settings.touch === 'on' || (s.settings.touch === 'auto' && coarse);

  useEffect(() => {
    const el = root.current!;
    const $ = (n: string) => el.querySelector<HTMLElement>(`[data-h=${n}]`);
    const needle = el.querySelector<SVGElement>('[data-h=needle]')!;
    const rpm = el.querySelector<SVGPathElement>('[data-h=rpm]')!;
    const E = { kmh: $('kmh')!, gear: $('gear')!, time: $('time'), cp: $('cp'), safety: $('safety'), zone: $('zone')!, union: $('union')!, limit: $('limit')!, guide: $('guide')!, arrow: $('arrow')!, dist: $('dist')! };
    const txt = (n: HTMLElement | null, t: string) => {
      if (n && n.textContent !== t) n.textContent = t;
    };
    const c = map.current!;
    const x = c.getContext('2d')!;
    const px = Math.round(c.clientWidth * Math.min(2, devicePixelRatio)) || 200;
    c.width = c.height = px;
    let raf = 0;
    let n = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const v = Math.min(DIAL, hud.kmh);
      needle.setAttribute('transform', `rotate(${A0 + 90 + (v / DIAL) * SWEEP} 100 100)`);
      rpm.style.strokeDashoffset = String(1 - Math.min(1, hud.rpm / hud.redline));
      rpm.style.stroke = hud.rpm > hud.redline * 0.9 ? '#ff5a45' : '#f5b81c';
      txt(E.kmh, String(Math.round(hud.kmh)));
      txt(E.gear, String(hud.gear));
      txt(E.zone, hud.zone);
      txt(E.union, hud.union);
      txt(E.limit, hud.speedLimit ? String(hud.speedLimit) : '');
      E.limit.style.visibility = hud.speedLimit ? 'visible' : 'hidden';
      txt(E.time, clock(hud.limit ? Math.max(0, hud.limit - hud.time) : hud.time));
      if (E.time) E.time.style.color = hud.limit && hud.limit - hud.time < 20 ? '#ff8a78' : '';
      txt(E.cp, `${hud.cp}/${hud.cps}`);
      txt(E.safety, String(hud.safety));
      E.guide.style.visibility = hud.target ? 'visible' : 'hidden';
      if (hud.target) {
        E.arrow.style.transform = `rotate(${(-hud.bearing * 180) / Math.PI}deg)`;
        txt(E.dist, hud.dist > 950 ? `${(hud.dist / 1000).toFixed(1)} km` : `${Math.round(hud.dist / 10) * 10} m`);
      }
      if (n++ % 2) return;
      // Heading-up minimap.
      const R = 150;
      const k = px / (R * 2);
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = '#35663b';
      x.fillRect(0, 0, px, px);
      x.translate(px / 2, px * 0.62);
      x.scale(k, k);
      x.rotate(hud.heading - Math.PI);
      x.translate(-hud.x, -hud.z);
      drawMap(x, game.world, { x0: hud.x - 230, x1: hud.x + 230, z0: hud.z - 230, z1: hud.z + 230 }, 1, () => undefined);
      drawRoute(x, hud.route, 8);
      for (const p of game.world.places) {
        if (Math.abs(p.x - hud.x) > 260 || Math.abs(p.z - hud.z) > 260) continue;
        // Markers stay upright while the map turns.
        x.save();
        x.translate(p.x, p.z);
        x.rotate(Math.PI - hud.heading);
        drawPlace(x, 0, 0, 12, 1, p.kind, INFO[p.id]?.conf ?? (p.osm ? 'exact' : p.ov || p.wd ? 'listed' : 'approximate'), store.get().found.includes(p.id) ? '#f5b81c' : '#fff');
        x.restore();
      }
      if (hud.target) {
        x.beginPath();
        x.arc(hud.target.x, hud.target.z, 14, 0, 7);
        x.lineWidth = 6;
        x.strokeStyle = '#d8402f';
        x.stroke();
      }
      for (const c of game.traffic.cars) {
        if (Math.abs(c.x - hud.x) > R || Math.abs(c.z - hud.z) > R) continue;
        x.fillStyle = '#23404f';
        x.fillRect(c.x - 3, c.z - 3, 6, 6);
      }
      drawRider(x, hud.x, hud.z, hud.heading, 17);
      x.setTransform(1, 0, 0, 1, 0, 0);
      const a = hud.heading - Math.PI;
      // The nearest places are named, upright whichever way the map is turned.
      x.font = `700 ${px * 0.066}px "Anek Bangla Variable"`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.lineJoin = 'round';
      const near = game.world.places.map((p) => ({ p, d: Math.hypot(p.x - hud.x, p.z - hud.z) })).filter((q) => q.d < R).sort((q, r) => q.d - r.d);
      let last = 1e9;
      for (const { p } of near.slice(0, 2)) {
        const dx = (p.x - hud.x) * k;
        const dz = (p.z - hud.z) * k;
        const w = x.measureText(p.name).width / 2 + px * 0.02;
        const lx = Math.max(w, Math.min(px - w, px / 2 + dx * Math.cos(a) - dz * Math.sin(a)));
        let ly = px * 0.62 + dx * Math.sin(a) + dz * Math.cos(a) - px * 0.075;
        // Never on top of the rider.
        if (Math.abs(ly - px * 0.62) < px * 0.09 && Math.abs(lx - px / 2) < w + px * 0.05) ly = px * 0.74;
        if (ly < px * 0.05 || ly > px * 0.96 || Math.abs(ly - last) < px * 0.08) continue;
        last = ly;
        x.lineWidth = px * 0.02;
        x.strokeStyle = '#0a1711';
        x.strokeText(p.name, lx, ly);
        x.fillStyle = '#fff';
        x.fillText(p.name, lx, ly);
      }
      // North marker rides round the rim.
      const nr = px * 0.42;
      const cy = px * 0.5;
      const nx = px / 2 + Math.sin(a) * nr;
      const ny = cy - Math.cos(a) * nr;
      x.beginPath();
      x.arc(nx, ny, px * 0.05, 0, 7);
      x.fillStyle = '#0a1711';
      x.fill();
      x.fillStyle = '#fff';
      x.font = `700 ${px * 0.075}px "Anek Bangla Variable"`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText('N', nx, ny + px * 0.006);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [game, touch, s.mode]);

  return (
    <div ref={root} className="pointer-events-none absolute inset-0 select-none" style={{ padding: 'max(12px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))' }}>
      <div className="relative h-full w-full">
        {/* Map: bottom left on desktop, top left when thumbs need the bottom corners */}
        <div className={`absolute left-0 ${touch ? 'top-0 w-28 sm:w-32' : 'bottom-0 w-44 lg:w-52'}`}>
          <canvas ref={map} className="aspect-square w-full rounded-lg shadow-[0_0_0_3px_#0b5a37,0_0_0_5px_#fff,0_8px_24px_rgb(0_0_0/0.4)]" aria-hidden="true" />
          <p data-h="zone" className={`mt-3 text-lg leading-tight font-semibold drop-shadow-[0_1px_3px_rgb(0_0_0/0.9)] ${touch ? 'hidden' : ''}`} />
          <p data-h="union" className={`text-base leading-tight font-medium text-white/90 drop-shadow-[0_1px_3px_rgb(0_0_0/0.9)] ${touch ? 'mt-3' : ''}`} />
        </div>

        <div className={`absolute top-0 left-1/2 -translate-x-1/2 ${touch ? 'portrait:top-46' : ''}`}>
          <div data-h="guide" className="sign flex items-center gap-3 py-2 pr-5 pl-4">
            <span data-h="arrow" className="block"><Arrow className="size-8" /></span>
            <span data-h="dist" className="tnum min-w-16 text-2xl leading-none font-bold" />
          </div>
        </div>

        <div className="absolute top-0 right-0 flex flex-col items-end gap-2">
          <div className={`flex gap-2 ${live ? 'pointer-events-auto' : 'invisible'}`}>
            {touch && <Icon label="Change camera" onClick={() => game.press('camera')}><path d="M3 7h4l2-3h6l2 3h4v13H3z" /><circle cx="12" cy="13" r="4" /></Icon>}
            {touch && <Icon label="Back onto the road" onClick={() => game.press('reset')}><path d="M4 12a8 8 0 1 0 3-6.2M4 3v5h5" /></Icon>}
            <Icon label="Map" onClick={() => game.press('map')}><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" /></Icon>
            <Icon label="Pause" onClick={() => game.pause()}><path d="M8 4v16M16 4v16" strokeWidth="4" /></Icon>
          </div>
          {s.mode !== 'free' && (
            <div className="plate px-4 py-2 text-right">
              <p data-h="time" className="tnum text-4xl leading-none font-extrabold [@media(max-height:480px)]:text-2xl" />
              <p className="mt-1 text-lg leading-tight">Checkpoint <b data-h="cp" className="tnum" /></p>
              {s.mode === 'traffic' && <p className="text-lg leading-tight">Safety <b data-h="safety" className="tnum text-gold" /></p>}
            </div>
          )}
        </div>

        <div className={`absolute ${touch ? 'bottom-0 left-1/2 w-32 -translate-x-1/2 sm:w-36 portrait:bottom-44' : 'right-0 bottom-0 w-52 lg:w-60'}`}>
          <svg viewBox="0 0 200 178" className="block w-full drop-shadow-[0_6px_16px_rgb(0_0_0/0.45)]" role="img" aria-label="Speedometer">
            <circle cx="100" cy="100" r="96" fill="#071a12" fillOpacity=".82" />
            <path d={arc(89, A0, A0 + SWEEP)} fill="none" stroke="#fff" strokeOpacity=".18" strokeWidth="7" />
            <path data-h="rpm" d={arc(89, A0, A0 + SWEEP)} pathLength={1} strokeDasharray="1" fill="none" strokeWidth="7" />
            {Array.from({ length: 19 }, (_, i) => {
              const a = A0 + (i * SWEEP) / 18;
              const big = i % 2 === 0;
              const [x0, y0] = polar(80, a);
              const [x1, y1] = polar(big ? 70 : 75, a);
              const [tx, ty] = polar(58, a);
              return (
                <g key={i}>
                  <path d={`M${x0} ${y0}L${x1} ${y1}`} stroke="#f4f7f2" strokeWidth={big ? 2.6 : 1.4} />
                  {i % 4 === 0 && <text x={tx} y={ty + 4.5} textAnchor="middle" fontSize="13" fontWeight="600" fill="#f4f7f2">{i * 10}</text>}
                </g>
              );
            })}
            <g data-h="needle"><path d="M98 50 100 22 102 50z" fill="#ff5a45" stroke="#ff5a45" strokeWidth="2.5" strokeLinejoin="round" /></g>
          </svg>
          <div className="absolute inset-x-0 text-center" style={{ top: touch ? '30%' : '37%' }}>
            <p data-h="kmh" className="tnum narrow text-[length:calc(1em*3.4)] leading-[0.8] font-extrabold" style={{ fontSize: touch ? 40 : 60 }} />
            <p className={`${touch ? 'text-xs' : 'text-base'} leading-tight text-white/85`}>km/h</p>
          </div>
          <div className={`absolute inset-x-0 bottom-[3%] flex items-center justify-center ${touch ? 'gap-2' : 'gap-3'}`}>
            <span className={`tnum rounded bg-gold text-center leading-tight font-extrabold text-ink ${touch ? 'min-w-6 text-lg' : 'min-w-9 text-2xl'}`}><span className="sr-only">Gear </span><span data-h="gear" /></span>
            <span data-h="limit" aria-hidden="true" className={`tnum grid place-items-center rounded-full border-verm bg-white font-extrabold text-ink ${touch ? 'size-7 border-[3px] text-xs' : 'size-9 border-4 text-base'}`} />
          </div>
        </div>

        {s.count !== null && <p key={s.count} className="pop absolute inset-x-0 top-[24%] text-center text-[9rem] leading-none font-extrabold drop-shadow-[0_6px_18px_rgb(0_0_0/0.55)]" role="status">{s.count === 0 ? 'Go' : s.count}</p>}
        <Toast />
        {touch && live && <TouchPad game={game} />}
      </div>
    </div>
  );
}

function Icon({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={(e) => { e.currentTarget.blur(); onClick(); }} className="plate grid size-11 place-items-center hover:bg-sign">
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{children}</svg>
    </button>
  );
}

function Toast() {
  const { toast } = useStore();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!toast) return setShow(false);
    setShow(true);
    const t = setTimeout(() => setShow(false), 2900);
    return () => clearTimeout(t);
  }, [toast]);
  if (!toast || !show) return <div aria-live="polite" />;
  const tone = { info: 'bg-ink/85 text-chalk', good: 'bg-gold text-ink', bad: 'bg-verm text-white' }[toast.tone];
  return (
    <div className="absolute inset-x-0 top-20 flex portrait:top-64 justify-center px-4" aria-live="polite">
      <div key={toast.id} className={`rise rounded-md px-5 py-2.5 text-center shadow-lg ${tone}`}>
        <p className="text-2xl leading-tight font-bold">{toast.text}</p>
        {toast.sub && <p className="text-lg leading-tight">{toast.sub}</p>}
      </div>
    </div>
  );
}

type Key = keyof Game['input']['touch'];
function TouchPad({ game }: { game: Game }) {
  const B = ({ k, label, cls, children }: { k: Key; label: string; cls: string; children: ReactNode }) => {
    const set = (v: boolean) => (e: React.PointerEvent<HTMLButtonElement>) => {
      if (v) {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      game.input.touch[k] = v;
      e.currentTarget.dataset.on = v ? '1' : '';
    };
    return (
      <button aria-label={label} data-touch={k} onPointerDown={set(true)} onPointerUp={set(false)} onPointerCancel={set(false)} onLostPointerCapture={set(false)} onContextMenu={(e) => e.preventDefault()} className={`no-touch pointer-events-auto grid place-items-center rounded-2xl border-2 border-white/70 bg-ink/55 font-bold data-[on='1']:bg-gold data-[on='1']:text-ink ${cls}`}>{children}</button>
    );
  };
  // Rendered as plain calls so re-renders never remount a held button.
  return (
    <>
      <div className="absolute bottom-0 left-0 flex gap-2.5">
        {B({ k: 'left', label: 'Steer left', cls: 'h-24 w-17', children: <Arrow dir={-90} className="size-9" /> })}
        {B({ k: 'right', label: 'Steer right', cls: 'h-24 w-17', children: <Arrow dir={90} className="size-9" /> })}
      </div>
      <div className="absolute right-0 bottom-0 grid grid-cols-2 items-end gap-2.5">
        {B({ k: 'horn', label: 'Horn', cls: 'h-12 w-17 text-base', children: 'Horn' })}
        {B({ k: 'hand', label: 'Handbrake', cls: 'h-12 w-17 text-base', children: 'Slide' })}
        {B({ k: 'down', label: 'Brake', cls: 'h-20 w-17', children: <Arrow dir={180} className="size-9" /> })}
        {B({ k: 'up', label: 'Accelerate', cls: 'h-24 w-17', children: <Arrow className="size-10" /> })}
      </div>
    </>
  );
}
