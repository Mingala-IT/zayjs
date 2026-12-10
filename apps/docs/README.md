# Zay Docs (`@zay/docs`)

Developer documentation site for ZayJS built with Next.js 15 and Fumadocs.

## Overview

`@zay/docs` serves the public ZayJS architecture guides, plugin documentation, API references, and SDK tutorials. It compiles MDX documentation pages statically using `fumadocs-mdx` and shares brand components from `@zay/ui`.

## Responsibilities

- Host guides for core commerce concepts, workflows, RemoteQuery v2, plugins, and deployment.
- Provide full-text static documentation search via Fumadocs.
- Render interactive examples using `@zay/ui` and `lucide-react`.

## Features

- **Static MDX Compilation**: Pre-renders documentation routes with `fumadocs-mdx` and Next.js 15 App Router.
- **Built-in Search**: Client/server search index generated at build time.
- **Standalone Deployment**: Configured as an independent Render Web Service in the repository-root `render.yaml`.

## Development

```bash
# Start docs dev server (port 3001)
pnpm --filter @zay/docs dev

# Generate MDX types and build
pnpm --filter @zay/docs build

# Start production server
pnpm --filter @zay/docs start

# Type-check
pnpm --filter @zay/docs typecheck
```

## Render Deployment

The repository-root [`render.yaml`](../../render.yaml) defines a separate Web Service for the docs site. It builds the shared `@zay/ui` package and docs app, then starts Next.js on Render's assigned `PORT`.

## Related Modules

- [Root README](../../README.md)
- [`@zay/ui`](../../packages/ui/README.md)
- [`@zay/core`](../../packages/core/README.md)
