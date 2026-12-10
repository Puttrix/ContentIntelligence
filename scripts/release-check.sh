#!/usr/bin/env bash
set -euo pipefail

# Checks that a release is consistent and writes its release notes (ADR-016):
# - the version in Directory.Build.props is a valid version;
# - it equals the tag, when one is given (v<version>);
# - CHANGELOG.md has a "## <version>" section, which is written to the notes file.
#
#   scripts/release-check.sh [tag] [notes-file]
#
# Prints the version on stdout.

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TAG="${1:-}"
NOTES="${2:-/dev/null}"

version="$(sed -n 's:.*<Version>\(.*\)</Version>.*:\1:p' "$REPO_ROOT/Directory.Build.props" | head -1)"
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]] \
  || { echo "ERROR: no valid <Version> in Directory.Build.props (found '$version')." >&2; exit 1; }

if [[ -n "$TAG" && "$TAG" != "v$version" ]]; then
  echo "ERROR: tag $TAG does not match <Version> $version in Directory.Build.props." >&2; exit 1
fi

# The section runs from "## <version>" (optionally followed by " - date") to the next "## ".
awk -v v="$version" '
  /^## / { if (found) exit; split($0, w, " "); if (w[2] == v) { found = 1; next } }
  found { print }
  END { if (!found) exit 1 }
' "$REPO_ROOT/CHANGELOG.md" > "$NOTES" \
  || { echo "ERROR: CHANGELOG.md has no '## $version' section." >&2; exit 1; }
[[ "$NOTES" == /dev/null ]] || grep -q '[^[:space:]]' "$NOTES" \
  || { echo "ERROR: the '## $version' section in CHANGELOG.md is empty." >&2; exit 1; }

echo "$version"
