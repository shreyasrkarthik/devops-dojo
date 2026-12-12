#!/usr/bin/env bash
# Debug: the Deployment that won't apply — generated from web/src/content/lessons/07-debug-selector. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-debug-selector}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
