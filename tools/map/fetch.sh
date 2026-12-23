#!/usr/bin/env bash
# Downloads the raw OpenStreetMap extract (ODbL) used by build.mjs. Run only to refresh the map.
cd "$(dirname "$0")" && mkdir -p raw && cd raw
g() { curl -sf -m 55 -H "User-Agent: map-extract/1.0" "https://api.openstreetmap.org/api/0.6/map.json?bbox=$2" -o "$1.json" && echo "$1 ok"; }
g sw 91.09,23.21,91.125,23.245 & g se 91.125,23.21,91.16,23.245 & wait
g nw 91.09,23.245,91.125,23.28 & g ne 91.125,23.245,91.16,23.28 & wait
