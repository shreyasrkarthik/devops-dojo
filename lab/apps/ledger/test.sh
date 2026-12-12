#!/bin/sh
# Compile and run the dependency-free tests (JDK 21+). POSIX sh: works on Alpine (no bash).
set -eu
cd "$(dirname "$0")"
out=$(mktemp -d)
javac -d "$out" $(find src -name '*.java')
java -cp "$out" dev.dojo.ledger.LedgerTest
