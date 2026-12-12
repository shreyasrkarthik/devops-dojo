#!/usr/bin/env bash
# Install the same platform add-ons as the Terraform lesson (same chart versions, same values).
set -euo pipefail
CTX="${KUBE_CONTEXT:-kind-dojo}"
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx >/dev/null 2>&1 || true
helm repo add metrics-server https://kubernetes-sigs.github.io/metrics-server/ >/dev/null 2>&1 || true
helm repo update >/dev/null
helm upgrade --install ingress-nginx ingress-nginx/ingress-nginx --kube-context "$CTX" \
  --version 4.12.0 --namespace ingress-nginx --create-namespace --wait --timeout 10m \
  --set controller.hostPort.enabled=true \
  --set controller.service.type=NodePort \
  --set-string 'controller.nodeSelector.ingress-ready=true' \
  --set 'controller.tolerations[0].key=node-role.kubernetes.io/control-plane' \
  --set 'controller.tolerations[0].operator=Exists' \
  --set 'controller.tolerations[0].effect=NoSchedule' \
  --set controller.publishService.enabled=false \
  --set-string 'controller.extraArgs.publish-status-address=localhost'
# KIND kubelets use self-signed certs → --kubelet-insecure-tls (never on a real cluster)
helm upgrade --install metrics-server metrics-server/metrics-server --kube-context "$CTX" \
  --version 3.12.2 --namespace kube-system --wait --timeout 5m \
  --set 'args[0]=--kubelet-insecure-tls'
echo "add-ons ready: ingress-nginx 4.12.0, metrics-server 3.12.2"
