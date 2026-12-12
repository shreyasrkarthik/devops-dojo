#!/usr/bin/env bash
# Build the course images and side-load them into the KIND nodes (no registry involved).
set -euo pipefail
cd "$(dirname "$0")/.."
CLUSTER="${CLUSTER:-dojo}"
docker build -t devops-dojo/orders-api:1.0.0 --build-arg VERSION=1.0.0 apps/orders-api
docker build -t devops-dojo/orders-api:1.1.0 --build-arg VERSION=1.1.0 apps/orders-api
docker build -t devops-dojo/ledger:1.0.0 apps/ledger
kind load docker-image --name "$CLUSTER" devops-dojo/orders-api:1.0.0 devops-dojo/orders-api:1.1.0 devops-dojo/ledger:1.0.0
echo "images loaded into kind cluster '$CLUSTER'"
