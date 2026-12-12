#!/usr/bin/env bash
# One chart, three environments — generated from web/src/content/lessons/27-values-per-env. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-values-per-env}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ helm upgrade --install orders-api \"\$DIR/chart\" -n \"\$NS\" -f \"\$DIR/chart/values-prod.yaml\" --wait --timeout 5m"
helm upgrade --install orders-api "$DIR/chart" -n "$NS" -f "$DIR/chart/values-prod.yaml" --wait --timeout 5m
