resource "helm_release" "ingress_nginx" {
  name       = "ingress-nginx"
  repository = "https://kubernetes.github.io/ingress-nginx"
  chart      = "ingress-nginx"
  # TODO: pin version, namespace, wait/atomic, KIND-specific values
}

# TODO: metrics-server
