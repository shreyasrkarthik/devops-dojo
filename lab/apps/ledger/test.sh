#!/usr/bin/env bash
# Compile and run the dependency-free tests (JDK 21+).
set -euo pipefail
cd "$(dirname "$0")"
out=$(mktemp -d)
javac -d "$out" $(find src -name '*.java')
java -cp "$out" dev.dojo.ledger.LedgerTest
