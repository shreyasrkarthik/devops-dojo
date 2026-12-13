#!/bin/sh
# Renders every DevOps Gambit image into web/assets as WebP. Takes ~30-40 minutes on 2 CPU cores.
set -e
cd "$(dirname "$0")"
OUT=../../web/assets
mkdir -p "$OUT" /tmp/gambit-render
r() { python3 gambit.py "$1" "/tmp/gambit-render/$1.png" "$2" > /tmp/gambit-render/$1.log 2>&1 && echo "done $1"; }
for k in pawn knight bishop rook queen king; do r piece-$k-ivory 64; done
r piece-king-orange 64
r hero 128
r trophy 96
r endgame 128
r clock 128
python3 convert.py
