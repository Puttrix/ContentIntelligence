#!/usr/bin/env bash
set -euo pipefail

# Install test for ContentIntelligence.Umbraco.AI (US-1365, ADR-018), entirely in Docker:
#   1. packs ContentIntelligence.Umbraco and the add-on from this repo;
#   2. builds an empty Umbraco site from Umbraco's template with Umbraco.AI, Umbraco.AI.Agent, the Agent
#      Copilot and the add-on (no package code; a scripted chat model and a few sample pages are added as
#      test scaffolding, so no LLM is needed);
#   3. checks over Umbraco AI's management API that the five tools are listed under content-read, that
#      an agent with two of them enabled is offered those two only and gets Matomo's figures from one,
#      that the Copilot, asked on an open page, gets that page's figures without a URL (US-1366), and a
#      "no public URL yet" answer on an unpublished page, and that once the Administrators group loses the
#      Content Intelligence section the tool answers "No access". Each tool is also called with arguments
#      and its figures compared with the dashboard's API (US-1368), and the readme's Content Intelligence
#      assistant is set up from the readme's text and its starter prompts clicked in the Copilot (US-1367).
#
#   scripts/install-test-umbraco-ai.sh path/to/env-file [umbraco-version]
#
# The env file needs MATOMO_URL, MATOMO_SITE_ID and MATOMO_TOKEN (e.g. the Demo's .env). The token is
# passed to the container only, never printed. Umbraco version: default 17.8.0; 17.x, 18.x and 19.x
# each get their own Umbraco AI line. Screenshots of the Copilot go to $SCREENSHOT_DIR when set.
#
# Optional live check, skipped unless LIVE_MODEL_ENDPOINT is set (in the environment or the env file): the
# readme's agent on a real model, through Umbraco AI's OpenAI provider, gets one Copilot question, and
# only a tool call is checked. Any OpenAI-compatible endpoint works; for a local Ollama:
#   LIVE_MODEL_ENDPOINT=http://host.docker.internal:11434/v1 LIVE_MODEL=qwen3.5:4b-mlx
# LIVE_MODEL_KEY is the API key, if the endpoint needs one; it's passed to the containers only.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$(cd "$(dirname "${1:?usage: $0 env-file [umbraco-version]}")" && pwd)/$(basename "$1")"
UMBRACO_VERSION="${2:-17.8.0}"
# Umbraco 19 runs on .NET 11; 17 and 18 on .NET 10. Umbraco AI has one line per Umbraco major.
case "${UMBRACO_VERSION%%.*}" in
  17) DOTNET_VERSION=10.0; AI=17.11.0; AGENT=17.6.0; COPILOT=17.2.5; OPENAI=17.4.0 ;;
  18) DOTNET_VERSION=10.0; AI=18.11.0; AGENT=18.6.0; COPILOT=18.2.5; OPENAI=18.4.0 ;;
  19) DOTNET_VERSION=11.0; AI=19.2.0; AGENT=19.1.0; COPILOT=19.0.2; OPENAI=19.1.0 ;;
  *) echo "ERROR: no Umbraco AI line known for Umbraco $UMBRACO_VERSION" >&2; exit 1 ;;
esac
PACKAGE_VERSION="0.0.1-installtest.$(date +%s)"
IMAGE="ci-install-test-ai:$UMBRACO_VERSION"
NETWORK="ci-install-test-ai"
SITE="ci-install-test-ai-site"
WORK="$(mktemp -d)"
cleanup() {
  local rc=$?
  if [[ $rc -ne 0 ]] && docker ps -a --format '{{.Names}}' | grep -qx "$SITE"; then
    echo "-- the site's log (last 40 lines):" >&2; docker logs "$SITE" 2>&1 | tail -40 >&2
  fi
  docker rm -f "$SITE" >/dev/null 2>&1 || true
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
  # The site image is about 5 GB and rebuilt on every run; keeping it fills Docker's disk.
  docker rmi "$IMAGE" >/dev/null 2>&1 || true
  rm -rf "$WORK"
  exit $rc
}
trap cleanup EXIT

setting() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
MATOMO_URL="$(setting MATOMO_URL)"; MATOMO_SITE_ID="$(setting MATOMO_SITE_ID)"; MATOMO_TOKEN="$(setting MATOMO_TOKEN)"
for name in MATOMO_URL MATOMO_SITE_ID MATOMO_TOKEN; do
  [[ -n "${!name}" ]] || { echo "ERROR: $name is missing in $ENV_FILE" >&2; exit 1; }
done
LIVE_MODEL_ENDPOINT="${LIVE_MODEL_ENDPOINT:-$(setting LIVE_MODEL_ENDPOINT || true)}"
LIVE_MODEL="${LIVE_MODEL:-$(setting LIVE_MODEL || true)}"
export LIVE_MODEL_KEY="${LIVE_MODEL_KEY:-$(setting LIVE_MODEL_KEY || true)}"
EXTRA="Umbraco.AI:$AI Umbraco.AI.Agent:$AGENT Umbraco.AI.Agent.Copilot:$COPILOT"
if [[ -n "$LIVE_MODEL_ENDPOINT" ]]; then
  [[ -n "$LIVE_MODEL" ]] || { echo "ERROR: LIVE_MODEL_ENDPOINT is set but LIVE_MODEL isn't" >&2; exit 1; }
  EXTRA="$EXTRA Umbraco.AI.OpenAI:$OPENAI"
  echo "== live check on: model $LIVE_MODEL at $LIVE_MODEL_ENDPOINT"
fi

echo "== pack"
mkdir -p "$WORK/pkgs"
cp "$SCRIPT_DIR/install-test-umbraco/Dockerfile" "$WORK/"
# Test scaffolding only, not package setup: the scripted chat model and sample pages.
cp -R "$SCRIPT_DIR/install-test-umbraco-ai/site-extra" "$WORK/site-extra"
docker run --rm -v "$REPO_ROOT":/src -v "$WORK/pkgs":/out -v ci-nuget:/root/.nuget/packages -w /src \
  mcr.microsoft.com/dotnet/sdk:10.0 sh -c "
    dotnet pack src/ContentIntelligence.Cms.Umbraco/ContentIntelligence.Cms.Umbraco.csproj -c Release -o /out --nologo -v q -p:Version=$PACKAGE_VERSION &&
    dotnet pack src/ContentIntelligence.Cms.Umbraco.AI/ContentIntelligence.Cms.Umbraco.AI.csproj -c Release -o /out --nologo -v q -p:Version=$PACKAGE_VERSION"

echo "== build an empty Umbraco $UMBRACO_VERSION site with Umbraco AI $AI, Agent $AGENT, Copilot $COPILOT and the add-on"
docker build -q --build-arg DOTNET_VERSION="$DOTNET_VERSION" --build-arg UMBRACO_VERSION="$UMBRACO_VERSION" \
  --build-arg PACKAGE_VERSION="$PACKAGE_VERSION" \
  --build-arg EXTRA_PACKAGES="$EXTRA ContentIntelligence.Umbraco.AI:$PACKAGE_VERSION" \
  -t "$IMAGE" "$WORK" >/dev/null
docker network create "$NETWORK" >/dev/null
docker run -d --name "$SITE" --network "$NETWORK" --add-host=host.docker.internal:host-gateway \
  -e ContentIntelligence__Matomo__BaseUrl="$MATOMO_URL" \
  -e ContentIntelligence__Matomo__SiteId="$MATOMO_SITE_ID" \
  -e ContentIntelligence__Matomo__ApiToken="$MATOMO_TOKEN" \
  "$IMAGE" >/dev/null
for _ in $(seq 1 90); do
  docker run --rm --network "$NETWORK" curlimages/curl:8.11.1 -kfs -o /dev/null "https://$SITE:8090/umbraco" && break
  sleep 2
done

echo "== Umbraco AI checks"
docker run --rm --ipc=host --network "$NETWORK" -e TARGET="$SITE:8090" \
  -e LIVE_MODEL_ENDPOINT="$LIVE_MODEL_ENDPOINT" -e LIVE_MODEL="$LIVE_MODEL" -e LIVE_MODEL_KEY \
  ${SCREENSHOT_DIR:+-e SCREENSHOTS=/shots -v "$SCREENSHOT_DIR":/shots} \
  -v "$SCRIPT_DIR/install-test-umbraco-ai/check.mjs":/check/check.mjs:ro \
  -v "$REPO_ROOT/docs/package/umbraco-ai/README.md":/check/README.md:ro \
  mcr.microsoft.com/playwright:v1.64.1-noble \
  sh -c 'cd /tmp && npm init -y >/dev/null && { npm i -s playwright@1.64.1 >/dev/null 2>/tmp/npm.err || { echo "ERROR: npm could not install Playwright:" >&2; tail -5 /tmp/npm.err >&2; exit 1; }; } && cp /check/check.mjs . && node check.mjs'

# The scripted model logs the tools each turn was offered: the agent's two, never the other three.
offered="$(docker logs "$SITE" 2>&1 | grep -F "SCRIPTED-MODEL tools offered" | head -1)"
[[ -n "$offered" ]] || { echo "ERROR: the scripted model was never called" >&2; exit 1; }
for id in ci_site_overview ci_page_insights; do
  [[ "$offered" == *"$id"* ]] || { echo "ERROR: enabled tool $id was not offered: $offered" >&2; exit 1; }
done
for id in ci_top_pages ci_traffic_sources ci_pages_needing_attention; do
  [[ "$offered" != *"$id"* ]] || { echo "ERROR: tool $id was offered but is not enabled on the agent: $offered" >&2; exit 1; }
done
echo "ok   - the model was offered the agent's two tools only (${offered#*offered: })"
# The Copilot's agent is the readme's Content Intelligence assistant: its instructions reach the model.
docker logs "$SITE" 2>&1 | grep -F "SCRIPTED-MODEL instructions:" | grep -qF "Never estimate, round or invent a number" \
  || { echo "ERROR: the readme's agent instructions never reached the model" >&2; exit 1; }
echo "ok   - the readme's agent instructions reached the model"
echo "install test passed (Umbraco $UMBRACO_VERSION, Umbraco AI $AI)"
