#!/usr/bin/env bash
# branches.sh - every story intervention replayed from its saved state with seeds 1..100 (5 processes each)
cd "$(dirname "$0")"
for i in 0 1 2 3 4 5; do
  for k in 0 1 2 3 4; do s=$(( 1 + k * 20 )); node run.ts branch $i $s $(( s + 19 )) "$@" & done
  wait
  node run.ts odds STORY branch-$i > /dev/null && echo "done branch $i"
done
