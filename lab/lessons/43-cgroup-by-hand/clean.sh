#!/usr/bin/env bash
# A container limit, by hand — generated from web/src/content/lessons/43-cgroup-by-hand. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-cgroup-by-hand}"
docker exec "${CLUSTER:-dojo}-worker" bash -c "rmdir /sys/fs/cgroup/cage 2>/dev/null || true"
kubectl delete namespace "$NS" --ignore-not-found --timeout=180s
