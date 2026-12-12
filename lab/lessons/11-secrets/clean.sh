#!/usr/bin/env bash
# Secrets without fooling yourself — generated from web/src/content/lessons/11-secrets. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-secrets}"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
