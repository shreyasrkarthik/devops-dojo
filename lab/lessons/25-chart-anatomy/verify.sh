#!/usr/bin/env bash
# Anatomy of a Helm chart — generated from web/src/content/lessons/25-chart-anatomy. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-chart-anatomy}"
helm -n "$NS" list
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
