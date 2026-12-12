import type { StockLocationAddressDTO } from "@zay/types";
import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const stockLocations = pgTable("stock_location", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  address: jsonb("address").$type<StockLocationAddressDTO>(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const stockLocationTables = {
  stockLocations,
};
