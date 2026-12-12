#!/usr/bin/env bash
# Zero-downtime rolling updates — generated from web/src/content/lessons/06-rolling-updates. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-rolling-updates}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=240s
kubectl -n "$NS" rollout history deployment/orders-api
test "$(kubectl -n "$NS" get rs -l app=orders-api --no-headers | wc -l)" -ge 2 && echo "old ReplicaSet kept for rollback"
