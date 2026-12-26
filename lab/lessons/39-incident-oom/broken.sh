#!/usr/bin/env bash
# Incident: ledger restarts every few minutes — generated from web/src/content/lessons/39-incident-oom. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="dojo-incident-oom-broken"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
kubectl apply -n "$NS" -f "$DIR"
ok=; for i in $(seq 1 60); do r=$(kubectl -n "$NS" get pods -l app=ledger -o jsonpath="{range .items[*]}{.status.containerStatuses[0].state.terminated.reason} {.status.containerStatuses[0].lastState.terminated.reason} {end}"); case "$r" in *OOMKilled*) ok=1; break ;; esac; sleep 3; done; kubectl -n "$NS" get pods; [ -n "$ok" ] || { echo "nothing was OOMKilled"; exit 1; }; echo "OOMKilled, as promised"
