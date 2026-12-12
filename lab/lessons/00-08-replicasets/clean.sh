#!/usr/bin/env bash
# ReplicaSets: keep N copies alive — generated from web/src/content/lessons/00-08-replicasets. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-replicasets}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
