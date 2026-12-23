# Final evidence (2026-12-24)

Headless Chrome on the real GPU: Intel UHD 620, i5-8350U, 16 GB. Screenshots starting `town-` in `artifacts/shots/` are from this pass; the others show the older version.

## Checks: 144 passed, 0 failed

| Suite | Covers | Result |
| --- | --- | --- |
| `npm test` | Road network, crossings, routes, reachable places | Pass |
| `npm run map:verify -- --live` | Places, roads, rails and water against OpenStreetMap | Pass |
| physics | Riding physics for all bikes | Pass |
| traffic | 5 places, 150 s each, 56 vehicles: overlaps, trains, flow, pedestrians | Pass |
| modes | A scripted rider finishes all three missions with the keys | Pass |
| ui | Every menu and key; saves survive a reload | Pass |
| devices | Emulated iPhone and iPad | Pass |

The baseline before this pass had five failed traffic checks: four for flow, one for two vehicles overlapping.

Traffic varies from run to run. In 12 further samples, 11 met the flow limits (over 12 km/h, no wait of 75 s or more). One at the level crossing did not: 11.5 km/h and 75 s.

## Frame cost at 1280×720, full resolution, median ms

Measured before the last traffic-logic changes, which do not affect drawing.

| Quality | Bazaar | Station | Bypass | Village |
| --- | --- | --- | --- | --- |
| Low | 19.4 | 16.1 | 20.3 | 15.2 |
| Medium | 23.9 | 21.3 | 22.8 | 22.2 |
| High | 29.7 | 25.1 | 29.2 | 20.4 |

Live counter on medium: 41–80 fps, with automatic resolution between 100% and 70%. Load time 6.5–7.2 s; it measured 16.3 s earlier the same day, partly because the computer was busier then.

## Release checks

- Clean `npm ci` and build from only the files Vercel receives: pass. This was before the last traffic changes.
- Game loaded under the headers in `vercel.json` with no console errors.
- `npm audit --omit=dev`: 0 vulnerabilities.

## Public site, https://laksam-rider.vercel.app

- All browser suites against the public address: 143 passed, 1 failed (bypass: two rickshaws overlapped in 1 of 161 samples).
- Real-time visit without debug mode, desktop and emulated iPhone: riding, braking, map, touch throttle and audio work; no console errors, no failed files; 9 files, 893 kB.
- Menu ready in 13–18 s on this computer, against 17 s for the local copy at the same time. Files arrive in 1–3 s; the rest is building the town.

## Not tested

A physical phone, Safari, Firefox, sound by ear or handling with a human rider.
