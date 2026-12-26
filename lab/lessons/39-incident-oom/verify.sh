#!/usr/bin/env bash
# Incident: ledger restarts every few minutes — generated from web/src/content/lessons/39-incident-oom. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-incident-oom}"
kubectl -n "$NS" rollout status statefulset/ledger --timeout=400s
for p in 0 1 2; do for i in $(seq 1 40); do kubectl -n "$NS" logs ledger-$p | grep "cache is warm" && break; sleep 3; done; done
r=$(kubectl -n "$NS" get pods -l app=ledger -o jsonpath="{range .items[*]}{.status.containerStatuses[0].restartCount} {end}")
[ "$r" = "0 0 0 " ] || { echo "restarts after warming the cache: $r"; exit 1; }
echo "all three caches are warm and nothing restarted"
