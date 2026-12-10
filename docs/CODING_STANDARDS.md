
# ZayJS Engineering Standards

These standards define how ZayJS is designed, implemented, tested, and maintained.

They apply to the entire ZayJS monorepo:

- `packages/` — Framework packages and shared libraries
- `plugins/` — Official and third-party plugins
- `apps/` — Admin, Storefront, and other applications
- Custom modules — Project-specific and reusable business extensions

The objective is to maintain a framework that is predictable, modular, extensible, type-safe, and suitable for long-term production use.

These standards prioritize correctness and maintainability over short-term implementation speed.

---

## 1. Core Engineering Principles

Every implementation should follow these principles.

### 1.1 Explicit over implicit

- Prefer explicit contracts over hidden conventions.
- Make dependencies and side effects visible.
- Avoid surprising behavior in public APIs.
- Do not rely on undocumented execution order.
- Make configuration behavior predictable.

### 1.2 Reuse without overengineering

- Reuse existing framework capabilities when appropriate.
- Extract shared logic when multiple consumers genuinely need it.
- Avoid creating abstractions for hypothetical future requirements.
- Do not introduce additional layers without a clear responsibility.
- Prefer simple implementations that are easy to extend.

### 1.3 Stable public contracts

- Treat exported APIs as long-term compatibility commitments.
- Avoid breaking changes for stylistic improvements.
- Introduce deprecation paths before removing public functionality.
- Keep database, configuration, HTTP, and plugin contracts consistent.
- Document migration requirements for incompatible changes.

### 1.4 Production correctness

- Handle failure cases deliberately.
- Preserve transaction boundaries.
- Avoid silently losing data or events.
- Validate untrusted input at system boundaries.
- Test real behavior rather than only implementation details.

---

## 2. Naming Conventions

Use consistent, descriptive names throughout the repository.

| Element | Convention | Example |
|---|---|---|
| Variables | camelCase | `moduleRegistry` |
| Functions | camelCase, verb-first | `resolveModule()` |
| Classes | PascalCase | `ModuleLoader` |
| Types and interfaces | PascalCase | `ModuleOptions` |
| Constants | UPPER_SNAKE_CASE | `DEFAULT_TIMEOUT` |
| Files and directories | kebab-case | `module-loader.ts` |
| React components | PascalCase | `ProductForm.tsx` |
| Boolean values | is / has / can / should | `isEnabled` |
| Collections | Plural nouns | `registeredModules` |
| Generic parameters | Descriptive names | `TInput`, `TOutput` |

Avoid unclear abbreviations outside short callback scopes.

Prefer:

```ts
const registeredModules = [];
const resolvedDependencies = [];
const exportedModule = factory();
```

Avoid:

```ts
const mods = [];
const deps = [];
const exp = factory();
```

### 2.1 Standard function vocabulary

Use consistent verbs to communicate intent.

| Verb | Responsibility |
|---|---|
| `create` | Construct a resource or instance |
| `define` | Declare a configuration or contract |
| `register` | Add an item to a registry |
| `unregister` | Remove an item from a registry |
| `resolve` | Resolve a dependency or reference |
| `load` | Load a module or resource |
| `unload` | Release a loaded resource |
| `get` | Retrieve an expected value |
| `find` | Retrieve a potentially absent value |
| `list` | Return a collection |
| `validate` | Validate a contract or input |
| `normalize` | Convert data into a canonical representation |
| `parse` | Convert raw input into structured data |
| `build` | Assemble a composite result |
| `execute` | Execute an operation or workflow |

### 2.2 Repository method semantics

Keep return behavior consistent.

```ts
findById(id): Promise<T | null>
getById(id): Promise<T>
list(): Promise<T[]>
create(input): Promise<T>
update(id, input): Promise<T | null>
delete(id): Promise<boolean>
```

Rules:

- `find` returns `null` when no result exists.
- `get` returns a value or throws a documented error.
- `list` returns an array, including an empty array.
- `create` returns the created resource.
- `update` must have documented missing-resource behavior.
- `delete` must have documented success and missing-resource behavior.

Do not mix these semantics between repositories without a strong reason.

### 2.3 Public API naming

Names exposed to framework consumers must be intuitive and consistent.

- Prefer domain terminology over implementation terminology.
- Avoid exposing internal implementation details.
- Avoid unnecessary `Zay` prefixes on generic utilities.
- Use `define` for declarative extension contracts.
- Use `create` for runtime construction.
- Use consistent terminology across documentation, types, and runtime APIs.

---

## 3. Architecture and Module Boundaries

ZayJS is a modular framework. Code must respect package and module ownership.

### 3.1 Architectural ownership

Organize framework functionality into clear ownership categories.

**Core**

- Fundamental framework capabilities.
- Shared runtime infrastructure.
- Module loading and dependency resolution.
- Database and link infrastructure.
- Common execution and extension contracts.

Core should contain capabilities that are fundamental to the framework, not project-specific business logic.

**Official Modules and Plugins**

- Framework-maintained integrations and optional capabilities.
- Reusable functionality that is not required by every installation.
- Features with a clear integration contract.

Official extensions should depend on public framework APIs rather than reaching into unrelated internal implementations.

**Custom Modules**

- Private modules belong to a specific project.
- Public modules are reusable extensions that can be distributed to other ZayJS projects.

Custom modules should use supported extension points. Project-specific requirements should not require editing framework internals.

### 3.2 Dependency direction

Dependencies should flow toward stable abstractions.

- Core must not depend on individual application implementations.
- Core must not depend on project-specific custom modules.
- Official plugins should depend on public framework contracts.
- Custom modules should use supported SDK and extension APIs.
- Applications should consume framework capabilities rather than reimplementing them.

Avoid circular dependencies between packages, modules, and applications.

### 3.3 Module isolation

A module should own its domain behavior.

A module should generally contain:

- Domain types and schemas
- Services and business logic
- Data access
- HTTP routes, when applicable
- Module registration and lifecycle integration
- Tests
- Documentation

Do not access another module's private implementation directly.

When modules need to communicate, use supported contracts such as links, services, events, or remote queries.

### 3.4 Cross-module communication

Prefer explicit communication mechanisms.

- Use links for declared relationships between independent domains.
- Use service contracts for intentional operations across domains.
- Use events for asynchronous reactions.
- Use remote queries for supported cross-module data access.

Avoid directly joining another module's internal tables or importing its private files.

Do not introduce a new communication abstraction when an existing supported mechanism already solves the problem.

### 3.5 Extension safety

An extension must not require consumers to modify framework-owned source files.

Prefer:

- Public module registration APIs
- Documented configuration
- Supported lifecycle hooks
- Provider registration
- Module-owned routes and services
- Explicit extension contracts

An extension should be independently understandable, testable, and removable.

---

## 4. TypeScript Standards

All packages and applications must use strict TypeScript.

### 4.1 Type safety

- Keep `strict: true`.
- Avoid explicit `any`.
- Use `unknown` at untrusted boundaries and narrow it before use.
- Avoid unnecessary type assertions.
- Avoid `as unknown as`.
- Prefer generics and discriminated unions for reusable contracts.
- Model optional and nullable values explicitly.
- Use `import type` for type-only imports.

Avoid weakening compiler settings to accommodate an implementation.

### 4.2 Public API types

Exported APIs must have intentional types.

- Declare explicit return types for important public functions.
- Export only types that consumers need.
- Keep internal types private.
- Avoid exposing internal database or runtime structures unnecessarily.
- Keep generic constraints meaningful.
- Document complex public types with TSDoc.

### 4.3 Error types

Use structured errors for meaningful failure categories.

Errors should:

- Have descriptive names and messages.
- Preserve the original cause when wrapping another error.
- Include relevant context without leaking secrets.
- Be distinguishable by callers.
- Have documented behavior when exposed through public APIs.

Do not use generic errors for every domain failure.

---

## 5. Import Path Standards

Imports must work consistently across TypeScript, Node.js ESM, build tooling, and tests.

| Import category | Convention |
|---|---|
| External dependencies | Package name |
| Cross-package imports | Workspace package exports |
| Same-package cross-directory imports | Package-local `#` imports |
| Same-app cross-directory imports | App-local `@/*` aliases |
| Nearby files | Short relative imports |
| Type-only imports | `import type` |

Examples:

```ts
// External dependency
import { Hono } from "hono";

// Cross-package
import { respond } from "@zay/module-sdk";

// Same-package internal import
import { requirePermission } from "#rbac/middleware";

// Nearby file
import { ProductService } from "./service.js";

// Type-only import
import type { ZayHonoEnv } from "#rbac/middleware";
```

Rules:

- Do not use deep relative imports such as `../../../../`.
- Do not import a package's own public root entry from inside that package.
- Use package exports for cross-package dependencies.
- Use `#` aliases for internal package structure when configured.
- Use `@/*` for application-local imports where configured.
- Keep small, flat packages simple; do not add aliases without a practical need.
- Avoid aliases that resolve through root barrels and introduce circular dependencies.
- Keep import paths compatible with the actual runtime and build configuration.

Validate import boundaries using:

```bash
pnpm check:imports
```

Do not introduce an alias unless TypeScript, the runtime, the bundler, and tests can all resolve it correctly.

---

## 6. Function and Service Design

Functions should be focused, predictable, and easy to test.

### 6.1 Function responsibilities

- One function should have one primary responsibility.
- Prefer early returns over deeply nested conditions.
- Keep side effects visible.
- Avoid excessive parameters.
- Use an options object when a function needs several independent options.
- Avoid unnecessary mutation.
- Keep business rules outside transport-specific handlers.

### 6.2 Service responsibilities

Services should represent meaningful domain operations.

A service should not become:

- A generic collection of unrelated helpers.
- A second repository layer without a clear purpose.
- A place for HTTP response formatting.
- A wrapper that only forwards arguments.
- A location for unrelated business rules.

Keep domain logic in the appropriate module and use shared infrastructure only for genuinely shared behavior.

### 6.3 Avoid unnecessary abstractions

Before introducing an abstraction, establish:

1. Which responsibility does it own?
2. Which current consumers need it?
3. Does it remove meaningful duplication?
4. Does it simplify the public contract?
5. Can it be tested independently?

Do not add abstractions solely because they might be useful later.

---

## 7. Database and Data Integrity

Database behavior is part of the framework's public reliability contract.

### 7.1 Data ownership

- Each module owns its domain data.
- Respect module boundaries when accessing data.
- Use declared links for cross-domain relationships.
- Avoid undocumented cross-module table dependencies.
- Keep schema ownership explicit.

### 7.2 Transactions

Use transactions when multiple database operations must succeed or fail together.

- Keep related writes inside the same transaction.
- Do not perform irreversible external side effects before transaction completion.
- Propagate transaction failures.
- Avoid accidentally mixing transactional and non-transactional database clients.
- Document behavior when a transaction cannot cover an external operation.

### 7.3 Migrations

- Every schema change must have an intentional migration.
- Migrations must be deterministic and reviewable.
- Never silently modify an existing migration that may have been applied.
- Preserve migration history.
- Consider existing production data before changing constraints or column types.
- Provide a migration path for incompatible changes.

### 7.4 Query performance

- Avoid loading entire domain tables for dropdowns or search interfaces.
- Apply pagination to potentially large collections.
- Use server-side filtering for unbounded datasets.
- Avoid N+1 query patterns.
- Select only the data required by the operation.
- Add indexes based on actual query patterns.
- Do not add indexes without considering write and storage costs.

### 7.5 Data correctness

- Validate inputs before persistence.
- Enforce important invariants at the appropriate domain and database boundaries.
- Handle uniqueness and concurrency conflicts deliberately.
- Avoid relying exclusively on frontend validation.
- Never swallow persistence errors.

---

## 8. HTTP API Standards

HTTP handlers are transport boundaries, not the home of business logic.

### 8.1 Route responsibilities

A route should generally:

1. Parse the request.
2. Validate input.
3. Apply authentication and authorization.
4. Call the appropriate domain operation.
5. Return a standardized response.

Avoid putting complex business workflows directly inside route handlers.

### 8.2 Standardized responses

For new routes, use the shared `respond` API from the appropriate public package.

Expected response helpers include:

```ts
respond.ok(c, data);
respond.created(c, data);
respond.accepted(c, data);
respond.noContent(c);
respond.list(c, items, pagination);
respond.error(c, error);
```

The response contract must consistently define:

- HTTP status codes
- Success payload structure
- Error payload structure
- Pagination metadata
- Request identifiers
- Safe error messages

Do not manually reproduce response envelopes in every route.

Use the actual helper signatures and types exported by the current package. Do not invent new helper methods or assume undocumented arguments.

### 8.3 API compatibility

- Treat existing public endpoints as compatibility-sensitive.
- Do not change response shapes without considering SDK consumers.
- Introduce versioned changes where necessary.
- Maintain a migration path for consumers.
- Document breaking changes.

### 8.4 Validation and security

- Validate request bodies, parameters, and query strings.
- Never trust client-provided identifiers or permissions.
- Enforce authorization on the server.
- Avoid returning internal errors, SQL messages, or stack traces.
- Do not expose secrets in logs or responses.

---

## 9. Error Handling and Logging

Errors must be handled intentionally.

### 9.1 Error propagation

Never silently swallow failures involving:

- Database writes
- Transactions
- Workflow execution
- Module initialization
- Plugin lifecycle
- Persistence
- Required external operations

If an operation fails, its caller must be able to understand that failure.

### 9.2 Catch blocks

Avoid empty catch blocks.

If an error is intentionally non-fatal:

- Explain why ignoring it is safe.
- Preserve useful diagnostic information when appropriate.
- Do not hide a failure that changes the correctness of the operation.

### 9.3 Error boundaries

Separate:

- Domain errors
- Validation errors
- Authorization errors
- Infrastructure errors
- Workflow errors
- HTTP errors

Convert errors at the appropriate boundary rather than repeatedly wrapping them at every layer.

### 9.4 User-facing messages

Use the shared error utilities from `@zay/utils` where appropriate.

- Do not expose stack traces.
- Do not expose SQL statements.
- Do not expose internal filesystem paths.
- Keep user-facing messages actionable.
- Preserve detailed errors for internal diagnostics.

### 9.5 Logging

Logs should be useful for diagnosing production issues.

Include relevant context such as:

- Request or correlation ID
- Operation name
- Module or plugin identity
- Error category
- Relevant resource identifiers

Never log passwords, access tokens, private keys, or other secrets.

---

## 10. Frontend and UI Standards

Applications should use shared UI foundations rather than building inconsistent components independently.

### 10.1 Component design

- Prefer small, composable components.
- Keep domain-specific behavior outside generic UI primitives.
- Use accessible HTML and component semantics.
- Keep component props explicit.
- Avoid unnecessary component wrappers.
- Reuse `@zay/ui` where appropriate.

### 10.2 Forms

- Associate labels with inputs.
- Provide useful validation messages.
- Preserve field values when appropriate.
- Prevent duplicate submissions.
- Represent loading, success, empty, and error states.
- Keep validation close to the relevant field.

### 10.3 Data selection

For bounded configuration data, client-side filtering may be appropriate.

Examples:

- Countries
- Currencies
- Roles
- Tax regions

For unbounded domain data, use server-side search and pagination.

Examples:

- Products
- Customers
- Orders
- Variants

Do not load an entire domain table just to populate a dropdown.

### 10.4 Notifications

Use the shared notification system from `@zay/ui`.

- Success notifications should describe completed actions.
- Error notifications should explain what failed.
- Warning notifications should describe important conditions.
- Loading notifications should describe ongoing work.
- Field validation should remain inline where possible.

Use shared error utilities to prevent internal implementation details from reaching users.

### 10.5 Accessibility

- Use semantic elements.
- Support keyboard navigation.
- Provide accessible labels.
- Maintain visible focus states.
- Use appropriate ARIA attributes when native semantics are insufficient.
- Do not use color as the only indicator of state.

---

## 11. Workflow and Asynchronous Operations

Workflows and asynchronous processes must be reliable under failure.

### 11.1 Workflow design

- Keep steps focused and independently understandable.
- Define inputs and outputs explicitly.
- Make step execution deterministic where possible.
- Handle retries deliberately.
- Preserve execution context.
- Avoid hidden dependencies between steps.

### 11.2 Compensation

For operations that require compensation:

- Define what must be reversed.
- Make compensation behavior explicit.
- Preserve the original failure.
- Handle compensation failures separately.
- Do not assume external side effects can always be reversed.

### 11.3 Events and background work

- Define event payload contracts.
- Make event handlers resilient to duplicate delivery where required.
- Avoid assuming exactly-once delivery.
- Track failed processing.
- Make retries observable.
- Do not silently discard failed events.

When using an outbox pattern, ensure event persistence is consistent with the domain transaction.

---

## 12. Provider and Plugin Standards

Providers and plugins are framework extension points.

### 12.1 Provider contracts

A provider should implement a clearly defined capability contract.

- Keep provider interfaces focused.
- Validate provider configuration.
- Make lifecycle behavior explicit.
- Avoid exposing provider-specific implementation details through generic APIs.
- Handle missing or unsupported capabilities deliberately.

### 12.2 Provider registration

Use the framework's existing registration and resolution mechanisms.

Do not create separate registries for the same capability without a clear architectural reason.

### 12.3 Plugin isolation

Plugins should:

- Declare their dependencies.
- Declare their configuration requirements.
- Use public framework contracts.
- Avoid modifying core internals.
- Clean up resources during teardown.
- Handle initialization failures safely.

A plugin should be independently testable and removable.

### 12.4 Public plugin compatibility

Treat plugin manifests and exported contracts as public APIs.

Changes to them require compatibility consideration and documented migration paths.

---

## 13. Testing Standards

Tests must verify behavior, not merely execute code.

### 13.1 Unit tests

Use unit tests for isolated logic.

Examples:

- Utility functions
- Validation
- Normalization
- Dependency resolution
- Permission evaluation
- Domain calculations

Suggested naming:

```text
*.test.ts
```

### 13.2 Integration tests

Use integration tests for interactions between real components.

Examples:

- Database repositories
- Module registration
- HTTP routes
- Authentication and authorization
- Provider integration
- Link and remote query behavior

Use isolated PGlite or real PostgreSQL where appropriate.

Do not mock away the database behavior that the integration test is supposed to verify.

Suggested naming:

```text
*.integration.test.ts
```

### 13.3 Workflow tests

Test complete workflow behavior.

Verify:

- Successful execution
- Failed steps
- Retry behavior
- Compensation
- Persistence
- Execution state
- Failure recovery

Suggested naming:

```text
*.workflow.test.ts
```

### 13.4 Test quality

- Test observable behavior.
- Include important failure cases.
- Test boundary conditions.
- Avoid brittle implementation-detail assertions.
- Keep tests deterministic.
- Avoid arbitrary sleeps.
- Clean up test resources.
- Do not weaken assertions simply to make tests pass.

### 13.5 Database testing

Integration tests should verify actual persistence behavior.

Test relevant cases such as:

- Create, read, update, and delete
- Constraints
- Relationships
- Transactions
- Rollbacks
- Concurrent operations where relevant
- Migration compatibility

A mocked repository test is not a substitute for a database integration test.

---

## 14. Documentation Standards

Documentation is part of the public developer experience.

Every application, package, and plugin should have a concise README.

A package README should explain:

- What the package does
- When it should be used
- Installation or workspace usage
- Public exports
- Basic usage
- Dependencies or requirements

A plugin README should additionally explain:

- Installation
- Configuration
- Registration
- Required providers or services
- Supported capabilities
- Limitations

A module README should explain:

- Domain responsibility
- Public services and contracts
- Routes, if applicable
- Data ownership
- Extension points
- Usage examples

Documentation must reflect actual implementation. Do not document APIs that do not exist.

---

## 15. Performance and Resource Management

Performance should be considered during design, not only after production problems occur.

- Avoid unnecessary database queries.
- Avoid unbounded collection loading.
- Use pagination for large datasets.
- Avoid repeated expensive computations.
- Release resources during teardown.
- Avoid memory leaks in long-running processes.
- Use caching only with a clear invalidation strategy.
- Avoid premature optimization without evidence.

Performance improvements must preserve correctness.

---

## 16. Security Standards

Security must be enforced at system boundaries.

- Validate all untrusted input.
- Enforce authorization on the server.
- Apply least-privilege access.
- Never expose credentials or secrets.
- Avoid unsafe dynamic execution.
- Prevent sensitive data from entering logs.
- Treat plugin configuration and external provider responses as untrusted.
- Keep dependencies updated.
- Avoid bypassing permission checks for convenience.

Security-sensitive changes should include tests for unauthorized and invalid requests.

---

## 17. Compatibility and Change Management

Before changing a public contract, determine its compatibility impact.

### Internal implementation

Internal functions, private types, and unexported helpers can be refactored when behavior remains correct.

### Public package APIs

Changes to exported functions, types, classes, and package entry points require compatibility review.

Prefer deprecation and migration paths over immediate removal.

### Persistent and external contracts

Treat these as compatibility-sensitive:

- Database schemas
- Migration history
- Configuration keys
- Environment variables
- HTTP response formats
- Plugin manifests
- Provider interfaces
- Event payloads

Breaking changes require an explicit migration strategy and documentation.

---

## 18. Code Review Expectations

A change should be reviewed for more than whether it works locally.

Reviewers should consider:

1. Does it solve the actual requirement?
2. Does it respect module and package boundaries?
3. Does it reuse existing framework capabilities appropriately?
4. Is the public API intuitive and stable?
5. Are errors handled correctly?
6. Are database and transaction boundaries correct?
7. Are security and authorization preserved?
8. Are tests meaningful?
9. Is documentation updated?
10. Does the change introduce unnecessary complexity?

Avoid unrelated refactoring inside feature changes unless it is necessary for correctness.

---

## 19. Automated Quality Gates

Run the repository's configured quality checks before considering a change complete.

```bash
pnpm format:check
pnpm lint
pnpm check:imports
pnpm typecheck
pnpm test:all
pnpm build
```

The exact scripts and their behavior are defined by the monorepo configuration.

Do not bypass failing checks by weakening TypeScript settings, removing meaningful tests, or adding unexplained lint suppressions.

---

## 20. Definition of Done

A change is complete when:

- The requested behavior is implemented.
- Existing architecture and ownership boundaries are respected.
- Public contracts are intentional.
- Errors and edge cases are handled.
- Database integrity is preserved.
- Appropriate tests are added or updated.
- Documentation is updated when necessary.
- Relevant quality checks pass.
- No unrelated breaking changes are introduced.

The goal is not simply to make the current feature work.

The goal is to make ZayJS easier to extend, maintain, test, and operate as the framework grows.
