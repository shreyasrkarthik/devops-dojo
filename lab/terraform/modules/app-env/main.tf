locals {
  namespace = "orders-${var.env}"
}

resource "kubernetes_namespace_v1" "this" {
  metadata {
    name = local.namespace
    labels = {
      environment = var.env
    }
  }
}

resource "kubernetes_resource_quota_v1" "this" {
  metadata {
    name      = "compute"
    namespace = kubernetes_namespace_v1.this.metadata[0].name
  }
  spec {
    hard = {
      "requests.cpu"    = var.quota.cpu
      "requests.memory" = var.quota.memory
    }
  }
}

resource "helm_release" "app" {
  name      = "orders-api"
  chart     = var.chart_path
  namespace = kubernetes_namespace_v1.this.metadata[0].name
  values    = [file("${var.chart_path}/values-${var.env}.yaml")]
  atomic    = true
  wait      = true
  timeout   = 600

  set {
    name  = "image.tag"
    value = var.image_tag
  }

  depends_on = [kubernetes_resource_quota_v1.this]
}
