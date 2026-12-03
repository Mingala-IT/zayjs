import { boolean, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const salesChannels = pgTable("sales_channel", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  isDisabled: boolean("is_disabled").notNull().default(false),
  isDefault: boolean("is_default").notNull().default(false),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const salesChannelTables = {
  salesChannels,
};
