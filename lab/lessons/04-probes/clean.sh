#!/usr/bin/env bash
# Startup, readiness & liveness probes — generated from web/src/content/lessons/04-probes. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-probes}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
