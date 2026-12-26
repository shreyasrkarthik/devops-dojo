#!/usr/bin/env bash
# Canary releases with Argo Rollouts — generated from web/src/content/lessons/38-argo-rollouts-canary. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-argo-rollouts-canary}"
st() { kubectl -n "$NS" get rollout orders-api -o jsonpath="{.status.phase} step={.status.currentStepIndex} new={.status.updatedReplicas}"; }
until_state() { for i in $(seq 1 "$2"); do s=$(st); [ "$s" = "$1" ] && { echo "✓ $s"; return 0; }; sleep 2; done; echo "✗ expected: $1 / got: $(st)"; return 1; }
until_state "Paused step=1 new=1" 45     # 20% of 5 pods = 1 canary pod
until_state "Paused step=3 new=3" 90     # 50% of 5 pods, rounded up = 3
if kubectl argo rollouts version >/dev/null 2>&1; then kubectl argo rollouts -n "$NS" promote orders-api; else kubectl -n "$NS" patch rollout orders-api --subresource=status --type=merge -p "{\"status\":{\"pauseConditions\":null}}"; fi
until_state "Healthy step=4 new=5" 90
kubectl -n "$NS" get rollout orders-api
