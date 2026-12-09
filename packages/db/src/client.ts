import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";
import { allCoreTables } from "./schemas/index.js";

export interface ZayQueryClient {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  exec?(sql: string): Promise<void>;
  release(): void;
}

export interface ZayQueryExecutor {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  exec?(sql: string): Promise<void>;
  connect?(): Promise<ZayQueryClient>;
}

export interface ZayDbPoolOptions {
  /** Maximum number of clients in the PostgreSQL pool. */
  max?: number;
  /** Milliseconds a client must sit idle before being closed. */
  idleTimeoutMillis?: number;
  /** Milliseconds to wait when connecting a new client. */
  connectionTimeoutMillis?: number;
  /** SSL configuration passed directly to `pg.Pool`. */
  ssl?: PoolConfig["ssl"];
  /** Handler invoked on unexpected idle PostgreSQL pool errors (prevents unhandled crashes). */
  onPoolError?: (error: Error) => void;
}

export interface ZayDbClient<TSchema extends Record<string, unknown> = Record<string, unknown>> {
  readonly pool: ZayQueryExecutor;
  readonly db: NodePgDatabase<TSchema>;
  close(): Promise<void>;
}

export function createDbClient<TSchema extends Record<string, unknown> = typeof allCoreTables>(
  connectionString: string,
  schema?: TSchema,
  options?: ZayDbPoolOptions,
): ZayDbClient<TSchema> {
  const pool = new Pool({
    connectionString,
    ...(options?.max !== undefined ? { max: options.max } : {}),
    ...(options?.idleTimeoutMillis !== undefined
      ? { idleTimeoutMillis: options.idleTimeoutMillis }
      : {}),
    ...(options?.connectionTimeoutMillis !== undefined
      ? { connectionTimeoutMillis: options.connectionTimeoutMillis }
      : {}),
    ...(options?.ssl !== undefined ? { ssl: options.ssl } : {}),
  });

  pool.on(
    "error",
    options?.onPoolError ??
      ((err: Error) => {
        console.error("[zay:db] Unexpected PostgreSQL pool error:", err);
      }),
  );

  const mergedSchema = (schema ?? allCoreTables) as TSchema;
  const db = drizzle(pool, { schema: mergedSchema });

  return {
    pool: {
      query: (sql: string, params?: unknown[]) => pool.query(sql, params),
      async exec(sql: string): Promise<void> {
        await pool.query(sql);
      },
      async connect(): Promise<ZayQueryClient> {
        const client = await pool.connect();
        return {
          query: (sql: string, params?: unknown[]) => client.query(sql, params),
          async exec(sql: string): Promise<void> {
            await client.query(sql);
          },
          release: () => client.release(),
        };
      },
    },
    db,
    async close() {
      await pool.end();
    },
  };
}
