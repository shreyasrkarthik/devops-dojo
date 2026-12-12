module "env" {
  source   = "./modules/app-env"
  for_each = var.environments

  env        = each.key
  image_tag  = each.value.image_tag
  quota      = each.value.quota
  chart_path = "${path.root}/../charts/orders-api"

  # The chart creates an Ingress; ingress-nginx's admission webhook must be up first.
  depends_on = [helm_release.ingress_nginx, helm_release.metrics_server]
}

output "namespaces" {
  description = "Namespace per environment"
  value       = { for k, m in module.env : k => m.namespace }
}
