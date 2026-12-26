#!/usr/bin/env bash
# cage.sh <command>: run a command with at most 100 MiB of memory and a fifth of one CPU.
# No Docker, no Kubernetes. Only files under /sys/fs/cgroup.
set -eu

CAGE=/sys/fs/cgroup/cage
mkdir -p "$CAGE"                             # a new folder IS a new cgroup

echo 100M > "$CAGE/memory.max"               # hard memory limit
if [ -f "$CAGE/memory.swap.max" ]; then
  echo 0 > "$CAGE/memory.swap.max"           # no escape into swap
fi
echo "20000 100000" > "$CAGE/cpu.max"        # 20 ms of CPU in every 100 ms

echo $$ > "$CAGE/cgroup.procs"               # step inside: children inherit the cage
exec "$@"                                    # become the command
