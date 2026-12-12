#!/usr/bin/env bash
# Optional resources & toggles — generated from web/src/content/lessons/28-conditional-resources. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-conditional-resources}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ helm upgrade --install orders-api \"\$DIR/chart\" -n \"\$NS\" -f \"\$DIR/chart/values-dev.yaml\" --wait --timeout 5m"
helm upgrade --install orders-api "$DIR/chart" -n "$NS" -f "$DIR/chart/values-dev.yaml" --wait --timeout 5m
