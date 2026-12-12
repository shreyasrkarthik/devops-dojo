#!/usr/bin/env bash
# One chart, three environments — generated from web/src/content/lessons/27-values-per-env. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-values-per-env}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
