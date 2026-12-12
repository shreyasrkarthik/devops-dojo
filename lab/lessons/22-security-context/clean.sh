#!/usr/bin/env bash
# Locking down the pod — generated from web/src/content/lessons/22-security-context. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-security-context}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
