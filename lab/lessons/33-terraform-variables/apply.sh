#!/usr/bin/env bash
# Variables, validation & per-environment tfvars — generated from web/src/content/lessons/33-terraform-variables. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-terraform-variables}"
echo "+ terraform -chdir=\"\$DIR\" init -backend=false -input=false >/dev/null"
terraform -chdir="$DIR" init -backend=false -input=false >/dev/null
