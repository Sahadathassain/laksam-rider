// Replays a mission with the test rider and reports every stop longer than 12 s. Usage: with-preview.sh -- node tools/standoff.mjs mode seed vmax
import { BOT, open } from './e2e/lib.mjs';
const [mode, seed, vmax] = process.argv.slice(2);
const page = await open({ width: 640, height: 360 });
await page.ev(BOT + 'stop(); 0');
console.log(await page.ev(`(() => {
  const g = __game, b = g.bike, T = g.traffic; for (let i = 0; i < ${seed}; i++) T.rng.next();
  g.play('${mode}'); g.input.keys.up = true; step(2.5);
  const out = [], tick = g.tick.bind(g); let still = 0, next = 12;
  g.tick = (dt) => { tick(dt); if (Math.abs(b.vF) < 0.3) still += dt; else { still = 0; next = 12; }
    if (still > next) { next += 20; const sn = Math.sin(b.heading), cs = Math.cos(b.heading);
      out.push(g.missions.t.toFixed(0) + 's still ' + still.toFixed(0) + ' at ' + b.x.toFixed(0) + ',' + b.z.toFixed(0) + ' crashed ' + b.crashed.toFixed(1) + ' :: ' + T.cars.filter(c => Math.hypot(c.x - b.x, c.z - b.z) < 22).map(c => { const dx = c.x - b.x, dz = c.z - b.z; return c.type.id + ' f' + (dx * sn + dz * cs).toFixed(1) + ' l' + (dx * cs - dz * sn).toFixed(1) + ' dir' + Math.cos(c.heading - b.heading).toFixed(1) + ' v' + c.v.toFixed(1) + ' w' + c.stuck.toFixed(0) + ' ' + c.track.kind + ' shift' + c.shift.toFixed(1) + (c.over ? ' OVER' : '') + (c.halt ? ' HALT' : ''); }).join(' | ')); } };
  ride(420, ${vmax}); return out.join('\\n') || 'no long stops';
})()`));
await page.close();
