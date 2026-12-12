#!/usr/bin/env bash
# Cluster add-ons with helm_release — generated from web/src/content/lessons/32-terraform-addons. Do not edit.
set -euo pipefail
DIR="${DIR:-$(dirname "$0")/work}"
export NS="${NS:-dojo-terraform-addons}"
rm -rf "$DIR/.terraform" "$DIR/.terraform.lock.hcl"
