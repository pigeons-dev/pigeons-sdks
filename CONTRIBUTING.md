# Contributing to Pigeons SDKs

Thanks for your interest in contributing to the Pigeons SDKs. This guide covers how to set up the project, make changes, and submit a pull request.

## Getting Started

```bash
git clone https://github.com/pigeons-dev/pigeons-sdks.git
cd pigeons-sdks
pnpm install
pnpm build
pnpm test
```

## Project Structure

```
packages/
  typescript/   @pigeons/pigeons-ts   TypeScript SDK
  python/       pigeons-py            Python SDK
```

## TypeScript SDK

The SDK is a thin typed wrapper around the Pigeons HTTP API. It has no business logic.

```bash
pnpm --filter @pigeons/pigeons-ts build
pnpm --filter @pigeons/pigeons-ts test
```

Key files:

- `src/pigeons.ts` - main client class, instantiates resource classes
- `src/resources/` - one file per API resource (emails, inboxes, etc.)
- `src/http.ts` - fetch-based HTTP client with auth and error mapping
- `src/types.ts` - all TypeScript types
- `src/errors.ts` - error classes

### Adding a new resource

1. Add the resource class in `src/resources/`.
2. Add types in `src/types.ts`.
3. Instantiate it in `src/pigeons.ts`.
4. Export it from `src/index.ts`.
5. Add tests.

## Python SDK

```bash
cd packages/python
pip install -e ".[dev]"
pytest
```

## The routes of the server

`contract/api-routes.json` lists every route the server has. It is written by the server's own tests, so copy it from there (`packages/core/src/__tests__/api-routes.json`) when a route was added. The tests of both SDKs check that each method asks for a route in the list, that every method is checked, and that no route is missing from the SDKs. A route that is left out on purpose goes into `contract/not-in-the-sdks.json`, with the reason.

## Making Changes

1. Fork the repo and create a branch from `main`.
2. Make your changes. Add tests for new behavior.
3. Run `pnpm test` and `pnpm build` to verify.
4. Commit with a short, descriptive message (e.g., `feat: add sequences resource`).
5. Open a pull request against `main`.

### Commit messages

Use single-line semantic commit messages:

```
feat: add campaigns resource
fix: handle empty response body
docs: add idempotency example
test: add batch send tests
```

## Releasing

Maintainers release from an up-to-date `main`. `@pigeons/pigeons-ts` and `pigeons-py` share one version.

```bash
pnpm release minor            # or patch, major, or an exact version like 0.2.0
pnpm release minor --dry-run  # preview the version and changelog without changing anything
```

`pnpm release` runs the checks, bumps both SDKs (`package.json`, `pyproject.toml` and `__version__`), writes `CHANGELOG.md` from the commit messages since the last release, commits, tags `v<version>`, pushes `main` and the tag together, and follows the release workflow. The workflow publishes to npm and PyPI with trusted publishing (no tokens) and creates the GitHub release.

- `pnpm release:status` shows each SDK's version locally, on GitHub, on npm and on PyPI, and flags anything out of sync.
- `pnpm release:retry` re-runs a release that failed. Never bump the version to retry: anything already published is skipped.
- Packages are published by CI. The one exception was the first release, `pnpm release:first`, which published to npm from a maintainer's machine once, because npm can only link a package to GitHub after it exists.

## License

By contributing, you agree that your contributions will be licensed under MIT.
