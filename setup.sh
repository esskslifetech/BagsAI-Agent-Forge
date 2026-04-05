#!/usr/bin/env bash
set -euo pipefail

echo "Installing JS deps..."
npm install

echo "Building Anchor program..."
anchor build

echo "Done."
