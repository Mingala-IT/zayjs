import {
  boolean,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const zayRoles = pgTable("zay_role", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description").notNull().default(""),
  isSystem: boolean("is_system").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const zayPermissions = pgTable("zay_permission", {
  key: text("key").primaryKey(),
  description: text("description").notNull().default(""),
  module: text("module").notNull().default("core"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const zayRolePermissions = pgTable(
  "zay_role_permission",
  {
    roleId: text("role_id")
      .notNull()
      .references(() => zayRoles.id, { onDelete: "cascade" }),
    permissionKey: text("permission_key")
      .notNull()
      .references(() => zayPermissions.key, { onDelete: "cascade" }),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.roleId, table.permissionKey] }),
    index("idx_zay_role_permission_role").on(table.roleId),
  ],
);

export const zayUserRoles = pgTable(
  "zay_user_role",
  {
    userId: text("user_id").notNull(),
    roleId: text("role_id")
      .notNull()
      .references(() => zayRoles.id, { onDelete: "cascade" }),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.roleId] }),
    index("idx_zay_user_role_user").on(table.userId),
  ],
);

export const rbacTables = {
  zayRoles,
  zayPermissions,
  zayRolePermissions,
  zayUserRoles,
};
