#!/usr/bin/env bash
# Incident: new release stuck in Pending — generated from web/src/content/lessons/41-incident-pending. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-incident-pending}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
