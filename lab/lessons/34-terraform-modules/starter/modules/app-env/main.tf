resource "kubernetes_namespace_v1" "this" {
  metadata {
    name = "orders-dev"
  }
}

# TODO: resource quota, helm_release "app"
