#!/usr/bin/env bash
# Terraform basics & a KIND cluster as code — generated from web/src/content/lessons/31-terraform-providers. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-terraform-providers}"
echo "+ terraform -chdir=\"\$DIR\" init -backend=false -input=false >/dev/null"
terraform -chdir="$DIR" init -backend=false -input=false >/dev/null
