import { BOT, check, done, open } from './lib.mjs';
// One part of town per process: MODE=bazaar|bypass|dighi|crossing|station
const SPOTS = { bazaar: [-20, 40], bypass: [381, 250], dighi: [60, 300], crossing: [30, 270], station: [340, -1400], mudaffarganj: [-7582, -3138], village: [-3600, -7600] };
/** Fewest vehicles expected: the number follows how much road there is nearby, so the countryside stays quiet. */
const FEWEST = { station: 25, mudaffarganj: 20, village: 3 };
const names = SPOTS[process.env.MODE] ? [process.env.MODE] : Object.keys(SPOTS);
const page = await open();
await page.ev(BOT + 'stop(); 0');
const r = JSON.parse(await page.ev(`(async () => {
  const g = __game, T = g.traffic, out = {};
  const corners = b => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([u,v]) => [b.x + u*b.hx*.96*b.c + v*b.hz*.96*b.s, b.z - u*b.hx*.96*b.s + v*b.hz*.96*b.c]);
  const hit = (a, b) => { if (Math.hypot(a.x-b.x, a.z-b.z) > a.r + b.r) return false; const A = corners(a), B = corners(b); for (const q of [a, b]) for (const ax of [[q.c,-q.s],[q.s,q.c]]) { const pa = A.map(p=>p[0]*ax[0]+p[1]*ax[1]), pb = B.map(p=>p[0]*ax[0]+p[1]*ax[1]); if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false; } return true; };
  for (const [name, x, z] of ${JSON.stringify(names.map((n) => [n, ...SPOTS[n]]))}) {
    g.play('free'); g.traffic.target = 56; const b = g.bike; b.x = x; b.z = z; b.respawn(); await settle(); T.clear(); T.fill(b.x, b.z);
    // Park the bike off the carriageway so it is an observer, not an obstacle.
    const n = g.world.layout.road(b.x, b.z, 30), o = n.ref.path.at(n.s); b.teleport(o.x + o.tz * (n.ref.hw + 2.2), o.z - o.tx * (n.ref.hw + 2.2), o.heading);
    const pairs = new Set(), clips = [], onLine = []; let train = 0, red = 0, sp = 0, cnt = 0, worst = 0, trains = 0, wasT = false, peds = 0, dist = 0, over = 0, halts = 0, cross = 0, minD = 99; const wasO = new Set(), wasH = new Set(); const seen = new Set(), last = new Map(), ex = {};
    let f = 0;
    await step(150, () => {
      const now = g.world.railway.boxes.some(q => q.active); if (now && !wasT) trains++; wasT = now;
      for (const c of T.cars) { if (c.over && !wasO.has(c)) { wasO.add(c); over++; } if (!c.over) wasO.delete(c); if (c.halt && c.v < 0.3 && !wasH.has(c)) { wasH.add(c); halts++; } if (!c.halt) wasH.delete(c); seen.add(c); dist += c.v / 60; worst = Math.max(worst, c.stuck); }
      if (f++ % 6) return;
      for (let i = 0; i < T.cars.length; i++) { const c = T.cars[i]; sp += c.v; cnt++;
        for (const q of g.world.railway.boxes) if (q.active && hit(q, c.box)) { train++; if (onLine.length < 3 && !onLine.some((w) => w.startsWith(c.type.id))) onLine.push(c.type.id + ' ' + c.x.toFixed(0) + ',' + c.z.toFixed(0) + ' s' + c.s.toFixed(1) + '/' + c.track.path.length.toFixed(0) + ' v' + c.v.toFixed(1) + ' waited ' + c.stuck.toFixed(0) + ' granted ' + c.granted + ' ' + (c.over ? 'over' : '') + (c.halt ? 'halt' : '') + ' ahead: ' + c.track.cars.filter((k) => k.s > c.s && k.s < c.s + 25).map((k) => k.type.id + ' +' + (k.s - c.s).toFixed(1) + ' v' + k.v.toFixed(1)).join(', ')); }
        for (let j = i + 1; j < T.cars.length; j++) if (hit(c.box, T.cars[j].box)) { const d = T.cars[j], key = i + '-' + [c.type.id, d.type.id].sort(); if (!pairs.has(c)) { pairs.add(c); clips.push([c, d].map((q) => q.type.id + ' s' + q.s.toFixed(1) + ' v' + q.v.toFixed(1) + ' shift' + q.shift.toFixed(2) + '>' + q.shiftTo.toFixed(2) + (q.over ? ' over ' + q.over.type.id : '') + (q.halt ? ' halt' : '') + ' ' + q.track.edge.type).join(' x ')); ex[[c.type.id, c.track.kind, d.type.id, d.track.kind, c.track === d.track ? 'same' : 'other'].join(' ')] = (ex[[c.type.id, c.track.kind, d.type.id, d.track.kind, c.track === d.track ? 'same' : 'other'].join(' ')] || 0) + 1; } }
      }
      for (const p of g.peds.peds) { if (p.cross) { cross++; for (const c of T.cars) if (c.v > 1) { const dx = p.x - c.x, dz = p.z - c.z, f = Math.abs(dx * c.box.s + dz * c.box.c) - c.box.hz, l = Math.abs(dx * c.box.c - dz * c.box.s) - c.box.hx; minD = Math.min(minD, Math.max(f, l)); } continue; } const r = g.world.layout.road(p.x, p.z, 12); if (r && r.d < r.ref.hw) peds++; }
    });
    out[name] = { cars: T.cars.length, seen: seen.size, overlaps: pairs.size, ex, clips, onLine, train, trains, avg: +(sp / cnt * 3.6).toFixed(1), worst: +worst.toFixed(0), peds, pedCount: g.peds.peds.length, over, halts, cross, minD: +minD.toFixed(2) };
  }
  return JSON.stringify(out);
})()`));
for (const [k, v] of Object.entries(r)) {
  check(`${k}: vehicles never drive through each other`, v.overlaps === 0, `${v.overlaps} of ${v.seen}: ${JSON.stringify(v.ex)} ${v.clips.slice(0, 3).join(' ; ')}`);
  check(`${k}: nothing on the line when a train passes`, v.train === 0, `${v.trains} trains${v.onLine.length ? ': ' + v.onLine.join(' ; ') : ''}`);
  check(`${k}: traffic keeps flowing`, v.avg > (k === 'station' ? 10 : 12) && v.worst < 75 && v.cars >= (FEWEST[k] ?? 40), `average ${v.avg} km/h, longest wait ${v.worst} s, ${v.cars} vehicles`);
  check(`${k}: pedestrians stay off the carriageway`, v.peds === 0, `${v.pedCount} people`);
}
for (const [k, v] of Object.entries(r)) {
  check(`${k}: nobody on a zebra is hit`, v.minD > 0.1, `${v.cross} samples on crossings, closest ${v.minD} m; ${v.over} overtakes, ${v.halts} passenger stops`);
}
if (names.length > 1 || names[0] === 'crossing') check('trains ran during the test', Object.values(r).some((v) => v.trains > 0));
if (names[0] === 'dighi' || names.length > 1) {
  // The rider stops in the middle of the lane, first facing along it, then nose to nose with the traffic.
  const p = JSON.parse(await page.ev(`(async () => {
    const g = __game, b = g.bike, T = g.traffic, L = g.world.layout, out = [];
    const e = L.road(60, 300, 40).ref, o = e.path.at(e.path.length / 2);
    for (const turn of [0, Math.PI]) {
      b.teleport(o.x + o.tz * e.fast, o.z - o.tx * e.fast, o.heading + turn); await settle(); T.clear(); T.fill(b.x, b.z); b.vF = 0;
      const before = new Map(), done = new Set(); let hits = 0;
      const em = b.emit; b.emit = (ev) => { if (ev.type === 'crash') hits++; em(ev); };
      await step(75, () => { for (const c of T.cars) { if (c.track.edge !== e || c.track.dir < 0) continue; const f = (c.x - b.x) * o.tx + (c.z - b.z) * o.tz; if (f < -3) before.set(c, 1); else if (f > 3 && before.has(c)) done.add(c); } });
      b.emit = em; out.push({ passed: done.size, hits });
    }
    return JSON.stringify(out);
  })()`));
  check('traffic finds a way round a rider who has stopped in the lane', p.every((v) => v.passed >= 2 && v.hits === 0), JSON.stringify(p));
}
await done(page);
