"use server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { stalls } from "@/db/schema";
import { authorize } from "@/server/auth/session";
import { SPACE_PREFIX, SPACE_TYPES, type SpaceType } from "@/lib/constants";
import { parseIdentifier } from "@/lib/identifier";
import { audit } from "../audit";
import { fail, isUnique, type Result } from "../result";
import { getTariffMap } from "../queries";

const base = {
  type: z.enum(SPACE_TYPES),
  label: z.string().trim().max(80).optional(),
  occupantName: z.string().trim().max(80).optional(),
  occupantPhone: z.string().trim().optional(),
  feeCdf: z.coerce.number().int().min(0).max(10_000_000).optional(),
};
const createSchema = z.object({ marketId: z.string().uuid("Marché requis"), code: z.string().trim().max(24).optional(), ...base });

const phoneOf = (s?: string) => { if (!s) return null; const p = parseIdentifier(s); return p.kind === "phone" && p.ok ? p.canonical : null; };

/** Prochain code libre du marché pour un type : TB-0001, TB-0002… */
async function nextCode(marketId: string, type: SpaceType) {
  const prefix = SPACE_PREFIX[type];
  const r = await db.execute(sql`select coalesce(max(substring(code from '[0-9]+$')::int), 0) + 1 as n from stalls where market_id = ${marketId}::uuid and code like ${prefix + "-%"}`);
  return `${prefix}-${String((r.rows[0] as { n: number }).n).padStart(4, "0")}`;
}

export async function createStall(input: unknown): Promise<Result<{ id: string; code: string }>> {
  const me = await authorize("stalls.manage");
  const p = createSchema.safeParse(input);
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Données invalides");
  const d = p.data;
  if (d.occupantPhone && !phoneOf(d.occupantPhone)) return fail("Téléphone de l'occupant invalide");
  const tariffs = await getTariffMap();
  const code = d.code || (await nextCode(d.marketId, d.type));
  try {
    const [row] = await db.insert(stalls).values({
      marketId: d.marketId, type: d.type, code, label: d.label || null, occupantName: d.occupantName || null,
      occupantPhone: phoneOf(d.occupantPhone), feeCdf: d.feeCdf ?? tariffs[d.type] ?? 0, registeredBy: me.id,
    }).returning({ id: stalls.id });
    audit(me.id, "stall.create", "stall", row.id, { code, type: d.type });
    return { ok: true, id: row.id, code };
  } catch (e) {
    return fail(isUnique(e) ? `Le code ${code} existe déjà dans ce marché` : "Création impossible");
  }
}

const importRow = z.object({ type: z.enum(SPACE_TYPES), code: z.string().trim().max(24).optional(), label: z.string().trim().max(80).optional(), occupantName: z.string().trim().max(80).optional(), occupantPhone: z.string().trim().optional(), feeCdf: z.coerce.number().int().min(0).optional() });

/** Import en masse (fichier Excel/CSV lu côté navigateur). Les doublons sont ignorés. */
export async function importStalls(marketId: string, rows: unknown): Promise<Result<{ inserted: number; skipped: number }>> {
  const me = await authorize("stalls.manage");
  const parsed = z.array(importRow).min(1).max(2000).safeParse(rows);
  if (!parsed.success) return fail("Fichier invalide (2000 lignes maximum)");
  const tariffs = await getTariffMap();
  const counters = new Map<SpaceType, number>();
  const values = [];
  for (const r of parsed.data) {
    let code = r.code;
    if (!code) {
      if (!counters.has(r.type)) counters.set(r.type, Number((await nextCode(marketId, r.type)).split("-")[1]));
      const n = counters.get(r.type)!; counters.set(r.type, n + 1);
      code = `${SPACE_PREFIX[r.type]}-${String(n).padStart(4, "0")}`;
    }
    values.push({ marketId, type: r.type, code, label: r.label || null, occupantName: r.occupantName || null, occupantPhone: phoneOf(r.occupantPhone), feeCdf: r.feeCdf ?? tariffs[r.type] ?? 0, registeredBy: me.id });
  }
  let inserted = 0;
  for (let i = 0; i < values.length; i += 500) {
    const res = await db.insert(stalls).values(values.slice(i, i + 500)).onConflictDoNothing().returning({ id: stalls.id });
    inserted += res.length;
  }
  audit(me.id, "stall.import", "market", marketId, { inserted, skipped: values.length - inserted });
  return { ok: true, inserted, skipped: values.length - inserted };
}

export async function updateStall(id: string, input: { occupantName?: string; occupantPhone?: string; label?: string; feeCdf: number }): Promise<Result> {
  const me = await authorize("stalls.manage");
  const fee = Number(input.feeCdf);
  if (!Number.isInteger(fee) || fee < 0) return fail("Montant invalide");
  if (input.occupantPhone && !phoneOf(input.occupantPhone)) return fail("Téléphone invalide");
  await db.update(stalls).set({ occupantName: input.occupantName || null, occupantPhone: phoneOf(input.occupantPhone), label: input.label || null, feeCdf: fee }).where(eq(stalls.id, id));
  audit(me.id, "stall.update", "stall", id, { feeCdf: fee });
  return { ok: true };
}

export async function setStallActive(id: string, active: boolean): Promise<Result> {
  const me = await authorize("stalls.manage");
  await db.update(stalls).set({ active }).where(eq(stalls.id, id));
  audit(me.id, active ? "stall.activate" : "stall.deactivate", "stall", id);
  return { ok: true };
}
