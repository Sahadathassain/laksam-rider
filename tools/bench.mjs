// GPU cost at a fixed 1280x720: bench.mjs [low|medium|high ...]
const { launch } = await import(process.env.WEB_GAME_CAPTURE);
const page = await launch({ width: 1280, height: 720, gpu: true });
await page.goto(`${process.env.URL}?debug`, { ready: '!!window.__game' });
await page.until(`__store.get().screen === 'menu'`, 60000);
const qs = process.argv.slice(2);
console.log(await page.ev(`(async () => {
  const g = __game, R = g.renderer, S = g.world.scene;
  g.setSettings({ adaptive: false, cycle: false });
  R.setAnimationLoop(null);
  const gl = R.getContext(), px = new Uint8Array(4), out = [];
  const time = () => { const a = []; for (let i = 0; i < 40; i++) { const t = performance.now(); R.render(S, g.camera); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); a.push(performance.now() - t); } a.sort((x,y)=>x-y); return a; };
  g.play('free');
  for (const q of ${JSON.stringify(qs.length ? qs : ['low', 'medium', 'high'])}) {
    g.setSettings({ quality: q });
    for (const [k, x, z] of [['bazaar',-20,60],['station',340,-1475],['bypass',381,250],['village',-560,-900],['mudaffarganj',-7582,-3138],['bakoi',-3600,-7600]]) {
      const b = g.bike; b.x = x; b.z = z; b.respawn(); g.rig.snap(b); { const w = g.world; while (!g.settled() || !w.stream.ready(b.x, b.z, 400) || !w.stream.ready(b.x, b.z, w.scene.fog.far - 60)) { w.stream.update(b.x, b.z, w.scene.fog.far, 3); await new Promise(r => setTimeout(r, 4)); } }
      for (let i = 0; i < 4; i++) g.tick(0.03);
      time(); const a = time();
      out.push([q, k, 'median', a[20].toFixed(1), 'best', a[2].toFixed(1), 'ms calls', R.info.render.calls, 'tris', R.info.render.triangles].join(' '));
    }
  }
  return out.join('\\n');
})()`));
console.log(page.errors.slice(0, 3));
await page.close();
