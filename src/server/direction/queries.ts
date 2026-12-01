import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { resolveRange, type Filters } from "@/lib/filters";
import { whereSql } from "./reports";

const num = (v: unknown) => Number(v ?? 0);
const join = (c: SQL[]) => (c.length ? sql.join(c, sql` and `) : sql`true`);

// ───────── Utilisateurs
export type UserRow = {
  id: string; login: string; fullName: string; phone: string | null; role: string; active: boolean; posEnabled: boolean;
  communeId: string | null; communeName: string | null; marketId: string | null; marketName: string | null; lastLoginAt: string | null; createdAt: string;
};
export async function listUsers(opts: { q?: string; role?: string } = {}) {
  const c: SQL[] = [];
  if (opts.role) c.push(sql`u.role = ${opts.role}::role`);
  if (opts.q) { const q = `%${opts.q.toLowerCase()}%`; c.push(sql`(lower(u.full_name) like ${q} or u.login like ${q} or coalesce(u.phone,'') like ${q})`); }
  const r = await db.execute(sql`
    select u.id, u.login, u.full_name as "fullName", u.phone, u.role::text as role, u.active, u.pos_enabled as "posEnabled",
           u.commune_id as "communeId", c.name as "communeName", u.market_id as "marketId", m.name as "marketName",
           u.last_login_at as "lastLoginAt", u.created_at as "createdAt"
    from users u left join communes c on c.id = u.commune_id left join markets m on m.id = u.market_id
    where ${join(c)} order by u.created_at desc limit 500`);
  return r.rows as unknown as UserRow[];
}

// ───────── Agents & POS
export type AgentRow = UserRow & { today: number; d30: number; lastPaymentAt: string | null; ticketsToday: number };
export async function listAgents() {
  const day = resolveRange({ period: "today" }).from.toISOString();
  const d30 = resolveRange({ period: "30d" }).from.toISOString();
  const r = await db.execute(sql`
    select u.id, u.login, u.full_name as "fullName", u.phone, u.role::text as role, u.active, u.pos_enabled as "posEnabled",
           u.commune_id as "communeId", c.name as "communeName", u.market_id as "marketId", m.name as "marketName",
           u.last_login_at as "lastLoginAt", u.created_at as "createdAt",
           coalesce(t.today, 0)::bigint as today, coalesce(t.d30, 0)::bigint as d30, t.last_at as "lastPaymentAt", coalesce(t.n_today, 0)::int as "ticketsToday"
    from users u
    left join communes c on c.id = u.commune_id left join markets m on m.id = u.market_id
    left join (
      select agent_id, sum(amount_cdf) filter (where paid_at >= ${day}::timestamptz) as today,
             count(*) filter (where paid_at >= ${day}::timestamptz) as n_today,
             sum(amount_cdf) as d30, max(paid_at) as last_at
      from payments where paid_at >= ${d30}::timestamptz group by agent_id
    ) t on t.agent_id = u.id
    where u.role = 'agent' order by c.name nulls last, u.full_name`);
  return (r.rows as unknown as (AgentRow & { today: string; d30: string })[]).map((x) => ({ ...x, today: num(x.today), d30: num(x.d30) })) as AgentRow[];
}

// ───────── Marchés
export type MarketRow = {
  id: string; name: string; category: string; active: boolean; address: string | null; capacity: number | null;
  communeId: string; communeName: string; stalls: number; rev30: number; tickets30: number;
};
export async function listMarkets() {
  const d30 = resolveRange({ period: "30d" }).from.toISOString();
  const r = await db.execute(sql`
    select m.id, m.name, m.category::text as category, m.active, m.address, m.capacity, m.commune_id as "communeId", c.name as "communeName",
           coalesce(s.n, 0)::int as stalls, coalesce(p.total, 0)::bigint as rev30, coalesce(p.cnt, 0)::int as tickets30
    from markets m join communes c on c.id = m.commune_id
    left join (select market_id, count(*) as n from stalls where active group by 1) s on s.market_id = m.id
    left join (select market_id, sum(amount_cdf) as total, count(*) as cnt from payments where paid_at >= ${d30}::timestamptz group by 1) p on p.market_id = m.id
    order by c.name, m.name`);
  return (r.rows as unknown as (MarketRow & { rev30: string })[]).map((x) => ({ ...x, rev30: num(x.rev30) })) as MarketRow[];
}

// ───────── Espaces
export type StallRow = {
  id: string; code: string; type: string; label: string | null; occupantName: string | null; occupantPhone: string | null;
  feeCdf: number; active: boolean; qrToken: string; marketId: string; marketName: string; communeName: string; paid30: number;
};
export async function listStalls(opts: { q?: string; marketId?: string; communeId?: string; type?: string; status?: string; page?: number }) {
  const size = 50, page = Math.max(0, opts.page ?? 0);
  const c: SQL[] = [];
  if (opts.marketId) c.push(sql`s.market_id = ${opts.marketId}::uuid`);
  if (opts.communeId) c.push(sql`m.commune_id = ${opts.communeId}::uuid`);
  if (opts.type) c.push(sql`s.type = ${opts.type}::space_type`);
  if (opts.status === "active") c.push(sql`s.active`);
  if (opts.status === "inactive") c.push(sql`not s.active`);
  if (opts.q) { const q = `%${opts.q.toLowerCase()}%`; c.push(sql`(lower(s.code) like ${q} or lower(coalesce(s.label,'')) like ${q} or lower(coalesce(s.occupant_name,'')) like ${q})`); }
  const d30 = resolveRange({ period: "30d" }).from.toISOString();
  const r = await db.execute(sql`
    select s.id, s.code, s.type::text as type, s.label, s.occupant_name as "occupantName", s.occupant_phone as "occupantPhone",
           s.fee_cdf as "feeCdf", s.active, s.qr_token as "qrToken", s.market_id as "marketId", m.name as "marketName", c.name as "communeName",
           coalesce((select sum(amount_cdf) from payments p where p.stall_id = s.id and p.paid_at >= ${d30}::timestamptz), 0)::bigint as paid30,
           count(*) over()::int as total
    from stalls s join markets m on m.id = s.market_id join communes c on c.id = m.commune_id
    where ${join(c)} order by c.name, m.name, s.code limit ${size} offset ${page * size}`);
  const list = r.rows as unknown as (StallRow & { total: number; paid30: string })[];
  return { rows: list.map((x) => ({ ...x, paid30: num(x.paid30) })) as StallRow[], total: list[0] ? num(list[0].total) : 0, size };
}

// ───────── Recettes (pagination keyset : coût constant quelle que soit la profondeur)
export type PaymentRow = {
  id: string; ticketNo: string; paidAt: string; amountCdf: number; method: string; operator: string | null; reference: string | null;
  agentName: string | null; communeName: string; marketName: string; stallCode: string; stallType: string; occupantName: string | null; qrToken: string;
};
export type Cursor = { t: string; id: string } | null;
export async function listPayments(f: Filters, cursor: Cursor, limit = 50) {
  const w: SQL[] = [whereSql(f)];
  if (cursor) w.push(sql`(p.paid_at, p.id) < (${cursor.t}::timestamptz, ${cursor.id}::uuid)`);
  const r = await db.execute(sql`
    select p.id, p.ticket_no as "ticketNo", p.paid_at as "paidAt", p.amount_cdf as "amountCdf", p.method::text as method, p.operator::text as operator,
           p.reference, u.full_name as "agentName", c.name as "communeName", m.name as "marketName",
           s.code as "stallCode", s.type::text as "stallType", s.occupant_name as "occupantName", s.qr_token as "qrToken"
    from payments p join stalls s on s.id = p.stall_id join markets m on m.id = p.market_id join communes c on c.id = p.commune_id
    left join users u on u.id = p.agent_id
    where ${sql.join(w, sql` and `)} order by p.paid_at desc, p.id desc limit ${limit + 1}`);
  const all = (r.rows as unknown as (PaymentRow & { paidAt: string | Date })[]).map((x) => ({ ...x, paidAt: new Date(x.paidAt).toISOString() }));
  const rows = all.slice(0, limit);
  const last = rows[rows.length - 1];
  return { rows: rows as PaymentRow[], next: all.length > limit && last ? { t: last.paidAt, id: last.id } : null };
}
export async function exportPayments(f: Filters) {
  const out: PaymentRow[] = [];
  let cur: Cursor = null;
  for (let i = 0; i < 20; i++) { // plafond 10 000 lignes
    const { rows, next } = await listPayments(f, cur, 500);
    out.push(...rows);
    if (!next) break;
    cur = next;
  }
  return out;
}

// ───────── Paramètres, droits, audit
export async function getSettings() {
  const [t, s] = await Promise.all([
    db.execute(sql`select space_type::text as "spaceType", amount_cdf as "amountCdf" from tariffs`),
    db.execute(sql`select id, label, percent::float as percent from revenue_splits order by position`),
  ]);
  return { tariffs: t.rows as { spaceType: string; amountCdf: number }[], splits: s.rows as { id: string; label: string; percent: number }[] };
}
export async function getRolePermissions() {
  const r = await db.execute(sql`select role::text as role, permission from role_permissions`);
  const map: Record<string, string[]> = {};
  for (const x of r.rows as { role: string; permission: string }[]) (map[x.role] ??= []).push(x.permission);
  return map;
}
export async function getTariffMap() {
  const r = await db.execute(sql`select space_type::text as t, amount_cdf as a from tariffs`);
  return Object.fromEntries((r.rows as { t: string; a: number }[]).map((x) => [x.t, x.a]));
}

export type AuditRow = { id: string; at: string; actor: string | null; action: string; entity: string; entityId: string | null; meta: unknown };
export async function listAudit(cursor: Cursor, action?: string, limit = 50) {
  const w: SQL[] = [];
  if (action) w.push(sql`a.action like ${action + "%"}`);
  if (cursor) w.push(sql`(a.at, a.id) < (${cursor.t}::timestamptz, ${cursor.id}::uuid)`);
  const r = await db.execute(sql`
    select a.id, a.at, u.full_name as actor, a.action, a.entity, a.entity_id as "entityId", a.meta
    from audit_logs a left join users u on u.id = a.actor_id where ${join(w)} order by a.at desc, a.id desc limit ${limit + 1}`);
  const all = (r.rows as unknown as (AuditRow & { at: string | Date })[]).map((x) => ({ ...x, at: new Date(x.at).toISOString() }));
  const rows = all.slice(0, limit);
  const last = rows[rows.length - 1];
  return { rows: rows as AuditRow[], next: all.length > limit && last ? { t: last.at, id: last.id } : null };
}
