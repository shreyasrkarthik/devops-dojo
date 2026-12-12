#!/usr/bin/env bash
# Debug: CreateContainerConfigError — generated from web/src/content/lessons/12-debug-config. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-debug-config}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
