#!/usr/bin/env bash
# Services & endpoints — generated from web/src/content/lessons/13-services. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-services}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
kubectl -n "$NS" get endpoints orders-api
kubectl -n "$NS" run curl-$RANDOM --rm -i --restart=Never --image=curlimages/curl:8.11.1 -- -sf http://orders-api/healthz
