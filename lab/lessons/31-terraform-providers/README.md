# Terraform basics & a KIND cluster as code

> Providers, version pinning, resources and the plan/apply loop.

Helm packages **your app**. **Terraform** manages **everything around it**: clusters, networks, IAM, DNS, databases, and the cluster add-ons every app depends on. You declare resources in HCL. Terraform builds a dependency graph, compares it to its **state**, and makes a plan.

```hcl
terraform {
  required_version = ">= 1.6"
  required_providers {
    kind = { source = "tehcyx/kind",        version = "~> 0.4" }
    helm = { source = "hashicorp/helm",     version = "~> 2.17" }
  }
}

resource "kind_cluster" "dojo" {        # resource "<TYPE>" "<LOCAL NAME>"
  name           = "dojo-tf"
  wait_for_ready = true
  kind_config {
    kind        = "Cluster"
    api_version = "kind.x-k8s.io/v1alpha4"
    node { role = "control-plane" }
    node { role = "worker" }
  }
}
```

#### Why pin providers
`~> 2.17` means ≥ 2.17.0 and < 3.0.0. Providers ship breaking changes in majors (helm 3.x changed `set {}` blocks to a list attribute). An unpinned provider means a pipeline that worked yesterday can fail today without any code change. `terraform init` writes `.terraform.lock.hcl`, so **commit it**.

#### The loop
`terraform init` (download providers) → `terraform plan` (diff desired vs state) → `terraform apply` → state updated. Every line of a plan starts with `+` create, `~` update, `-` destroy, or `-/+` **replace** (destroy then create). Learn to spot `-/+` on anything stateful before you approve it.

#### A design rule to remember
Creating a cluster and installing things *into* it in the **same** Terraform state is fragile: provider configuration that depends on a resource created in the same apply breaks on first create and on destroy. Real setups split it into **stacks**: `cluster` → `platform add-ons` → `apps`. This lesson creates the cluster; the next one installs add-ons into an existing cluster.

## Task

1. `versions.tf`: `required_version = ">= 1.6"` and pin providers `tehcyx/kind` `~> 0.4`, `hashicorp/helm` `~> 2.17`, `hashicorp/kubernetes` `~> 2.35`.
2. `cluster.tf`: a `kind_cluster` named `dojo-tf` with `wait_for_ready = true`, one control-plane node (with an `extra_port_mappings` block for container port 80, mapped to host port 8080 so it does not clash with the lab cluster) and **two** worker nodes.
3. Add an `output "kubeconfig_path"` exposing `kind_cluster.dojo.kubeconfig_path`.

Check your work offline: `make check L=31-terraform-providers`, then `make apply L=31-terraform-providers && make verify L=31-terraform-providers`.
