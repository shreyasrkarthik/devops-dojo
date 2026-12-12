#!/usr/bin/env bash
# Incident: ImagePullBackOff after a 'harmless' change — generated from web/src/content/lessons/40-incident-imagepull. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-incident-imagepull}"
kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s
kubectl -n "$NS" wait --for=condition=complete job/ledger-report --timeout=240s
