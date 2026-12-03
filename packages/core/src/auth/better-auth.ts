import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { authTables, type ZayDbClient } from "@zay/db";

export interface ZayAuthOptions {
  dbClient: ZayDbClient<Record<string, unknown>>;
  baseURL?: string;
  secret?: string;
  trustedOrigins?: string[];
}

export interface ZaySessionUser {
  id: string;
  email: string;
  name?: string;
  role?: string;
}

export interface ZayAuthInstance {
  handler(request: Request): Promise<Response>;
  resolveUser(headers: Headers): Promise<ZaySessionUser | null>;
}

/**
 * Configures Better Auth against Zay's PostgreSQL Drizzle client with email/password auth.
 */
export function createZayAuth(options: ZayAuthOptions): ZayAuthInstance {
  const auth = betterAuth({
    basePath: "/auth",
    baseURL: options.baseURL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:9000",
    secret:
      options.secret ??
      process.env.BETTER_AUTH_SECRET ??
      "zay-dev-secret-change-in-production-32chars!",
    trustedOrigins: options.trustedOrigins ?? [
      "http://localhost:5173",
      "http://localhost:3000",
      "http://localhost:9000",
    ],
    database: drizzleAdapter(options.dbClient.db, {
      provider: "pg",
      schema: authTables,
    }),
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "customer",
        },
      },
    },
  });

  return {
    handler(request: Request) {
      return auth.handler(request);
    },
    async resolveUser(headers: Headers): Promise<ZaySessionUser | null> {
      try {
        const session = await auth.api.getSession({ headers });
        if (!session?.user) return null;
        const rawUser = session.user as {
          id: string;
          email: string;
          name?: string;
          role?: string;
        };
        return {
          id: rawUser.id,
          email: rawUser.email,
          name: rawUser.name,
          role: rawUser.role ?? "customer",
        };
      } catch {
        return null;
      }
    },
  };
}
