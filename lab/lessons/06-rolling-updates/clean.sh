#!/usr/bin/env bash
# Zero-downtime rolling updates — generated from web/src/content/lessons/06-rolling-updates. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-rolling-updates}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
