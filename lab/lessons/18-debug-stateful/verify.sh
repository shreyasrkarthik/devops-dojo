#!/usr/bin/env bash
# Debug: ledger-0 stuck in Pending — generated from web/src/content/lessons/18-debug-stateful. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-debug-stateful}"
kubectl -n "$NS" rollout status statefulset/ledger --timeout=400s
