#!/usr/bin/env bash
# Boss fight: full outage on orders.localtest.me — generated from web/src/content/lessons/42-incident-outage. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-incident-outage}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
