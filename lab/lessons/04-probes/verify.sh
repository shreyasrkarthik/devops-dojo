#!/usr/bin/env bash
# Startup, readiness & liveness probes — generated from web/src/content/lessons/04-probes. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-probes}"
kubectl -n "$NS" wait --for=condition=Ready pod/orders-api --timeout=120s
test "$(kubectl -n "$NS" get pod orders-api -o jsonpath={.status.containerStatuses[0].restartCount})" = 0 && echo "no restarts"
