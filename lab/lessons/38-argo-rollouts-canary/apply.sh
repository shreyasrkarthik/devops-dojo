#!/usr/bin/env bash
# Canary releases with Argo Rollouts — generated from web/src/content/lessons/38-argo-rollouts-canary. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-argo-rollouts-canary}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ if ! kubectl -n \"\$NS\" get rollout orders-api >/dev/null 2>&1; then sed \"s#orders-api:1.1.0#orders-api:1.0.0#\" \"\$DIR\"/rollout.yaml | kubectl apply -n \"\$NS\" -f - && for i in \$(seq 1 60); do [ \"\$(kubectl -n \"\$NS\" get rollout orders-api -o jsonpath=\"{.status.phase}\")\" = Healthy ] && break; sleep 3; done; fi"
if ! kubectl -n "$NS" get rollout orders-api >/dev/null 2>&1; then sed "s#orders-api:1.1.0#orders-api:1.0.0#" "$DIR"/rollout.yaml | kubectl apply -n "$NS" -f - && for i in $(seq 1 60); do [ "$(kubectl -n "$NS" get rollout orders-api -o jsonpath="{.status.phase}")" = Healthy ] && break; sleep 3; done; fi
echo "+ kubectl apply -n \"\$NS\" -f \"\$DIR\""
kubectl apply -n "$NS" -f "$DIR"
