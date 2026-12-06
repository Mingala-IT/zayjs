import type { LinkRecord, ModuleLinkDefinition } from "@zay/types";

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

export class LinkRegistry {
  private readonly definitions = new Map<string, ModuleLinkDefinition>();
  private readonly store: LinkStore;

  constructor(store: LinkStore) {
    this.store = store;
  }

  register(link: ModuleLinkDefinition): void {
    this.definitions.set(link.tableName, link);
  }

  unregister(tableName: string): boolean {
    return this.definitions.delete(tableName);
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
