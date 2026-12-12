#!/usr/bin/env bash
# Secrets without fooling yourself — generated from web/src/content/lessons/11-secrets. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-11}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ kubectl apply -n \"\$NS\" -f \"\$DIR\""
kubectl apply -n "$NS" -f "$DIR"
