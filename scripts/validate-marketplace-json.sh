#!/usr/bin/env bash
# Validates the Marketplace listing files (umbraco-marketplace.json, and umbraco-marketplace-<package id>.json
# for the Umbraco AI add-on) against the Umbraco Marketplace schema (US-1203, US-1369). Runs in Docker.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
docker run --rm -v "$root":/repo:ro -v ci-npm:/root/.npm -w /tmp node:22 sh -c \
  'npm install --silent --no-save ajv@8 >/dev/null 2>&1 && cp /repo/scripts/marketplace/validate.mjs . && for f in /repo/umbraco-marketplace*.json; do node validate.mjs "$f" || exit 1; done'
