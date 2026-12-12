#!/usr/bin/env bash
# Boss fight: full outage on orders.localtest.me — generated from web/src/content/lessons/42-incident-outage. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-incident-outage}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=240s
for i in $(seq 1 30); do curl -sf -H "Host: orders.localtest.me" http://localhost/ && break; sleep 2; done
