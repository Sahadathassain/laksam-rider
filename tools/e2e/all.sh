#!/usr/bin/env bash
# Runs every suite against one served build, three at a time so the machine is not overloaded.
# Usage (project root): npm run test:e2e
set -uo pipefail
cd "$(dirname "$0")/../.."
if [[ -z "${WEB_GAME_CAPTURE:-}" ]]; then exec bash "$HOME/.claude/skills/web-game-capture/with-preview.sh" -- bash tools/e2e/all.sh "$@"; fi
tmp="$(mktemp -d)"; fail=0
jobs_=("$@"); [[ ${#jobs_[@]} -eq 0 ]] && jobs_=(physics traffic:bazaar traffic:bypass traffic:dighi traffic:crossing traffic:station traffic:mudaffarganj traffic:village modes:checkpoint modes:traffic modes:trial ui devices stream coverage:0 coverage:1 coverage:2)
run() { local t=$SECONDS; MODE="${1#*:}" node "tools/e2e/${1%%:*}.e2e.mjs" >"$tmp/${1//:/_}.log" 2>&1 || echo 1 >"$tmp/${1//:/_}.fail"; echo "$((SECONDS - t))s" >"$tmp/${1//:/_}.t"; }
i=0
for j in "${jobs_[@]}"; do
  run "$j" &
  (( ++i % 3 == 0 )) && wait
done
wait
for j in "${jobs_[@]}"; do echo "== $j ($(cat "$tmp/${j//:/_}.t"))"; cat "$tmp/${j//:/_}.log"; [[ -f "$tmp/${j//:/_}.fail" ]] && fail=1; done
rm -rf "$tmp"; exit $fail
