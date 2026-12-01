import "server-only";
import { after } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { DUMMY_HASH, verifyPassword } from "./password";
import { createSession } from "./session";
import { ROLE_HOME, type Role } from "@/lib/roles";
import { parseIdentifier } from "@/lib/identifier";

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export type LoginResult =
  | { ok: true; redirectTo: string }
  | { ok: false; error: "invalid" | "locked" | "inactive"; retryInMin?: number };

export async function authenticate(rawLogin: string, password: string): Promise<LoginResult> {
  // Single indexed read (users_login_uq) with only the columns we need.
  const [u] = await db
    .select({
      id: users.id, role: users.role, hash: users.passwordHash, active: users.active,
      lockedUntil: users.lockedUntil, tv: users.tokenVersion,
    })
    .from(users)
    .where(eq(users.login, parseIdentifier(rawLogin).canonical))
    .limit(1);

  const now = new Date();
  if (u?.lockedUntil && u.lockedUntil > now) {
    return { ok: false, error: "locked", retryInMin: Math.ceil((u.lockedUntil.getTime() - now.getTime()) / 60000) };
  }

  const good = await verifyPassword(password, u?.hash ?? DUMMY_HASH); // même coût que le login existe ou non
  if (!u || !good) {
    if (u) {
      // Atomic increment, lock at the threshold · no read-modify-write race.
      // Après la réponse : l'utilisateur n'attend pas cet aller-retour DB.
      after(() => db.update(users).set({
        failedAttempts: sql`${users.failedAttempts} + 1`,
        lockedUntil: sql`CASE WHEN ${users.failedAttempts} + 1 >= ${MAX_ATTEMPTS}
          THEN now() + make_interval(mins => ${LOCK_MINUTES}) ELSE ${users.lockedUntil} END`,
      }).where(eq(users.id, u.id)));
    }
    return { ok: false, error: "invalid" };
  }
  if (!u.active) return { ok: false, error: "inactive" };

  after(() => db.update(users).set({ failedAttempts: 0, lockedUntil: null, lastLoginAt: now }).where(eq(users.id, u.id)));
  await createSession({ sub: u.id, role: u.role as Role, tv: u.tv });
  return { ok: true, redirectTo: ROLE_HOME[u.role as Role] };
}
