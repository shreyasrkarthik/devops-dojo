---
id: terraform-state
title: State, drift & team workflows
module: terraform
type: quiz
xp: 20
summary: The part of Terraform that causes the real outages.
---
**State** (`terraform.tfstate`) maps your resource addresses to real object IDs. Without it, Terraform doesn't know what it manages.

- **Remote backend + locking** (S3 + DynamoDB/S3 native lockfile, GCS, Terraform Cloud) is mandatory for teams. Two concurrent applies on local state corrupt it.
- **State contains secrets** in plain text (the helm release values, generated passwords, kubeconfigs). Encrypt the bucket, restrict who can read it, and never commit it.
- **Drift**: someone changed a resource by hand. `terraform plan` shows it as a diff to revert. `terraform plan -refresh-only` shows it without proposing changes.
- **Adopting existing resources**: `import { to = ..., id = ... }` blocks (Terraform ≥ 1.5) let you `plan` an import before doing it.
- **Renaming** a resource in code looks like destroy + create. Add a `moved { from = ..., to = ... }` block to keep the real object.
- `lifecycle { prevent_destroy = true }` on things you must never lose (prod databases, state buckets).
- `-target` is an emergency tool. Routinely applying with targets leaves the rest of the graph unreviewed.

#### The pipeline shape most teams use
PR → `fmt -check`, `validate`, `tflint`, `plan` (posted as a PR comment) → merge → `apply` of the **saved plan** from main, with prod requiring manual approval.

## Task
Answer every question correctly.
