#!/usr/bin/env bash
# StatefulSet for the Java ledger — generated from web/src/content/lessons/16-statefulset. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-statefulset}"
kubectl -n "$NS" rollout status statefulset/ledger --timeout=400s
kubectl -n "$NS" get pvc
kubectl -n "$NS" run dns-$RANDOM --rm -i --restart=Never --image=curlimages/curl:8.11.1 -- -sf http://ledger-1.ledger:8081/health/ready
