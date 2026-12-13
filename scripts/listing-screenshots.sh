#!/usr/bin/env bash
set -euo pipefail

# Screenshots for the Umbraco Marketplace listing (US-1204), entirely in Docker:
#   1. packs the package from this repo;
#   2. builds the install test's clean Umbraco site (Umbraco's own template) with the package and a
#      few fictional sample pages (listing-screenshots/site-extra);
#   3. logs in and saves the dashboard and Insights screens, the package's API answered with
#      fictional sample figures (listing-screenshots/sample-data.mjs). No real analytics are used.
#
#   scripts/listing-screenshots.sh [output-dir]    (default: docs/package/screenshots)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
OUT="${1:-$REPO_ROOT/docs/package/screenshots}"
mkdir -p "$OUT"; OUT="$(cd "$OUT" && pwd)"
IMAGE="ci-listing-screenshots"
NETWORK="ci-listing-screenshots"
SITE="ci-listing-screenshots-site"
WORK="$(mktemp -d)"
cleanup() {
  local rc=$?
  docker rm -f "$SITE" >/dev/null 2>&1 || true
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
  docker rmi "$IMAGE" >/dev/null 2>&1 || true
  rm -rf "$WORK"
  exit $rc
}
trap cleanup EXIT

# A version of its own, so the site installs the package packed here: with the Dockerfile's default
# (0.1.0-local) NuGet would pick the nearest published version from nuget.org instead.
PACKAGE_VERSION="0.0.1-screenshots.$(date +%s)"

echo "== pack"
mkdir -p "$WORK/pkgs"
cp "$SCRIPT_DIR/install-test-umbraco/Dockerfile" "$WORK/"
cp -R "$SCRIPT_DIR/listing-screenshots/site-extra" "$WORK/site-extra"
docker run --rm -v "$REPO_ROOT":/src -v "$WORK/pkgs":/out -v ci-nuget:/root/.nuget/packages -w /src \
  mcr.microsoft.com/dotnet/sdk:10.0 \
  dotnet pack src/ContentIntelligence.Cms.Umbraco/ContentIntelligence.Cms.Umbraco.csproj -c Release -o /out --nologo -v q -p:Version="$PACKAGE_VERSION"

echo "== build a clean Umbraco site with the package and sample pages"
docker build -q --build-arg PACKAGE_VERSION="$PACKAGE_VERSION" -t "$IMAGE" "$WORK" >/dev/null
docker network create "$NETWORK" >/dev/null
# Placeholder settings so the package counts as configured; the browser never reaches a Matomo.
docker run -d --name "$SITE" --network "$NETWORK" \
  -e ContentIntelligence__Matomo__BaseUrl="https://matomo.example.com" \
  -e ContentIntelligence__Matomo__SiteId=1 \
  -e ContentIntelligence__Matomo__ApiToken=sample \
  "$IMAGE" >/dev/null
for _ in $(seq 1 90); do
  docker run --rm --network "$NETWORK" curlimages/curl:8.11.1 -kfs -o /dev/null "https://$SITE:8090/umbraco" && break
  sleep 2
done

echo "== screenshots"
docker run --rm --ipc=host --network "$NETWORK" -e TARGET="$SITE:8090" -e OUT=/out -v "$OUT":/out \
  -v "$SCRIPT_DIR/listing-screenshots":/shots:ro \
  mcr.microsoft.com/playwright:v1.64.1-noble \
  sh -c 'cd /tmp && npm init -y >/dev/null && npm i -s playwright@1.64.1 >/dev/null 2>&1 && cp /shots/*.mjs . && node shoot.mjs'
echo "screenshots saved to $OUT"
