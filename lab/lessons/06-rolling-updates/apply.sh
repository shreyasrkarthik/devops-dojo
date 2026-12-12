#!/usr/bin/env bash
# Zero-downtime rolling updates — generated from web/src/content/lessons/06-rolling-updates. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-rolling-updates}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ sed \"s#orders-api:1.1.0#orders-api:1.0.0#\" \"\$DIR/deployment.yaml\" | kubectl apply -n \"\$NS\" -f -"
sed "s#orders-api:1.1.0#orders-api:1.0.0#" "$DIR/deployment.yaml" | kubectl apply -n "$NS" -f -
echo "+ kubectl -n \"\$NS\" rollout status deployment/orders-api --timeout=180s"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
echo "+ kubectl apply -n \"\$NS\" -f \"\$DIR\""
kubectl apply -n "$NS" -f "$DIR"
