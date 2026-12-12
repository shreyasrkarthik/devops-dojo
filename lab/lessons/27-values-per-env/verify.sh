#!/usr/bin/env bash
# One chart, three environments — generated from web/src/content/lessons/27-values-per-env. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-values-per-env}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
helm -n "$NS" get values orders-api --all | grep -E "logLevel: warn"
