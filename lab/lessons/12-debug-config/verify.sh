#!/usr/bin/env bash
# Debug: CreateContainerConfigError — generated from web/src/content/lessons/12-debug-config. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-debug-config}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
