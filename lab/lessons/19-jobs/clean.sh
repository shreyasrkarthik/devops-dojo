#!/usr/bin/env bash
# Jobs that finish (and fail) properly — generated from web/src/content/lessons/19-jobs. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-jobs}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
