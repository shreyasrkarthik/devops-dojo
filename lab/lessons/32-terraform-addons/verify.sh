#!/usr/bin/env bash
# Cluster add-ons with helm_release — generated from web/src/content/lessons/32-terraform-addons. Do not edit.
set -euo pipefail
: "${DIR:?set DIR to the folder with your files}"
export NS="${NS:-dojo-32}"
terraform -chdir="$DIR" validate
echo "to install for real on a cluster WITHOUT add-ons: terraform -chdir=\"$DIR\" apply"
