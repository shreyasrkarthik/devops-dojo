#!/usr/bin/env bash
# YAML, objects and kubectl — generated from web/src/content/lessons/00-06-yaml-kubectl. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-yaml-kubectl}"
kubectl delete ns payments-dev payments-prod --ignore-not-found --timeout=180s
