#!/usr/bin/env bash
# Incident: ledger restarts every few minutes — generated from web/src/content/lessons/39-incident-oom. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-incident-oom}"
kubectl -n "$NS" rollout status statefulset/ledger --timeout=400s
kubectl -n "$NS" logs ledger-0 | grep -m1 "Picked up JAVA_TOOL_OPTIONS"
