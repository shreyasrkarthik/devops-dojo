#!/usr/bin/env bash
# Secrets without fooling yourself — generated from web/src/content/lessons/11-secrets. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-secrets}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
kubectl -n "$NS" get secret orders-db -o jsonpath={.data.DB_PASSWORD} | base64 -d >/dev/null && echo "secret is base64 at rest (not encrypted!)"
