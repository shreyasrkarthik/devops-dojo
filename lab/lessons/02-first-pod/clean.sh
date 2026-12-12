#!/usr/bin/env bash
# Your first Pod — generated from web/src/content/lessons/02-first-pod. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-first-pod}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
