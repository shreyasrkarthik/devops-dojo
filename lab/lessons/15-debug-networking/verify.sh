#!/usr/bin/env bash
# Debug: 503 from the ingress — generated from web/src/content/lessons/15-debug-networking. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-debug-networking}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
for i in $(seq 1 30); do curl -sf -H "Host: shop.localtest.me" http://localhost/orders && break; sleep 2; done
