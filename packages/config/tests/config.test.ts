import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULTS,
  createTrustedOriginsResolver,
  isPrivateLanOrigin,
  loadEnv,
  resolveClientApiUrl,
  resolveCorsOrigin,
} from "../src/index.js";

describe("@zay/config", () => {
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("loads centralized defaults when env is empty", () => {
    const env = loadEnv({});
    expect(env.nodeEnv).toBe("development");
    expect(env.isProduction).toBe(false);
    expect(env.port).toBe(DEFAULTS.serverPort);
    expect(env.adminPort).toBe(DEFAULTS.adminPort);
    expect(env.storefrontPort).toBe(DEFAULTS.storefrontPort);
    expect(env.databaseUrl).toBe(DEFAULTS.databaseUrl);
    expect(env.redisUrl).toBeUndefined();
    expect(env.workerMode).toBe("all");
    expect(env.authBaseUrl).toBe("http://localhost:9000");
    expect(env.authSecret).toBe(DEFAULTS.authSecret);
    expect(env.corsOrigins).toEqual(["http://localhost:5173", "http://localhost:3000"]);
    expect(env.allowLanOrigins).toBe(true);
  });

  it("respects custom ports, origins, REDIS_URL, WORKER_MODE, and production LAN lockdown", () => {
    const env = loadEnv({
      NODE_ENV: "production",
      PORT: "9100",
      REDIS_URL: "redis://redis-main:6379",
      WORKER_MODE: "worker",
      CORS_ORIGINS: "https://shop.example.com/, https://admin.example.com",
      AUTH_URL: "https://api.example.com",
      AUTH_SECRET: "super-secure-production-secret-32chars",
    });

    expect(env.isProduction).toBe(true);
    expect(env.port).toBe(9100);
    expect(env.redisUrl).toBe("redis://redis-main:6379");
    expect(env.workerMode).toBe("worker");
    expect(env.corsOrigins).toEqual(["https://shop.example.com", "https://admin.example.com"]);
    expect(env.authBaseUrl).toBe("https://api.example.com");
    expect(env.allowLanOrigins).toBe(false);

    // REDIS_URL is optional in production when running single-node without @zay/queue-bullmq
    const prodNoRedis = loadEnv({
      NODE_ENV: "production",
      AUTH_SECRET: "super-secure-production-secret-32chars",
    });
    expect(prodNoRedis.redisUrl).toBeUndefined();
  });


  it("identifies private LAN origins and rejects public ones", () => {
    expect(isPrivateLanOrigin("http://localhost:3000")).toBe(true);
    expect(isPrivateLanOrigin("http://127.0.0.1:5173")).toBe(true);
    expect(isPrivateLanOrigin("http://192.168.1.42:3000")).toBe(true);
    expect(isPrivateLanOrigin("http://10.0.0.5:5173")).toBe(true);
    expect(isPrivateLanOrigin("http://172.16.8.9:3000")).toBe(true);
    expect(isPrivateLanOrigin("http://macbook.local:3000")).toBe(true);

    expect(isPrivateLanOrigin("http://172.32.0.1:3000")).toBe(false);
    expect(isPrivateLanOrigin("https://evil.example.com")).toBe(false);
    expect(isPrivateLanOrigin("not-a-url")).toBe(false);
  });

  it("resolves CORS and Better Auth trusted origins for LAN in dev only", () => {
    const configured = ["http://localhost:3000", "http://localhost:5173"];

    expect(resolveCorsOrigin("http://192.168.1.25:3000", configured, true)).toBe(
      "http://192.168.1.25:3000",
    );
    expect(resolveCorsOrigin("http://192.168.1.25:3000", configured, false)).toBeNull();
    expect(resolveCorsOrigin("https://evil.example.com", configured, true)).toBeNull();

    const resolver = createTrustedOriginsResolver(configured, true);
    const lanReq = new Request("http://192.168.1.25:9000/auth/sign-in/email", {
      headers: { origin: "http://192.168.1.25:3000" },
    });
    expect(resolver(lanReq)).toContain("http://192.168.1.25:3000");

    const prodResolver = createTrustedOriginsResolver(configured, false);
    expect(prodResolver(lanReq)).not.toContain("http://192.168.1.25:3000");
  });

  it("resolves client API URL across explicit override, browser LAN, and SSR", () => {
    expect(resolveClientApiUrl("https://api.zay.dev/")).toBe("https://api.zay.dev");
    expect(resolveClientApiUrl(undefined)).toBe("http://localhost:9000");

    (globalThis as { window?: unknown }).window = {
      location: { protocol: "http:", hostname: "192.168.1.25" },
    };
    expect(resolveClientApiUrl(undefined)).toBe("http://192.168.1.25:9000");
    expect(resolveClientApiUrl("http://custom.local:9999")).toBe("http://custom.local:9999");
  });
});
