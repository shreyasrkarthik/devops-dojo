#!/usr/bin/env bash
# Autoscaling & disruption budgets — generated from web/src/content/lessons/23-hpa-pdb. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-hpa-pdb}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
for i in $(seq 1 30); do kubectl -n "$NS" get hpa orders-api -o jsonpath="{.status.currentMetrics[0].resource.current.averageUtilization}" | grep -q "[0-9]" && break; sleep 5; done; kubectl -n "$NS" get hpa,pdb
