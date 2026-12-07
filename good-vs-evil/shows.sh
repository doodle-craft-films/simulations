#!/usr/bin/env bash
# shows.sh EXP... - render the representative seed (from odds.json) of every variant of the given experiments
cd "$(dirname "$0")"
for E in "$@"; do
  for V in $(ls runs/$E); do
    [[ -f runs/$E/$V/odds.json ]] || continue
    S=$(node -e "console.log(JSON.parse(require('fs').readFileSync('runs/$E/$V/odds.json','utf8')).representative.seed)")
    node run.ts show $E $V $S
  done
done
