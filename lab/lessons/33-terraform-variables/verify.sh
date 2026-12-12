#!/usr/bin/env bash
# Variables, validation & per-environment tfvars — generated from web/src/content/lessons/33-terraform-variables. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-terraform-variables}"
terraform -chdir="$DIR" validate
for e in dev test prod; do terraform -chdir="$DIR" console -var-file="$e.tfvars" <<< "local.namespace"; done
