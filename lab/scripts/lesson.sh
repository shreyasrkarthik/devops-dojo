#!/usr/bin/env bash
# Usage: scripts/lesson.sh <start|check|apply|verify|solution|clean> <lesson-dir>
set -euo pipefail
cd "$(dirname "$0")/.."
ACTION="${1:?action}"; L="${2:?lesson, e.g. 02-first-pod (see: ls lessons)}"
LD="lessons/$L"
[ -d "$LD" ] || { echo "no such lesson: $L (try: ls lessons)"; exit 1; }
export NS="${NS:-dojo-${L%%-*}}"
work="$LD/work"
case "$ACTION" in
  start)
    if [ -d "$work" ]; then echo "$work already exists (delete it to start over)"; else cp -R "$LD/starter" "$work"; echo "edit files in $work"; fi ;;
  check)
    dir="${DIR:-$work}"; [ -d "$dir" ] || { echo "run: make start L=$L"; exit 1; }
    node tools/grade.mjs "$L" "$dir" ${VERBOSE:+--verbose} ;;
  apply)
    export DIR="${DIR:-$work}"; [ -d "$DIR" ] || { echo "run: make start L=$L"; exit 1; }
    [ -f "$LD/apply.sh" ] || { echo "lesson $L has no cluster step"; exit 0; }
    bash "$LD/apply.sh" ;;
  verify)
    export DIR="${DIR:-$work}"
    [ -f "$LD/verify.sh" ] || { echo "lesson $L has no cluster step"; exit 0; }
    bash "$LD/verify.sh" && echo "✓ $L verified on the cluster" ;;
  solution)
    export DIR="$LD/solution"
    [ -f "$LD/apply.sh" ] || { echo "lesson $L has no cluster step"; exit 0; }
    bash "$LD/apply.sh" && bash "$LD/verify.sh" && echo "✓ $L reference solution verified" ;;
  clean)
    [ -f "$LD/clean.sh" ] && bash "$LD/clean.sh" || true ;;
  *) echo "unknown action $ACTION"; exit 1 ;;
esac
