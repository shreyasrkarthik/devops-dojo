#!/usr/bin/env bash
# Deployments, ReplicaSets & selectors — generated from web/src/content/lessons/05-deployment-basics. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-deployment-basics}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ kubectl apply -n \"\$NS\" -f \"\$DIR\""
kubectl apply -n "$NS" -f "$DIR"
