#!/usr/bin/env bash
# Deployments, ReplicaSets & selectors — generated from web/src/content/lessons/05-deployment-basics. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-deployment-basics}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
test "$(kubectl -n "$NS" get deploy orders-api -o jsonpath={.status.readyReplicas})" = 3 && echo "3/3 ready"
kubectl -n "$NS" get rs,pods -l app=orders-api
