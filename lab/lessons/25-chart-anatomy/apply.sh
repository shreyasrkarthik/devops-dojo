#!/usr/bin/env bash
# Anatomy of a Helm chart — generated from web/src/content/lessons/25-chart-anatomy. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-chart-anatomy}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ helm upgrade --install orders-api \"\$DIR/chart\" -n \"\$NS\" --wait --timeout 5m"
helm upgrade --install orders-api "$DIR/chart" -n "$NS" --wait --timeout 5m
