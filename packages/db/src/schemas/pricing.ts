import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const priceSets = pgTable("price_set", {
  id: text("id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const priceLists = pgTable(
  "price_list",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    type: text("type").notNull().default("sale"),
    status: text("status").notNull().default("active"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    rules: jsonb("rules").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [index("idx_price_list_status").on(table.status)],
);

export const prices = pgTable(
  "price",
  {
    id: text("id").primaryKey(),
    priceSetId: text("price_set_id")
      .notNull()
      .references(() => priceSets.id, { onDelete: "cascade" }),
    priceListId: text("price_list_id").references(() => priceLists.id, {
      onDelete: "cascade",
    }),
    currencyCode: text("currency_code").notNull(),
    /** Stored in minor currency units (e.g. cents) */
    amount: integer("amount").notNull(),
    minQuantity: integer("min_quantity"),
    maxQuantity: integer("max_quantity"),
    rules: jsonb("rules").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_price_price_set").on(table.priceSetId),
    index("idx_price_price_list").on(table.priceListId),
    index("idx_price_currency").on(table.currencyCode),
  ],
);

export const pricingTables = {
  priceSets,
  priceLists,
  prices,
};
