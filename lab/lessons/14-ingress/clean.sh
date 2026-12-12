#!/usr/bin/env bash
# Ingress with ingress-nginx — generated from web/src/content/lessons/14-ingress. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-ingress}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
