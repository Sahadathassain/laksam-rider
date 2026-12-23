// Where does traffic queue, and for whom? Usage: with-preview.sh -- node tools/jam.mjs x z
const { launch } = await import(process.env.WEB_GAME_CAPTURE);
const [x, z] = process.argv.slice(2);
const page = await launch({ width: 640, height: 360, gpu: true });
await page.goto(`${process.env.URL}?debug`, { ready: '!!window.__game' });
await page.until(`__store.get().screen === 'menu'`, 60000);
console.log(await page.ev(`(() => {
  const g = __game, T = g.traffic, b = g.bike; g.renderer.setAnimationLoop(null); g.play('free');
  const r = g.world.layout.road(${x}, ${z}, 60), o = r.path.at(r.s); b.teleport(o.x + o.tz * (r.ref.hw + 3), o.z - o.tx * (r.ref.hw + 3), o.heading); T.clear(); T.fill(b.x, b.z);
  const out = [];
  for (let k = 0; k < 6; k++) {
    for (let i = 0; i < 1200; i++) g.tick(1/60);
    const q = T.cars.filter(c => c.stuck > 12).sort((a, c) => c.stuck - a.stuck).slice(0, 7);
    out.push('t=' + (k + 1) * 20 + ' mean ' + (T.cars.reduce((s, c) => s + c.v, 0) / T.cars.length * 3.6).toFixed(0) + ' waiting ' + T.cars.filter(c => c.stuck > 12).length + ': ' + q.map(c => c.type.id + '@' + Math.round(c.x) + ',' + Math.round(c.z) + ' ' + c.track.kind + ' ' + c.stuck.toFixed(0) + 's left' + (c.track.path.length - c.s).toFixed(0) + (c.granted ? ' granted' : '') + (c.over ? ' over' : '') + (c.halt ? ' halt' + c.halt.t.toFixed(0) : '') + ' n:' + (c.next ? c.next.from.id + ' act' + T.active.get(c.next.from).map(k => k.type.id + (k === c ? '*' : '') + ':' + k.track.kind + k.v.toFixed(0)).join('+') : '-')).join(' | '));
  }
  return out.join('\\n');
})()`));
await page.close();
