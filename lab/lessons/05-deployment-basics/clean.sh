#!/usr/bin/env bash
# Deployments, ReplicaSets & selectors — generated from web/src/content/lessons/05-deployment-basics. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-deployment-basics}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
