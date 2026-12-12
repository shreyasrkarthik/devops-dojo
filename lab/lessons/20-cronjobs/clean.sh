#!/usr/bin/env bash
# CronJobs and the overlap problem — generated from web/src/content/lessons/20-cronjobs. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-cronjobs}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
