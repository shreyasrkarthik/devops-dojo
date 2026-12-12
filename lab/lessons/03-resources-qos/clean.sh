#!/usr/bin/env bash
# Requests, limits & QoS classes — generated from web/src/content/lessons/03-resources-qos. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-resources-qos}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
