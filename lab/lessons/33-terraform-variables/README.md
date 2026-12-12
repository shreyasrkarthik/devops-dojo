# Variables, validation & per-environment tfvars

> One configuration, three environments, and guardrails against typos.

Inputs make a configuration reusable. Type them, describe them, and **validate** them, so a typo fails at plan time instead of creating a namespace called `prdo`:

```hcl
variable "env" {
  type        = string
  description = "Deployment environment"
  validation {
    condition     = contains(["dev", "test", "prod"], var.env)
    error_message = "env must be one of dev, test, prod."
  }
}

variable "quota" {
  type = object({ cpu = string, memory = string })
}

locals {
  namespace = "orders-${var.env}"     # derived values live in locals
}
```

Each environment gets a `.tfvars` file. The pipeline picks one:
```bash
terraform plan -var-file=prod.tfvars -out=prod.plan
terraform apply prod.plan            # apply EXACTLY what was reviewed
```

#### One state per environment
Using the same backend key for dev and prod means a dev apply can destroy prod. Separate them with:
- **separate backend keys/dirs** per env (`envs/dev`, `envs/prod`), which is explicit, the most common choice, and the safest; or
- **workspaces** (`terraform workspace select prod`). That's one config with many states. It's convenient, but it's easy to apply in the wrong workspace, and every env must share the same providers and credentials.

Precedence (later wins): defaults → `terraform.tfvars` → `*.auto.tfvars` → `-var-file` → `-var` → `TF_VAR_name` env vars are actually *lowest* after defaults. Knowing this settles a lot of "why did it pick that value" debates.

## Task

1. `variables.tf`: `env` (string, **validated** to dev/test/prod), `image_tag` (string, default `"1.0.0"`), `quota` (object with `cpu` and `memory` strings).
2. `main.tf`: add a `locals` block with `namespace = "orders-${var.env}"` and use `local.namespace` instead of the hard-coded name.
3. tfvars: `dev.tfvars` → env dev, quota 2 CPU / 2Gi; `test.tfvars` → env test, 4 / 4Gi; `prod.tfvars` → env prod, 8 / 16Gi.

The Terraform tab plans once per tfvars file.

Check your work offline: `make check L=33-terraform-variables`, then `make apply L=33-terraform-variables && make verify L=33-terraform-variables`.
