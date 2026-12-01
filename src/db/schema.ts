import { sql } from "drizzle-orm";
import {
  boolean, index, integer, jsonb, numeric, pgEnum, pgSequence, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";
import { ROLES } from "@/lib/roles";
import { MARKET_CATEGORIES, OPERATORS, PAYMENT_METHODS, SPACE_TYPES } from "@/lib/constants";

export const roleEnum = pgEnum("role", ROLES);
export const marketCategoryEnum = pgEnum("market_category", MARKET_CATEGORIES);
export const spaceTypeEnum = pgEnum("space_type", SPACE_TYPES);
export const paymentMethodEnum = pgEnum("payment_method", PAYMENT_METHODS);
export const operatorEnum = pgEnum("mm_operator", OPERATORS);

/** Numérotation automatique des matricules (DGMK-0002, AGT-0003, …). */
export const matriculeSeq = pgSequence("matricule_seq", { startWith: 2, minValue: 1 });

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const communes = pgTable("communes", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
});

export const markets = pgTable(
  "markets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    category: marketCategoryEnum("category").notNull().default("municipal"),
    communeId: uuid("commune_id").notNull().references(() => communes.id),
    address: text("address"),
    capacity: integer("capacity"),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("markets_commune_name_uq").on(t.communeId, t.name), index("markets_category_idx").on(t.category)],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** matricule (minuscule) ou téléphone canonique +243… */
    login: text("login").notNull(),
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    role: roleEnum("role").notNull(),
    passwordHash: text("password_hash").notNull(),
    communeId: uuid("commune_id").references(() => communes.id, { onDelete: "set null" }),
    marketId: uuid("market_id").references(() => markets.id, { onDelete: "set null" }),
    active: boolean("active").notNull().default(true),
    /** Accès POS / application Android (indépendant de l'accès web) */
    posEnabled: boolean("pos_enabled").notNull().default(true),
    failedAttempts: smallint("failed_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    tokenVersion: integer("token_version").notNull().default(0),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("users_login_uq").on(t.login),
    uniqueIndex("users_phone_uq").on(t.phone).where(sql`${t.phone} is not null`),
    index("users_market_role_idx").on(t.marketId, t.role).where(sql`${t.active}`),
    index("users_role_commune_idx").on(t.role, t.communeId),
  ],
);

export const stalls = pgTable(
  "stalls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    marketId: uuid("market_id").notNull().references(() => markets.id, { onDelete: "cascade" }),
    type: spaceTypeEnum("type").notNull(),
    code: text("code").notNull(),
    label: text("label"),
    occupantName: text("occupant_name"),
    occupantPhone: text("occupant_phone"),
    /** Montant dû par passage, en francs congolais */
    feeCdf: integer("fee_cdf").notNull(),
    active: boolean("active").notNull().default(true),
    qrToken: text("qr_token").notNull().default(sql`replace(gen_random_uuid()::text, '-', '')`),
    registeredBy: uuid("registered_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("stalls_market_code_uq").on(t.marketId, t.code),
    uniqueIndex("stalls_qr_uq").on(t.qrToken),
    index("stalls_market_type_idx").on(t.marketId, t.type).where(sql`${t.active}`),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketNo: text("ticket_no").notNull(),
    stallId: uuid("stall_id").notNull().references(() => stalls.id),
    // marketId / communeId dénormalisés : les rapports n'ont aucune jointure sur le chemin chaud.
    marketId: uuid("market_id").notNull().references(() => markets.id),
    communeId: uuid("commune_id").notNull().references(() => communes.id),
    agentId: uuid("agent_id").references(() => users.id, { onDelete: "set null" }),
    amountCdf: integer("amount_cdf").notNull(),
    method: paymentMethodEnum("method").notNull(),
    operator: operatorEnum("operator"),
    reference: text("reference"),
    paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("payments_ticket_uq").on(t.ticketNo),
    index("payments_paid_at_idx").on(t.paidAt.desc(), t.id.desc()), // pagination keyset
    index("payments_market_paid_idx").on(t.marketId, t.paidAt),
    index("payments_commune_paid_idx").on(t.communeId, t.paidAt),
    index("payments_agent_paid_idx").on(t.agentId, t.paidAt),
    index("payments_stall_paid_idx").on(t.stallId, t.paidAt),
  ],
);

export const tariffs = pgTable("tariffs", {
  spaceType: spaceTypeEnum("space_type").primaryKey(),
  amountCdf: integer("amount_cdf").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const revenueSplits = pgTable("revenue_splits", {
  id: uuid("id").primaryKey().defaultRandom(),
  label: text("label").notNull(),
  percent: numeric("percent", { precision: 5, scale: 2, mode: "number" }).notNull(),
  position: smallint("position").notNull().default(0),
});

export const rolePermissions = pgTable(
  "role_permissions",
  { role: roleEnum("role").notNull(), permission: text("permission").notNull() },
  (t) => [primaryKey({ columns: [t.role, t.permission] })],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    meta: jsonb("meta"),
  },
  (t) => [index("audit_at_idx").on(t.at.desc(), t.id.desc()), index("audit_actor_idx").on(t.actorId, t.at.desc())],
);

export type User = typeof users.$inferSelect;
