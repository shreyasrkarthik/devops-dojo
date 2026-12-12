#!/usr/bin/env bash
# Debug: the Deployment that won't apply — generated from web/src/content/lessons/07-debug-selector. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-debug-selector}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
