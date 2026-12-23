import { BOT, check, done, open } from './lib.mjs';
// One mode per process so they can run side by side: MODE=checkpoint|traffic|trial
const [mode, seed = 0] = (process.env.MODE ?? 'checkpoint').split(':');
const page = await open();
await page.ev(BOT + 'stop(); 0');
const vmax = { checkpoint: 20, traffic: 12, trial: 27 }[mode];
const r = JSON.parse(await page.ev(`(async () => {
  for (let i = 0; i < ${seed}; i++) __game.traffic.rng.next();
  __game.play('${mode}'); const s0 = [__game.bike.x, __game.bike.z];
  __game.input.keys.up = true; await settle(); await step(2.5); const held = Math.hypot(__game.bike.x - s0[0], __game.bike.z - s0[1]) < 0.3;
  const a = await ride(420, ${vmax});
  const best = __store.get().best['${mode}'];
  __game.restart(); const again = __store.get().screen === 'play' && __game.missions.state === 'count';
  return JSON.stringify({ held, a, best, again, len: Math.round(__game.missions.path.length) });
})()`));
check(`${mode}: bike is held during the countdown`, r.held);
check(`${mode}: a rider using the keys can finish`, r.a.result?.won === true, JSON.stringify(r.a));
check(`${mode}: best result is stored`, r.best !== undefined, r.best);
check(`${mode}: restart works`, r.again);
await done(page);
