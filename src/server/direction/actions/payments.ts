"use server";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { markets, payments, stalls } from "@/db/schema";
import { authorize } from "@/server/auth/session";
import { OPERATORS, PAYMENT_METHODS } from "@/lib/constants";
import { audit } from "../audit";
import { fail, isUnique, type Result } from "../result";

const schema = z.object({
  stallId: z.string().uuid("Espace requis"),
  amountCdf: z.coerce.number().int().min(1, "Montant invalide").max(10_000_000).optional(),
  method: z.enum(PAYMENT_METHODS),
  operator: z.enum(OPERATORS).optional(),
  reference: z.string().trim().max(60).optional(),
});

const ticketNo = () => {
  const d = new Date(Date.now() + 3_600_000).toISOString().slice(2, 10).replace(/-/g, "");
  return `DGMK-${d}-${randomBytes(3).toString("hex").toUpperCase()}`;
};

export async function createPayment(input: unknown): Promise<Result<{ ticketNo: string; amountCdf: number }>> {
  const me = await authorize("payments.create");
  const p = schema.safeParse(input);
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Données invalides");
  const d = p.data;
  if (d.method === "mobile_money" && !d.operator) return fail("Choisissez l'opérateur Mobile Money");
  if (d.method === "mobile_money" && !d.reference) return fail("Référence de transaction requise");

  const [s] = await db.select({ id: stalls.id, marketId: stalls.marketId, fee: stalls.feeCdf, active: stalls.active, communeId: markets.communeId })
    .from(stalls).innerJoin(markets, eq(markets.id, stalls.marketId)).where(eq(stalls.id, d.stallId)).limit(1);
  if (!s || !s.active) return fail("Espace introuvable ou inactif");

  const amount = d.amountCdf ?? s.fee;
  for (let i = 0; i < 3; i++) {
    const no = ticketNo();
    try {
      const [row] = await db.insert(payments).values({
        ticketNo: no, stallId: s.id, marketId: s.marketId, communeId: s.communeId, agentId: me.id, amountCdf: amount,
        method: d.method, operator: d.method === "mobile_money" ? d.operator! : null, reference: d.reference || null,
      }).returning({ id: payments.id });
      audit(me.id, "payment.create", "payment", row.id, { ticketNo: no, amount });
      return { ok: true, ticketNo: no, amountCdf: amount };
    } catch (e) { if (!isUnique(e)) return fail("Enregistrement impossible"); }
  }
  return fail("Enregistrement impossible");
}
