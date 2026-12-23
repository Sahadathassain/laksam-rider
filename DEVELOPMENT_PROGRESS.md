# Development progress

Updated 2026-12-24, version 2.0. Test results are in [artifacts/final-evidence.md](artifacts/final-evidence.md); map coverage is in [docs/MAP_VERIFICATION.md](docs/MAP_VERIFICATION.md).

## Coverage of the official areas

Laksam Upazila is one municipality and eight unions. All are in one connected world and can be reached by road from the station.

- [x] Laksam Municipality (লাকসাম পৌরসভা)
- [x] 1 Bakoi (বাকই): the boundary data is older and still includes Bakoi North, now in Lalmai Upazila
- [x] 2 Mudaffarganj North (মুদাফফরগঞ্জ উত্তর) and 3 Mudaffarganj South (মুদাফফরগঞ্জ দক্ষিণ): covered as one area, because the boundary data does not separate them
- [x] 4 Kandirpar (কান্দিরপাড়)
- [x] 5 Gobindapur (গোবিন্দপুর)
- [x] 6 Uttarda (উত্তরদা)
- [x] 7 Azgara (আজগরা)
- [x] 8 Laksam East (লাকসাম পূর্ব)

A tick means the mapped roads, water, railway and buildings of that area are in the game. It does not mean every real village path, house or name is: only what the open data contains.

## Done in version 2.0

### World
- [x] 498 km of mapped road inside the upazila, 98 bridges, 33 level crossings, 805 mapped ponds
- [x] 81,275 real building footprints of 85,917 known (94.6%)
- [x] 88 named places: 60 from OpenStreetMap, 25 from Overture listings, 3 approximate and drawn differently
- [x] World built in 250 m squares by a background worker, loaded and dropped around the rider
- [x] Building tiles downloaded only when needed (73 tiles, 1.26 MB in all)

### Play
- [x] Map search for places, roads and unions; "Start here" at any place; route guidance anywhere
- [x] Union name on the display; union outlines on the map
- [x] Running day and night cycle (can be switched off)
- [x] Paint, trim, helmet colour, carrier, top box, leg guard and windscreen in the garage
- [x] Traffic and people follow the size of the road: busy in markets, quiet in villages

### Traffic behaviour fixed
- [x] Right of way at junctions is worked out from the lines vehicles really ride (two could cross into each other)
- [x] Drivers give way to an approaching rider and see the rider round bends
- [x] Vehicles no longer appear in the path of one that is overtaking

### Kept from version 1
- [x] Controls, four cameras, speedometer, horn, five bikes, three missions, medals, saves, rain, trains, boats, animals

## Pending

- [ ] GitHub: no repository exists yet. Someone signed in to the account must create it (see docs/DEPLOYMENT.md)
- [ ] Try it on a real phone, and in Safari and Firefox
- [ ] Ride test by a person: handling, sound, medal times
- [ ] Local knowledge check: village names, schools, mosques and bazaars that the open data lacks
- [ ] A rare long traffic jam: seen once in about 30 mission runs, and not explained
- [ ] Hold full resolution on integrated graphics; busy streets can lower it

## Ideas

Missions in the unions, fuel, recorded sound, gamepad support, a separate outline for Mudaffarganj North and South if a newer boundary file appears.

## Log

| Date | Step |
| --- | --- |
| 2026-12-24 | Version 1: town map, live on Vercel |
| 2026-12-24 | Version 2: whole upazila, streamed world, search, day cycle, bike looks, traffic fixes |
