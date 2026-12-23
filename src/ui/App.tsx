import { useEffect, useRef, useState } from 'react';
import { Game } from '../game/Game.ts';
import { store, useStore } from '../game/store.ts';
import { Garage } from './Garage.tsx';
import { Hud } from './Hud.tsx';
import { MapScreen } from './MapScreen.tsx';
import { Help, Loading, Menu, Modes, Pause, ResultScreen, Settings } from './screens.tsx';

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const s = useStore();

  useEffect(() => {
    let g: Game;
    try {
      g = new Game(canvas.current!);
    } catch {
      store.set({ error: 'This browser could not start WebGL. Turn on hardware acceleration, or try another browser.' });
      return;
    }
    if (new URLSearchParams(location.search).has('debug')) {
      Object.assign(window, { __game: g, __store: store, __THREE_GAME_DIAGNOSTICS__: () => g.diagnostics() });
    }
    g.init().then(() => setGame(g)).catch((e: unknown) => {
      console.error(e);
      store.set({ error: 'The town could not be built. Reload the page to try again.' });
    });
    return () => g.dispose();
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden">
      <canvas ref={canvas} className="no-touch absolute inset-0 block h-full w-full" aria-label="Game view" />
      {s.error ? (
        <div role="alert" className="absolute inset-0 grid place-items-center bg-ink p-6">
          <div className="sign max-w-md p-8">
            <h1 className="text-2xl font-bold">The game stopped</h1>
            <p className="mt-2 text-lg">{s.error}</p>
            <button className="mt-5 min-h-11 rounded-md bg-gold px-5 text-lg font-bold text-ink" onClick={() => location.reload()}>Reload</button>
          </div>
        </div>
      ) : !game || s.screen === 'loading' ? (
        <Loading />
      ) : (
        <>
          {(s.screen === 'play' || s.screen === 'paused') && <Hud game={game} live={s.screen === 'play'} />}
          {s.arriving && s.screen === 'play' && (
            <div role="status" className="absolute inset-0 grid place-items-center bg-ink/85 p-6">
              <p className="sign px-8 py-6 text-center text-2xl font-bold">Riding to {s.arriving}<span lang="bn" className="mt-1 block text-xl font-semibold text-gold">একটু অপেক্ষা করুন</span></p>
            </div>
          )}
          {s.screen === 'menu' && <Menu game={game} />}
          {s.screen === 'modes' && <Modes game={game} />}
          {s.screen === 'garage' && <Garage game={game} />}
          {s.screen === 'settings' && <Settings game={game} />}
          {s.screen === 'map' && <MapScreen game={game} />}
          {s.screen === 'help' && <Help game={game} />}
          {s.screen === 'paused' && <Pause game={game} />}
          {s.screen === 'result' && s.result && <ResultScreen game={game} r={s.result} />}
        </>
      )}
    </main>
  );
}
