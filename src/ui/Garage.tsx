import { useState } from 'react';
import type { Game } from '../game/Game.ts';
import { store, useStore } from '../game/store.ts';
import { BIKES, type BikeSpec } from '../game/vehicles/bikes.ts';
import { Arrow } from './kit.tsx';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const BARS: [string, (b: BikeSpec) => number, (b: BikeSpec) => string][] = [
  ['Top speed', (b) => b.top / 170, (b) => `${b.top} km/h`],
  ['Pull', (b) => b.accel / 7, (b) => `${b.accel.toFixed(1)} m/s²`],
  ['Brakes', (b) => b.brake / 10, (b) => `${b.brake.toFixed(1)} m/s²`],
  ['Steering', (b) => (b.agility - 0.6) / 0.65, (b) => (b.agility > 1.08 ? 'Quick' : b.agility > 0.95 ? 'Balanced' : 'Steady')],
  ['Off road', (b) => b.offroad, (b) => (b.offroad > 0.8 ? 'Built for it' : b.offroad > 0.55 ? 'Fair' : 'Poor')],
];

export function Garage({ game }: { game: Game }) {
  const s = useStore();
  const [id, setId] = useState(s.bike);
  const b = BIKES.find((x) => x.id === id)!;
  const pick = (k: string) => {
    setId(k);
    game.showBike(k);
    game.audio.ui('click');
  };
  const step = (d: number) => pick(BIKES[(BIKES.findIndex((x) => x.id === id) + d + BIKES.length) % BIKES.length].id);
  const riding = store.get().back === 'paused' && s.mode !== 'free';
  return (
    <div className="absolute inset-0 flex flex-col justify-between p-4 sm:p-8" role="dialog" aria-label="Garage" onKeyDown={(e) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); }}>
      <header className="flex items-center gap-4">
        <button autoFocus onClick={() => game.closePanel()} aria-label="Back" className="plate grid size-12 place-items-center hover:bg-sign"><Arrow dir={-90} /></button>
        <h2 className="text-3xl leading-none font-extrabold drop-shadow">Garage</h2>
        <span lang="bn" className="text-2xl leading-none font-semibold text-gold drop-shadow">গ্যারেজ</span>
      </header>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="sign rise w-full max-w-md p-5 [@media(max-height:560px)]:absolute [@media(max-height:560px)]:top-4 [@media(max-height:560px)]:right-4 [@media(max-height:560px)]:max-w-xs [@media(max-height:560px)]:p-4" key={id}>
          <div className="flex items-baseline justify-between">
            <h3 className="text-3xl leading-none font-extrabold">{b.name}</h3>
            <span className="text-lg font-semibold text-gold">{b.kind}</span>
          </div>
          <p className="mt-1 text-lg leading-snug [@media(max-height:560px)]:hidden">{b.blurb}</p>
          <dl className="mt-3 space-y-1.5">
            {BARS.map(([t, f, txt]) => (
              <div key={t} className="grid grid-cols-[5.5rem_1fr_6rem] items-center gap-3 text-base">
                <dt>{t}</dt>
                <div className="h-2 rounded-sm bg-black/35"><div className="h-full rounded-sm bg-gold" style={{ width: `${Math.min(1, f(b)) * 100}%` }} /></div>
                <dd className="tnum text-right font-semibold">{txt(b)}</dd>
              </div>
            ))}
          </dl>
          <button disabled={riding || s.bike === id} onClick={() => { game.chooseBike(id); game.audio.ui('check'); }} className="mt-4 min-h-12 w-full rounded-md bg-gold text-xl font-bold text-ink hover:bg-[#ffcb3f] disabled:bg-black/30 disabled:text-chalk">
            {s.bike === id ? 'Your bike' : riding ? 'Finish the run first' : 'Ride this one'}
          </button>
        </div>
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Bikes">
          {BIKES.map((x) => (
            <li key={x.id}>
              <button onClick={() => pick(x.id)} aria-pressed={x.id === id} className={`plate flex h-16 w-34 flex-col justify-center gap-1.5 px-3 text-left hover:bg-sign ${x.id === id ? 'bg-sign! shadow-[inset_0_0_0_3px_#fff]' : ''}`}>
                <span className="text-base leading-none font-bold whitespace-nowrap">{x.name}</span>
                <span className="flex h-2 w-full overflow-hidden rounded-sm" aria-hidden="true"><i className="flex-3" style={{ background: hex(x.color) }} /><i className="flex-1" style={{ background: hex(x.accent) }} /></span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
