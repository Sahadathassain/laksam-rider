// What do drivers do when the rider stops in their lane? Usage: with-preview.sh -- node tools/block.mjs
import { BOT, open } from './e2e/lib.mjs';
const page = await open({ width: 640, height: 360 });
await page.ev(BOT + 'stop(); __game.play("free"); 0');
console.log(await page.ev(`(() => {
  const g = __game, b = g.bike, T = g.traffic, L = g.world.layout, out = []; T.target = 56;
  const e = L.road(60, 300, 40).ref, o = e.path.at(e.path.length / 2);
  for (const turn of [0, Math.PI]) {
    b.teleport(o.x + o.tz * e.fast, o.z - o.tx * e.fast, o.heading + turn); T.clear(); T.fill(b.x, b.z);
    for (let k = 0; k < 8; k++) { step(10); out.push('turn' + turn.toFixed(0) + ' t' + (k + 1) * 10 + ' bike moved ' + Math.hypot(b.x - o.x - o.tz * e.fast, b.z - o.z + o.tx * e.fast).toFixed(1) + ' :: ' + T.cars.filter(c => c.track.edge === e && c.track.kind === 'lane' && c.track.dir > 0).map(c => c.type.id + ' f' + ((b.x - c.x) * o.tx + (b.z - c.z) * o.tz).toFixed(1) + ' lat' + (c.shift).toFixed(1) + '>' + c.shiftTo.toFixed(1) + ' faced' + c.faced.toFixed(0) + ' v' + c.v.toFixed(1) + (c.over ? ' O' : '') + (c.halt ? ' H' : '')).join(' | ')); }
  }
  return out.join('\\n');
})()`));
await page.close();
