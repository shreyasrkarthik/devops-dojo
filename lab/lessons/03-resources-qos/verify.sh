#!/usr/bin/env bash
# Requests, limits & QoS classes — generated from web/src/content/lessons/03-resources-qos. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-resources-qos}"
kubectl -n "$NS" wait --for=condition=Ready pod/orders-api --timeout=120s
test "$(kubectl -n "$NS" get pod orders-api -o jsonpath={.status.qosClass})" = Guaranteed && echo "qosClass=Guaranteed"
