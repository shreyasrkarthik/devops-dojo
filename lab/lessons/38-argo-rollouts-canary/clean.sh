#!/usr/bin/env bash
# Canary releases with Argo Rollouts — generated from web/src/content/lessons/38-argo-rollouts-canary. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-argo-rollouts-canary}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
