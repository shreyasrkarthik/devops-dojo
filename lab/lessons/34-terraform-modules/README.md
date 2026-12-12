# Modules & for_each over environments

> Package an environment as a module, stamp it out per env, wire dependencies.

A **module** is a directory of `.tf` files with inputs (`variable`) and `output`s. Call it once per environment instead of copy-pasting resources:

```hcl
module "env" {
  source   = "./modules/app-env"
  for_each = var.environments          # map → one instance per key

  env       = each.key                 # "dev", "test", "prod"
  quota     = each.value.quota
  image_tag = each.value.image_tag
  chart_path = "${path.root}/../charts/orders-api"

  depends_on = [helm_release.ingress_nginx]
}
```
Addresses become `module.env["prod"].helm_release.app`. Use `for_each` over a **map** rather than `count`: removing `"test"` from a map removes only test, while removing index 1 from a `count` list **shifts and recreates** everything after it.

#### Why `depends_on` here
Our chart creates an Ingress. ingress-nginx installs a *validating admission webhook*, and if the controller isn't ready yet, creating an Ingress fails with `failed calling webhook "validate.nginx.ingress.kubernetes.io"`. Terraform can't see that hidden dependency, so you declare it.

#### Module hygiene
- Modules declare their own `required_providers` (no `provider` blocks inside reusable modules; the root passes them in).
- Expose what callers need as `output`s (`namespace`, `release_status`).
- Version shared modules (`source = "git::https://...//modules/app-env?ref=v1.4.0"`). Production consumes a **tag**, never `main`.

This lesson's solution, plus the add-ons, is the `lab/terraform` stack that CI applies to a real KIND cluster.

## Task

1. In `modules/app-env/`: declare variables `env`, `image_tag`, `quota` (object) and `chart_path`; create the namespace, quota and `helm_release "app"` (values file `values-${var.env}.yaml` from `chart_path`, `atomic = true`, `wait = true`, image tag via `set`); output `namespace`.
2. In the root `main.tf`: call the module with `for_each = var.environments`, pass `each.key`/`each.value`, and add `depends_on` on the ingress-nginx release.
3. `variables.tf`: `environments` is a `map(object({ image_tag = string, quota = object({ cpu = string, memory = string }) }))` with defaults for dev, test and prod.

Check your work offline: `make check L=34-terraform-modules`, then `make apply L=34-terraform-modules && make verify L=34-terraform-modules`.
