export interface ModuleEntityDescriptor {
  /** Owning domain module name, e.g. "product", "sales_channel", "order" */
  module: string;
  /** Logical entity name, e.g. "product", "sales_channel", "payment_collection" */
  entity: string;
  /** Primary key column name on the entity, e.g. "id" */
  primaryKey?: string;
  /** Foreign key column name used in the pivot table, e.g. "product_id" */
  linkKey?: string;
}

export interface ModuleLinkOptions {
  /** Custom pivot table name override (defaults to link_<left>_<right>) */
  tableName?: string;
  /** Allow multiple right records per left record (default: true) */
  isList?: boolean;
}

export interface ModuleLinkDefinition<TTable = unknown> {
  readonly name: string;
  readonly tableName: string;
  readonly left: Required<ModuleEntityDescriptor>;
  readonly right: Required<ModuleEntityDescriptor>;
  readonly isList: boolean;
  readonly table: TTable;
}

export interface LinkRecord {
  id: string;
  leftId: string;
  rightId: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  deletedAt: Date | null;
}

export type RemoteQuerySortOrder = "asc" | "desc";

export interface RemoteQueryPagination {
  limit?: number;
  offset?: number;
}

export interface RemoteQueryLinkConfig {
  /** Link name, target entity, or nested dot-path (e.g. `"variants.price_set"`) */
  path: string;
  filters?: Record<string, unknown>;
  sort?: Record<string, RemoteQuerySortOrder>;
  pagination?: RemoteQueryPagination;
  fields?: string[];
}

export interface RemoteQueryAdapterQueryOptions {
  filters?: Record<string, unknown>;
  sort?: Record<string, RemoteQuerySortOrder>;
  pagination?: RemoteQueryPagination;
}

export interface RemoteQueryLimits {
  /** Maximum nested link traversal depth (default: 5). */
  maxDepth: number;
  /** Maximum page size allowed in pagination.limit (default: 200). */
  maxLimit: number;
  /** Maximum total link branches in a single graph request (default: 15). */
  maxLinkBranches: number;
}

export interface RemoteQueryAdapter<
  TRecord extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly entity: string;
  readonly module: string;
  /** Optional mapping from embedded child property (e.g. `"variants"`) to its entity name (`"product_variant"`). */
  readonly embeddedRelations?: Record<string, string>;
  findByIds(ids: string[]): Promise<TRecord[]>;
  findAll(filters?: Record<string, unknown>): Promise<TRecord[]>;
  /** Optional database-level pushdown for filtering, sorting, and pagination. */
  query?(options?: RemoteQueryAdapterQueryOptions): Promise<TRecord[]>;
  /** Optional database-level count without fetching every row. */
  count?(filters?: Record<string, unknown>): Promise<number>;
}

export interface RemoteQueryGraphRequest {
  entity: string;
  filters?: Record<string, unknown>;
  /** Linked entity names, nested dot paths (e.g. `"variants.price_set"`), or link config objects */
  links?: Array<string | RemoteQueryLinkConfig>;
  /** Optional subset of top-level or dot-path fields to return (e.g. `["id", "variants.sku"]`) */
  fields?: string[];
  /** Optional multi-field sorting applied to root records */
  sort?: Record<string, RemoteQuerySortOrder>;
  /** Optional offset/limit pagination applied to root records */
  pagination?: RemoteQueryPagination;
}

export interface RemoteQueryGraphResult<
  TRecord extends Record<string, unknown> = Record<string, unknown>,
> {
  data: TRecord[];
  metadata: {
    count: number;
    limit: number | null;
    offset: number;
  };
}

export interface RemoteQueryEngineLike {
  registerAdapter(adapter: RemoteQueryAdapter): void;
  graph<TRecord extends Record<string, unknown> = Record<string, unknown>>(
    request: RemoteQueryGraphRequest,
  ): Promise<TRecord[]>;
  graphWithCount?<TRecord extends Record<string, unknown> = Record<string, unknown>>(
    request: RemoteQueryGraphRequest,
  ): Promise<RemoteQueryGraphResult<TRecord>>;
}
