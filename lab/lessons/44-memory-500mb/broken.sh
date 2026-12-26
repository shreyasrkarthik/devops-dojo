#!/usr/bin/env bash
# Keep it under 500 MB — generated from web/src/content/lessons/44-memory-500mb. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="dojo-memory-500mb-broken"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
kubectl apply -n "$NS" -f "$DIR"
kubectl -n "$NS" rollout status deployment/ledger-export --timeout=180s
kubectl -n "$NS" delete pod exports events --ignore-not-found >/dev/null
kubectl -n "$NS" run exports --image=devops-dojo/orders-api:1.0.0 --restart=Never -- load -url "http://ledger-export/export?rows=300000" -rps 2 -c 4 -duration 60s
kubectl -n "$NS" run events --image=devops-dojo/orders-api:1.0.0 --restart=Never -- load -url http://ledger-export/events -method POST -body-bytes 2048 -rps 1000 -duration 60s
ok=; for i in $(seq 1 60); do r=$(kubectl -n "$NS" get pods -l app=ledger-export -o jsonpath="{range .items[*]}{.status.containerStatuses[0].state.terminated.reason} {.status.containerStatuses[0].lastState.terminated.reason} {end}"); case "$r" in *OOMKilled*) ok=1; break ;; esac; sleep 3; done; kubectl -n "$NS" get pods; [ -n "$ok" ] || { echo "nothing was OOMKilled"; exit 1; }; echo "OOMKilled, as promised"
