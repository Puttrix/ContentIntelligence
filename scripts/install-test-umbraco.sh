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
#
# UMBRACO_DB=sqlserver runs the site on SQL Server instead of SQLite (US-1354): SQLite doesn't enforce
# column lengths, SQL Server does, so this proves the report settings (one JSON value per site in
# Umbraco's key-value store) save in full.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$(cd "$(dirname "${1:?usage: $0 env-file [umbraco-version]}")" && pwd)/$(basename "$1")"
UMBRACO_VERSION="${2:-17.8.0}"
# Umbraco 19 runs on .NET 11; 17 and 18 on .NET 10.
case "${UMBRACO_VERSION%%.*}" in
  17|18) DOTNET_VERSION=10.0 ;;
  19) DOTNET_VERSION=11.0 ;;
  *) echo "ERROR: no .NET version known for Umbraco $UMBRACO_VERSION" >&2; exit 1 ;;
esac
# A distinct version, so the test proves the package version reaches the backoffice (GitHub issue #1).
PACKAGE_VERSION="0.0.1-installtest.$(date +%s)"
export PACKAGE_VERSION
IMAGE="ci-install-test:$UMBRACO_VERSION"
NETWORK="ci-install-test"
SITE="ci-install-test-site"
SQL="ci-install-test-sql"
UMBRACO_DB="${UMBRACO_DB:-sqlite}"
WORK="$(mktemp -d)"
cleanup() {
  local rc=$?
  docker rm -f "$SITE" >/dev/null 2>&1 || true
  docker rm -f "$SQL" >/dev/null 2>&1 || true
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
  # The site image is about 5 GB and rebuilt on every run; keeping it fills Docker's disk.
  docker rmi "$IMAGE" >/dev/null 2>&1 || true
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
  dotnet pack src/ContentIntelligence.Cms.Umbraco/ContentIntelligence.Cms.Umbraco.csproj -c Release -o /out --nologo -v q -p:Version="$PACKAGE_VERSION"

echo "== build an empty Umbraco $UMBRACO_VERSION site with the package"
docker build -q --build-arg DOTNET_VERSION="$DOTNET_VERSION" --build-arg UMBRACO_VERSION="$UMBRACO_VERSION" --build-arg PACKAGE_VERSION="$PACKAGE_VERSION" -t "$IMAGE" "$WORK" >/dev/null
docker network create "$NETWORK" >/dev/null

# The database: SQLite inside the site (as the template makes it), or SQL Server (UMBRACO_DB=sqlserver).
DB_ARGS=()
if [[ "$UMBRACO_DB" == sqlserver ]]; then
  echo "== SQL Server"
  SA_PASSWORD="It-$(openssl rand -hex 12)-1a"
  docker run -d --name "$SQL" --network "$NETWORK" --platform linux/amd64 -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD="$SA_PASSWORD" \
    mcr.microsoft.com/mssql/server:2022-latest >/dev/null
  for i in $(seq 1 60); do
    docker exec -e SQLCMDPASSWORD="$SA_PASSWORD" "$SQL" /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -b \
      -Q "IF DB_ID('InstallTest') IS NULL CREATE DATABASE InstallTest" >/dev/null 2>&1 && break
    [[ $i -lt 60 ]] || { echo "ERROR: SQL Server did not start" >&2; docker logs "$SQL" 2>&1 | tail -5 >&2; exit 1; }
    sleep 3
  done
  DB_ARGS=(-e "ConnectionStrings__umbracoDbDSN=Server=$SQL;Database=InstallTest;User Id=sa;Password=$SA_PASSWORD;TrustServerCertificate=True"
    -e "ConnectionStrings__umbracoDbDSN_ProviderName=Microsoft.Data.SqlClient")
elif [[ "$UMBRACO_DB" != sqlite ]]; then
  echo "ERROR: UMBRACO_DB must be sqlite or sqlserver" >&2; exit 1
fi

check() { # $1 = unconfigured|configured
  for _ in $(seq 1 90); do
    docker run --rm --network "$NETWORK" curlimages/curl:8.11.1 -kfs -o /dev/null "https://$SITE:8090/umbraco" && break
    sleep 2
  done
  docker run --rm --ipc=host --network "$NETWORK" -e TARGET="$SITE:8090" -e EXPECT="$1" -e PACKAGE_VERSION -e EXPECT_TOKEN_WARNING \
    -e MATOMO_URL -e MATOMO_SITE_ID -e MATOMO_TOKEN \
    ${SCREENSHOT_DIR:+-e SCREENSHOT=/shots/install-$1.png -v "$SCREENSHOT_DIR":/shots} \
    -v "$SCRIPT_DIR/install-test-umbraco/check.mjs":/check/check.mjs:ro \
    mcr.microsoft.com/playwright:v1.64.1-noble \
    sh -c 'cd /tmp && npm init -y >/dev/null && { npm i -s playwright@1.64.1 >/dev/null 2>/tmp/npm.err || { echo "ERROR: npm could not install Playwright:" >&2; tail -5 /tmp/npm.err >&2; exit 1; }; } && cp /check/check.mjs . && node check.mjs'
}

echo "== without Matomo settings"
docker run -d --name "$SITE" --network "$NETWORK" ${DB_ARGS[@]+"${DB_ARGS[@]}"} "$IMAGE" >/dev/null
check unconfigured
site_log() { # $1 = text the site's log must contain (US-1230's startup check)
  docker logs "$SITE" 2>&1 | grep -F "$1" | head -1 | grep -q . \
    && echo "ok   - the site's log says: $(docker logs "$SITE" 2>&1 | grep -F "$1" | head -1 | sed 's/.*Content Intelligence/Content Intelligence/' | cut -c1-120)" \
    || { echo "ERROR: the site's log has no line with: $1" >&2; exit 1; }
}
site_log "Content Intelligence: Matomo is not configured"
docker rm -f "$SITE" >/dev/null

echo "== with the three settings"
docker run -d --name "$SITE" --network "$NETWORK" ${DB_ARGS[@]+"${DB_ARGS[@]}"} \
  -e ContentIntelligence__Matomo__BaseUrl="$MATOMO_URL" \
  -e ContentIntelligence__Matomo__SiteId="$MATOMO_SITE_ID" \
  -e ContentIntelligence__Matomo__ApiToken="$MATOMO_TOKEN" \
  "$IMAGE" >/dev/null
check configured
site_log "Content Intelligence: Matomo OK, site $MATOMO_SITE_ID"
if docker logs "$SITE" 2>&1 | grep -q "Content Intelligence: The Matomo token"; then
  echo "ERROR: the site warned about a view-only token" >&2; exit 1
fi
if [[ "$UMBRACO_DB" == sqlserver ]]; then
  # US-1354: the key-value store's value column holds the settings JSON, longer than 255 characters.
  column="$(docker exec -e SQLCMDPASSWORD="$SA_PASSWORD" "$SQL" /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -d InstallTest -h -1 -W -b \
    -Q "SET NOCOUNT ON; SELECT DATA_TYPE + '(' + CAST(CHARACTER_MAXIMUM_LENGTH AS varchar) + ')' FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'umbracoKeyValue' AND COLUMN_NAME = 'value'")"
  [[ "$column" == "nvarchar(-1)" ]] || { echo "ERROR: umbracoKeyValue.value is $column, expected nvarchar(max)" >&2; exit 1; }
  echo "ok   - on SQL Server, umbracoKeyValue.value is nvarchar(max), and the long settings above saved"
fi

# US-1231: optional MATOMO_ADMIN_TOKEN in the env file, a token with admin or write access, to see the warning.
MATOMO_ADMIN_TOKEN="$(setting MATOMO_ADMIN_TOKEN 2>/dev/null || true)"
if [[ -n "$MATOMO_ADMIN_TOKEN" ]]; then
  echo "== with a token that can do more than view"
  docker rm -f "$SITE" >/dev/null
  docker run -d --name "$SITE" --network "$NETWORK" ${DB_ARGS[@]+"${DB_ARGS[@]}"} \
    -e ContentIntelligence__Matomo__BaseUrl="$MATOMO_URL" \
    -e ContentIntelligence__Matomo__SiteId="$MATOMO_SITE_ID" \
    -e ContentIntelligence__Matomo__ApiToken="$MATOMO_ADMIN_TOKEN" \
    "$IMAGE" >/dev/null
  EXPECT_TOKEN_WARNING=1 check configured
  site_log "Content Intelligence: The Matomo token for"
else
  echo "(no MATOMO_ADMIN_TOKEN in the env file: the warning for a token with more than view access is not checked)"
fi
echo "install test passed (Umbraco $UMBRACO_VERSION, $UMBRACO_DB)"
