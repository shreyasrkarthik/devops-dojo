#!/usr/bin/env bash
# A container limit, by hand — generated from web/src/content/lessons/43-cgroup-by-hand. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-cgroup-by-hand}"
kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "+ docker cp \"\$DIR\"/cage.sh \"\${CLUSTER:-dojo}-worker:/root/cage.sh\""
docker cp "$DIR"/cage.sh "${CLUSTER:-dojo}-worker:/root/cage.sh"
