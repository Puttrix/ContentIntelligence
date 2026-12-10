#!/usr/bin/env bash
set -euo pipefail

# Packs ContentIntelligence.Umbraco (project Cms.Umbraco, with Matomo bundled; ADR-010, US-1222)
# (0.1.0-local) into the Demo repo's local-packages/ folder and rebuilds the
# Demo's umbraco container so it picks them up. Runs entirely in Docker.
#
#   scripts/pack-cms-umbraco-to-demo.sh [path/to/Demo]
#
# The Demo restores inside `docker build` from a NuGet cache shared between builds
# (a BuildKit cache mount), but drops ContentIntelligence.* from it first, so the
# unchanged version number (0.1.0-local) never serves a stale copy.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DEMO_DIR="$(cd "${1:-$REPO_ROOT/../Demo}" && pwd)"
SDK_IMAGE="mcr.microsoft.com/dotnet/sdk:10.0"

if [[ ! -f "$DEMO_DIR/docker-compose.yml" || ! -d "$DEMO_DIR/local-packages" ]]; then
  echo "ERROR: $DEMO_DIR is not the Demo repo (no docker-compose.yml / local-packages/)." >&2
  exit 1
fi

for project in ContentIntelligence.Cms.Umbraco; do
  docker run --rm \
    -v "$REPO_ROOT":/src -v "$DEMO_DIR/local-packages":/out -v ci-nuget:/root/.nuget/packages \
    -w /src "$SDK_IMAGE" \
    dotnet pack "src/$project/$project.csproj" -c Release -o /out -p:Version=0.1.0-local
done

cd "$DEMO_DIR"
if [[ -n "$(docker compose ps -q umbraco)" ]]; then
  docker compose up -d --build umbraco
  echo "Packed to $DEMO_DIR/local-packages and rebuilt the Demo site (http://localhost:8080/umbraco)."
else
  echo "Packed to $DEMO_DIR/local-packages. Start the Demo with: docker compose up -d --build"
fi
