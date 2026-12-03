import type {
  RemoteQueryAdapter,
  RemoteQueryEngineLike,
  RemoteQueryGraphRequest,
} from "@zay/types";
import type { LinkRegistry } from "./link-registry.js";

function projectFields(
  record: Record<string, unknown>,
  fields?: string[],
): Record<string, unknown> {
  if (!fields || fields.length === 0) {
    return { ...record };
  }
  const projected: Record<string, unknown> = {};
  for (const field of fields) {
    if (field in record) {
      projected[field] = record[field];
    }
  }
  return projected;
}

/**
 * Cross-module read engine enforcing Zay's Domain Isolation Rule.
 *
 * Modules register their own read adapters; `graph()` fetches base entities and
 * hydrates linked entities exclusively through registered `defineLink` pivots.
 */
export class RemoteQueryEngine implements RemoteQueryEngineLike {
  private readonly adapters = new Map<string, RemoteQueryAdapter>();

  constructor(private readonly linkRegistry: LinkRegistry) {}

  registerAdapter(adapter: RemoteQueryAdapter): void {
    this.adapters.set(adapter.entity, adapter);
  }

  async graph<TRecord extends Record<string, unknown> = Record<string, unknown>>(
    request: RemoteQueryGraphRequest,
  ): Promise<TRecord[]> {
    const baseAdapter = this.adapters.get(request.entity);
    if (!baseAdapter) {
      throw new Error(
        `No RemoteQueryAdapter registered for entity "${request.entity}"`,
      );
    }

    const baseRecords = await baseAdapter.findAll(request.filters);
    if (baseRecords.length === 0) {
      return [];
    }

    const results = baseRecords.map((rec) => projectFields(rec, request.fields));
    const linkEntities = request.links ?? [];

    if (linkEntities.length === 0) {
      return results as TRecord[];
    }

    const sourceIds = baseRecords
      .map((r) => String(r.id ?? ""))
      .filter((id) => id.length > 0);

    for (const targetEntity of linkEntities) {
      const targetAdapter = this.adapters.get(targetEntity);
      if (!targetAdapter) {
        throw new Error(
          `No RemoteQueryAdapter registered for linked entity "${targetEntity}"`,
        );
      }

      const { link, map } = await this.linkRegistry.findLinkedIds(
        request.entity,
        targetEntity,
        sourceIds,
      );

      const allTargetIds = Array.from(
        new Set(Array.from(map.values()).flat()),
      );
      const targetRecords =
        allTargetIds.length > 0
          ? await targetAdapter.findByIds(allTargetIds)
          : [];
      const targetById = new Map<string, Record<string, unknown>>();
      for (const rec of targetRecords) {
        if (rec.id !== undefined) {
          targetById.set(String(rec.id), rec);
        }
      }

      for (let i = 0; i < baseRecords.length; i++) {
        const sourceId = String(baseRecords[i]?.id ?? "");
        const linkedIds = map.get(sourceId) ?? [];
        const hydrated = linkedIds
          .map((id) => targetById.get(id))
          .filter((r): r is Record<string, unknown> => r !== undefined);

        const targetObj = results[i];
        if (targetObj) {
          targetObj[targetEntity] = link.isList ? hydrated : (hydrated[0] ?? null);
        }
      }
    }

    return results as TRecord[];
  }
}

export function createRemoteQuery(linkRegistry: LinkRegistry): RemoteQueryEngine {
  return new RemoteQueryEngine(linkRegistry);
}
