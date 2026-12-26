#!/usr/bin/env bash
# Incident: ledger restarts every few minutes — generated from web/src/content/lessons/39-incident-oom. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-incident-oom}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
kubectl delete namespace dojo-incident-oom-broken --ignore-not-found --timeout=180s
