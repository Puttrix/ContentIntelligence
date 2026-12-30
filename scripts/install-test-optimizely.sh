#!/usr/bin/env bash
set -euo pipefail

# Install test for ContentIntelligence.Optimizely (US-1238), entirely in Docker:
#   1. packs the package from this repo;
#   2. builds an empty Optimizely CMS site from Optimizely's template (epi-cms-empty) and adds only
#      that package: no package code in the site, and no MapControllers() (the template has none);
#      test scaffolding creates the schema and seeds an editor;
#   3. starts it, with SQL Server, without Matomo settings: the dashboard must say "Matomo is not
#      configured";
#   4. starts it with the three settings: the dashboard and the page API must match Matomo, and the
#      Insights gadget page must load.
#   5. with the Mark add-on (ContentIntelligence.Optimizely.Mark, US-1374) and the two lines from its readme:
#      /opal/discovery lists the five tools, calls without a valid Opti ID token are refused by Optimizely's
#      own check, and the tools' figures match the dashboard API (the tool code run in the site, since only
#      Mark sends a valid token).
#
#   scripts/install-test-optimizely.sh path/to/env-file [cms-version]
#
# The env file needs MATOMO_URL, MATOMO_SITE_ID and MATOMO_TOKEN (e.g. the Demo's .env). The token
# is passed to the containers only, never printed. CMS version: default 13.5.0, the lowest the
# package supports. SQL Server has no arm64 image, so on Apple Silicon it runs under emulation.
# Screenshots go to $SCREENSHOT_DIR when set.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$(cd "$(dirname "${1:?usage: $0 env-file [cms-version]}")" && pwd)/$(basename "$1")"
CMS_VERSION="${2:-13.5.0}"
PACKAGE_VERSION="0.0.1-installtest.$(date +%s)"
IMAGE="ci-install-test-optimizely:$CMS_VERSION"
NETWORK="ci-install-test-optimizely"
SITE="ci-install-test-optimizely-site"
SQL="ci-install-test-optimizely-sql"
WORK="$(mktemp -d)"
cleanup() {
  local rc=$?
  docker rm -f "$SITE" "$SQL" >/dev/null 2>&1 || true
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
  docker rmi "$IMAGE" >/dev/null 2>&1 || true
  rm -rf "$WORK"
  exit $rc
}
trap cleanup EXIT

setting() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
export MATOMO_URL MATOMO_SITE_ID MATOMO_TOKEN
MATOMO_URL="$(setting MATOMO_URL)"; MATOMO_SITE_ID="$(setting MATOMO_SITE_ID)"; MATOMO_TOKEN="$(setting MATOMO_TOKEN)"
for name in MATOMO_URL MATOMO_SITE_ID MATOMO_TOKEN; do
  [[ -n "${!name}" ]] || { echo "ERROR: $name is missing in $ENV_FILE" >&2; exit 1; }
done
# Throwaway credentials for this run only, never printed.
export SA_PASSWORD="It-$(openssl rand -hex 12)-1a" INSTALL_TEST_USER="installtest" INSTALL_TEST_PASSWORD="It-$(openssl rand -hex 12)-1a!"
DB="Server=$SQL;Database=InstallTest;User Id=sa;Password=$SA_PASSWORD;TrustServerCertificate=True"

echo "== pack"
mkdir -p "$WORK/pkgs"
cp "$SCRIPT_DIR/install-test-optimizely/Dockerfile" "$WORK/"
cp -R "$SCRIPT_DIR/install-test-optimizely/site-extra" "$WORK/site-extra"
docker run --rm -v "$REPO_ROOT":/src -v "$WORK/pkgs":/out -v ci-nuget:/root/.nuget/packages -w /src \
  mcr.microsoft.com/dotnet/sdk:10.0 \
  sh -c "dotnet pack src/ContentIntelligence.Cms.Optimizely/ContentIntelligence.Cms.Optimizely.csproj -c Release -o /out --nologo -v q -p:Version=$PACKAGE_VERSION \
    && dotnet pack src/ContentIntelligence.Cms.Optimizely.Mark/ContentIntelligence.Cms.Optimizely.Mark.csproj -c Release -o /out --nologo -v q -p:Version=$PACKAGE_VERSION"

echo "== build an empty Optimizely CMS $CMS_VERSION site with the package"
docker build -q --build-arg CMS_VERSION="$CMS_VERSION" --build-arg PACKAGE_VERSION="$PACKAGE_VERSION" -t "$IMAGE" "$WORK" >/dev/null
docker network create "$NETWORK" >/dev/null

echo "== SQL Server"
docker run -d --name "$SQL" --network "$NETWORK" --platform linux/amd64 -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD="$SA_PASSWORD" \
  mcr.microsoft.com/mssql/server:2022-latest >/dev/null
for i in $(seq 1 60); do
  docker exec -e SQLCMDPASSWORD="$SA_PASSWORD" "$SQL" /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -b \
    -Q "IF DB_ID('InstallTest') IS NULL CREATE DATABASE InstallTest" >/dev/null 2>&1 && break
  [[ $i -lt 60 ]] || { echo "ERROR: SQL Server did not start" >&2; docker logs "$SQL" 2>&1 | tail -5 >&2; exit 1; }
  sleep 3
done

start_site() { # extra docker run arguments
  docker rm -f "$SITE" >/dev/null 2>&1 || true
  docker run -d --name "$SITE" --network "$NETWORK" -e ConnectionStrings__EPiServerDB="$DB" \
    -e INSTALL_TEST_USER -e INSTALL_TEST_PASSWORD "$@" "$IMAGE" >/dev/null
  for i in $(seq 1 120); do
    docker run --rm --network "$NETWORK" curlimages/curl:8.11.1 -fs -o /dev/null "http://$SITE:8090/Util/Login" && return
    [[ $i -lt 120 ]] || { echo "ERROR: the site did not start" >&2; docker logs "$SITE" 2>&1 | tail -20 >&2; exit 1; }
    sleep 3
  done
}
check() { # $1 = unconfigured|configured
  docker run --rm --ipc=host --network "$NETWORK" -e TARGET="$SITE:8090" -e EXPECT="$1" \
    -e INSTALL_TEST_USER -e INSTALL_TEST_PASSWORD -e MATOMO_URL -e MATOMO_SITE_ID -e MATOMO_TOKEN \
    ${SCREENSHOT_DIR:+-e SCREENSHOT=/shots/install-optimizely-$1.png -v "$SCREENSHOT_DIR":/shots} \
    -v "$SCRIPT_DIR/install-test-optimizely/check.mjs":/check/check.mjs:ro \
    mcr.microsoft.com/playwright:v1.64.1-noble \
    sh -c 'cd /tmp && npm init -y >/dev/null && { npm i -s playwright@1.64.1 >/dev/null 2>/tmp/npm.err || { echo "ERROR: npm could not install Playwright:" >&2; tail -5 /tmp/npm.err >&2; exit 1; }; } && cp /check/check.mjs . && node check.mjs'
}
site_log() { # $1 = text the site's log must contain
  docker logs "$SITE" 2>&1 | grep -F "$1" | head -1 | grep -q . \
    && echo "ok   - the site's log says: $(docker logs "$SITE" 2>&1 | grep -F "$1" | head -1 | sed 's/.*Content Intelligence/Content Intelligence/' | cut -c1-120)" \
    || { echo "ERROR: the site's log has no line with: $1" >&2; exit 1; }
}

echo "== without Matomo settings"
start_site
check unconfigured
site_log "Content Intelligence: Matomo is not configured"

echo "== with the three settings"
start_site -e ContentIntelligence__Matomo__BaseUrl="$MATOMO_URL" -e ContentIntelligence__Matomo__SiteId="$MATOMO_SITE_ID" \
  -e ContentIntelligence__Matomo__ApiToken="$MATOMO_TOKEN"
check configured
site_log "Content Intelligence: Matomo OK, site $MATOMO_SITE_ID"
echo "install test passed (Optimizely CMS $CMS_VERSION)"
