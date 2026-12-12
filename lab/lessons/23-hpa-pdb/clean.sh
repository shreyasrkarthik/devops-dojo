#!/usr/bin/env bash
# Autoscaling & disruption budgets — generated from web/src/content/lessons/23-hpa-pdb. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-hpa-pdb}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
