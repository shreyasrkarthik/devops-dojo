#!/usr/bin/env bash
# ReplicaSets: keep N copies alive — generated from web/src/content/lessons/00-08-replicasets. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-replicasets}"
kubectl -n "$NS" wait --for=jsonpath={.status.readyReplicas}=3 rs/orders-api --timeout=120s
P=$(kubectl -n "$NS" get pods -l app=orders-api -o name | head -1); kubectl -n "$NS" delete "$P" --wait=false; sleep 3
kubectl -n "$NS" wait --for=jsonpath={.status.readyReplicas}=3 rs/orders-api --timeout=120s && echo "deleted a pod: the ReplicaSet replaced it"
