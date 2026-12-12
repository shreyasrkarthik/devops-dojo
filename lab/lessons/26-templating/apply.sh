#!/usr/bin/env bash
# Templates, helpers & labels — generated from web/src/content/lessons/26-templating. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-templating}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ helm upgrade --install orders-api \"\$DIR/chart\" -n \"\$NS\" --wait --timeout 5m"
helm upgrade --install orders-api "$DIR/chart" -n "$NS" --wait --timeout 5m
