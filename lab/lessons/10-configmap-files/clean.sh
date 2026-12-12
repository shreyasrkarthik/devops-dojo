#!/usr/bin/env bash
# Config files for the Java ledger — generated from web/src/content/lessons/10-configmap-files. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-configmap-files}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
