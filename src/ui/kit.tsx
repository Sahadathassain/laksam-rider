import type { ReactNode } from 'react';

/** Highway-sign arrow, drawn pointing up; `dir` is degrees clockwise. */
export function Arrow({ dir = 0, className = 'size-7' }: { dir?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} style={{ transform: `rotate(${dir}deg)` }} aria-hidden="true">
      <path d="M12 2 21 12h-5.6v10H8.6V12H3z" fill="currentColor" />
    </svg>
  );
}

export function Panel({ title, bn, onBack, children, foot, wide }: { title: string; bn: string; onBack: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  return (
    <div className="absolute inset-0 flex items-stretch justify-center bg-ink/70 p-3 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <section className={`sign rise flex max-h-full w-full flex-col ${wide ? 'max-w-5xl' : 'max-w-2xl'}`}>
        <header className="flex items-center gap-4 px-6 pt-5 pb-3">
          <button autoFocus onClick={onBack} aria-label="Back" className="-ml-2 grid size-11 shrink-0 place-items-center rounded-md hover:bg-white/15"><Arrow dir={-90} /></button>
          <h2 className="text-3xl leading-none font-extrabold">{title}</h2>
          <span lang="bn" className="ml-auto text-2xl leading-none font-semibold text-gold">{bn}</span>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
        {foot}
      </section>
    </div>
  );
}

export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
      <span className="text-lg font-medium">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex overflow-hidden rounded-md border-2 border-white/85">
        {options.map(([v, t]) => (
          <button key={v} role="radio" aria-checked={v === value} onClick={() => onChange(v)} className={`min-h-11 px-4 text-base font-semibold not-first:border-l-2 not-first:border-white/85 ${v === value ? 'bg-gold text-ink' : 'hover:bg-white/15'}`}>{t}</button>
        ))}
      </div>
    </div>
  );
}

export function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return <Choice label={label} value={on ? 'on' : 'off'} options={[['off', 'Off'], ['on', 'On']]} onChange={(v) => onChange(v === 'on')} />;
}

export function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const pct = Math.round(value * 100);
  return (
    <label className="grid grid-cols-[8rem_1fr_3rem] items-center gap-3">
      <span className="text-lg font-medium">{label}</span>
      <input type="range" min={0} max={100} value={pct} style={{ '--v': `${pct}%` } as React.CSSProperties} onChange={(e) => onChange(Number(e.target.value) / 100)} />
      <span className="tnum text-right text-lg font-semibold">{pct}</span>
    </label>
  );
}
