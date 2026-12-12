#!/usr/bin/env bash
# Rolling pods when config changes — generated from web/src/content/lessons/29-config-checksum. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-config-checksum}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
OLD=$(kubectl -n "$NS" get rs -l app.kubernetes.io/instance=orders-api --no-headers | wc -l)
helm upgrade --install orders-api "$DIR/chart" -n "$NS" -f "$DIR/chart/values-dev.yaml" --wait --timeout 5m --set config.logLevel=info
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
NEW=$(kubectl -n "$NS" get rs -l app.kubernetes.io/instance=orders-api --no-headers | wc -l); test "$NEW" -gt "$OLD" && echo "config change triggered a rollout"
