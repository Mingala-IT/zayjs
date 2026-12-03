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

export interface RemoteQueryAdapter<TRecord extends Record<string, unknown> = Record<string, unknown>> {
  readonly entity: string;
  readonly module: string;
  findByIds(ids: string[]): Promise<TRecord[]>;
  findAll(filters?: Record<string, unknown>): Promise<TRecord[]>;
}

export interface RemoteQueryGraphRequest {
  entity: string;
  filters?: Record<string, unknown>;
  /** Linked entity names to hydrate via registered defineLink definitions */
  links?: string[];
  /** Optional subset of top-level fields to return */
  fields?: string[];
}

export interface RemoteQueryEngineLike {
  registerAdapter(adapter: RemoteQueryAdapter): void;
  graph<TRecord extends Record<string, unknown> = Record<string, unknown>>(
    request: RemoteQueryGraphRequest,
  ): Promise<TRecord[]>;
}
