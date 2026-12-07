#!/usr/bin/env bash
# batch.sh EXP VARIANT [FROM TO] - 100 seeds split over 5 parallel node processes, then the odds
cd "$(dirname "$0")"
E=$1; V=$2; A=${3:-1}; B=${4:-100}; shift 4 2>/dev/null
N=$(( (B - A + 1 + 4) / 5 ))
for i in 0 1 2 3 4; do s=$(( A + i * N )); e=$(( s + N - 1 )); (( e > B )) && e=$B; (( s <= B )) && node run.ts batch $E $V $s $e "$@" & done
wait
node run.ts odds $E $V > /dev/null && echo "done $E $V"
