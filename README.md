# LAKSAM RIDER – Explore Your Town

A 3D open-world motorcycle game for the browser, set in Laksam, Cumilla, Bangladesh.

Roads, railway, river, ponds, 117 building footprints and 17 of the 18 marked places come from OpenStreetMap at 1:1 scale.
The other buildings, shop names, trees, people and traffic are modelled. [docs/MAP_VERIFICATION.md](docs/MAP_VERIFICATION.md) lists which is which.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check and production build in dist/
npm run preview    # serve the build
```

`dist/` is static and uses relative paths, so it can be hosted in any folder. For Vercel, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake, then reverse |
| A D / ← → | Steer |
| Space | Handbrake |
| H | Horn |
| C | Camera (chase, wide, rider, low) |
| R | Back onto the road |
| M | Map and directions |
| T / Y | Time of day / rain |
| Esc or P | Pause |

Phones and tablets get on-screen buttons. Drag the view to look around.

## Where things are

| Folder | What it does |
| --- | --- |
| `src/game/Game.ts` | Renderer, main loop, screen changes, quality presets |
| `src/game/world/` | `osmData.ts` is generated from OpenStreetMap; `mapData.ts` adds places, zones and routes; the rest builds the world |
| `src/game/vehicles/` | Bike specs, models and riding physics; traffic and people models |
| `src/game/traffic/` | Road traffic and pedestrians |
| `src/game/modes/` | Mission rules, checkpoints, scoring |
| `src/game/core/` | Input, camera, collision, paths, geometry batching |
| `tools/map/` | Downloads, converts and verifies the map data |
| `src/game/audio/` | Synthesised engine, horn, weather and train sounds |
| `src/ui/` | React screens and HUD |

To change a bike, edit `BIKES` in `vehicles/bikes.ts`. To change medal times, edit `RULES` in `modes/Missions.ts`.

## Map data

```bash
npm run map:verify             # compare the game with the OpenStreetMap extract
npm run map:verify -- --live   # also ask openstreetmap.org whether each place still exists
bash tools/map/fetch.sh        # download a fresh extract, then: node tools/map/build.mjs
```

A place in `mapData.ts` with an `osm` id is shown as mapped. Leave the id out if the position is a guess; the map then draws it as approximate.

## Tests

```bash
npm test                               # road network checks, a second or two
npm run test:e2e                       # all browser suites, about 4 minutes
npm run test:e2e -- physics traffic    # only some of them
```

The browser suites need Chrome and the `web-game-capture` skill (see `docs/GAME_SKILLS_REPORT.md`).
Add `?debug` to the address to get `__game`, `__store` and `__THREE_GAME_DIAGNOSTICS__()` in the console.
