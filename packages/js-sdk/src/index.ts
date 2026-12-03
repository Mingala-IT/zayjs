import { ZayHttpClient, type ZaySDKConfig } from "./client.js";
import { createAdminNamespace, type AdminNamespace } from "./namespaces/admin.js";
import { createAuthNamespace, type AuthNamespace } from "./namespaces/auth.js";
import { createStoreNamespace, type StoreNamespace } from "./namespaces/store.js";

export * from "./auth-strategy.js";
export * from "./client.js";
export * from "./idempotency.js";
export * from "./namespaces/admin.js";
export * from "./namespaces/auth.js";
export * from "./namespaces/store.js";

export class ZaySDK {
  readonly client: ZayHttpClient;
  readonly auth: AuthNamespace;
  readonly store: StoreNamespace;
  readonly admin: AdminNamespace;

  constructor(config: ZaySDKConfig) {
    this.client = new ZayHttpClient(config);
    this.auth = createAuthNamespace(this.client);
    this.store = createStoreNamespace(this.client);
    this.admin = createAdminNamespace(this.client);
  }
}

export function createZaySDK(config: ZaySDKConfig): ZaySDK {
  return new ZaySDK(config);
}
