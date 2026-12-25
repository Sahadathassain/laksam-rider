import { outsideBy, RIDE_OUT, UNIONS } from '../../src/game/world/mapData.ts';
import { BOT, check, done, open } from './lib.mjs';
// A spot just inside the riding limit, west of the westernmost boundary point, facing out.
const west = UNIONS.flatMap((u) => u.ring).sort((a, b) => a[0] - b[0])[0];
const edge = { x: west[0] - RIDE_OUT + 15, z: west[1], h: -Math.PI / 2 };
const page = await open();
await page.ev(BOT + 'stop(); __game.play("free"); __game.traffic.target = 0; __game.traffic.clear(); 0');
const r = JSON.parse(await page.ev(`(async () => {
  const g = __game, b = g.bike, k = g.input.keys, L = g.world.layout, out = { bikes: {} };
  // The longest straight on the highways: top speed is about the bikes, not about bends in the map.
  let long, from = 0, best = 0;
  for (const e of L.edges) if (e.type === 'highway') for (let s0 = 20; s0 < e.path.length - 100; s0 += 20) {
    let s = s0; const h = e.path.at(s0).heading;
    while (s < e.path.length - 20 && Math.abs(Math.atan2(Math.sin(e.path.at(s).heading - h), Math.cos(e.path.at(s).heading - h))) < 0.12) s += 5;
    if (s - s0 > best) { best = s - s0; long = e; from = s0; }
  }
  out.straight = Math.round(best);
  const put = async (s = from) => { const o = long.path.at(s); b.teleport(o.x, o.z, o.heading); await settle(); };
  const hold = () => { const n = L.road(b.x, b.z, 30); const o = n.ref.path.at(Math.min(n.ref.path.length, n.s + 12)); const e = Math.atan2(Math.sin(Math.atan2(o.x - b.x, o.z - b.z) - b.heading), Math.cos(Math.atan2(o.x - b.x, o.z - b.z) - b.heading)); k.left = e > 0.01; k.right = e < -0.01; };
  for (const id of ['dakatia','junction','padma','nawab','haor']) {
    g.chooseBike(id); g.input.clear(); await put(); k.up = true; let t = 0, t60 = 0, top = 0, gears = new Set(); 
    await step(13, () => { hold(); t += 1/60; if (!t60 && b.kmh >= 60) t60 = t; top = Math.max(top, b.kmh); gears.add(b.gear); return b.crashed <= 0; });
    const v = b.kmh, x = b.distance; k.up = false; k.down = true; let bt = 0; await step(9, () => { hold(); bt += 1/60; return b.vF > 0.3; });
    out.bikes[id] = { t60: +t60.toFixed(1), top: Math.round(top), rated: b.spec.top, gears: gears.size, of: b.spec.gears, stopFrom: Math.round(v), stopM: Math.round(b.distance - x), bt: +bt.toFixed(1) };
  }
  g.chooseBike('junction'); g.input.clear(); await put();
  k.down = true; await step(4); out.reverse = +b.vF.toFixed(1); k.down = false; await step(4); out.rest = +b.vF.toFixed(2);
  const spin = async (keys) => { g.input.clear(); await put(); k.up = true; await step(2.6, hold); k.left = k.right = false; k.up = false; Object.assign(k, keys); const h = b.heading; let slip = 0, lean = 0; await step(0.7, () => { slip = Math.max(slip, Math.abs(b.vL)); lean = b.lean; }); return { dh: +Math.atan2(Math.sin(b.heading - h), Math.cos(b.heading - h)).toFixed(2), slip: +slip.toFixed(2), lean: +lean.toFixed(2) }; };
  out.left = await spin({ left: true }); out.right = await spin({ right: true }); out.slide = await spin({ left: true, hand: true });
  // Side of the road the reset uses, and wall behaviour at speed.
  g.input.clear(); await put(); b.x += 40; b.respawn(); const n = L.road(b.x, b.z, 20); const o = long.path.at(n.s); out.resetLeft = ((b.x - o.x) * o.tz - (b.z - o.z) * o.tx) * Math.cos(o.heading - b.heading) > 1;
  const wall = [...g.world.colliders.all].find(w => w.tag === 'wall' && w.hx > 4 && w.hz > 4);
  let crashed = false; const em = b.emit; b.emit = e => { if (e.type === 'crash') crashed = true; em(e); };
  b.teleport(wall.x + wall.s * (wall.hz + 9), wall.z + wall.c * (wall.hz + 9), Math.atan2(-wall.s, -wall.c)); await settle(); b.vF = 18; await step(0.9);
  const lx = (b.x - wall.x) * wall.c - (b.z - wall.z) * wall.s, lz = (b.x - wall.x) * wall.s + (b.z - wall.z) * wall.c;
  out.wall = { crashed, outside: Math.abs(lx) > wall.hx - 0.1 || Math.abs(lz) > wall.hz - 0.1 }; await step(3); out.recovered = b.crashed <= 0 && b.surface === 'road';
  // Water and map edge.
  const w = L.waters[0].path.at(L.waters[0].path.length * 0.45); let splash = false; const em2 = b.emit; b.emit = e => { if (e.type === 'splash') splash = true; em2(e); }; b.teleport(w.x, w.z, 0); await step(4); out.water = splash && b.surface === 'road';
  b.teleport(${edge.x}, ${edge.z}, ${edge.h}); await settle(); b.vF = 25; await step(2); out.edge = [b.x, b.z]; 
  // Crossing the river on the deck, not through it.
  const br = L.bridges.filter(q => q.water.hw > 8).sort((p, q) => q.edge.path.at(q.s).y - p.edge.path.at(p.s).y)[0]; const s = br.edge.path.at(br.s); b.teleport(s.x, s.z, s.heading); await settle(); await step(0.3); out.deck = +(b.y - s.y).toFixed(2); out.deckY = +s.y.toFixed(1);
  // Same result at 30, 60 and 144 fps.
  const run = async f => { g.input.clear(); await put(); k.up = true; for (let t = 0; t < 4 - 1e-6; t += 1/f) g.tick(1/f); return b.distance; };
  const d = []; for (const f of [30, 60, 144]) { b.distance = 0; d.push(+(await run(f)).toFixed(1)); } out.fps = d; out.nan = [b.x, b.y, b.z, b.heading].some(Number.isNaN);
  return JSON.stringify(out);
})()`));
for (const [id, v] of Object.entries(r.bikes)) check(`${id}: reaches near its rated speed and stops`, v.top > v.rated * 0.9 && v.top <= v.rated * 1.03 && v.gears === v.of && v.bt < 8, JSON.stringify(v));
console.log(`speed measured on a straight of ${r.straight} m`);
check('bikes feel different', new Set(Object.values(r.bikes).map((b) => b.t60)).size >= 4);
check('brake then reverse, and coasts to rest', r.reverse < -1 && Math.abs(r.rest) < 0.05, `${r.reverse}, ${r.rest}`);
check('left and right steer opposite ways and lean in', r.left.dh > 0.2 && r.right.dh < -0.2 && r.left.lean > 0.1 && r.right.lean < -0.1, JSON.stringify([r.left, r.right]));
check('handbrake slides', r.slide.slip > r.left.slip + 1, `${r.slide.slip} vs ${r.left.slip}`);
check('reset uses the left lane', r.resetLeft);
check('walls stop the bike', r.wall.crashed && r.wall.outside, JSON.stringify(r.wall));
check('recovers from a crash onto the road', r.recovered);
check('water sends the bike back to the road', r.water);
check('map edge holds', outsideBy(...r.edge) <= RIDE_OUT + 1 && outsideBy(...r.edge) > RIDE_OUT - 40, `${outsideBy(...r.edge).toFixed(1)} m outside the upazila, limit ${RIDE_OUT}`);
check('bridge deck carries the bike', Math.abs(r.deck) < 0.1 && r.deckY > 0.5, `${r.deck} at ${r.deckY}`);
check('same distance at 30/60/144 fps', Math.max(...r.fps) - Math.min(...r.fps) < 1.2 && !r.nan, r.fps.join(', '));
await done(page);
