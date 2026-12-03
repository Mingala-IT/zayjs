/**
 * In-memory map tracking soft-deletion timestamps alongside records so
 * `InMemory*Repository` adapters match `Postgres*Repository` `deletedAt` semantics.
 */
export class SoftDeletableMemoryMap<T> {
  private readonly store = new Map<string, { data: T; deletedAt: Date | null }>();

  get size(): number {
    return this.values().length;
  }

  set(id: string, data: T): void {
    this.store.set(id, { data, deletedAt: null });
  }

  get(id: string): T | undefined {
    const entry = this.store.get(id);
    return entry && entry.deletedAt === null ? entry.data : undefined;
  }

  getEntry(id: string): { data: T; deletedAt: Date | null } | undefined {
    return this.store.get(id);
  }

  values(): T[] {
    const out: T[] = [];
    for (const entry of this.store.values()) {
      if (entry.deletedAt === null) {
        out.push(entry.data);
      }
    }
    return out;
  }

  allValues(): T[] {
    return Array.from(this.store.values(), (entry) => entry.data);
  }

  softDelete(id: string): boolean {
    const entry = this.store.get(id);
    if (!entry || entry.deletedAt !== null) {
      return false;
    }
    entry.deletedAt = new Date();
    return true;
  }

  hardDelete(id: string): boolean {
    return this.store.delete(id);
  }
}
