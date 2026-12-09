#!/usr/bin/env bash
set -euo pipefail

# Packs ContentIntelligence.Cms.Optimizely and ContentIntelligence.Providers.Matomo
# (0.1.0-local) into the OptimizelyDemo repo's local-packages/ folder and restarts
# the demo site so it restores the fresh packages. Runs entirely in Docker.
#
#   scripts/pack-cms-optimizely-to-demo.sh [path/to/OptimizelyDemo]
#
# The version never changes, so the demo's NuGet cache entries for these
# packages are deleted first - otherwise a stale copy is silently reused.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DEMO_DIR="$(cd "${1:-$REPO_ROOT/../OptimizelyDemo}" && pwd)"
SDK_IMAGE="mcr.microsoft.com/dotnet/sdk:10.0"

if [[ ! -f "$DEMO_DIR/docker-compose.yml" || ! -d "$DEMO_DIR/local-packages" ]]; then
  echo "ERROR: $DEMO_DIR is not the OptimizelyDemo repo (no docker-compose.yml / local-packages/)." >&2
  exit 1
fi

for project in ContentIntelligence.Cms.Optimizely ContentIntelligence.Providers.Matomo; do
  docker run --rm \
    -v "$REPO_ROOT":/src -v "$DEMO_DIR/local-packages":/out -v ci-nuget:/root/.nuget/packages \
    -w /src "$SDK_IMAGE" \
    dotnet pack "src/$project/$project.csproj" -c Release -o /out
done

cd "$DEMO_DIR"
if [[ -n "$(docker compose ps -q web)" ]]; then
  docker compose exec -T web sh -c 'rm -rf /root/.nuget/packages/contentintelligence.*'
  docker compose restart web
  echo "Packed to $DEMO_DIR/local-packages and restarted the demo site (http://localhost:5080)."
else
  echo "Packed to $DEMO_DIR/local-packages. Start the demo with: docker compose up -d"
fi
