#!/usr/bin/env bash
# Jobs that finish (and fail) properly — generated from web/src/content/lessons/19-jobs. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-jobs}"
kubectl -n "$NS" wait --for=condition=complete job/ledger-report --timeout=240s
kubectl -n "$NS" logs job/ledger-report | tail -n 3
