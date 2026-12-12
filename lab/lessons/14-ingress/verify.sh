#!/usr/bin/env bash
# Ingress with ingress-nginx — generated from web/src/content/lessons/14-ingress. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-ingress}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
for i in $(seq 1 30); do curl -sf -H "Host: orders.localtest.me" http://localhost/healthz && break; sleep 2; done
curl -sf -H "Host: orders.localtest.me" http://localhost/ | head -c 300; echo
