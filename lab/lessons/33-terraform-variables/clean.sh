#!/usr/bin/env bash
# Variables, validation & per-environment tfvars — generated from web/src/content/lessons/33-terraform-variables. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-terraform-variables}"
rm -rf "$DIR/.terraform" "$DIR/.terraform.lock.hcl"
