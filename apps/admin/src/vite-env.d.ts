/// <reference types="vite/client" />

declare module "virtual:zay-admin-extensions" {
  import type { ReactAdminExtension } from "@zay/admin-sdk";
  export const discoveredAdminExtensions: ReactAdminExtension[];
}
