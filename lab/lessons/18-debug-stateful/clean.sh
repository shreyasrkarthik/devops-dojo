#!/usr/bin/env bash
# Debug: ledger-0 stuck in Pending — generated from web/src/content/lessons/18-debug-stateful. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-debug-stateful}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
