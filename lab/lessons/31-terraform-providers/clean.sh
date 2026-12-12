#!/usr/bin/env bash
# Terraform basics & a KIND cluster as code — generated from web/src/content/lessons/31-terraform-providers. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-terraform-providers}"
rm -rf "$DIR/.terraform" "$DIR/.terraform.lock.hcl"
