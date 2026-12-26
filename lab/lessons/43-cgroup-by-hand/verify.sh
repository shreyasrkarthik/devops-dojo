#!/usr/bin/env bash
# A container limit, by hand — generated from web/src/content/lessons/43-cgroup-by-hand. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-cgroup-by-hand}"
NODE="${CLUSTER:-dojo}-worker"; C=/sys/fs/cgroup/cage
docker exec "$NODE" bash -c "rmdir $C 2>/dev/null || true"
code=0; docker exec "$NODE" bash /root/cage.sh bash -c 'head -c 300M /dev/zero | tail > /dev/null' || code=$?
[ "$code" = 137 ] || { echo "expected exit code 137 from the memory hog, got $code"; exit 1; }
docker exec "$NODE" grep -E "^oom_kill [1-9]" "$C/memory.events"
docker exec "$NODE" bash /root/cage.sh timeout 5 bash -c 'while :; do :; done' || true
docker exec "$NODE" grep -E "^nr_throttled [1-9]" "$C/cpu.stat"
echo "the hog was killed and the busy loop was only slowed down"
kubectl -n "$NS" delete pod caged --ignore-not-found >/dev/null
kubectl -n "$NS" run caged --image=devops-dojo/orders-api:1.0.0 --overrides="{\"spec\":{\"nodeName\":\"$NODE\",\"containers\":[{\"name\":\"caged\",\"image\":\"devops-dojo/orders-api:1.0.0\",\"resources\":{\"limits\":{\"memory\":\"100Mi\",\"cpu\":\"200m\"}}}]}}"
kubectl -n "$NS" wait --for=condition=Ready pod/caged --timeout=90s
docker exec "$NODE" bash -c 'for f in $(grep -lx 104857600 $(find /sys/fs/cgroup -name memory.max)); do echo "$f $(cat $(dirname $f)/cpu.max)"; done' | grep kubepods | grep "20000 100000"
echo "Kubernetes wrote the same two numbers you did"
