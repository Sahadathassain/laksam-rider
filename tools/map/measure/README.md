# Measured heights

Two open data sets, read once for the Laksam window. Nothing here is needed to play or build the game.

| File | Source | Licence |
|---|---|---|
| `../raw/heights.json.gz` | Google Open Buildings 2.5D Temporal, 2023: building height, metres, one value per footprint | CC BY 4.0 |
| `public/map/t_*.bin` | High Resolution Canopy Height Maps, Meta and World Resources Institute (Tolan et al. 2024): tree height, 10 m cells | CC BY 4.0 |

To repeat: in an empty folder run `npm i geotiff proj4`, copy these scripts there, then run `find-tiles`, `heights`, `canopy` and `pack` in that order.

Limits: building heights are estimated from satellite pictures and run low for tall or new buildings. Where the map or a photograph gives the number of storeys, that wins. The tree map gives the place and height of trees, not their kind; the kind is our choice.
