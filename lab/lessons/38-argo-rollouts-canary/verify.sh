#!/usr/bin/env bash
# Canary releases with Argo Rollouts — generated from web/src/content/lessons/38-argo-rollouts-canary. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-argo-rollouts-canary}"
for i in $(seq 1 60); do [ "$(kubectl -n "$NS" get rollout orders-api -o jsonpath={.status.phase})" = Healthy ] && break; sleep 3; done
kubectl -n "$NS" get rollout orders-api
