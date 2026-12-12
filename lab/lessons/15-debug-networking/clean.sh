#!/usr/bin/env bash
# Debug: 503 from the ingress — generated from web/src/content/lessons/15-debug-networking. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-debug-networking}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
