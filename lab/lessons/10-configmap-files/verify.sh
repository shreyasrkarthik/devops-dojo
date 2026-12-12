#!/usr/bin/env bash
# Config files for the Java ledger — generated from web/src/content/lessons/10-configmap-files. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-configmap-files}"
kubectl -n "$NS" rollout status deployment/ledger --timeout=240s
kubectl -n "$NS" exec deploy/ledger -- cat /config/application.properties | grep -q "ledger.currency=USD" && echo "config file mounted"
