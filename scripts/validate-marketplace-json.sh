#!/usr/bin/env bash
# Validates umbraco-marketplace.json against the Umbraco Marketplace schema (US-1203). Runs in Docker.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
docker run --rm -v "$root":/repo:ro -v ci-npm:/root/.npm -w /tmp node:22 sh -c \
  'npm install --silent --no-save ajv@8 >/dev/null 2>&1 && cp /repo/scripts/marketplace/validate.mjs . && node validate.mjs /repo/umbraco-marketplace.json'
