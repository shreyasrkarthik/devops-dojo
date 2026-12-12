locals {
  namespace = "orders-${var.env}"
}

resource "kubernetes_namespace_v1" "env" {
  metadata {
    name = local.namespace
    labels = {
      environment = var.env
    }
  }
}

resource "kubernetes_resource_quota_v1" "env" {
  metadata {
    name      = "compute"
    namespace = kubernetes_namespace_v1.env.metadata[0].name
  }
  spec {
    hard = {
      "requests.cpu"    = var.quota.cpu
      "requests.memory" = var.quota.memory
    }
  }
}

resource "helm_release" "orders_api" {
  name      = "orders-api"
  chart     = "${path.module}/../charts/orders-api"
  namespace = kubernetes_namespace_v1.env.metadata[0].name
  values    = [file("${path.module}/../charts/orders-api/values-${var.env}.yaml")]
  atomic    = true

  set {
    name  = "image.tag"
    value = var.image_tag
  }
}
