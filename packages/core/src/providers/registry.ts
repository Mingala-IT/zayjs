import type { ProviderKind, ProviderMap, ProviderRegistryLike } from "@zay/types";

export class ProviderRegistry implements ProviderRegistryLike {
  private readonly registries: {
    [K in ProviderKind]: Map<string, ProviderMap[K]>;
  } = {
    payment: new Map(),
    fulfillment: new Map(),
    tax: new Map(),
    storage: new Map(),
    notification: new Map(),
  };

  private readonly defaults: Partial<Record<ProviderKind, string>> = {};

  register<K extends ProviderKind>(kind: K, provider: ProviderMap[K]): void {
    this.registries[kind].set(provider.id, provider);
    if (!this.defaults[kind]) {
      this.defaults[kind] = provider.id;
    }
  }

  setDefault<K extends ProviderKind>(kind: K, id: string): void {
    if (!this.registries[kind].has(id)) {
      throw new Error(
        `Cannot set default "${kind}" provider to "${id}": provider is not registered`,
      );
    }
    this.defaults[kind] = id;
  }

  get<K extends ProviderKind>(kind: K, id?: string): ProviderMap[K] {
    const resolvedId = id ?? this.defaults[kind];
    if (!resolvedId) {
      throw new Error(`No "${kind}" provider is registered`);
    }
    const provider = this.registries[kind].get(resolvedId);
    if (!provider) {
      throw new Error(`Provider "${resolvedId}" not found for kind "${kind}"`);
    }
    return provider;
  }

  list(): Record<ProviderKind, string[]> {
    return {
      payment: Array.from(this.registries.payment.keys()),
      fulfillment: Array.from(this.registries.fulfillment.keys()),
      tax: Array.from(this.registries.tax.keys()),
      storage: Array.from(this.registries.storage.keys()),
      notification: Array.from(this.registries.notification.keys()),
    };
  }
}
