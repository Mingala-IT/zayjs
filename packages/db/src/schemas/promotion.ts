import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const campaigns = pgTable(
  "campaign",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    campaignIdentifier: text("campaign_identifier").notNull().unique(),
    description: text("description"),
    budgetType: text("budget_type").notNull().default("usage"),
    budgetLimit: integer("budget_limit"),
    budgetUsed: integer("budget_used").notNull().default(0),
    currencyCode: text("currency_code"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_campaign_identifier").on(table.campaignIdentifier)],
);

export const promotions = pgTable(
  "promotion",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    type: text("type").notNull().default("standard"),
    valueType: text("value_type").notNull().default("percentage"),
    value: integer("value").notNull(),
    currencyCode: text("currency_code"),
    status: text("status").notNull().default("active"),
    usageLimit: integer("usage_limit"),
    usageCount: integer("usage_count").notNull().default(0),
    campaignId: text("campaign_id").references(() => campaigns.id, {
      onDelete: "set null",
    }),
    buyQuantity: integer("buy_quantity"),
    getQuantity: integer("get_quantity"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_promotion_code").on(table.code),
    index("idx_promotion_campaign").on(table.campaignId),
  ],
);

export const promotionRules = pgTable(
  "promotion_rule",
  {
    id: text("id").primaryKey(),
    promotionId: text("promotion_id")
      .notNull()
      .references(() => promotions.id, { onDelete: "cascade" }),
    attribute: text("attribute").notNull(),
    operator: text("operator").notNull().default("in"),
    values: jsonb("values").$type<string[]>().notNull().default([]),
  },
  (table) => [index("idx_promotion_rule_promo").on(table.promotionId)],
);

export const promotionTables = {
  campaigns,
  promotions,
  promotionRules,
};
