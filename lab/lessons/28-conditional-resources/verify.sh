#!/usr/bin/env bash
# Optional resources & toggles — generated from web/src/content/lessons/28-conditional-resources. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-conditional-resources}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
for i in $(seq 1 30); do curl -sf -H "Host: orders.dev.localtest.me" http://localhost/healthz && break; sleep 2; done
