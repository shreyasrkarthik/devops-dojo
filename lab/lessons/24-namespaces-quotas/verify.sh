#!/usr/bin/env bash
# Namespaces, quotas & default limits — generated from web/src/content/lessons/24-namespaces-quotas. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-namespaces-quotas}"
kubectl -n dev rollout status deployment/orders-api --timeout=180s
kubectl -n dev describe resourcequota dev-quota | sed -n "1,20p"
