#!/usr/bin/env bash
# Incident: ImagePullBackOff after a 'harmless' change — generated from web/src/content/lessons/40-incident-imagepull. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-incident-imagepull}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
