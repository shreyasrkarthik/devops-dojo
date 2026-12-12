#!/usr/bin/env bash
# Namespaces, quotas & default limits — generated from web/src/content/lessons/24-namespaces-quotas. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-24}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
kubectl delete namespace dev --ignore-not-found --timeout=180s
