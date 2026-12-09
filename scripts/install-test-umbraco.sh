#!/usr/bin/env bash
set -euo pipefail

# Install test for ContentIntelligence.Umbraco (US-1222), entirely in Docker:
#   1. packs the package from this repo;
#   2. builds an empty Umbraco site from Umbraco's template and adds only that package (no package
#      code; a few sample pages are seeded as test scaffolding, so the Insights tab can be opened);
#   3. starts it without Matomo settings: the dashboard must say "Matomo is not configured";
#   4. starts it with the three settings: the dashboard must show Matomo's live figures, and the
#      home page's Insights tab must load its figures without errors.
#
#   scripts/install-test-umbraco.sh path/to/env-file [umbraco-version]
#
# The env file needs MATOMO_URL, MATOMO_SITE_ID and MATOMO_TOKEN (e.g. the Demo's .env). The
# token is passed to the containers only, never printed. Umbraco version: default 17.8.0, the
# lowest the package supports. Screenshots go to $SCREENSHOT_DIR when set.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$(cd "$(dirname "${1:?usage: $0 env-file [umbraco-version]}")" && pwd)/$(basename "$1")"
UMBRACO_VERSION="${2:-17.8.0}"
IMAGE="ci-install-test:$UMBRACO_VERSION"
NETWORK="ci-install-test"
SITE="ci-install-test-site"
WORK="$(mktemp -d)"
cleanup() {
  local rc=$?
  docker rm -f "$SITE" >/dev/null 2>&1 || true
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
  rm -rf "$WORK"
  exit $rc
}
trap cleanup EXIT

# Only the three settings, passed on under the names the package reads.
setting() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
export MATOMO_URL MATOMO_SITE_ID MATOMO_TOKEN
MATOMO_URL="$(setting MATOMO_URL)"; MATOMO_SITE_ID="$(setting MATOMO_SITE_ID)"; MATOMO_TOKEN="$(setting MATOMO_TOKEN)"
for name in MATOMO_URL MATOMO_SITE_ID MATOMO_TOKEN; do
  [[ -n "${!name}" ]] || { echo "ERROR: $name is missing in $ENV_FILE" >&2; exit 1; }
done

echo "== pack"
mkdir -p "$WORK/pkgs"
cp "$SCRIPT_DIR/install-test-umbraco/Dockerfile" "$WORK/"
# Test scaffolding only, not package setup: a few sample pages, so the Insights tab has documents.
cp -R "$SCRIPT_DIR/listing-screenshots/site-extra" "$WORK/site-extra"
docker run --rm -v "$REPO_ROOT":/src -v "$WORK/pkgs":/out -v ci-nuget:/root/.nuget/packages -w /src \
  mcr.microsoft.com/dotnet/sdk:10.0 \
  dotnet pack src/ContentIntelligence.Cms.Umbraco/ContentIntelligence.Cms.Umbraco.csproj -c Release -o /out --nologo -v q

echo "== build an empty Umbraco $UMBRACO_VERSION site with the package"
docker build -q --build-arg UMBRACO_VERSION="$UMBRACO_VERSION" -t "$IMAGE" "$WORK" >/dev/null
docker network create "$NETWORK" >/dev/null

check() { # $1 = unconfigured|configured
  for _ in $(seq 1 90); do
    docker run --rm --network "$NETWORK" curlimages/curl:8.11.1 -kfs -o /dev/null "https://$SITE:8090/umbraco" && break
    sleep 2
  done
  docker run --rm --ipc=host --network "$NETWORK" -e TARGET="$SITE:8090" -e EXPECT="$1" \
    -e MATOMO_URL -e MATOMO_SITE_ID -e MATOMO_TOKEN \
    ${SCREENSHOT_DIR:+-e SCREENSHOT=/shots/install-$1.png -v "$SCREENSHOT_DIR":/shots} \
    -v "$SCRIPT_DIR/install-test-umbraco/check.mjs":/check/check.mjs:ro \
    mcr.microsoft.com/playwright:v1.64.1-noble \
    sh -c 'cd /tmp && npm init -y >/dev/null && { npm i -s playwright@1.64.1 >/dev/null 2>/tmp/npm.err || { echo "ERROR: npm could not install Playwright:" >&2; tail -5 /tmp/npm.err >&2; exit 1; }; } && cp /check/check.mjs . && node check.mjs'
}

echo "== without Matomo settings"
docker run -d --name "$SITE" --network "$NETWORK" "$IMAGE" >/dev/null
check unconfigured
docker rm -f "$SITE" >/dev/null

echo "== with the three settings"
docker run -d --name "$SITE" --network "$NETWORK" \
  -e ContentIntelligence__Matomo__BaseUrl="$MATOMO_URL" \
  -e ContentIntelligence__Matomo__SiteId="$MATOMO_SITE_ID" \
  -e ContentIntelligence__Matomo__ApiToken="$MATOMO_TOKEN" \
  "$IMAGE" >/dev/null
check configured
echo "install test passed (Umbraco $UMBRACO_VERSION)"
