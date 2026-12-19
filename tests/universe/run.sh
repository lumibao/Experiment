#!/usr/bin/env bash
# Bundles the Our Little Universe logic and runs its unit tests with Node's test runner.
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT="$(mktemp -d)"
npx esbuild src/universe/movement.ts --bundle --format=esm --platform=neutral --outfile="$OUT/movement.mjs" --log-level=warning
npx esbuild src/universe/progress.ts --bundle --format=esm --platform=neutral --outfile="$OUT/progress.mjs" --log-level=warning
npx esbuild src/universe/data.ts --bundle --format=esm --platform=neutral --outfile="$OUT/data.mjs" --log-level=warning
cp tests/universe/universe.test.mts "$OUT/"
cd "$OUT" && node --test universe.test.mts
