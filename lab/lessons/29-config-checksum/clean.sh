#!/usr/bin/env bash
# Rolling pods when config changes — generated from web/src/content/lessons/29-config-checksum. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-config-checksum}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
