#!/usr/bin/env bash
# CI: apply + verify every lesson's reference solution on a real KIND cluster.
# Skips lessons that need extra controllers (Argo CD / Argo Rollouts) unless WITH_ARGO=1,
# and Terraform lessons (validated in the static CI job).
set -uo pipefail
cd "$(dirname "$0")/.."
pass=0; fail=0; skipped=0; failed=()
for LD in lessons/*/; do
  L=$(basename "$LD")
  [ -f "$LD/apply.sh" ] || { skipped=$((skipped+1)); continue; }
  needs=$(cat "$LD/needs" 2>/dev/null || true)
  if [[ "$needs" =~ terraform ]]; then skipped=$((skipped+1)); continue; fi
  if [[ "$needs" =~ argo ]] && [ "${WITH_ARGO:-0}" != 1 ]; then skipped=$((skipped+1)); continue; fi
  echo "::group::$L"
  if bash scripts/lesson.sh solution "$L"; then pass=$((pass+1)); else fail=$((fail+1)); failed+=("$L"); kubectl get pods -A -o wide | grep -v kube-system | head -40; kubectl get events -A --sort-by=.lastTimestamp | tail -30; fi
  bash scripts/lesson.sh clean "$L" >/dev/null 2>&1 || true
  echo "::endgroup::"
done
echo "passed=$pass failed=$fail skipped=$skipped"
if [ "$fail" -gt 0 ]; then printf 'FAILED: %s\n' "${failed[@]}"; exit 1; fi
