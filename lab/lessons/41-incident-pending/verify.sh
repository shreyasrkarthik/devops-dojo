#!/usr/bin/env bash
# Incident: new release stuck in Pending — generated from web/src/content/lessons/41-incident-pending. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-incident-pending}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=240s
kubectl -n "$NS" get pvc orders-cache
