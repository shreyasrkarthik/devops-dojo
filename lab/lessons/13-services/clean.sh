#!/usr/bin/env bash
# Services & endpoints — generated from web/src/content/lessons/13-services. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-services}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
