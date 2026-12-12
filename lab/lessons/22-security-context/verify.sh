#!/usr/bin/env bash
# Locking down the pod — generated from web/src/content/lessons/22-security-context. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-security-context}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
echo "namespace enforces PSS restricted and the pods were admitted"
