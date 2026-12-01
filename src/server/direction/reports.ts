import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { resolveRange, type Filters } from "@/lib/filters";

export type Dim = "day" | "week" | "month" | "commune" | "market" | "agent" | "method" | "operator" | "space";
export type Row = { key: string; label: string; total: number; count: number };

const TZ = sql.raw(`'Africa/Kinshasa'`);
const KIN = sql`p.paid_at at time zone ${TZ}`;

const DIMS: Record<Dim, { key: SQL; label: SQL; join: SQL; time?: boolean }> = {
  day: { key: sql`to_char(${KIN}, 'YYYY-MM-DD')`, label: sql`to_char(${KIN}, 'YYYY-MM-DD')`, join: sql``, time: true },
  week: { key: sql`to_char(date_trunc('week', ${KIN}), 'YYYY-MM-DD')`, label: sql`to_char(date_trunc('week', ${KIN}), 'YYYY-MM-DD')`, join: sql``, time: true },
  month: { key: sql`to_char(${KIN}, 'YYYY-MM')`, label: sql`to_char(${KIN}, 'YYYY-MM')`, join: sql``, time: true },
  commune: { key: sql`c.id::text`, label: sql`c.name`, join: sql`join communes c on c.id = p.commune_id` },
  market: { key: sql`m.id::text`, label: sql`m.name`, join: sql`join markets m on m.id = p.market_id` },
  agent: { key: sql`coalesce(u.id::text, 'none')`, label: sql`coalesce(u.full_name, 'Agent supprimé')`, join: sql`left join users u on u.id = p.agent_id` },
  method: { key: sql`p.method::text`, label: sql`p.method::text`, join: sql`` },
  operator: { key: sql`coalesce(p.operator::text, 'cash')`, label: sql`coalesce(p.operator::text, 'cash')`, join: sql`` },
  space: { key: sql`s.type::text`, label: sql`s.type::text`, join: sql`join stalls s on s.id = p.stall_id` },
};

export function whereSql(f: Filters, range = resolveRange(f)): SQL {
  const c: SQL[] = [sql`p.paid_at >= ${range.from.toISOString()}::timestamptz`, sql`p.paid_at < ${range.to.toISOString()}::timestamptz`];
  if (f.communeId) c.push(sql`p.commune_id = ${f.communeId}::uuid`);
  if (f.marketId) c.push(sql`p.market_id = ${f.marketId}::uuid`);
  if (f.agentId) c.push(sql`p.agent_id = ${f.agentId}::uuid`);
  if (f.method) c.push(sql`p.method = ${f.method}::payment_method`);
  if (f.operator) c.push(sql`p.operator = ${f.operator}::mm_operator`);
  if (f.spaceType) c.push(sql`p.stall_id in (select id from stalls where type = ${f.spaceType}::space_type)`);
  return sql.join(c, sql` and `);
}

type Raw = { key: string; label: string; total: string | number; count: number };
const rows = (r: { rows: unknown[] }) => r.rows as Raw[];
const toRow = (r: Raw): Row => ({ key: r.key, label: r.label, total: Number(r.total), count: Number(r.count) });

export async function breakdown(dim: Dim, f: Filters, limit = 50): Promise<Row[]> {
  const d = DIMS[dim];
  const res = await db.execute(sql`
    select ${d.key} as key, ${d.label} as label, sum(p.amount_cdf)::bigint as total, count(*)::int as count
    from payments p ${d.join}
    where ${whereSql(f)}
    group by 1, 2
    order by ${d.time ? sql`1 asc` : sql`total desc`}
    limit ${limit}`);
  return rows(res).map(toRow);
}

const kpiOf = async (f: Filters, range: { from: Date; to: Date }) => {
  const res = await db.execute(sql`
    select coalesce(sum(p.amount_cdf), 0)::bigint as total, count(*)::int as count,
           count(distinct p.stall_id)::int as stalls, count(distinct p.agent_id)::int as agents
    from payments p where ${whereSql(f, { ...range, days: 0 })}`);
  const r = res.rows[0] as { total: string; count: number; stalls: number; agents: number };
  return { total: Number(r.total), count: Number(r.count), stalls: Number(r.stalls), agents: Number(r.agents) };
};

/** Série continue (sans trou) · les jours sans recette apparaissent à 0. */
function fillDays(data: Row[], from: Date, days: number): Row[] {
  const by = new Map(data.map((r) => [r.key, r]));
  const out: Row[] = [];
  for (let i = 0; i < days; i++) {
    const key = new Date(from.getTime() + i * 86_400_000 + 3_600_000).toISOString().slice(0, 10);
    out.push(by.get(key) ?? { key, label: key, total: 0, count: 0 });
  }
  return out;
}

export const seriesDim = (days: number): Dim => (days <= 62 ? "day" : days <= 190 ? "week" : "month");

export async function getDashboard(f: Filters) {
  const range = resolveRange(f);
  const span = range.to.getTime() - range.from.getTime();
  const prev = { from: new Date(range.from.getTime() - span), to: range.from };
  const sd = seriesDim(range.days);

  const stallCond: SQL[] = [sql`s.active`];
  if (f.marketId) stallCond.push(sql`s.market_id = ${f.marketId}::uuid`);
  if (f.communeId) stallCond.push(sql`m.commune_id = ${f.communeId}::uuid`);

  const [kpi, kpiPrev, activeStalls, series, byCommune, byMarket, byMethod, byOperator, byAgent, bySpace, splits] = await Promise.all([
    kpiOf(f, range),
    kpiOf(f, prev),
    db.execute(sql`select count(*)::int as n from stalls s join markets m on m.id = s.market_id where ${sql.join(stallCond, sql` and `)}`),
    breakdown(sd, f, 400),
    breakdown("commune", f, 12),
    breakdown("market", f, 8),
    breakdown("method", f),
    breakdown("operator", { ...f, method: "mobile_money" }),
    breakdown("agent", f, 8),
    breakdown("space", f),
    db.execute(sql`select label, percent::float as percent from revenue_splits order by position`),
  ]);

  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString(), days: range.days },
    kpi: { ...kpi, avg: kpi.count ? kpi.total / kpi.count : 0, activeStalls: Number((activeStalls.rows[0] as { n: number }).n), prev: kpiPrev },
    series: sd === "day" ? fillDays(series, range.from, range.days) : series,
    seriesDim: sd,
    byCommune, byMarket, byMethod, byOperator, byAgent, bySpace,
    splits: splits.rows as { label: string; percent: number }[],
  };
}
export type Dashboard = Awaited<ReturnType<typeof getDashboard>>;

export async function runReport(f: Filters, dim: Dim) {
  const [data, kpi] = await Promise.all([breakdown(dim, f, dim === "day" ? 400 : 200), kpiOf(f, resolveRange(f))]);
  return { rows: data, total: kpi.total, count: kpi.count };
}

// ───────── Exploration détaillée (drill-down) d'un élément d'un graphique

export type DrillDim = "commune" | "market" | "agent" | "method" | "operator" | "space";
export type Constraint = { dim: DrillDim; key: string; label: string };

/** Applique une sélection (clic sur une barre) comme filtre supplémentaire. */
export function applyConstraint(f: Filters, c: Constraint): Filters {
  switch (c.dim) {
    case "commune": return { ...f, communeId: c.key };
    case "market": return { ...f, marketId: c.key };
    case "agent": return { ...f, agentId: c.key };
    case "method": return { ...f, method: c.key as Filters["method"] };
    case "operator": return c.key === "cash" ? { ...f, method: "cash" } : { ...f, method: "mobile_money", operator: c.key as Filters["operator"] };
    case "space": return { ...f, spaceType: c.key as Filters["spaceType"] };
  }
}

const DRILL_DIMS: DrillDim[] = ["commune", "market", "agent", "method", "operator", "space"];

/** Dimensions encore explorables : on retire celles déjà fixées ou impliquées par une sélection. */
export function remainingDims(cs: Constraint[]): DrillDim[] {
  const used = new Set(cs.map((c) => c.dim));
  if (used.has("market")) used.add("commune");
  if (used.has("method") || used.has("operator")) { used.add("method"); used.add("operator"); }
  return DRILL_DIMS.filter((d) => !used.has(d));
}

export async function getDrill(f: Filters, cs: Constraint[]) {
  const scoped = cs.reduce(applyConstraint, f);
  const range = resolveRange(f);
  const span = range.to.getTime() - range.from.getTime();
  const prevRange = { from: new Date(range.from.getTime() - span), to: range.from, days: 0 };
  const sd = seriesDim(range.days);
  const dims = remainingDims(cs);
  const parent = cs.slice(0, -1).reduce(applyConstraint, f); // périmètre englobant, pour la part et le rang
  const last = cs[cs.length - 1];

  const [kpi, kpiPrev, parentKpi, series, hours, topStalls, rank, ...parts] = await Promise.all([
    kpiOf(scoped, range),
    kpiOf(scoped, prevRange),
    kpiOf(parent, range),
    breakdown(sd, scoped, 400),
    db.execute(sql`
      select extract(hour from ${KIN})::int as h, sum(p.amount_cdf)::bigint as total, count(*)::int as count
      from payments p where ${whereSql(scoped)} group by 1 order by 1`),
    db.execute(sql`
      select s.code, s.type::text as type, m.name as market, s.occupant_name as occupant, sum(p.amount_cdf)::bigint as total, count(*)::int as count
      from payments p join stalls s on s.id = p.stall_id join markets m on m.id = p.market_id
      where ${whereSql(scoped)} group by s.id, s.code, s.type, m.name, s.occupant_name order by total desc limit 10`),
    last ? breakdown(last.dim, parent, 200) : Promise.resolve([] as Row[]),
    ...dims.map((d) => breakdown(d, scoped, d === "agent" ? 10 : 12)),
  ]);

  const hourRows: Row[] = Array.from({ length: 24 }, (_, h) => {
    const r = (hours.rows as { h: number; total: string; count: number }[]).find((x) => Number(x.h) === h);
    return { key: String(h), label: `${h}h`, total: r ? Number(r.total) : 0, count: r ? Number(r.count) : 0 };
  });
  const position = last ? rank.findIndex((r) => r.key === last.key) + 1 : 0;

  return {
    kpi: { ...kpi, avg: kpi.count ? kpi.total / kpi.count : 0, prev: kpiPrev },
    share: parentKpi.total ? (kpi.total / parentKpi.total) * 100 : 100,
    rank: position > 0 ? { position, of: rank.length } : null,
    series: sd === "day" ? fillDays(series, range.from, range.days) : series,
    seriesDim: sd,
    hours: hourRows,
    topStalls: (topStalls.rows as { code: string; type: string; market: string; occupant: string | null; total: string; count: number }[]).map((r) => ({ ...r, total: Number(r.total), count: Number(r.count) })),
    breakdowns: dims.map((d, i) => ({ dim: d, rows: parts[i] as Row[] })),
  };
}
export type Drill = Awaited<ReturnType<typeof getDrill>>;
