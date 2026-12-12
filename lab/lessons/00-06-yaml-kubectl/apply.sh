#!/usr/bin/env bash
# YAML, objects and kubectl — generated from web/src/content/lessons/00-06-yaml-kubectl. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-yaml-kubectl}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ kubectl apply -f \"\$DIR\""
kubectl apply -f "$DIR"
