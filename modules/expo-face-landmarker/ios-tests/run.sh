#!/bin/sh
# Compiles ios/UprightFrame.swift with its tests and runs them on this Mac.
set -e
here="$(cd "$(dirname "$0")" && pwd)"
out="${TMPDIR:-/tmp}/upright-frame-tests"
swiftc -o "$out" "$here/../ios/UprightFrame.swift" "$here/main.swift"
"$out"
