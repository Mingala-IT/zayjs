# ZayJS Coding Standards

Authoritative TypeScript coding, architecture, and tooling standards for the **`zayjs-framework`** monorepo (`packages/`, `plugins/`, `apps/`).

---

## 1. Naming Conventions

| Element | Convention | Example |
|---|---|---|
| Variables | `camelCase` | `moduleRegistry`, `loadedPlugins` |
| Functions | `camelCase`, verb-first | `resolveModule()`, `normalizeDependencies()` |
| Classes | `PascalCase` | `ModuleLoader`, `WorkflowEngine` |
| Interfaces & Types | `PascalCase` | `ModuleLoaderOptions`, `ProviderKind` |
| Constants | `UPPER_SNAKE_CASE` | `DEFAULT_CORE_VERSION`, `ZAY_KERNEL_VERSION` |
| Files & Directories | `kebab-case` | `module-loader.ts`, `workflow-engine/` |
| React Components | `PascalCase` | `ModularArchitecture.tsx`, `HeroShowcase.tsx` |
| Booleans | `is` / `has` / `can` / `should` | `isRegistered`, `hasPermission`, `shouldRetry` |
| Collections | Plural nouns | `loadedModules`, `pendingEvents` |
| Generic Type Params | Descriptive `PascalCase` (`T*`) | `TInput`, `TOutput`, `TCompensate` |

Avoid unnecessary abbreviations (`mod`, `req`, `p`, `candi`) outside short callback scopes. Prefer descriptive domain names (`resolvedModule`, `requiredDependencies`, `plugin`, `exportedFactory`).

### Renaming Policy (3 Tiers)

Standardization must respect API stability and backward compatibility. Classify every rename into one of three tiers before making changes:

1. **Internal names (safe to improve)** — Local variables, private helpers, loop iterators, and unexported internal types. Rename freely whenever it improves clarity (`mod` → `loadedModule`, `req` → `workspaceRequire`, `candi` → `exportedModule`).
2. **Public API names (change only with strong justification + compatibility)** — Exported functions, classes, and package names (`createZayKernel()`, `ProviderRegistry`, `ModuleLoader`, `PluginLoader`, `defineModule()`, `definePlugin()`). Do **not** rename purely for stylistic preference; any breaking rename requires deprecation aliases and a documented migration path.
3. **Database, configuration, and plugin contracts (compatibility-sensitive)** — Table/column names, migration IDs, `zay.config.ts` keys, environment variables, HTTP payload keys, and module/plugin manifest contracts. Treat as frozen unless accompanied by a versioned migration.

### Standard Function Vocabulary

| Prefix | Meaning | Example |
|---|---|---|
| `create` | Construct a new instance or resource | `createZayKernel()`, `createStep()` |
| `define` | Declare a configuration or contract | `defineModule()`, `definePlugin()`, `defineLink()` |
| `register` / `unregister` | Add or remove from a registry | `registerProvider()`, `unregister()` |
| `resolve` | Resolve a dependency or specifier | `resolvePluginDeclaration()` |
| `load` / `unload` | Load or release a module/plugin | `loadAll()`, `teardownAll()` |
| `get` | Retrieve an expected value (or throw) | `getProvider()`, `getById()` |
| `find` | Retrieve a value that may be absent (`T \| null`) | `findById()` |
| `list` | Return a collection (`T[]`) | `listModules()`, `listSteps()` |
| `validate` | Check contract/schema correctness | `validatePluginContract()` |
| `normalize` | Convert to canonical form | `normalizeRoutePath()`, `normalizeDependencies()` |
| `parse` | Convert raw input into structured data | `parseSemver()`, `parseJsonBody()` |
| `build` | Assemble a composite result | `buildOpenApiSpec()`, `buildCompleteCartWorkflow()` |
| `execute` | Run a workflow or multi-step operation | `executeWorkflow()` |

### Repository Method Semantics

- `findById(id)` → returns `Promise<T | null>`
- `getById(id)` → returns `Promise<T>` or throws a documented not-found error
- `list(...)` → returns `Promise<T[]>`
- `create(input)` → creates and returns `Promise<T>`
- `update(id, patch)` → returns `Promise<T | null>` or throws (documented in TSDoc)
- `delete(id)` → returns `Promise<boolean>` or `Promise<void>`

### Form Input Naming & Accessibility

Use standard, framework-independent naming for form inputs. Do **not** include `Zay` in component names, labels, placeholders, or props (for example, use `Input`, not `ZayInput`; `Email address`, not `Zay Email`; `Enter your email`, not `Zay email placeholder`).

| Element | Convention | Example |
|---|---|---|
| Component | `PascalCase` | `Input`, `Textarea`, `Select` |
| Variable | `camelCase` | `emailInput` |
| Label | Human-readable text | `Email address` |
| Placeholder | Short input hint | `Enter your email` |
| ID | `kebab-case` | `email-address` |
| HTML `name` | `camelCase` or `snake_case`, consistently | `emailAddress` |

```tsx
<label htmlFor="email-address">
  Email address
</label>

<input
  id="email-address"
  name="emailAddress"
  type="email"
  placeholder="Enter your email"
  autoComplete="email"
/>
```

- **Label**: Describe what information is required.
- **Placeholder**: Give a brief example or instruction.
- **Name**: Use a stable field identifier.
- **ID**: Use a unique, readable `kebab-case` identifier.
- **Accessibility**: Always associate labels with inputs using `htmlFor` and `id`.
- **Consistency**: Apply the same conventions across Admin, Storefront, and standalone applications.
- **Select / Combobox Data Scaling**:
  - **Bounded config data** (countries, currencies, roles, warehouses, tax regions) may load all options upfront and use client-side filtering (`<Select>` or `<Combobox filterMode="client" />`).
  - **Unbounded user/domain data** (products, variants, customers, orders) must **never** load the entire table into a dropdown; always use debounced server-side search (`?q=...&limit=20`) with `<Combobox filterMode="server" onInputValueChange={...} loading={...} />`.

---

## 2. Function Design

- Keep each function focused on one clear responsibility.
- Prefer early returns over deeply nested `if / else` pyramids.
- Use options objects for functions with more than 3 parameters.
- Extract genuinely identical logic shared across modules into cohesive internal helpers (e.g., `packages/core/src/kernel/loader-utils.ts`).
- Avoid speculative abstractions or creating one file per helper.

---

## 3. TypeScript Standards

- `strict: true` is required across all packages and apps.
- Avoid explicit `any`; use generics, `unknown` with type narrowing, or explicit structural interfaces.
- Avoid `as unknown as` double assertions; redesign the boundary or write a typed adapter helper.
- Never add unexplained lint suppressions. Any unavoidable suppression must include an inline reason.
- Declare explicit return types on public exported APIs; let clear internal helpers infer return types.
- Use `import type` for type-only imports.

### Import Path Conventions

Keep imports predictable across TypeScript, `tsup`, Vitest, and Node.js ESM without introducing unnecessary alias complexity:

| Import Category | Convention | Example |
|---|---|---|
| External dependencies | Package name | `import { Hono } from "hono";` |
| Cross-package (workspace) | Workspace package export (never relative, never re-export indirection) | `import { respond } from "@zay/module-sdk";` |
| Same-package cross-directory (library packages) | Package-local Node.js subpath imports (`#...` in `package.json` `"imports"`) | `import { requirePermission, type ZayHonoEnv } from "#rbac/middleware";` · `import { cn } from "#utils";` |
| Same-app cross-directory (`apps/admin`, `apps/storefront`) | App-local `@/*` alias (`./src/*`) | `import { api } from "@/shared/api/client";` |
| Same-directory or 1-level nearby files | Short relative paths (`./` or `../`) | `import { ProductService } from "./service.js";` |
| Type-only imports | `import type` (enforced by Biome) | `import type { ZayHonoEnv } from "#rbac/middleware";` |

Rules:
- **No deep relative imports (`../../+`)** in `src/` files; use a workspace package export or a package-local `#...` / `@/*` alias instead.
- **Never import a package's own root entry point** from inside itself (e.g., never import `@zay/core` inside `packages/core/src`).
- **Keep flat packages alias-free**: small packages with no deep internal trees use simple `./` and `../` imports.
- **Zero runtime circular dependencies**: never point `#...` aliases at root barrel files.
- Verified automatically via `pnpm check:imports`.

---

## 4. Error Handling & Notifications

- Never silently swallow persistence, transaction, or lifecycle failures.
- Avoid empty `catch {}` blocks. If an error is intentionally non-fatal (such as best-effort cleanup during rollback or optional JSON body parsing), name the catch parameter or include a brief comment explaining why it is safe to ignore.
- Use typed error classes (`WorkflowExecutionError`, `WorkflowPersistenceError`, `WorkflowStepTimeoutError`, `ZayHttpError`) and preserve original causes.

### Toast Notification API & Message Standards

Use `useToast()` from `@zay/ui` across Admin, Storefront, and custom module extensions:

- `toast.success(message, options?)` — `[Resource] [past-tense action] successfully.` (4s default)
- `toast.error(message, options?)` — `Unable to [action] [resource].` with `description: getUserErrorMessage(err)` (6s default, `role="alert"`)
- `toast.warning(message, options?)` — Explain the condition and its consequence (5s default)
- `toast.info(message, options?)` — Explain what happened or what is happening (4s default)
- `toast.loading(message, options?)` — Short present-progressive wording (`Saving changes...`)
- `toast.promise(promise, { loading, success, error })` — In-place loading → success/error lifecycle

Rules:
- Use sentence case and avoid unnecessary exclamation marks.
- Always pass unknown errors through `getUserErrorMessage(err)` (or `getErrorMessage(err)`) from `@zay/utils` so SQL errors, stack traces, and internal paths never leak to end users.
- Keep field-level validation inline next to form inputs (`<Field error={...}>`) rather than stacking toasts.
- Active identical toasts are deduplicated automatically by `@zay/ui`.

### Standardized HTTP Responses (`respond`)

For all new core routes, official plugins, and custom business modules, use `respond` from `@zay/core` or `@zay/module-sdk` instead of repeating raw `c.json(...)` envelopes:

- `respond.ok(c, data)` → `200` `{ data }`
- `respond.created(c, data)` → `201` `{ data }`
- `respond.accepted(c, data)` → `202` `{ data }`
- `respond.noContent(c)` → `204` empty body
- `respond.list(c, items, { count, limit, offset })` → `200` `{ data, metadata: { count, limit, offset } }`
- `respond.error(c, error)` → `4xx` / `5xx` `{ error: { code, message, details, request_id? } }` (redacts SQL/stack traces and propagates `X-Request-Id` from request-context middleware)

Existing v1 routes remain backward-compatible until SDK dual-unwrap migration is enabled.

---

## 5. Testing Standards

- **Unit tests**: `*.test.ts` colocated with source or under `packages/*/tests/unit/`.
- **Integration tests**: `*.integration.test.ts` under `packages/*/tests/` running against isolated PGlite or real PostgreSQL.
- **Workflow tests**: `*.workflow.test.ts` under `packages/core/tests/workflows/`.
- Never weaken assertions or mock away database behavior in integration suites to make CI pass.

---

## 6. Automated Quality Gate

Formatting and linting are enforced with **Biome** (`biome.json`) at the monorepo root alongside TypeScript and Vitest:

```bash
pnpm format:check
pnpm lint
pnpm check:imports
pnpm typecheck
pnpm test
pnpm build
```
