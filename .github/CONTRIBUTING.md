# Contributing to app-icon-badge-next

Thanks for your interest in contributing! This document explains how to get set up, make changes, and submit them.

## Prerequisites

- Node.js >= 22.13 for development — required by pnpm 11 (see `.nvmrc`; the published package itself supports Node >= 18.17)
- [pnpm](https://pnpm.io) (the version pinned in `package.json` via `packageManager`)

## Getting started

```bash
git clone https://github.com/AdzeB/app-icon-badge-next.git
cd app-icon-badge-next
pnpm install
```

## Development workflow

```bash
pnpm type-check   # TypeScript type checking
pnpm build        # Build dist/ (library, plugin, and CLI bundles)
pnpm test         # Run tests (requires a prior build — tests exercise dist/)
```

The snapshot tests hash generated icons. If your change intentionally alters rendered output, regenerate snapshots and include them in your PR:

```bash
pnpm build
pnpm test:update-snapshots
```

Explain in the PR description *why* the output changed.

## Project layout

- `src/index.ts` — library entry (`addBadge`)
- `src/plugin/app.plugin.ts` — Expo config plugin
- `src/cli.ts` — CLI entry
- `src/core/` — rendering (Jimp), validation, caching
- `src/assets/` — badge overlays and bitmap fonts (copied into `dist/` at build time)
- `types.ts` — public types (`app-icon-badge-next/types`)

## Submitting changes

1. Fork the repo and create a branch from `main`.
2. Make your change. Add or update tests for behavior changes.
3. Ensure `pnpm type-check`, `pnpm build`, and `pnpm test` all pass.
4. Add a changeset describing your change:

   ```bash
   pnpm changeset
   ```

   Pick `patch` for fixes, `minor` for new features, `major` for breaking changes. Docs-only or CI-only changes don't need a changeset.
5. Open a pull request. Fill in the PR template.

## Releases

Releases are automated with [Changesets](https://github.com/changesets/changesets). When changesets land on `main`, a "Version Packages" PR is opened automatically; merging it publishes to npm and updates `CHANGELOG.md`.

## Reporting bugs and requesting features

Use the [issue templates](https://github.com/AdzeB/app-icon-badge-next/issues/new/choose). For security issues, see [SECURITY.md](./SECURITY.md) — please do not open a public issue.

## Code of Conduct

This project follows the [Contributor Covenant](./CODE_OF_CONDUCT.md). By participating, you agree to uphold it.
