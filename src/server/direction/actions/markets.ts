"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { markets } from "@/db/schema";
import { authorize } from "@/server/auth/session";
import { MARKET_CATEGORIES } from "@/lib/constants";
import { audit } from "../audit";
import { fail, isUnique, type Result } from "../result";

const schema = z.object({
  name: z.string().trim().min(3, "Nom du marché requis").max(80),
  communeId: z.string().uuid("Commune requise"),
  category: z.enum(MARKET_CATEGORIES),
  address: z.string().trim().max(160).optional(),
  capacity: z.coerce.number().int().min(0).max(200000).optional().or(z.literal("").transform(() => undefined)),
});

export async function createMarket(input: unknown): Promise<Result<{ id: string }>> {
  const me = await authorize("markets.manage");
  const p = schema.safeParse(input);
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Données invalides");
  try {
    const [row] = await db.insert(markets).values({ ...p.data, address: p.data.address || null, capacity: p.data.capacity ?? null }).returning({ id: markets.id });
    audit(me.id, "market.create", "market", row.id, { name: p.data.name });
    return { ok: true, id: row.id };
  } catch (e) {
    return fail(isUnique(e) ? "Ce marché existe déjà dans cette commune" : "Création impossible");
  }
}

export async function updateMarket(id: string, input: unknown): Promise<Result> {
  const me = await authorize("markets.manage");
  const p = schema.safeParse(input);
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Données invalides");
  try {
    await db.update(markets).set({ ...p.data, address: p.data.address || null, capacity: p.data.capacity ?? null }).where(eq(markets.id, id));
  } catch (e) { return fail(isUnique(e) ? "Ce marché existe déjà dans cette commune" : "Modification impossible"); }
  audit(me.id, "market.update", "market", id);
  return { ok: true };
}

export async function setMarketActive(id: string, active: boolean): Promise<Result> {
  const me = await authorize("markets.manage");
  await db.update(markets).set({ active }).where(eq(markets.id, id));
  audit(me.id, active ? "market.activate" : "market.deactivate", "market", id);
  return { ok: true };
}
