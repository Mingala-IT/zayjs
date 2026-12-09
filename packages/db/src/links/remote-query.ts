import type {
  RemoteQueryAdapter,
  RemoteQueryEngineLike,
  RemoteQueryGraphRequest,
  RemoteQueryGraphResult,
  RemoteQueryLimits,
  RemoteQueryLinkConfig,
  RemoteQueryPagination,
  RemoteQuerySortOrder,
} from "@zay/types";
import type { LinkRegistry } from "./link-registry.js";
import {
  applyFields,
  cloneRecordShallow,
  isPlainObject,
  matchesFilters,
  paginateRecords,
  sortRecords,
} from "./remote-query-filters.js";

const DEFAULT_REMOTE_QUERY_LIMITS: RemoteQueryLimits = {
  maxDepth: 5,
  maxLimit: 200,
  maxLinkBranches: 15,
};

const RELATION_BATCH_SIZE = 500;

export class RemoteQueryLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RemoteQueryLimitError";
  }
}

function measureLinkTree(
  nodes: Map<string, LinkTreeNode>,
  currentDepth = 1,
): { maxDepth: number; totalBranches: number } {
  let maxDepth = 0;
  let totalBranches = 0;
  for (const node of nodes.values()) {
    totalBranches += 1;
    maxDepth = Math.max(maxDepth, currentDepth);
    if (node.children.size > 0) {
      const child = measureLinkTree(node.children, currentDepth + 1);
      maxDepth = Math.max(maxDepth, child.maxDepth);
      totalBranches += child.totalBranches;
    }
  }
  return { maxDepth, totalBranches };
}

interface LinkTreeNode {
  segment: string;
  filters?: Record<string, unknown>;
  sort?: Record<string, RemoteQuerySortOrder>;
  pagination?: RemoteQueryPagination;
  fields?: string[];
  children: Map<string, LinkTreeNode>;
}

function buildLinkTree(links?: Array<string | RemoteQueryLinkConfig>): Map<string, LinkTreeNode> {
  const root = new Map<string, LinkTreeNode>();
  if (!links || links.length === 0) return root;

  for (const entry of links) {
    const rawPath = typeof entry === "string" ? entry : entry.path;
    const config: Omit<RemoteQueryLinkConfig, "path"> = typeof entry === "string" ? {} : entry;
    const segments = rawPath
      .split(".")
      .map((s) => s.trim())
      .filter(Boolean);
    if (segments.length === 0) continue;

    let levelMap = root;
    let currentNode: LinkTreeNode | undefined;
    for (const segment of segments) {
      currentNode = levelMap.get(segment);
      if (!currentNode) {
        currentNode = { segment, children: new Map() };
        levelMap.set(segment, currentNode);
      }
      levelMap = currentNode.children;
    }

    if (currentNode) {
      if (config.filters) {
        currentNode.filters = { ...(currentNode.filters ?? {}), ...config.filters };
      }
      if (config.sort) {
        currentNode.sort = { ...(currentNode.sort ?? {}), ...config.sort };
      }
      if (config.pagination) {
        currentNode.pagination = config.pagination;
      }
      if (config.fields) {
        currentNode.fields = [...(currentNode.fields ?? []), ...config.fields];
      }
    }
  }

  return root;
}

/**
 * Cross-module read engine (RemoteQuery v2) enforcing Zay's Domain Isolation Rule.
 *
 * Modules register their own read adapters; `graph()` and `graphWithCount()`
 * traverse multi-hop `defineLink` pivots and declared embedded relations while
 * supporting operator filtering, dot-path projection, multi-key sorting, and pagination.
 */
export class RemoteQueryEngine implements RemoteQueryEngineLike {
  private readonly adapters = new Map<string, RemoteQueryAdapter>();
  private readonly limits: RemoteQueryLimits;

  constructor(
    private readonly linkRegistry: LinkRegistry,
    limits: Partial<RemoteQueryLimits> = {},
  ) {
    this.limits = { ...DEFAULT_REMOTE_QUERY_LIMITS, ...limits };
  }

  registerAdapter(adapter: RemoteQueryAdapter): void {
    this.adapters.set(adapter.entity, adapter);
  }

  async graph<TRecord extends Record<string, unknown> = Record<string, unknown>>(
    request: RemoteQueryGraphRequest,
  ): Promise<TRecord[]> {
    const res = await this.graphWithCount<TRecord>(request);
    return res.data;
  }

  async graphWithCount<TRecord extends Record<string, unknown> = Record<string, unknown>>(
    request: RemoteQueryGraphRequest,
  ): Promise<RemoteQueryGraphResult<TRecord>> {
    const baseAdapter = this.adapters.get(request.entity);
    if (!baseAdapter) {
      throw new Error(`No RemoteQueryAdapter registered for entity "${request.entity}"`);
    }

    if (
      request.pagination?.limit !== undefined &&
      request.pagination.limit > this.limits.maxLimit
    ) {
      throw new RemoteQueryLimitError(
        `Requested pagination limit (${request.pagination.limit}) exceeds maxLimit (${this.limits.maxLimit})`,
      );
    }

    const linkTree = buildLinkTree(request.links);
    const { maxDepth, totalBranches } = measureLinkTree(linkTree);
    if (maxDepth > this.limits.maxDepth) {
      throw new RemoteQueryLimitError(
        `Link traversal depth (${maxDepth}) exceeds maxDepth (${this.limits.maxDepth})`,
      );
    }
    if (totalBranches > this.limits.maxLinkBranches) {
      throw new RemoteQueryLimitError(
        `Link branch count (${totalBranches}) exceeds maxLinkBranches (${this.limits.maxLinkBranches})`,
      );
    }

    const linkRootNames = new Set(linkTree.keys());

    const preFilters: Record<string, unknown> = {};
    const postFilters: Record<string, unknown> = {};
    if (request.filters) {
      for (const [key, val] of Object.entries(request.filters)) {
        const rootSegment = key.split(".")[0] ?? key;
        if (linkRootNames.has(rootSegment)) {
          postFilters[key] = val;
        } else {
          preFilters[key] = val;
        }
      }
    }

    const hasPostFilters = Object.keys(postFilters).length > 0;
    const hasLinkedSort = Boolean(
      request.sort &&
        Object.keys(request.sort).some((key) => {
          const rootSegment = key.split(".")[0] ?? key;
          return key.includes(".") || linkRootNames.has(rootSegment);
        }),
    );

    const canPushdown = Boolean(baseAdapter.query) && !hasPostFilters && !hasLinkedSort;

    let totalCount: number;
    let pagedRecords: Record<string, unknown>[];

    if (canPushdown && baseAdapter.query) {
      const [rows, pushedCount] = await Promise.all([
        baseAdapter.query({
          filters: Object.keys(preFilters).length > 0 ? preFilters : undefined,
          sort: request.sort,
          pagination: request.pagination,
        }),
        baseAdapter.count
          ? baseAdapter.count(Object.keys(preFilters).length > 0 ? preFilters : undefined)
          : Promise.resolve<number | null>(null),
      ]);

      pagedRecords = rows.map((rec) => cloneRecordShallow(rec));
      totalCount = pushedCount ?? pagedRecords.length;

      if (pagedRecords.length > 0 && linkTree.size > 0) {
        await this.hydrateNodes(
          request.entity,
          pagedRecords,
          linkTree,
          new Set([request.entity]),
          0,
        );
      }
    } else {
      const fetched = await baseAdapter.findAll(
        Object.keys(preFilters).length > 0 ? preFilters : request.filters,
      );
      let workingRecords = fetched
        .filter((rec) => matchesFilters(rec, preFilters))
        .map((rec) => cloneRecordShallow(rec));

      if (workingRecords.length > 0 && linkTree.size > 0) {
        await this.hydrateNodes(
          request.entity,
          workingRecords,
          linkTree,
          new Set([request.entity]),
          0,
        );
      }

      if (hasPostFilters) {
        workingRecords = workingRecords.filter((rec) => matchesFilters(rec, postFilters));
      }

      workingRecords = sortRecords(workingRecords, request.sort);
      totalCount = workingRecords.length;
      pagedRecords = paginateRecords(workingRecords, request.pagination);
    }

    const preservedLinkKeys = linkRootNames.size > 0 ? linkRootNames : undefined;
    const projected = pagedRecords.map((rec) =>
      applyFields(rec, request.fields, preservedLinkKeys),
    );

    return {
      data: projected as TRecord[],
      metadata: {
        count: totalCount,
        limit: request.pagination?.limit ?? null,
        offset: Math.max(0, request.pagination?.offset ?? 0),
      },
    };
  }

  private async hydrateNodes(
    sourceEntity: string,
    sourceRecords: Record<string, unknown>[],
    nodes: Map<string, LinkTreeNode>,
    visitedEntities: Set<string>,
    depth: number,
  ): Promise<void> {
    if (depth >= this.limits.maxDepth || sourceRecords.length === 0 || nodes.size === 0) {
      return;
    }

    const sourceAdapter = this.adapters.get(sourceEntity);

    for (const node of nodes.values()) {
      const targetEntityFromAlias = sourceAdapter?.embeddedRelations?.[node.segment];
      const hasRegisteredLink = Boolean(
        this.linkRegistry.findLinkBetween(sourceEntity, node.segment),
      );

      if (hasRegisteredLink) {
        await this.hydratePivotHop(sourceEntity, sourceRecords, node, visitedEntities, depth);
      } else {
        const hasEmbeddedData =
          targetEntityFromAlias !== undefined ||
          sourceRecords.some((rec) => rec[node.segment] !== undefined);

        if (!hasEmbeddedData) {
          throw new Error(`No registered link connects "${sourceEntity}" and "${node.segment}"`);
        }

        const embeddedEntity = targetEntityFromAlias ?? node.segment;
        await this.hydrateEmbeddedHop(embeddedEntity, sourceRecords, node, visitedEntities, depth);
      }
    }
  }

  private async hydratePivotHop(
    sourceEntity: string,
    sourceRecords: Record<string, unknown>[],
    node: LinkTreeNode,
    visitedEntities: Set<string>,
    depth: number,
  ): Promise<void> {
    const targetEntity = node.segment;
    const targetAdapter = this.adapters.get(targetEntity);
    if (!targetAdapter) {
      throw new Error(`No RemoteQueryAdapter registered for linked entity "${targetEntity}"`);
    }

    const sourceIds = sourceRecords.map((r) => String(r.id ?? "")).filter((id) => id.length > 0);

    const { link, map } = await this.linkRegistry.findLinkedIds(
      sourceEntity,
      targetEntity,
      sourceIds,
    );

    const allTargetIds = Array.from(new Set(Array.from(map.values()).flat()));
    const targetRecords: Record<string, unknown>[] = [];
    for (let i = 0; i < allTargetIds.length; i += RELATION_BATCH_SIZE) {
      const batch = allTargetIds.slice(i, i + RELATION_BATCH_SIZE);
      const batchRows = await targetAdapter.findByIds(batch);
      targetRecords.push(...batchRows);
    }

    const hydratedTargets = targetRecords.map((rec) => cloneRecordShallow(rec));

    if (
      node.children.size > 0 &&
      hydratedTargets.length > 0 &&
      !visitedEntities.has(targetEntity)
    ) {
      const nextVisited = new Set(visitedEntities);
      nextVisited.add(targetEntity);
      await this.hydrateNodes(targetEntity, hydratedTargets, node.children, nextVisited, depth + 1);
    }

    const targetById = new Map<string, Record<string, unknown>>();
    for (const rec of hydratedTargets) {
      if (rec.id !== undefined) {
        targetById.set(String(rec.id), rec);
      }
    }

    const childNames = new Set(node.children.keys());

    for (const parent of sourceRecords) {
      const sourceId = String(parent.id ?? "");
      const linkedIds = map.get(sourceId) ?? [];
      let attached = linkedIds
        .map((id) => targetById.get(id))
        .filter((r): r is Record<string, unknown> => r !== undefined)
        .map((r) => cloneRecordShallow(r));

      if (node.filters) {
        attached = attached.filter((r) => matchesFilters(r, node.filters));
      }
      attached = sortRecords(attached, node.sort);
      attached = paginateRecords(attached, node.pagination);
      if (node.fields && node.fields.length > 0) {
        const preserved = childNames.size > 0 ? childNames : undefined;
        attached = attached.map((r) => applyFields(r, node.fields, preserved));
      }

      parent[targetEntity] = link.isList ? attached : (attached[0] ?? null);
    }
  }

  private async hydrateEmbeddedHop(
    embeddedEntity: string,
    sourceRecords: Record<string, unknown>[],
    node: LinkTreeNode,
    visitedEntities: Set<string>,
    depth: number,
  ): Promise<void> {
    const childPool: Record<string, unknown>[] = [];
    for (const parent of sourceRecords) {
      const raw = parent[node.segment];
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (isPlainObject(item)) {
            childPool.push(item);
          }
        }
      } else if (isPlainObject(raw)) {
        childPool.push(raw);
      }
    }

    if (node.children.size > 0 && childPool.length > 0 && !visitedEntities.has(embeddedEntity)) {
      const nextVisited = new Set(visitedEntities);
      nextVisited.add(embeddedEntity);
      await this.hydrateNodes(embeddedEntity, childPool, node.children, nextVisited, depth + 1);
    }

    const childNames = new Set(node.children.keys());

    for (const parent of sourceRecords) {
      const raw = parent[node.segment];
      if (Array.isArray(raw)) {
        let items = raw.filter(isPlainObject);
        if (node.filters) {
          items = items.filter((r) => matchesFilters(r, node.filters));
        }
        items = sortRecords(items, node.sort);
        items = paginateRecords(items, node.pagination);
        if (node.fields && node.fields.length > 0) {
          const preserved = childNames.size > 0 ? childNames : undefined;
          items = items.map((r) => applyFields(r, node.fields, preserved));
        }
        parent[node.segment] = items;
      } else if (isPlainObject(raw)) {
        if (node.filters && !matchesFilters(raw, node.filters)) {
          parent[node.segment] = null;
        } else if (node.fields && node.fields.length > 0) {
          const preserved = childNames.size > 0 ? childNames : undefined;
          parent[node.segment] = applyFields(raw, node.fields, preserved);
        }
      }
    }
  }
}

export function createRemoteQuery(
  linkRegistry: LinkRegistry,
  limits?: Partial<RemoteQueryLimits>,
): RemoteQueryEngine {
  return new RemoteQueryEngine(linkRegistry, limits);
}
