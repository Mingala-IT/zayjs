export interface PluginTemplateOptions {
  packageName: string;
  slug: string;
  camelName: string;
}

export function renderPluginFiles(opts: PluginTemplateOptions): Record<string, string> {
  return {
    "AGENTS.md": `# ${opts.packageName} Plugin Guide

This plugin targets the **Zay** headless commerce framework (\`@zay/core\`, \`@zay/types\`, \`@zay/db\`, \`@zay/admin-sdk\`).

## Architectural Rules
- **Domain Isolation**: Never import internal Drizzle tables from another module; declare cross-module links with \`defineLink(...)\` and read via \`ctx.remoteQuery.graph(...)\`.
- **RBAC Required**: Every \`/admin/*\` route mounted by this plugin must declare a permission and guard it with \`requirePermission(ctx.rbac, "<resource>:<action>")\`.
- **Import Conventions**: Import framework APIs from package exports (\`@zay/core\`, \`@zay/module-sdk\`, \`@zay/types\`, \`@zay/admin-sdk\`), use \`import type\` for type-only imports, and avoid deep \`../../\` relative paths.
- **Clean-Room TypeScript**: Keep all code original, typed, and self-contained so merchants can install it via \`zay.config.ts\`.

## Verification
\`\`\`bash
pnpm build
pnpm typecheck
\`\`\`
`,
    "package.json": JSON.stringify(
      {
        name: opts.packageName,
        version: "0.1.0",
        type: "module",
        main: "./dist/index.js",
        types: "./dist/index.d.ts",
        exports: {
          ".": {
            types: "./dist/index.d.ts",
            import: "./dist/index.js",
          },
          "./admin": {
            types: "./dist/admin.d.ts",
            import: "./dist/admin.js",
          },
        },
        files: ["dist"],
        scripts: {
          build: "tsup",
          typecheck: "tsc --noEmit",
        },
        peerDependencies: {
          "@zay/admin-sdk": "^0.1.0",
          "@zay/core": "^0.1.0",
          "@zay/db": "^0.1.0",
          "@zay/types": "^0.1.0",
          hono: "^4.6.0",
          react: ">=19.0.0",
        },
        devDependencies: {
          tsup: "^8.3.5",
          typescript: "^5.7.3",
        },
      },
      null,
      2,
    ),
    "tsconfig.json": JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          module: "ESNext",
          moduleResolution: "bundler",
          jsx: "react-jsx",
          strict: true,
          declaration: true,
          skipLibCheck: true,
        },
        include: ["src"],
      },
      null,
      2,
    ),
    "tsup.config.ts": `import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/admin.tsx"],
  format: ["esm"],
  dts: true,
  clean: true,
  external: ["@zay/core", "@zay/db", "@zay/types", "@zay/admin-sdk", "hono", "react"],
});
`,
    "src/index.ts": `import { Hono } from "hono";
import { requirePermission, type ZayHonoEnv } from "@zay/core";
import { definePlugin } from "@zay/types";

export interface ${opts.camelName}Options {
  enabled?: boolean;
}

export function ${opts.camelName}Plugin(options: ${opts.camelName}Options = {}) {
  return definePlugin<Hono<ZayHonoEnv>>({
    name: "${opts.packageName}",
    version: "0.1.0",
    description: "Custom Zay commerce plugin",
    permissions: [
      {
        key: "${opts.slug}:read",
        description: "Read ${opts.slug} data in Admin",
        module: "${opts.slug}",
      },
    ],
    setup(ctx) {
      if (options.enabled === false) return;

      const storeRouter = new Hono<ZayHonoEnv>();
      storeRouter.get("/ping", (c) => c.json({ plugin: "${opts.packageName}", ok: true }));
      ctx.mountStoreRouter("/${opts.slug}", storeRouter);

      const adminRouter = new Hono<ZayHonoEnv>();
      adminRouter.get(
        "/status",
        requirePermission(ctx.rbac, "${opts.slug}:read"),
        (c) => c.json({ plugin: "${opts.packageName}", status: "active" }),
      );
      ctx.mountAdminRouter("/${opts.slug}", adminRouter);

      ctx.events.subscribe("order.placed", (payload) => {
        console.info("[${opts.packageName}] order.placed:", payload.orderId);
      });
    },
  });
}
`,
    "src/admin.tsx": `import { defineAdminExtension } from "@zay/admin-sdk";
import type { AdminWidgetProps } from "@zay/types";

function SampleOrderWidget({ context }: AdminWidgetProps) {
  return (
    <div style={{ padding: "1rem", borderRadius: "0.75rem", background: "#f8fafc" }}>
      <strong>${opts.packageName}</strong>
      <p style={{ margin: "0.25rem 0 0", fontSize: "0.875rem", color: "#475569" }}>
        Order context: {String(context?.orderId ?? "preview")}
      </p>
    </div>
  );
}

export const adminExtension = defineAdminExtension({
  pluginName: "${opts.packageName}",
  widgets: [
    {
      id: "${opts.slug}-order-widget",
      zone: "order.details.after",
      order: 50,
      requiredPermission: "${opts.slug}:read",
      component: SampleOrderWidget,
    },
  ],
});
`,
  };
}
