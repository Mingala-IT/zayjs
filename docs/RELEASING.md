# ZayJS Release Checklist

Short checklist for releasing `Mingala-IT/zayjs` and `Mingala-IT/zayjs-cli`.

## Version Alignment

Keep these in sync before tagging:
- Root `package.json` version
- `ZAY_KERNEL_VERSION` in `packages/core`
- `zayVersion` ranges in plugins and scaffold templates
- Default `--ref` tag in `zayjs-cli`

## Pre-Release Checks

Run on a clean `main` branch (every command must exit `0`):

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm check:imports
pnpm typecheck
pnpm build
pnpm test:all
```

## Tagging Framework

Push an annotated tag to `Mingala-IT/zayjs` so `zay new <name>` downloads a reproducible archive:

```bash
git tag -a v0.1.0 -m "Release v0.1.0"
git push origin v0.1.0
```

Never force-move an existing tag; bump the patch version (`v0.1.1`) for fixes.

## Updating ZayJS CLI

1. Bump `package.json` version and default framework ref in `zayjs-cli`.
2. Run `npm run build && npm test`.
3. Commit `dist/cli.js` and `templates/**/*.tmpl`, push `main`, and tag `vX.Y.Z`.
4. Verify live GitHub execution outside the repo:

```bash
cd /tmp
npx --yes github:Mingala-IT/zayjs-cli --version
npx --yes github:Mingala-IT/zayjs-cli --help
```
