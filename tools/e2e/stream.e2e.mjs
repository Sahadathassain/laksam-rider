// A fast run across the upazila in real time: the world must always stand ahead of the rider, without long stalls or a growing memory bill.
import { check, done, open } from './lib.mjs';
const page = await open();
const r = JSON.parse(await page.ev(`(async () => {
  const g = __game, b = g.bike, w = g.world, L = w.layout, P = (id) => w.places.find((p) => p.id === id);
  g.play('free'); while (!g.settled()) await new Promise((k) => setTimeout(k, 20));
  // Station to Mudaffarganj, then on towards Bizra. The last part goes at four times the speed, to get further.
  const a = P('station'), way = [...L.route(a.x, a.z, P('mudaffarganj').x, P('mudaffarganj').z), ...L.route(P('mudaffarganj').x, P('mudaffarganj').z, P('bizra')?.x ?? -3600, P('bizra')?.z ?? -7600)];
  let i = 1, d = 0, last = performance.now(), gaps = 0, looks = 0, n = 0, km40 = 0; const fast = last + 27000, ft = [], mem = [], unions = new Set(), end = last + 45000; let x = way[0].x, z = way[0].z, step = 0;
  await new Promise((stop) => { const go = (now) => {
    const ms = Math.min(100, now - last); last = now; if (now < fast) ft.push(ms);
    // 40 m/s is 144 km/h, about as fast as the quickest bike goes on the highway.
    let m = ((now < fast ? 40 : 160) * ms) / 1000; d += m; if (now < fast) km40 += m;
    while (i < way.length && m > 0) { const q = Math.hypot(way[i].x - x, way[i].z - z); if (q <= m) { m -= q; x = way[i].x; z = way[i].z; i++; } else { x += ((way[i].x - x) / q) * m; z += ((way[i].z - z) / q) * m; m = 0; } }
    const h = i < way.length ? Math.atan2(way[i].x - x, way[i].z - z) : b.heading; b.teleport(x, z, h); b.vF = 40;
    if (n++ % 30 === 0) { if (now < fast) { looks++; if (!w.stream.ready(x, z, 140)) gaps++; } const inf = g.renderer.info.memory; mem.push([w.stream.chunks.size, inf.geometries, inf.textures, w.colliders.all.size]); const u = document.querySelector('[data-h=union]')?.textContent; if (u) unions.add(u); }
    if (now < end && i < way.length) requestAnimationFrame(go); else stop();
  }; requestAnimationFrame(go); });
  ft.sort((p, q) => p - q); const q = (k) => +ft[Math.floor((ft.length - 1) * k)].toFixed(1);
  const third = mem.slice(2, 2 + Math.floor(mem.length / 3)), tail = mem.slice(-Math.floor(mem.length / 3)), top = (l, k) => Math.max(...l.map((m) => m[k]));
  return JSON.stringify({ km: +(d / 1000).toFixed(2), n: ft.length, median: q(0.5), p95: q(0.95), p99: q(0.99), worst: q(1), long: ft.filter((t) => t >= 99).length, gaps, looks, km40: +(km40 / 1000).toFixed(2), unions: [...unions], early: [0, 1, 2, 3].map((k) => top(third, k)), late: [0, 1, 2, 3].map((k) => top(tail, k)), heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0, failed: w.stream.failed });
})()`));
check('the world is always there before the rider', r.gaps === 0, `${r.gaps} gaps in ${r.looks} looks over ${r.km40} km at 144 km/h, then ${(r.km - r.km40).toFixed(1)} km faster still`);
check('no long stalls', r.long <= 5 && r.p95 < 60 && r.p99 < 100, `median ${r.median} ms, 95% ${r.p95}, 99% ${r.p99}, worst ${r.worst}; ${r.long} frames of 0.1 s or more`);
// The ceiling on solid things was 14000 until the villages got about twice as many trees.
check('memory does not grow with distance', r.late[0] <= r.early[0] + 8 && r.late[1] <= r.early[1] * 1.35 && r.late[2] <= r.early[2] + 4 && r.late[3] <= r.early[3] * 1.35 && r.late[3] < 21000, `chunks/geometries/textures/colliders ${r.early.join('/')} then ${r.late.join('/')}; heap ${r.heap} MB`);
check('unions change on the display', r.unions.length >= 2, r.unions.join(', '));
check('no square failed to load', !r.failed, r.failed);
await done(page);
