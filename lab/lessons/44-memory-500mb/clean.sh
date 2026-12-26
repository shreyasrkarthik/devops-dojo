#!/usr/bin/env bash
# Keep it under 500 MB — generated from web/src/content/lessons/44-memory-500mb. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-memory-500mb}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
kubectl delete namespace dojo-memory-500mb-broken --ignore-not-found --timeout=180s
