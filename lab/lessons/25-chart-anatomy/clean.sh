#!/usr/bin/env bash
# Anatomy of a Helm chart — generated from web/src/content/lessons/25-chart-anatomy. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-chart-anatomy}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
