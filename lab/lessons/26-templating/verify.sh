#!/usr/bin/env bash
# Templates, helpers & labels — generated from web/src/content/lessons/26-templating. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-templating}"
kubectl -n "$NS" get deploy,svc -l app.kubernetes.io/instance=orders-api
kubectl -n "$NS" get endpoints orders-api
