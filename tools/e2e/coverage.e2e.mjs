// Travels to every named place in the upazila, checks that the world stands there, and rides in every union.
// MODE=0|1|2 takes a third of the places each.
import { PLACES, UNIONS } from '../../src/game/world/mapData.ts';
import { BOT, check, done, open } from './lib.mjs';
const part = Number(process.env.MODE) || 0;
const list = PLACES.map((p) => ({ ...p, u: p.union ?? 'municipality' })).sort((a, b) => a.u.localeCompare(b.u)).filter((_, i, l) => Math.floor((i * 3) / l.length) === part);
const page = await open();
await page.ev(BOT + 'stop(); __game.play("free"); 0');
const r = JSON.parse(await page.ev(`(async () => {
  const g = __game, b = g.bike, out = [], mem = [];
  await settle();
  for (const p of ${JSON.stringify(list.map(({ id, name, x, z, r }) => ({ id, name, x, z, r })))}) {
    g.travel(p); await settle(260);
    const road = g.world.layout.road(b.x, b.z, 8), before = [b.x, b.z];
    const hud0 = g.world.stream.around(b.x, b.z, 200);
    // Ride a little: the engine, the surface and the walls all have to work here.
    g.input.keys.up = true; await step(2.5, () => { const n = g.world.layout.road(b.x, b.z, 30); if (!n) return; const o = n.ref.path.at(Math.min(n.ref.path.length, n.s + 10 * (Math.cos(n.ref.path.at(n.s).heading - b.heading) > 0 ? 1 : -1))); const e = Math.atan2(Math.sin(Math.atan2(o.x - b.x, o.z - b.z) - b.heading), Math.cos(Math.atan2(o.x - b.x, o.z - b.z) - b.heading)); g.input.keys.left = e > 0.04; g.input.keys.right = e < -0.04; }); g.input.clear();
    const moved = Math.hypot(b.x - before[0], b.z - before[1]);
    // Draw it too, so the graphics memory in use is real.
    g.renderer.render(g.world.scene, g.camera);
    // The place itself counts as found when the rider reaches the nearest road.
    const n = g.world.layout.road(p.x, p.z, Math.max(600, p.r)), o = n.ref.path.at(n.s); b.teleport(o.x, o.z, o.heading); await settle(); g.tick(1/60);
    out.push({ id: p.id, road: !!road, moved: +moved.toFixed(1), solid: hud0.reduce((a, c) => a + c.boxes.length, 0), found: __store.get().found.includes(p.id) });
    if (out.length % 6 === 0) mem.push([g.world.stream.chunks.size, g.renderer.info.memory.geometries, g.world.colliders.all.size]);
  }
  // Is there a road route from the station to everywhere?
  const st = g.world.places.find(p => p.id === 'station'); let far = 0, t = 0;
  for (const p of out) { const q = g.world.places.find(k => k.id === p.id), t0 = performance.now(), way = g.world.layout.route(st.x, st.z, q.x, q.z); t = Math.max(t, performance.now() - t0); const e = way.at(-1); p.route = !!e && Math.hypot(e.x - q.x, e.z - q.z) < 420; far = Math.max(far, way.length); }
  return JSON.stringify({ out, mem, routeMs: +t.toFixed(1), failed: g.world.stream.failed });
})()`));
const bad = (k) => r.out.filter((p) => !p[k]).map((p) => p.id).join(' ');
check(`${r.out.length} places can be travelled to, on a road`, !bad('road'), bad('road'));
const slow = r.out.filter((p) => p.moved < 3);
check('the bike rides off from each of them', !slow.length, slow.map((p) => `${p.id} ${p.moved} m`).join(' ') || `shortest ${Math.min(...r.out.map((p) => p.moved))} m in 2.5 s`);
check('something is built around each of them', !bad('solid'), bad('solid') || `fewest solid things nearby: ${Math.min(...r.out.map((p) => p.solid))}`);
check('each is found from its nearest road', !bad('found'), bad('found'));
check('each has a road route from the station', !bad('route'), bad('route') || `slowest route ${r.routeMs} ms`);
for (const u of UNIONS) { const n = list.filter((p) => p.u === u.id); if (n.length) check(`${u.name}: visited`, n.every((p) => r.out.some((q) => q.id === p.id)), n.map((p) => p.name).join(', ')); }
check('squares are let go as the rider moves on', Math.max(...r.mem.map((m) => m[0])) < 90 && Math.max(...r.mem.map((m) => m[1])) < 1500, r.mem.map((m) => m.join('/')).join(' '));
check('no square failed to load', !r.failed, r.failed);
await done(page);
