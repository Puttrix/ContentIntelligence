#!/usr/bin/env bash
set -euo pipefail

# Screenshots for the Optimizely package readme (US-1240), entirely in Docker:
#   1. packs ContentIntelligence.Optimizely from this repo;
#   2. builds the install test's empty Optimizely site (Optimizely's own template) with the package,
#      plus test scaffolding: a seeded editor and a few fictional sample pages
#      (listing-screenshots-optimizely/SampleContent.cs);
#   3. logs in and saves the dashboard and the Insights gadget, the package's API answered with the
#      Umbraco listing's fictional sample figures (listing-screenshots/sample-data.mjs).
#      No real analytics are used.
#
#   scripts/listing-screenshots-optimizely.sh [output-dir]   (default: docs/package/optimizely/screenshots)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
OUT="${1:-$REPO_ROOT/docs/package/optimizely/screenshots}"
mkdir -p "$OUT"; OUT="$(cd "$OUT" && pwd)"
IMAGE="ci-listing-screenshots-optimizely"
NETWORK="ci-listing-screenshots-optimizely"
SITE="ci-listing-screenshots-optimizely-site"
SQL="ci-listing-screenshots-optimizely-sql"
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
export SA_PASSWORD="Ls-$(openssl rand -hex 12)-1a" INSTALL_TEST_USER="editor" INSTALL_TEST_PASSWORD="Ls-$(openssl rand -hex 12)-1a!"

echo "== pack"
mkdir -p "$WORK/pkgs" "$WORK/site-extra"
cp "$SCRIPT_DIR/install-test-optimizely/Dockerfile" "$WORK/"
cp "$SCRIPT_DIR/install-test-optimizely/site-extra/"* "$SCRIPT_DIR/listing-screenshots-optimizely/SampleContent.cs" "$WORK/site-extra/"
docker run --rm -v "$REPO_ROOT":/src -v "$WORK/pkgs":/out -v ci-nuget:/root/.nuget/packages -w /src \
  mcr.microsoft.com/dotnet/sdk:10.0 \
  dotnet pack src/ContentIntelligence.Cms.Optimizely/ContentIntelligence.Cms.Optimizely.csproj -c Release -o /out --nologo -v q -p:Version=0.1.0-local

echo "== build the empty Optimizely site with the package and sample pages"
docker build -q -t "$IMAGE" "$WORK" >/dev/null
docker network create "$NETWORK" >/dev/null
docker run -d --name "$SQL" --network "$NETWORK" --platform linux/amd64 -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD="$SA_PASSWORD" \
  mcr.microsoft.com/mssql/server:2022-latest >/dev/null
for i in $(seq 1 60); do
  docker exec -e SQLCMDPASSWORD="$SA_PASSWORD" "$SQL" /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -b \
    -Q "IF DB_ID('InstallTest') IS NULL CREATE DATABASE InstallTest" >/dev/null 2>&1 && break
  [[ $i -lt 60 ]] || { echo "ERROR: SQL Server did not start" >&2; exit 1; }
  sleep 3
done
# Placeholder settings so the package counts as configured; the browser never reaches a Matomo.
docker run -d --name "$SITE" --network "$NETWORK" \
  -e ConnectionStrings__EPiServerDB="Server=$SQL;Database=InstallTest;User Id=sa;Password=$SA_PASSWORD;TrustServerCertificate=True" \
  -e INSTALL_TEST_USER -e INSTALL_TEST_PASSWORD \
  -e ContentIntelligence__Matomo__BaseUrl="https://matomo.example.com" \
  -e ContentIntelligence__Matomo__SiteId=1 \
  -e ContentIntelligence__Matomo__ApiToken=sample \
  "$IMAGE" >/dev/null
PAGE_ID=""
for i in $(seq 1 120); do
  PAGE_ID="$(docker logs "$SITE" 2>&1 | sed -n 's/.*Sample content ready: rain-jackets=\([0-9]*\).*/\1/p' | head -1)"
  [[ -n "$PAGE_ID" ]] && break
  if docker logs "$SITE" 2>&1 | grep -q "Sample content could not be created"; then docker logs "$SITE" 2>&1 | grep -A15 "could not be created" >&2; exit 1; fi
  [[ $i -lt 120 ]] || { echo "ERROR: no sample content" >&2; docker logs "$SITE" 2>&1 | tail -20 >&2; exit 1; }
  sleep 3
done
echo "sample page: $PAGE_ID"

echo "== screenshots"
docker run --rm --ipc=host --network "$NETWORK" -e TARGET="$SITE:8090" -e OUT=/out -e PAGE_ID="$PAGE_ID" \
  -e INSTALL_TEST_USER -e INSTALL_TEST_PASSWORD -v "$OUT":/out \
  -v "$SCRIPT_DIR/listing-screenshots/sample-data.mjs":/shots/sample-data.mjs:ro \
  -v "$SCRIPT_DIR/listing-screenshots/report-samples.mjs":/shots/report-samples.mjs:ro \
  -v "$SCRIPT_DIR/listing-screenshots/catalog.json":/shots/catalog.json:ro \
  -v "$SCRIPT_DIR/listing-screenshots/settings.json":/shots/settings.json:ro \
  -v "$SCRIPT_DIR/listing-screenshots-optimizely/shoot.mjs":/shots/shoot.mjs:ro \
  mcr.microsoft.com/playwright:v1.64.1-noble \
  sh -c 'cd /tmp && npm init -y >/dev/null && npm i -s playwright@1.64.1 >/dev/null 2>&1 && cp /shots/*.mjs /shots/*.json . && node shoot.mjs'
echo "screenshots saved to $OUT"
