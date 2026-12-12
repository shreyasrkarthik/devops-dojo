#!/usr/bin/env bash
# ConfigMaps as environment variables — generated from web/src/content/lessons/09-configmap-env. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-configmap-env}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
kubectl -n "$NS" exec deploy/orders-api -- /orders-api -print-env | grep -E "LOG_LEVEL=debug"
