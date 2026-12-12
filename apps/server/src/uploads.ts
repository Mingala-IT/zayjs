import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { Hono } from "hono";

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json",
};

/**
 * Serves locally uploaded assets under `/uploads/*` with path-traversal protection
 * and sandboxed response headers when using the default `LocalDiskStorageProvider`.
 */
export function createLocalUploadsRouter(uploadsDir: string): Hono {
  const uploadsRoot = resolve(uploadsDir);
  const uploadsPrefix = uploadsRoot.endsWith(sep) ? uploadsRoot : `${uploadsRoot}${sep}`;
  const router = new Hono();

  router.get("/*", async (c) => {
    const rawRel = c.req.path.replace(/^\/uploads\/+/, "");
    let rel: string;
    try {
      rel = decodeURIComponent(rawRel);
    } catch {
      return c.text("Bad Request", 400);
    }
    if (!rel || rel.includes("\0")) {
      return c.text("Forbidden", 403);
    }

    const abs = resolve(uploadsRoot, rel);
    if (!abs.startsWith(uploadsPrefix)) {
      return c.text("Forbidden", 403);
    }
    try {
      const data = await readFile(abs);
      const mime = MIME_BY_EXT[extname(abs).toLowerCase()] ?? "application/octet-stream";
      return new Response(data, {
        headers: {
          "Content-Type": mime,
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'none'; sandbox",
          "Cache-Control": "public, max-age=3600",
        },
      });
    } catch {
      return c.text("Not Found", 404);
    }
  });

  return router;
}
