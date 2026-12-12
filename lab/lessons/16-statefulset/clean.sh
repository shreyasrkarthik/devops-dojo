#!/usr/bin/env bash
# StatefulSet for the Java ledger — generated from web/src/content/lessons/16-statefulset. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-statefulset}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
