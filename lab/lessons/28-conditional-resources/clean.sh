#!/usr/bin/env bash
# Optional resources & toggles — generated from web/src/content/lessons/28-conditional-resources. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-conditional-resources}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
