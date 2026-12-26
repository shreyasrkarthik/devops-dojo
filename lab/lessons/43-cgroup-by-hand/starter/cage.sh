#!/usr/bin/env bash
# cage.sh <command>: run a command with at most 100 MiB of memory and a fifth of one CPU.
# No Docker, no Kubernetes. Only files under /sys/fs/cgroup.
set -eu

