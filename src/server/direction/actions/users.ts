"use server";
import { randomInt } from "node:crypto";
import { eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { z } from "zod";
import { authorize } from "@/server/auth/session";
import { hashPassword } from "@/server/auth/password";
import { parseIdentifier } from "@/lib/identifier";
import { ROLES } from "@/lib/roles";
import { ROLE_PREFIX } from "@/lib/constants";
import { audit } from "../audit";
import { fail, isUnique, type Result } from "../result";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; // sans 0/O/1/l/I
const tempPassword = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

const createSchema = z.object({
  fullName: z.string().trim().min(3, "Nom complet requis").max(80),
  phone: z.string().trim().optional(),
  role: z.enum(ROLES),
  communeId: z.string().uuid().optional().or(z.literal("")),
  marketId: z.string().uuid().optional().or(z.literal("")),
  posEnabled: z.boolean().default(true),
  loginMode: z.enum(["matricule", "phone"]),
});

export async function createUser(input: unknown): Promise<Result<{ login: string; password: string; id: string }>> {
  const me = await authorize("users.manage");
  const p = createSchema.safeParse(input);
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Données invalides");
  const d = p.data;

  const phone = d.phone ? parseIdentifier(d.phone) : null;
  if (d.phone && (phone?.kind !== "phone" || !phone.ok)) return fail("Numéro de téléphone invalide");
  if (d.loginMode === "phone" && !phone) return fail("Le téléphone est requis pour l'utiliser comme identifiant");
  if ((d.role === "agent" || d.role === "bourgmestre") && !d.communeId) return fail("Une commune est requise pour ce rôle");
  if (d.role === "chef_marche" && !d.marketId) return fail("Un marché est requis pour un chef de marché");

  let login: string;
  if (d.loginMode === "phone") login = phone!.canonical;
  else {
    const r = await db.execute(sql`select nextval('matricule_seq')::int as n`);
    login = `${ROLE_PREFIX[d.role].toLowerCase()}-${String((r.rows[0] as { n: number }).n).padStart(4, "0")}`;
  }

  const password = tempPassword();
  try {
    const [row] = await db.insert(users).values({
      login, fullName: d.fullName, phone: phone?.canonical ?? null, role: d.role, passwordHash: await hashPassword(password),
      communeId: d.communeId || null, marketId: d.marketId || null, posEnabled: d.posEnabled,
    }).returning({ id: users.id });
    audit(me.id, "user.create", "user", row.id, { login, role: d.role });
    return { ok: true, login, password, id: row.id };
  } catch (e) {
    return fail(isUnique(e) ? "Ce téléphone ou matricule existe déjà" : "Création impossible");
  }
}

const updateSchema = z.object({
  id: z.string().uuid(), fullName: z.string().trim().min(3).max(80), role: z.enum(ROLES),
  communeId: z.string().uuid().nullable(), marketId: z.string().uuid().nullable(), posEnabled: z.boolean(),
});
export async function updateUser(input: unknown): Promise<Result> {
  const me = await authorize("users.manage");
  const p = updateSchema.safeParse(input);
  if (!p.success) return fail("Données invalides");
  const d = p.data;
  if (d.id === me.id && d.role !== "admin") return fail("Vous ne pouvez pas retirer votre propre rôle admin");
  await db.update(users).set({ fullName: d.fullName, role: d.role, communeId: d.communeId, marketId: d.marketId, posEnabled: d.posEnabled, tokenVersion: sql`${users.tokenVersion} + 1` }).where(eq(users.id, d.id));
  audit(me.id, "user.update", "user", d.id, { role: d.role });
  return { ok: true };
}

export async function setUserActive(id: string, active: boolean): Promise<Result> {
  const me = await authorize("users.manage");
  if (id === me.id) return fail("Vous ne pouvez pas désactiver votre propre compte");
  await db.update(users).set({ active, tokenVersion: sql`${users.tokenVersion} + 1` }).where(eq(users.id, id));
  audit(me.id, active ? "user.activate" : "user.deactivate", "user", id);
  return { ok: true };
}

/** Bloque / débloque uniquement le POS Android (l'accès web reste inchangé). */
export async function setPosEnabled(id: string, enabled: boolean): Promise<Result> {
  const me = await authorize("agents.manage");
  await db.update(users).set({ posEnabled: enabled, tokenVersion: sql`${users.tokenVersion} + 1` }).where(eq(users.id, id));
  audit(me.id, enabled ? "pos.unblock" : "pos.block", "user", id);
  return { ok: true };
}

export async function assignAgent(id: string, communeId: string | null, marketId: string | null): Promise<Result> {
  const me = await authorize("agents.manage");
  await db.update(users).set({ communeId, marketId }).where(eq(users.id, id));
  audit(me.id, "agent.assign", "user", id, { communeId, marketId });
  return { ok: true };
}

/** Nouveau mot de passe temporaire (affiché une seule fois) + déconnexion de toutes ses sessions. */
export async function resetPassword(id: string): Promise<Result<{ password: string }>> {
  const me = await authorize("users.reset");
  const password = tempPassword();
  await db.update(users).set({ passwordHash: await hashPassword(password), failedAttempts: 0, lockedUntil: null, tokenVersion: sql`${users.tokenVersion} + 1` }).where(eq(users.id, id));
  audit(me.id, "user.reset_password", "user", id);
  return { ok: true, password };
}

export async function unlockUser(id: string): Promise<Result> {
  const me = await authorize("users.reset");
  await db.update(users).set({ failedAttempts: 0, lockedUntil: null }).where(eq(users.id, id));
  audit(me.id, "user.unlock", "user", id);
  return { ok: true };
}

/** Déconnecte tout le monde (web + POS) sauf l'administrateur qui agit. */
export async function revokeAllAccess(confirm: string): Promise<Result<{ count: number }>> {
  const me = await authorize("users.reset");
  if (confirm !== "REINITIALISER") return fail("Confirmation incorrecte");
  const r = await db.update(users).set({ tokenVersion: sql`${users.tokenVersion} + 1`, failedAttempts: 0, lockedUntil: null }).where(ne(users.id, me.id)).returning({ id: users.id });
  audit(me.id, "user.revoke_all", "user", null, { count: r.length });
  return { ok: true, count: r.length };
}
