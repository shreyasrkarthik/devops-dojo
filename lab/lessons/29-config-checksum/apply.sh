#!/usr/bin/env bash
# Rolling pods when config changes — generated from web/src/content/lessons/29-config-checksum. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-config-checksum}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ helm upgrade --install orders-api \"\$DIR/chart\" -n \"\$NS\" -f \"\$DIR/chart/values-dev.yaml\" --wait --timeout 5m"
helm upgrade --install orders-api "$DIR/chart" -n "$NS" -f "$DIR/chart/values-dev.yaml" --wait --timeout 5m
