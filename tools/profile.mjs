// What does each part of the scene cost? Hides one group at a time and times the frame. Usage: with-preview.sh -- node tools/profile.mjs [quality] [x] [z]
const { launch } = await import(process.env.WEB_GAME_CAPTURE);
const [q = 'medium', x = -20, z = 60] = process.argv.slice(2);
const page = await launch({ width: 1280, height: 720, gpu: true });
await page.goto(`${process.env.URL}?debug`, { ready: '!!window.__game' });
await page.until(`__store.get().screen === 'menu'`, 60000);
console.log(await page.ev(`(() => {
  const g = __game, R = g.renderer, S = g.world.scene, b = g.bike;
  R.setAnimationLoop(null); g.setSettings({ adaptive: false, quality: '${q}' }); g.play('free');
  b.x = ${x}; b.z = ${z}; b.respawn(); g.rig.snap(b); g.traffic.clear(); g.traffic.fill(b.x, b.z);
  let cpu = performance.now(); for (let i = 0; i < 60; i++) g.tick(1/60); cpu = (performance.now() - cpu) / 60;
  const gl = R.getContext(), px = new Uint8Array(4), out = ['size ' + R.domElement.width + 'x' + R.domElement.height, 'simulation ' + cpu.toFixed(1) + ' ms'];
  const time = (n = 12) => { const a = []; for (let i = 0; i < n; i++) { const t = performance.now(); R.render(S, g.camera); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); a.push(performance.now() - t); } return a.sort((p, q) => p - q)[n >> 1]; };
  time(); let t = performance.now(); for (let i = 0; i < 20; i++) R.render(S, g.camera); const sub = (performance.now() - t) / 20; time(4);
  out.push('everything ' + time().toFixed(1) + ' (submitting ' + sub.toFixed(1) + ')');
  R.shadowMap.autoUpdate = false; time(4); out.push('shadows frozen ' + time(12).toFixed(1)); R.shadowMap.autoUpdate = true; time(3);
  const groups = {}; S.traverse(o => { if (!(o.isMesh || o.isLine || o.isPoints) || !o.visible) return; const k = (o.name || o.material.type).replace(/_.*|[0-9]+$/g, ''); (groups[k] ??= []).push(o); });
  const stop = performance.now() + 25000;
  for (const [k, l] of Object.entries(groups).sort((p, q) => q[1].length - p[1].length)) { if (performance.now() > stop) break; l.forEach(o => o.visible = false); out.push('without ' + k + ' (' + l.length + ') ' + time(7).toFixed(1)); l.forEach(o => o.visible = true); }
  out.push('everything again ' + time().toFixed(1));
  return out.join('\\n');
})()`));
await page.close();
