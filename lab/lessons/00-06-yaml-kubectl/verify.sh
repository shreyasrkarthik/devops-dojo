#!/usr/bin/env bash
# YAML, objects and kubectl — generated from web/src/content/lessons/00-06-yaml-kubectl. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-yaml-kubectl}"
kubectl get ns payments-dev payments-prod --show-labels
test "$(kubectl get ns payments-prod -o jsonpath={.metadata.labels.tier})" = 1
