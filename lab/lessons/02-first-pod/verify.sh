#!/usr/bin/env bash
# Your first Pod — generated from web/src/content/lessons/02-first-pod. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-first-pod}"
kubectl -n "$NS" wait --for=condition=Ready pod/orders-api --timeout=120s
kubectl -n "$NS" get pod orders-api -o wide
