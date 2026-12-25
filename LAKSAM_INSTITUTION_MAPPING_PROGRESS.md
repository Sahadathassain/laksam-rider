# Laksam institutions: progress

Last updated 2026-12-25. Counts live in [docs/INSTITUTION_QA.md](docs/INSTITUTION_QA.md), which is generated from the data.

## Done

- Directory of all 124 institutions on the upazila's official list: 77 government primary schools, 20 high schools, 8 colleges or schools with a college, 19 madrasahs. Files: `data/laksam-primary-schools.json`, `data/laksam-secondary-schools.json` (madrasahs included), `data/laksam-colleges.json`, `data/laksam-institutions-master.csv` (also government buildings and landmarks).
- 13 government buildings.
- 203 places on the game map, 7 institutions and 3 government buildings listed without a position.
- 107 named buildings in the game, 104 of them on a real building footprint.
- Reference library with 18 licensed photographs: `assets/reference/laksam/`.
- Rebuilt from photographs: Laksam Junction front, Upazila Parishad gate and offices, Nawab Faizunnesa house, Nawab Faizunnesa Jame Masjid.

## How a position was decided

1. An object on OpenStreetMap: **exact**.
2. A public listing in Overture Maps: **listed**. Six coordinates shared by unrelated listings were recognised as placeholders and rejected.
3. The LGED upazila map prints a symbol for each school, without a name. The BBS Small Area Atlas prints each census village's code on its own map. Where one school symbol stands by the village a school is named after, the school gets that position: **approximate**. This is an inference, not a survey.
4. Where several symbols compete, or none is near, only the village is marked: **village**.
5. Otherwise the position stays **unknown** and the school is only listed.

A school whose building is not mapped stands, in the game, on the most suitable real footprint within 120 m of its approximate position. That the building is the school is our assumption.

## Sources and licences

| Source | Used for | Terms |
|---|---|---|
| [Laksam Upazila portal](https://laksam.comilla.gov.bd/pages/static-pages/699124d1516a96d4de404135) | Names, unions, founding years | Government information page; facts only |
| [Cumilla Board, SSC 2027 centre list](https://web.comillaboard.gov.bd/asset/uploads/notice/1796808945_cen_ssc2027.pdf) | EIINs and English names | Public notice; facts only |
| [2013 directory blog](http://homnacomilla.blogspot.com/2013/01/educational-institutes-in-laksam.html) | Madrasah and three college EIINs | Unconfirmed; marked so in the data |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Positions, roads, footprints | ODbL 1.0 |
| [Overture Maps](https://docs.overturemaps.org/attribution/) | Listings, footprints | CDLA Permissive 2.0; ODbL 1.0 |
| LGED upazila map of Laksam | Positions of unnamed school symbols | The map says it is for LGED's internal use and not authoritative. Only point positions were read; no picture is stored. Ask LGED before any use beyond this project. |
| BBS population census report and Small Area Atlas | Village codes and where they are printed | Government statistics; facts only |
| Wikimedia Commons | 18 reference photographs | Per picture, in `assets/reference/laksam/README.md` |

No Google Maps, Street View or satellite picture was downloaded, stored or used.

## Could not be reached

- IPEMIS, the national primary school database: no answer. Primary schools therefore have no EMIS code.
- The municipality's own site: page contents could not be read.

## Remaining work

- Survey on the ground, or ask the Upazila Education Office, for schools marked approximate, village or unknown (list in the QA report).
- Confirm which Bakoi schools now belong to Lalmai Upazila.
- Confirm the madrasah EIINs.
- Take original photographs. None with an open licence exists for any school, the municipality building, the health complex or the auditorium, so those buildings are modelled in the usual style and are not a likeness.
- Union boundaries between Mudaffarganj North and South are drawn as one area, as in the source.

## Rebuild

```
npm run data:institutions   # list.mjs + evidence.mjs -> data/, institutions.ts, docs/INSTITUTION_QA.md
npm run map:build           # only if positions changed: places the buildings and yards
```
