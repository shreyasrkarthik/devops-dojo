#!/usr/bin/env bash
# ReplicaSets: keep N copies alive — generated from web/src/content/lessons/00-08-replicasets. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-replicasets}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ kubectl apply -n \"\$NS\" -f \"\$DIR\""
kubectl apply -n "$NS" -f "$DIR"
