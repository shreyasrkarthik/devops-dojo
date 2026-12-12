#!/usr/bin/env bash
# Locking down the pod — generated from web/src/content/lessons/22-security-context. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-security-context}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ kubectl label ns \"\$NS\" pod-security.kubernetes.io/enforce=restricted --overwrite"
kubectl label ns "$NS" pod-security.kubernetes.io/enforce=restricted --overwrite
echo "+ kubectl apply -n \"\$NS\" -f \"\$DIR\""
kubectl apply -n "$NS" -f "$DIR"
