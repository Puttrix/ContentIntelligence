# Contributing

Thanks for your interest in Content Intelligence.

## Reporting a bug

Open an issue with:

- the package and version (`ContentIntelligence.Umbraco` or `ContentIntelligence.Optimizely`)
- your CMS version (Umbraco or Optimizely) and Matomo version, and whether Matomo is self-hosted or Matomo Cloud
- what you did, what you expected and what happened
- any error from the dashboard or the site log, with hosts and tokens removed

Never post a Matomo token, even a view-only one.

## Suggesting a feature

Open an issue describing what you want to see and why it helps editors.

## Pull requests

This repository is published from the maintainer's working repository at each release. Pull requests are welcome as proposals, but they aren't merged here directly: an accepted change is applied in the working repository and appears here with the next release.

Before opening one:

- keep it small and focused on one change
- run the tests: `dotnet test ContentIntelligence.slnx`, and for changes to the dashboard, `npm run typecheck && npm run test:ui` in `src/ContentIntelligence.Client`
- add or update tests for what you changed

## Security issues

Don't open a public issue. See [SECURITY.md](SECURITY.md).
