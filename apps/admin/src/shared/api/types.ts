export interface ListQueryParams {
  q?: string;
  status?: string;
  limit?: number;
  offset?: number;
}

export interface KernelMetaResponse {
  framework: string;
  version: string;
  persistence: string;
  authEnabled?: boolean;
  plugins: Array<{ name: string; version: string }>;
  providers: Record<string, string[]>;
  permissions: Array<{ key: string; description: string }>;
  links: Array<{ tableName: string }>;
}

export interface DeleteResponse {
  id: string;
  deleted: boolean;
}
