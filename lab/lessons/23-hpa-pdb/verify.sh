#!/usr/bin/env bash
# Autoscaling & disruption budgets — generated from web/src/content/lessons/23-hpa-pdb. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-hpa-pdb}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
for i in $(seq 1 30); do kubectl -n "$NS" get hpa orders-api -o jsonpath="{.status.currentMetrics[0].resource.current.averageUtilization}" | grep "[0-9]" >/dev/null && break; sleep 5; done
echo "sending real load; waiting for the HPA to add pods..."
kubectl -n "$NS" delete pod load --ignore-not-found >/dev/null
kubectl -n "$NS" run load --image=devops-dojo/orders-api:1.0.0 --restart=Never -- load -url "http://orders-api/lab/burn?ms=25" -rps 40 -duration 300s
n=0; for i in $(seq 1 55); do n=$(kubectl -n "$NS" get hpa orders-api -o jsonpath="{.status.desiredReplicas}"); [ "${n:-0}" -gt 2 ] && break; sleep 5; done
kubectl -n "$NS" get hpa,pdb; kubectl -n "$NS" logs load --tail=3; kubectl -n "$NS" delete pod load --wait=false >/dev/null
[ "${n:-0}" -gt 2 ] || { echo "the HPA never scaled up under load"; exit 1; }
echo "the HPA went from 2 to $n pods under load"
