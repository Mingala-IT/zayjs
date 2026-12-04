import type { LinkRecord, ModuleLinkDefinition } from "@zay/types";
import { generateEntityId } from "../id.js";

export interface LinkStore {
  create(
    link: ModuleLinkDefinition,
    leftId: string,
    rightId: string,
    metadata?: Record<string, unknown>,
  ): Promise<LinkRecord>;
  dismiss(link: ModuleLinkDefinition, leftId: string, rightId: string): Promise<boolean>;
  findByLeftIds(link: ModuleLinkDefinition, leftIds: string[]): Promise<LinkRecord[]>;
  findByRightIds(link: ModuleLinkDefinition, rightIds: string[]): Promise<LinkRecord[]>;
}

/**
 * In-memory link store used by default in unit tests and lightweight runtimes.
 * Production PostgreSQL persistence can plug into LinkStore backed by Drizzle.
 */
export class InMemoryLinkStore implements LinkStore {
  private readonly records = new Map<string, LinkRecord[]>();

  async create(
    link: ModuleLinkDefinition,
    leftId: string,
    rightId: string,
    metadata?: Record<string, unknown>,
  ): Promise<LinkRecord> {
    const list = this.records.get(link.tableName) ?? [];

    if (!link.isList) {
      const now = new Date();
      for (const r of list) {
        if (r.leftId === leftId && r.rightId !== rightId && r.deletedAt === null) {
          r.deletedAt = now;
        }
      }
    }

    const existing = list.find(
      (r) => r.leftId === leftId && r.rightId === rightId,
    );
    if (existing) {
      existing.deletedAt = null;
      if (metadata !== undefined) {
        existing.metadata = metadata;
      }
      return { ...existing };
    }

    const record: LinkRecord = {
      id: generateEntityId("lnk"),
      leftId,
      rightId,
      metadata,
      createdAt: new Date(),
      deletedAt: null,
    };
    list.push(record);
    this.records.set(link.tableName, list);
    return { ...record };
  }

  async dismiss(
    link: ModuleLinkDefinition,
    leftId: string,
    rightId: string,
  ): Promise<boolean> {
    const list = this.records.get(link.tableName);
    if (!list) return false;
    const match = list.find(
      (r) => r.leftId === leftId && r.rightId === rightId && r.deletedAt === null,
    );
    if (!match) return false;
    match.deletedAt = new Date();
    return true;
  }

  async findByLeftIds(
    link: ModuleLinkDefinition,
    leftIds: string[],
  ): Promise<LinkRecord[]> {
    const idSet = new Set(leftIds);
    const list = this.records.get(link.tableName) ?? [];
    return list.filter((r) => r.deletedAt === null && idSet.has(r.leftId));
  }

  async findByRightIds(
    link: ModuleLinkDefinition,
    rightIds: string[],
  ): Promise<LinkRecord[]> {
    const idSet = new Set(rightIds);
    const list = this.records.get(link.tableName) ?? [];
    return list.filter((r) => r.deletedAt === null && idSet.has(r.rightId));
  }
}

export class LinkRegistry {
  private readonly definitions = new Map<string, ModuleLinkDefinition>();
  private readonly store: LinkStore;

  constructor(store?: LinkStore) {
    this.store = store ?? new InMemoryLinkStore();
  }

  register(link: ModuleLinkDefinition): void {
    this.definitions.set(link.tableName, link);
  }

  list(): ModuleLinkDefinition[] {
    return Array.from(this.definitions.values());
  }

  getTables(): Record<string, unknown> {
    const tables: Record<string, unknown> = {};
    for (const def of this.definitions.values()) {
      tables[def.tableName] = def.table;
    }
    return tables;
  }

  findLinkBetween(
    sourceEntity: string,
    targetEntity: string,
  ): { link: ModuleLinkDefinition; direction: "forward" | "reverse" } | undefined {
    for (const def of this.definitions.values()) {
      if (def.left.entity === sourceEntity && def.right.entity === targetEntity) {
        return { link: def, direction: "forward" };
      }
      if (def.right.entity === sourceEntity && def.left.entity === targetEntity) {
        return { link: def, direction: "reverse" };
      }
    }
    return undefined;
  }

  async createLink(
    linkOrTableName: ModuleLinkDefinition | string,
    leftId: string,
    rightId: string,
    metadata?: Record<string, unknown>,
  ): Promise<LinkRecord> {
    const def =
      typeof linkOrTableName === "string"
        ? this.definitions.get(linkOrTableName)
        : linkOrTableName;
    if (!def) {
      throw new Error(`Link "${String(linkOrTableName)}" is not registered`);
    }
    return this.store.create(def, leftId, rightId, metadata);
  }

  async dismissLink(
    linkOrTableName: ModuleLinkDefinition | string,
    leftId: string,
    rightId: string,
  ): Promise<boolean> {
    const def =
      typeof linkOrTableName === "string"
        ? this.definitions.get(linkOrTableName)
        : linkOrTableName;
    if (!def) {
      throw new Error(`Link "${String(linkOrTableName)}" is not registered`);
    }
    return this.store.dismiss(def, leftId, rightId);
  }

  async findLinkedIds(
    sourceEntity: string,
    targetEntity: string,
    sourceIds: string[],
  ): Promise<{
    link: ModuleLinkDefinition;
    map: Map<string, string[]>;
  }> {
    const { link, recordsBySource } = await this.findLinkedRecords(
      sourceEntity,
      targetEntity,
      sourceIds,
    );
    const map = new Map<string, string[]>();
    for (const [fromId, recs] of recordsBySource.entries()) {
      map.set(
        fromId,
        recs.map((r) => (r.leftId === fromId ? r.rightId : r.leftId)),
      );
    }
    return { link, map };
  }

  async findLinkedRecords(
    sourceEntity: string,
    targetEntity: string,
    sourceIds: string[],
  ): Promise<{
    link: ModuleLinkDefinition;
    direction: "forward" | "reverse";
    recordsBySource: Map<string, LinkRecord[]>;
  }> {
    const found = this.findLinkBetween(sourceEntity, targetEntity);
    if (!found) {
      throw new Error(
        `No registered link connects "${sourceEntity}" and "${targetEntity}"`,
      );
    }

    const { link, direction } = found;
    const rows =
      direction === "forward"
        ? await this.store.findByLeftIds(link, sourceIds)
        : await this.store.findByRightIds(link, sourceIds);

    const recordsBySource = new Map<string, LinkRecord[]>();
    for (const row of rows) {
      const fromId = direction === "forward" ? row.leftId : row.rightId;
      const existing = recordsBySource.get(fromId) ?? [];
      existing.push(row);
      recordsBySource.set(fromId, existing);
    }

    return { link, direction, recordsBySource };
  }
}
