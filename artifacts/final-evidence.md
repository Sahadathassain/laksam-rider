# Final evidence (2026-12-24, version 2.0)

Headless Chrome on the real GPU: Intel UHD 620, i5-8350U, 16 GB. Screenshots starting `upazila-` in `artifacts/shots/` are from this version; the others are older.

## Checks on the local production build

| Suite | Covers | Result |
| --- | --- | --- |
| `npm test` | Road network, crossings, routes, reachable places | Pass |
| `npm run test:chunks` | All 2,894 squares: valid geometry, nothing solid on a road, every union filled | Pass |
| `npm run map:verify -- --live` | Places, roads, rails and water against the source; 60 of 60 OpenStreetMap places still exist | Pass |
| Browser suites | 195 checks | 195 passed, 0 failed |

The browser suites:

| Suite | Covers |
| --- | --- |
| physics | Riding physics for all bikes |
| traffic | 7 places in town, markets and countryside, 150 s each: overlaps, trains, flow, pedestrians |
| modes | A scripted rider finishes all three missions with the keys |
| ui | Every menu and key; saves survive a reload |
| devices | Emulated iPhone and iPad |
| coverage | All 88 places in all areas: load, stand by a road, route from the station |
| stream | A fast ride: no gaps in the world, long stalls, or growing memory |

The traffic mission varies between runs. In 28 extra runs with different traffic, the scripted rider finished 25: two ran out of safety points and one was held up in a long jam.

## Frame cost at 1280×720, full resolution, median ms

| Quality | Bazaar | Station | Bypass | Village | Mudaffarganj | Bakoi |
| --- | --- | --- | --- | --- | --- | --- |
| Low | 26.3 | 20.8 | 20.4 | 30.3 | 19.1 | 17.7 |
| Medium | 28.0 | 29.8 | 28.1 | 26.6 | 26.3 | 28.3 |
| High | 38.3 | 30.4 | 38.4 | 28.9 | 27.6 | 27.8 |

The town costs more than in version 1 (bazaar on medium: 23.9 ms then). The game lowers its resolution by itself when frames take too long.
Menu ready in 8 to 13 s on this computer.

## Public site, https://laksam-rider.vercel.app

- All browser suites against the public address: 195 passed, 0 failed.
- Real visit without debug mode, desktop and emulated iPhone: riding, braking, map, touch throttle and audio work; no console errors, no failed files; about 1.4 MB downloaded.
- Menu ready in about 7 s on this computer.
- Map tiles are identical to the local ones and load under the content security policy.

## Not tested

A physical phone, Safari, Firefox, sound by ear or handling with a human rider.
