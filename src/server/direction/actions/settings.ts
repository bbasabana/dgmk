"use server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { revenueSplits, rolePermissions, tariffs } from "@/db/schema";
import { authorize } from "@/server/auth/session";
import { ALL_PERMISSIONS } from "@/lib/permissions";
import { ROLES } from "@/lib/roles";
import { SPACE_TYPES } from "@/lib/constants";
import { audit } from "../audit";
import { fail, type Result } from "../result";

export async function saveTariffs(input: Record<string, number>): Promise<Result> {
  const me = await authorize("settings.manage");
  const p = z.record(z.enum(SPACE_TYPES), z.number().int().min(0).max(10_000_000)).safeParse(input);
  if (!p.success) return fail("Montants invalides");
  for (const [t, amount] of Object.entries(p.data)) {
    await db.insert(tariffs).values({ spaceType: t as (typeof SPACE_TYPES)[number], amountCdf: amount }).onConflictDoUpdate({ target: tariffs.spaceType, set: { amountCdf: amount, updatedAt: sql`now()` } });
  }
  audit(me.id, "settings.tariffs", "tariffs", null, p.data);
  return { ok: true };
}

export async function saveSplits(input: { id?: string; label: string; percent: number }[]): Promise<Result> {
  const me = await authorize("settings.manage");
  const p = z.array(z.object({ id: z.string().uuid().optional(), label: z.string().trim().min(2).max(60), percent: z.number().min(0).max(100) })).min(1).max(10).safeParse(input);
  if (!p.success) return fail("Données invalides");
  const sum = Math.round(p.data.reduce((a, b) => a + b.percent, 0) * 100) / 100;
  if (sum !== 100) return fail(`La répartition doit totaliser 100 % (actuellement ${sum} %)`);
  await db.delete(revenueSplits).where(sql`true`);
  await db.insert(revenueSplits).values(p.data.map((s, i) => ({ label: s.label, percent: s.percent, position: i })));
  audit(me.id, "settings.splits", "revenue_splits", null, { splits: p.data });
  return { ok: true };
}

export async function saveRolePermissions(role: string, perms: string[]): Promise<Result> {
  const me = await authorize("roles.manage");
  if (role === "admin") return fail("Les droits de l'administrateur ne sont pas modifiables");
  if (!ROLES.includes(role as (typeof ROLES)[number])) return fail("Rôle inconnu");
  const valid = perms.filter((x) => (ALL_PERMISSIONS as string[]).includes(x));
  await db.delete(rolePermissions).where(eq(rolePermissions.role, role as (typeof ROLES)[number]));
  if (valid.length) await db.insert(rolePermissions).values(valid.map((permission) => ({ role: role as (typeof ROLES)[number], permission })));
  audit(me.id, "role.permissions", "role", role, { count: valid.length });
  return { ok: true };
}
