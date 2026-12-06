import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { allCoreTables } from "./schemas/index.js";

export interface ZayQueryClient {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  release(): void;
}

export interface ZayQueryExecutor {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  connect?(): Promise<ZayQueryClient>;
}

export interface ZayDbClient<TSchema extends Record<string, unknown> = Record<string, unknown>> {
  readonly pool: ZayQueryExecutor;
  readonly db: NodePgDatabase<TSchema>;
  close(): Promise<void>;
}

export function createDbClient<
  TSchema extends Record<string, unknown> = typeof allCoreTables,
>(connectionString: string, schema?: TSchema): ZayDbClient<TSchema> {
  const pool = new Pool({ connectionString });
  const mergedSchema = (schema ?? allCoreTables) as TSchema;
  const db = drizzle(pool, { schema: mergedSchema });

  return {
    pool: {
      query: (sql: string, params?: unknown[]) => pool.query(sql, params),
      async connect(): Promise<ZayQueryClient> {
        const client = await pool.connect();
        return {
          query: (sql: string, params?: unknown[]) => client.query(sql, params),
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
