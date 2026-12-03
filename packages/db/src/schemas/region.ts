import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const currencies = pgTable("currency", {
  code: text("code").primaryKey(),
  symbol: text("symbol").notNull(),
  symbolNative: text("symbol_native").notNull(),
  name: text("name").notNull(),
  decimalDigits: integer("decimal_digits").notNull().default(2),
});

export const regions = pgTable("region", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  currencyCode: text("currency_code")
    .notNull()
    .references(() => currencies.code),
  taxInclusive: boolean("tax_inclusive").notNull().default(false),
  automaticTaxes: boolean("automatic_taxes").notNull().default(true),
  paymentProviderIds: jsonb("payment_provider_ids")
    .$type<string[]>()
    .notNull()
    .default(["manual"]),
  fulfillmentProviderIds: jsonb("fulfillment_provider_ids")
    .$type<string[]>()
    .notNull()
    .default(["flat-rate"]),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const regionCountries = pgTable(
  "region_country",
  {
    iso2: text("iso_2").primaryKey(),
    iso3: text("iso_3").notNull(),
    name: text("name").notNull(),
    displayName: text("display_name").notNull(),
    regionId: text("region_id").references(() => regions.id, { onDelete: "set null" }),
  },
  (table) => [index("idx_region_country_region").on(table.regionId)],
);

export const regionTables = {
  currencies,
  regions,
  regionCountries,
};
