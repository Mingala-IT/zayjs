# ZayJS CLI Distribution

How `Mingala-IT/zayjs-cli` runs from GitHub and scaffolds projects without publishing packages to npm.

## Repository Layout

- `Mingala-IT/zayjs` — Framework monorepo (packages, plugins, apps, docs).
- `Mingala-IT/zayjs-cli` — Lightweight CLI repo with zero runtime npm dependencies and prebuilt `dist/cli.js`.

## Installation

Requires Node.js `>=22.0.0`.

```bash
# Run temporarily via npx
npx github:Mingala-IT/zayjs-cli --help

# Or install globally
npm install -g github:Mingala-IT/zayjs-cli
zay --version
```

## Project Scaffolding

```bash
# Default (pnpm + pinned v0.1.0 tag)
zay new my-store

# Explicit npm or custom tag/commit
zay new my-store --package-manager npm --ref v0.1.0
```

What `zay new` does:
1. Downloads a versioned GitHub archive from `Mingala-IT/zayjs` (defaults to `--ref v0.1.0`, never tracks `main`).
2. Extracts the project and generates `zay.config.ts` and `.env.example`.
3. Configures `pnpm` or `npm` workspaces cleanly without duplicate lockfiles.
4. Installs dependencies and prints next steps.

## Core Commands

- `zay new <name>` — Create a new store from a pinned GitHub release.
- `zay dev` / `build` / `start` — Run development, build, or production server.
- `zay doctor` / `info` — Check Node.js, package manager, config, and database setup.
- `zay module create|list|inspect|validate` — Manage private and public modules.
- `zay db migrate|status|seed` — Run Drizzle migrations and seed scripts explicitly.
- `zay generate <type> <name>` — Generate a service, workflow, subscriber, api, or admin-page.
