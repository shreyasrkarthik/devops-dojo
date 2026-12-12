#!/usr/bin/env bash
# Modules & for_each over environments — generated from web/src/content/lessons/34-terraform-modules. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-terraform-modules}"
echo "+ terraform -chdir=\"\$DIR\" init -backend=false -input=false >/dev/null"
terraform -chdir="$DIR" init -backend=false -input=false >/dev/null
