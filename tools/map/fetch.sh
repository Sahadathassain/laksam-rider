#!/usr/bin/env bash
# Downloads fresh source data and rebuilds the map. The extracts in raw/ are kept in the repository, so this is only for a refresh.
#   bash tools/map/fetch.sh osm          OpenStreetMap roads, rail, water, places + union outlines (about 5 minutes)
#   bash tools/map/fetch.sh buildings    Overture building footprints (needs: npm i --no-save @duckdb/node-api)
# Afterwards: node tools/map/build.mjs && node tools/map/buildings.mjs && npm test && npm run map:verify
set -euo pipefail
cd "$(dirname "$0")"; tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
case "${1:-}" in
osm)
  mkdir "$tmp/tiles"
  # Longitude 91.00-91.21, latitude 23.14-23.35, in 6 x 6 tiles, two at a time to be polite to the server.
  get() { for _ in 1 2 3; do curl -sf -m 60 -H "User-Agent: map-extract/1.0" "https://api.openstreetmap.org/api/0.6/map.json?bbox=$1" -o "$2" && return; sleep 3; done; echo "failed: $1" >&2; return 1; }
  for r in 0 1 2 3 4 5; do for c in 0 2 4; do
    for k in $c $((c + 1)); do
      b=$(awk -v r=$r -v c=$k 'BEGIN{printf "%.3f,%.3f,%.3f,%.3f",91+c*.035,23.14+r*.035,91+(c+1)*.035,23.14+(r+1)*.035}')
      get "$b" "$tmp/tiles/t${r}_$k.json" &
    done; wait
  done; done
  [[ $(ls "$tmp/tiles" | wc -l) -eq 36 ]] || { echo "Some tiles are missing; nothing was changed." >&2; exit 1; }
  curl -sfL -m 110 "https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/BGD/ADM4/geoBoundaries-BGD-ADM4_simplified.geojson" -o "$tmp/adm4.json"
  node extract.mjs "$tmp/tiles" "$tmp/adm4.json" ;;
buildings)
  # Overture keeps only recent releases; see docs.overturemaps.org for the current name.
  RELEASE="${RELEASE:-2026-12-16.0}" OUT="$tmp/buildings.json" node --input-type=module -e "
    import { DuckDBInstance } from '@duckdb/node-api';
    const c = await (await DuckDBInstance.create(':memory:')).connect();
    await c.run(\"INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2'; SET memory_limit='1500MB'\");
    await c.run(\`COPY (SELECT id, class, num_floors, sources, ST_AsGeoJSON(geometry) g FROM read_parquet('s3://overturemaps-us-west-2/release/\${process.env.RELEASE}/theme=buildings/type=building/*', hive_partitioning=1) WHERE bbox.xmin < 91.195 AND bbox.xmax > 91.015 AND bbox.ymin < 23.34 AND bbox.ymax > 23.155) TO '\${process.env.OUT}' (FORMAT JSON)\`);"
  node footprints.mjs "$tmp/buildings.json" ;;
*) sed -n 2,5p "$0"; exit 2 ;;
esac
