#!/usr/bin/env bash
# ConfigMaps as environment variables — generated from web/src/content/lessons/09-configmap-env. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-configmap-env}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
