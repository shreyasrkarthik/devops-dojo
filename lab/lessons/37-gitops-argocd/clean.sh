#!/usr/bin/env bash
# GitOps with Argo CD — generated from web/src/content/lessons/37-gitops-argocd. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-gitops-argocd}"
kubectl -n argocd delete applications orders-dev orders-test orders-prod --ignore-not-found
kubectl delete ns orders-dev orders-test orders-prod --ignore-not-found --timeout=180s
