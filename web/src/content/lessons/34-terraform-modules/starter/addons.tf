resource "helm_release" "ingress_nginx" {
  name             = "ingress-nginx"
  repository       = "https://kubernetes.github.io/ingress-nginx"
  chart            = "ingress-nginx"
  version          = "4.12.0"
  namespace        = "ingress-nginx"
  create_namespace = true
  wait             = true
  atomic           = true
  timeout          = 600

  values = [yamlencode({
    controller = {
      hostPort = { enabled = true }
      service  = { type = "NodePort" }
      nodeSelector = {
        "ingress-ready" = "true"
      }
      tolerations = [{
        key      = "node-role.kubernetes.io/control-plane"
        operator = "Exists"
        effect   = "NoSchedule"
      }]
      publishService = { enabled = false }
      extraArgs      = { "publish-status-address" = "localhost" }
    }
  })]
}

resource "helm_release" "metrics_server" {
  name       = "metrics-server"
  repository = "https://kubernetes-sigs.github.io/metrics-server/"
  chart      = "metrics-server"
  version    = "3.12.2"
  namespace  = "kube-system"
  wait       = true
  atomic     = true

  values = [yamlencode({
    # KIND kubelets use self-signed certs. NEVER use this flag on a real cluster.
    args = ["--kubelet-insecure-tls"]
  })]
}
