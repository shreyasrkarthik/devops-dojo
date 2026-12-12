#!/usr/bin/env bash
# Templates, helpers & labels — generated from web/src/content/lessons/26-templating. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-templating}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
