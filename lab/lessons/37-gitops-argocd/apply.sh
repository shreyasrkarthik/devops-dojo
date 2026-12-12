#!/usr/bin/env bash
# GitOps with Argo CD — generated from web/src/content/lessons/37-gitops-argocd. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-gitops-argocd}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ kubectl apply -f \"\$DIR\""
kubectl apply -f "$DIR"
