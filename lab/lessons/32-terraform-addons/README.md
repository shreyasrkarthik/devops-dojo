# Cluster add-ons with helm_release

> ingress-nginx and metrics-server, pinned, configured for KIND, owned by Terraform.

Every cluster needs **platform add-ons** before apps can run: an ingress controller, metrics-server (for HPA), cert-manager, external-dns, a CSI driver, monitoring. Install them with Terraform's `helm_release`, and they become versioned, reviewable and reproducible per environment:

```hcl
resource "helm_release" "ingress_nginx" {
  name             = "ingress-nginx"
  repository       = "https://kubernetes.github.io/ingress-nginx"
  chart            = "ingress-nginx"
  version          = "4.12.0"          # PIN the chart version
  namespace        = "ingress-nginx"
  create_namespace = true
  wait             = true              # wait for pods to be Ready
  timeout          = 600
  atomic           = true              # roll back on failure

  values = [yamlencode({
    controller = { ... }               # HCL → YAML: type-checked, no indentation bugs
  })]
}
```

#### Add-on values differ per environment
- **KIND**: ingress-nginx must bind `hostPort` 80/443 on the node labeled `ingress-ready=true` (the control plane, which needs a toleration). The Service type is `NodePort`.
- **EKS/GKE**: Service type `LoadBalancer` with cloud annotations (NLB, internal vs external), several replicas, and a PDB.
- **metrics-server on KIND** needs `--kubelet-insecure-tls`, because kubelets use self-signed certs. **Never** set that flag on a real cluster.

That's the "terraform add-ons per environment" idea: the same resource, with environment-specific values selected by a variable (next lesson).

`yamlencode()` beats `set { name = "controller.nodeSelector.ingress-ready" ... }` for anything nested. `set` paths with dots and quotes get unreadable fast.

## Task

Complete `addons.tf` for the KIND cluster:
1. **ingress-nginx**: pin chart `4.12.0`, namespace `ingress-nginx` (create it), `wait = true`, `atomic = true`. Values: `controller.hostPort.enabled = true`, `controller.service.type = "NodePort"`, `controller.nodeSelector = { "ingress-ready" = "true" }`, plus a toleration for `node-role.kubernetes.io/control-plane` (operator `Exists`, effect `NoSchedule`).
2. **metrics-server**: repo `https://kubernetes-sigs.github.io/metrics-server/`, chart `metrics-server` pinned to `3.12.2`, namespace `kube-system`, with `args = ["--kubelet-insecure-tls"]`.

Check your work offline: `make check L=32-terraform-addons`, then `make apply L=32-terraform-addons && make verify L=32-terraform-addons`.
