#!/usr/bin/env bash
# GitOps with Argo CD — generated from web/src/content/lessons/37-gitops-argocd. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-gitops-argocd}"
kubectl -n argocd get applications
kubectl -n argocd wait --for=jsonpath="{.status.sync.status}"=Synced application/orders-dev --timeout=300s || echo "If your repo is private, add it in Argo CD (argocd repo add) first."
