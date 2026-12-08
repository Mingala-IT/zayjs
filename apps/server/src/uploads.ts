import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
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
 * when using the default `LocalDiskStorageProvider`.
 */
export function createLocalUploadsRouter(uploadsDir: string): Hono {
  const uploadsRoot = resolve(uploadsDir);
  const router = new Hono();

  router.get("/*", async (c) => {
    const rel = c.req.path.replace(/^\/uploads\/+/, "");
    const abs = resolve(uploadsRoot, rel);
    if (!abs.startsWith(`${uploadsRoot}/`)) {
      return c.text("Forbidden", 403);
    }
    try {
      const data = await readFile(abs);
      const mime = MIME_BY_EXT[extname(abs).toLowerCase()] ?? "application/octet-stream";
      return new Response(data, { headers: { "Content-Type": mime } });
    } catch {
      return c.text("Not Found", 404);
    }
  });

  return router;
}
