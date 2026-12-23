// Shared helpers. Suites step the simulation directly (no waiting on real time) through ?debug.
export const { launch } = await import(process.env.WEB_GAME_CAPTURE);
let fails = 0;
export function check(name, ok, detail = '') {
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? `  (${detail})` : ''}`);
}
export async function open(o = {}, prep) {
  const page = await launch({ width: 1280, height: 720, gpu: true, ...o });
  if (prep) await prep(page);
  await page.goto(`${process.env.URL}?debug`, { ready: '!!window.__game' });
  await page.until(`__store.get().screen === 'menu'`, 60000);
  await page.ev(`__game.setSettings({ cycle: false }); 0`); // one kind of light, so runs can be compared
  return page;
}
/** Installed in the page: steps time without rendering, and a rider who uses the real key state. */
export const BOT = `
window.stop = () => __game.renderer.setAnimationLoop(null);
window.settle = async (r = 170) => { const g = __game, b = g.bike, w = g.world, t0 = performance.now(); while (!g.settled() || !w.stream.ready(b.x, b.z, r)) { w.stream.update(b.x, b.z, w.scene.fog.far, 3); if (performance.now() - t0 > 20000) throw new Error('world did not load at ' + b.x + ',' + b.z); await new Promise(k => setTimeout(k, 4)); } w.gather(b.x, b.z); };
window.step = async (s, f) => { let n = 0; for (let t = 0; t < s; t += 1/60) { if (n++ % 30 === 0) await settle(); __game.tick(1/60); if (f && f() === false) return false; } return true; };
window.ride = async (max, vmax, log) => {
  const g = __game, b = g.bike, k = g.input.keys, p = g.missions.path; let T = 0, crashes = 0, was = 0, prog = 10, stuckT = 0, mark = 0;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const old = b.emit; const events = {}; const where = []; b.emit = e => { if (e.type === 'crash' || e.type === 'hit') where.push([e.type, e.tag, Math.round(b.x), Math.round(b.z), Math.round(prog)].join(' ')); const n = e.type + (e.tag ? ':' + e.tag : ''); events[n] = (events[n] || 0) + 1; old(e); };
  let n = 0; while (T < max && __store.get().screen === 'play') { if (n++ % 30 === 0) await settle();
    let bd = 1e9, bi = prog; for (let s = prog - 25; s < prog + 60; s += 2) { const o = p.at(Math.max(0, Math.min(p.length, s))); const d = Math.hypot(o.x - b.x, o.z - b.z); if (d < bd) { bd = d; bi = s; } } prog = Math.max(1, bi);
    const v = b.vF, look = 5 + v * 0.55; const o = p.at(Math.min(p.length, prog + look)); let off = 1.5;
    let lim = vmax; const h0 = p.at(prog).heading; for (let d = 8; d < 70; d += 6) { const dh = Math.abs(wrap(p.at(Math.min(p.length, prog + d + 6)).heading - p.at(Math.min(p.length, prog + d - 6)).heading)); const r = 12 / Math.max(dh, 1e-3); const vc = Math.sqrt(6.2 * r); lim = Math.min(lim, Math.sqrt(vc * vc + 2 * 5 * Math.max(0, d - 8))); }
    const sn = Math.sin(b.heading), cs = Math.cos(b.heading);
    for (const c of g.traffic.cars) { const dx = c.x - b.x, dz = c.z - b.z, f = dx * sn + dz * cs, l = dx * cs - dz * sn; if (f > 0 && f < 9 + v * 1.1 && Math.abs(l) < c.type.wid / 2 + 1.1) { const same = Math.cos(c.heading - b.heading) > 0.3; const free = !g.traffic.cars.some(q => { const ex = q.x - b.x, ez = q.z - b.z, ff = ex * sn + ez * cs, ll = ex * cs - ez * sn; return q !== c && ff > -4 && ff < 45 && ll < l - 1 && ll > l - 6; }); if (same && free && f > 3) off = -1.3; else lim = Math.min(lim, Math.max(0, (f - c.type.len / 2 - 3) * 0.7 + Math.max(0, c.v * Math.cos(c.heading - b.heading)))); } }
    for (const c of g.world.layout.crossings) if (c.closed) { const dx = c.x - b.x, dz = c.z - b.z, f = dx * sn + dz * cs; if (f > 6 && f < 45 && Math.abs(dx * cs - dz * sn) < 8) lim = Math.min(lim, Math.max(0, (f - c.clear - 4) * 0.5)); }
    const err = wrap(Math.atan2(o.x + o.tz * off - b.x, o.z - o.tx * off - b.z) - b.heading) - b.steer * 0.06;
    k.left = err > 0.03; k.right = err < -0.03; k.up = v < lim; k.down = v > lim + 1.5;
    g.tick(1/60); T += 1/60;
    if (b.crashed > 0 && was <= 0) crashes++; was = b.crashed;
    if (Math.abs(prog - mark) > 6) { mark = prog; stuckT = 0; } else stuckT += 1/60; const queued = g.traffic.cars.some(c => { const dx = c.x - b.x, dz = c.z - b.z, f = dx * sn + dz * cs; return f > 0 && f < 9 && Math.abs(dx * cs - dz * sn) < 2.2; }); if (stuckT > (queued ? 75 : 25)) { g.press('reset'); stuckT = 0; where.push('stuck ' + Math.round(b.x) + ' ' + Math.round(b.z) + ' ' + Math.round(prog) + ' v' + v.toFixed(1) + ' lim' + lim.toFixed(1) + ' near ' + g.traffic.cars.filter(c => Math.hypot(c.x - b.x, c.z - b.z) < 14).map(c => { const dx = c.x - b.x, dz = c.z - b.z; return c.type.id + ' f' + (dx * sn + dz * cs).toFixed(0) + ' l' + (dx * cs - dz * sn).toFixed(1) + ' v' + c.v.toFixed(0) + ' w' + c.stuck.toFixed(0) + (c.halt ? ' halt' : '') + (c.over ? ' over' : ''); }).join(', ')); events.unstick = (events.unstick || 0) + 1; }
  }
  b.emit = old; const r = __store.get().result;
  return { T: +T.toFixed(1), crashes, events, prog: Math.round(prog), len: Math.round(p.length), cp: document.querySelector('[data-h=cp]')?.textContent, at: [b.x, b.z].map(Math.round), where: where.filter((w) => !w.includes('vehicle')), screen: __store.get().screen, result: r && { won: r.won, title: r.title, medal: r.medal, stats: r.stats } };
};`;
export async function done(page) {
  const errs = [...new Set(page.errors)];
  check('no console errors', errs.length === 0, errs.slice(0, 2).join(' | ').slice(0, 300));
  await page.close();
  process.exit(fails ? 1 : 0);
}
