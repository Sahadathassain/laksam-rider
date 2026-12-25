import type { ReactNode } from 'react';
import type { Game } from '../game/Game.ts';
import { clock, MODES } from '../game/modes/Missions.ts';
import { useStore, type ModeId, type Result, type Screen } from '../game/store.ts';
import { BIKES } from '../game/vehicles/bikes.ts';
import { countFound, PLACES } from '../game/world/mapData.ts';
import { Arrow, Choice, Panel, Slider, Toggle } from './kit.tsx';

export function Loading() {
  const { loading } = useStore();
  return (
    <div className="absolute inset-0 flex flex-col justify-end overflow-hidden bg-sign-deep p-6 sm:p-12">
      {/* A road running to the horizon; its centre line is the progress bar. */}
      <svg viewBox="0 0 400 240" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="400" height="105" fill="#0b5a37" />
        <path d="M188 105h24L400 240H0z" fill="#20262a" />
        <path d="M188 105 0 240h22L190 105zM212 105l188 135h-22L210 105z" fill="#f4f7f2" />
        <clipPath id="p"><rect x="0" y={240 - 135 * loading.k} width="400" height="240" /></clipPath>
        <path d="M199 105h2l11 135h-24z" fill="#3a4246" />
        <path d="M199 105h2l11 135h-24z" fill="#f5b81c" clipPath="url(#p)" />
      </svg>
      <div className="absolute inset-x-6 top-[9%] text-center sm:inset-x-12">
        <h1 className="wide text-[clamp(2.6rem,9vw,7rem)] leading-[0.9] font-extrabold">LAKSAM RIDER</h1>
        <p lang="bn" className="mt-2 text-[clamp(1.3rem,3vw,2.2rem)] font-semibold text-gold">লাকসাম রাইডার</p>
      </div>
      <div className="relative flex items-end justify-between text-xl font-semibold" role="status">
        <span>{loading.label}</span>
        <span className="tnum">{Math.round(loading.k * 100)}%</span>
      </div>
    </div>
  );
}

export function Menu({ game }: { game: Game }) {
  const s = useStore();
  const bike = BIKES.find((b) => b.id === s.bike)!;
  const rows: { t: string; bn: string; go: Screen; note: string; dir: number }[] = [
    { t: 'Garage', bn: 'গ্যারেজ', go: 'garage', note: bike.name, dir: -45 },
    { t: 'Map', bn: 'মানচিত্র', go: 'map', note: `${countFound(s.found)} of ${PLACES.length} found`, dir: 45 },
    { t: 'Settings', bn: 'সেটিংস', go: 'settings', note: '', dir: 90 },
    { t: 'Controls', bn: 'নিয়ন্ত্রণ', go: 'help', note: '', dir: 90 },
  ];
  return (
    <div className="absolute inset-0 flex items-end bg-linear-to-t from-ink/75 via-transparent to-transparent p-4 sm:items-center sm:bg-linear-to-r sm:from-ink/70 sm:via-ink/15 sm:p-10 lg:p-16">
      <div className="mx-auto flex max-h-full w-full max-w-md flex-col gap-4 sm:mx-0 [@media(max-height:480px)]:max-w-2xl [@media(max-height:480px)]:flex-row [@media(max-height:480px)]:items-center">
        <div className="rise">
          <h1 className="wide text-[clamp(2.7rem,6vw,4.8rem)] leading-[0.86] font-extrabold drop-shadow-[0_3px_10px_rgb(0_0_0/0.5)] [@media(max-height:480px)]:text-5xl">LAKSAM<br />RIDER</h1>
          <p className="mt-2 text-xl font-semibold text-gold">Explore Your Town</p>
        </div>
        <nav className="sign rise p-[5px]" style={{ animationDelay: '90ms' }} aria-label="Main menu">
          <button autoFocus onClick={() => game.go('modes')} className="sign-row min-h-[74px] gap-4 rounded-t-md bg-gold px-5 text-ink hover:bg-[#ffcb3f] focus-visible:bg-[#ffcb3f] [@media(max-height:480px)]:min-h-14">
            <Arrow className="size-9" />
            <span className="text-4xl leading-none font-extrabold">Play</span>
            <span lang="bn" className="ml-auto text-2xl font-bold">খেলুন</span>
          </button>
          {rows.map((r) => (
            <button key={r.t} onClick={() => game.go(r.go)} className="sign-row min-h-[54px] gap-4 px-5 [@media(max-height:480px)]:min-h-12">
              <Arrow dir={r.dir} className="mx-1 size-7" />
              <span className="text-2xl leading-none font-bold">{r.t}</span>
              {r.note && <span className="text-base text-white/85">{r.note}</span>}
              <span lang="bn" className="ml-auto text-lg font-semibold text-gold">{r.bn}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}

const bestText = (id: ModeId, v?: number) => (v === undefined ? null : id === 'traffic' ? `Best ${v} points` : `Best ${clock(v)}`);

export function Modes({ game }: { game: Game }) {
  const s = useStore();
  return (
    <Panel title="Choose a ride" bn="রাইড বেছে নিন" onBack={() => game.go('menu')} wide>
      <div className="overflow-hidden rounded-md border-2 border-white/85">
        {MODES.map((m) => (
          <button key={m.id} onClick={() => game.play(m.id)} className="sign-row min-h-20 flex-wrap gap-x-5 gap-y-1 px-5 py-3">
            <span className="min-w-60 flex-1">
              <span className="block text-2xl leading-tight font-bold">{m.name}</span>
              <span className="block text-lg leading-snug text-white/90">{m.text}</span>
            </span>
            <span className="text-right">
              <span lang="bn" className="block text-xl leading-tight font-semibold text-gold">{m.bn}</span>
              <span className="tnum block text-base">{m.id === 'free' ? `${countFound(s.found)} of ${PLACES.length} places found` : (bestText(m.id, s.best[m.id]) ?? m.goal)}</span>
            </span>
            <Arrow dir={90} className="size-8" />
          </button>
        ))}
      </div>
    </Panel>
  );
}

export function Settings({ game }: { game: Game }) {
  const { settings: v } = useStore();
  const set = game.setSettings.bind(game);
  const H = ({ children }: { children: ReactNode }) => <h3 className="mt-4 border-b-2 border-white/85 pb-1 text-xl font-bold text-gold first:mt-0">{children}</h3>;
  return (
    <Panel title="Settings" bn="সেটিংস" onBack={() => game.closePanel()}>
      {H({ children: 'Weather and time' })}
      <Choice label="Time of day" value={v.time} options={[['day', 'Day'], ['sunset', 'Sunset'], ['evening', 'Evening'], ['night', 'Night']]} onChange={(time) => set({ time })} />
      <Toggle label="Time passes as you ride" on={v.cycle} onChange={(cycle) => set({ cycle })} />
      <Toggle label="Rain" on={v.rain} onChange={(rain) => set({ rain })} />
      {H({ children: 'Graphics' })}
      <Choice label="Quality" value={v.quality} options={[['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]} onChange={(quality) => set({ quality })} />
      <Choice label="Traffic" value={v.traffic} options={[['light', 'Light'], ['normal', 'Normal'], ['busy', 'Busy']]} onChange={(traffic) => set({ traffic })} />
      <Toggle label="Lower resolution when slow" on={v.adaptive} onChange={(adaptive) => set({ adaptive })} />
      <Toggle label="Reduce camera shake" on={v.reduced} onChange={(reduced) => set({ reduced })} />
      <Choice label="Touch buttons" value={v.touch} options={[['auto', 'Auto'], ['on', 'On'], ['off', 'Off']]} onChange={(touch) => set({ touch })} />
      {H({ children: 'Sound' })}
      <Slider label="Overall" value={v.master} onChange={(master) => set({ master })} />
      <Slider label="Engine" value={v.engine} onChange={(engine) => set({ engine })} />
      <Slider label="World" value={v.world} onChange={(world) => set({ world })} />
    </Panel>
  );
}

const KEYS: [string[], string][] = [
  [['W', '↑'], 'Accelerate'], [['S', '↓'], 'Brake, then reverse'], [['A', '←'], 'Steer left'], [['D', '→'], 'Steer right'], [['Space'], 'Handbrake'], [['H'], 'Horn'],
  [['C'], 'Change camera'], [['R'], 'Back onto the road'], [['M'], 'Map'], [['Esc', 'P'], 'Pause'], [['T'], 'Time of day'], [['Y'], 'Rain on or off'],
];
export function Help({ game }: { game: Game }) {
  return (
    <Panel title="Controls" bn="নিয়ন্ত্রণ" onBack={() => game.closePanel()}>
      <dl className="grid gap-x-10 sm:grid-cols-2">
        {KEYS.map(([k, t]) => (
          <div key={t} className="flex min-h-12 items-center gap-3 border-b border-white/30">
            <dt className="flex w-24 gap-1.5">{k.map((x) => <kbd key={x} className="grid h-9 min-w-9 place-items-center rounded-md bg-chalk px-2 font-sans text-base font-bold text-ink">{x}</kbd>)}</dt>
            <dd className="text-lg">{t}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-lg leading-snug">Traffic keeps left. Drag the view to look around. On a phone, use the buttons on screen.</p>
      <p className="mt-2 text-lg leading-snug text-white/85">Roads, railway, river, canals, ponds and building outlines across Laksam Upazila are real map data at full scale. Building heights and the places of trees come from satellite measurements where they exist. How buildings look, the kinds of trees and the traffic lights are modelled, so do not use the game for real navigation. Map data © OpenStreetMap contributors, ODbL. Building outlines: Overture Maps Foundation, including Google Open Buildings and Microsoft footprints, ODbL. Building heights: Google Open Buildings 2.5D Temporal, CC BY 4.0. Tree heights: Meta and World Resources Institute, CC BY 4.0. Union boundaries: BBS and OCHA through geoBoundaries, CC BY 3.0 IGO. One village position: GeoNames, CC BY 4.0.</p>
    </Panel>
  );
}

export function Pause({ game }: { game: Game }) {
  const s = useStore();
  const rows: [string, string, () => void][] = [
    ['Resume', 'চালিয়ে যান', () => game.resume()],
    [s.mode === 'free' ? 'Back to the station' : 'Restart', 'আবার শুরু', () => game.restart()],
    ['Map', 'মানচিত্র', () => game.go('map')],
    ['Garage', 'গ্যারেজ', () => game.go('garage')],
    ['Settings', 'সেটিংস', () => game.go('settings')],
    ['Controls', 'নিয়ন্ত্রণ', () => game.go('help')],
    ['Main menu', 'মেনু', () => game.quit()],
  ];
  return (
    <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-ink/60 p-4" role="dialog" aria-modal="true" aria-label="Paused">
      <section className="sign rise w-full max-w-sm p-[5px]">
        <h2 className="px-5 pt-4 pb-3 text-3xl leading-none font-extrabold">Paused</h2>
        <div className="border-t-2 border-white/85 [@media(max-height:480px)]:grid [@media(max-height:480px)]:grid-cols-2">
          {rows.map(([t, bn, f], i) => (
            <button key={t} autoFocus={i === 0} onClick={f} className={`sign-row min-h-[50px] px-5 [@media(max-height:480px)]:min-h-11 ${i === 0 ? 'bg-gold text-ink hover:bg-[#ffcb3f] focus-visible:bg-[#ffcb3f]' : ''}`}>
              <span className="text-xl font-bold">{t}</span>
              <span lang="bn" className={`ml-auto text-lg font-semibold ${i ? 'text-gold' : ''}`}>{bn}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

const MEDAL = { gold: ['#f5b81c', 'Gold', 'স্বর্ণ'], silver: ['#cfd8dc', 'Silver', 'রৌপ্য'], bronze: ['#cf8547', 'Bronze', 'ব্রোঞ্জ'] } as const;
export function ResultScreen({ game, r }: { game: Game; r: Result }) {
  const medal = r.medal && MEDAL[r.medal];
  return (
    <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-ink/60 p-4" role="dialog" aria-modal="true" aria-label={r.title}>
      <section className={`sign rise w-full max-w-lg p-7 ${r.won ? '' : '[--color-sign:#8d251a]'}`}>
        <div className="flex items-center gap-5">
          {medal && (
            <svg viewBox="0 0 80 96" className="pop w-20 shrink-0" style={{ animationDelay: '260ms' }} aria-hidden="true">
              <path d="M22 0h14l8 34H30zM58 0H44l-8 34h14z" fill="#d8402f" />
              <circle cx="40" cy="60" r="34" fill={medal[0]} />
              <circle cx="40" cy="60" r="27" fill="none" stroke="#0a1711" strokeOpacity=".35" strokeWidth="3" />
              <path d="M36 78 38.5 42h3L44 78zM27 78l8-36M53 78l-8-36" stroke="#0a1711" strokeWidth="3" fill="#0a1711" fillOpacity=".7" strokeOpacity=".7" />
            </svg>
          )}
          <div>
            <h2 className="text-4xl leading-none font-extrabold">{r.title}</h2>
            <p className="mt-2 text-xl font-semibold">
              {medal ? <span style={{ color: medal[0] }}>{medal[1]} <span lang="bn">{medal[2]}</span></span> : 'Take another run at it.'}
              {r.best && <span className="ml-3 rounded bg-gold px-2 text-ink">New best</span>}
            </p>
          </div>
        </div>
        <dl className="mt-5 border-t-2 border-white/85">
          {r.stats.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between border-b border-white/30 py-2 text-xl">
              <dt>{k}</dt>
              <dd className="tnum font-bold">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          <button autoFocus onClick={() => game.restart()} className="min-h-12 flex-1 rounded-md bg-gold px-5 text-xl font-bold text-ink hover:bg-[#ffcb3f]">Ride again</button>
          <button onClick={() => { game.quit(); game.go('modes'); }} className="min-h-12 flex-1 rounded-md border-2 border-white/85 px-5 text-xl font-bold hover:bg-white/15">Other rides</button>
          <button onClick={() => game.quit()} className="min-h-12 rounded-md px-4 text-xl font-semibold hover:bg-white/15">Menu</button>
        </div>
      </section>
    </div>
  );
}
