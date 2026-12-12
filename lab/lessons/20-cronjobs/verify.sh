#!/usr/bin/env bash
# CronJobs and the overlap problem — generated from web/src/content/lessons/20-cronjobs. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-cronjobs}"
kubectl -n "$NS" get cronjob ledger-nightly-report
kubectl -n "$NS" create job --from=cronjob/ledger-nightly-report manual-run
kubectl -n "$NS" wait --for=condition=complete job/manual-run --timeout=240s
