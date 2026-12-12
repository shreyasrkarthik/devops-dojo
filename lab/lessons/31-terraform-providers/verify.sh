#!/usr/bin/env bash
# Terraform basics & a KIND cluster as code — generated from web/src/content/lessons/31-terraform-providers. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-terraform-providers}"
terraform -chdir="$DIR" validate
echo "optional: terraform -chdir=\"$DIR\" apply creates a second cluster named dojo-tf (destroy it after!)"
