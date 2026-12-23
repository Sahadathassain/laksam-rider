# Development progress

Updated 2026-12-24. Test results are in [artifacts/final-evidence.md](artifacts/final-evidence.md).

## Done

### Map
- [x] Roads, railway, river, canals, ponds and 117 building footprints from OpenStreetMap at 1:1
- [x] 18 places: 17 mapped, 1 approximate (Laksam Bazaar) and drawn differently
- [x] Six places added: Jame Masjid, college playground, Gondamara Mosque, Palash Cinema, Fatehpur Road bridge, main-line rail bridge
- [x] `npm run map:verify` compares places, roads, rails and water with the source and writes [docs/MAP_VERIFICATION.md](docs/MAP_VERIFICATION.md)
- [x] Map: overlap-free names, level crossings, bridges, traffic lights. Minimap: marker colours by kind, nearest place names

### Streets
- [x] 21 moving vehicle types, plus waiting rickshaws and parked motorcycles
- [x] Traffic appears on the streets around the rider, not at random over the map
- [x] Drivers take another way when an exit is full or a level crossing is closed
- [x] Seven kinds of pedestrian, crowded in the bazaar and sparse in villages
- [x] Rickshaw, CNG and easy-bike ranks with drivers; customers at shop fronts
- [x] Density setting (Light, Normal, Busy) covers people as well as vehicles

### Countryside and scenery
- [x] Cattle, goats, ducks, egrets, bird flocks, and country boats on the Dakatia
- [x] More village trees and grass; painted advertisements on end walls
- [x] Rickshaw hood rebuilt (it floated above the seat)

### Performance and release
- [x] Light models for distant vehicles, people and animals; town geometry packed; shaders compiled in parallel
- [x] Library code split from game code
- [x] `vercel.json`, security headers and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- [x] Live at https://laksam-rider.vercel.app

## Pending

- [ ] Rare traffic glitch: two rickshaws can briefly touch where a junction exit narrows
- [ ] Try it on a real phone, and in Safari and Firefox
- [ ] Ride test by a person: handling, sound, medal times
- [ ] Local knowledge check: schools, mosques and bazaars that OpenStreetMap does not have
- [ ] Hold full resolution on integrated graphics; busy streets can lower it

## Ideas

More missions, fuel, a running day and night cycle, recorded sound, gamepad support.
