#!/usr/bin/env bash
# Keep it under 500 MB — generated from web/src/content/lessons/44-memory-500mb. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-memory-500mb}"
kubectl -n "$NS" rollout status deployment/ledger-export --timeout=180s
echo "starting the end-of-month rush (60 seconds)..."
kubectl -n "$NS" delete pod exports events --ignore-not-found >/dev/null
kubectl -n "$NS" run exports --image=devops-dojo/orders-api:1.0.0 --restart=Never -- load -url "http://ledger-export/export?rows=300000" -rps 2 -c 4 -duration 60s
kubectl -n "$NS" run events --image=devops-dojo/orders-api:1.0.0 --restart=Never -- load -url http://ledger-export/events -method POST -body-bytes 2048 -rps 1000 -duration 60s
for p in exports events; do for i in $(seq 1 60); do s=$(kubectl -n "$NS" get pod $p -o jsonpath="{.status.phase}"); case "$s" in Succeeded|Failed) break ;; esac; sleep 3; done; echo "$p:"; kubectl -n "$NS" logs $p --tail=1; done
r=$(kubectl -n "$NS" get pods -l app=ledger-export -o jsonpath="{.items[0].status.containerStatuses[0].restartCount}")
[ "$r" = 0 ] || { echo "the pod restarted $r time(s) during the rush"; exit 1; }
kubectl -n "$NS" logs exports --tail=1 | grep " failed=0 " >/dev/null || { echo "some exports were cut off"; exit 1; }
peak=$(kubectl -n "$NS" exec deploy/ledger-export -- cat /sys/fs/cgroup/memory.peak)
echo "peak memory: $((peak / 1000000)) MB of 500 MB"
[ "$peak" -lt 500000000 ]
kubectl -n "$NS" delete pod exports events --wait=false >/dev/null
