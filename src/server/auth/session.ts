import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { jwtVerify, SignJWT } from "jose";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { rolePermissions, users } from "@/db/schema";
import { ALL_PERMISSIONS, type Permission } from "@/lib/permissions";
import { ROLE_HOME, type Role } from "@/lib/roles";

import { SESSION_COOKIE } from "@/lib/cookie";
export { SESSION_COOKIE };
const TTL_SECONDS = 60 * 60 * 8; // une journée de collecte

const key = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET manquant ou trop court (≥ 32 car.)");
  return new TextEncoder().encode(s);
};

type Claims = { sub: string; role: Role; tv: number };

export async function createSession(c: Claims) {
  const token = await new SignJWT({ role: c.role, tv: c.tv })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(c.sub)
    .setIssuedAt()
    .setExpirationTime(`${TTL_SECONDS}s`)
    .sign(key());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: TTL_SECONDS,
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Signature + expiry only (no DB). Used for cheap checks. */
export async function readClaims(): Promise<Claims | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    return { sub: payload.sub!, role: payload.role as Role, tv: payload.tv as number };
  } catch {
    return null;
  }
}

export type Me = {
  id: string; fullName: string; login: string; phone: string | null; role: Role; marketId: string | null; communeId: string | null;
  active: boolean; tv: number; perms: Set<Permission>;
};

/** Une seule requête : compte + droits du rôle. Mémoïsée par requête. */
const loadMe = cache(async (id: string): Promise<Me | null> => {
  const [u] = await db
    .select({
      id: users.id, fullName: users.fullName, login: users.login, phone: users.phone, role: users.role, marketId: users.marketId, communeId: users.communeId,
      active: users.active, tv: users.tokenVersion,
      perms: sql<string[]>`coalesce(array_agg(${rolePermissions.permission}) filter (where ${rolePermissions.permission} is not null), '{}')`,
    })
    .from(users)
    .leftJoin(rolePermissions, eq(rolePermissions.role, users.role))
    .where(eq(users.id, id))
    .groupBy(users.id)
    .limit(1);
  if (!u) return null;
  const perms = u.role === "admin" ? new Set<Permission>(ALL_PERMISSIONS) : new Set(u.perms as Permission[]); // l'admin ne peut jamais perdre ses droits
  return { ...u, role: u.role as Role, perms };
});

/** Résout la session ; null si absente, expirée, compte désactivé ou sessions révoquées. */
export async function getMe(): Promise<Me | null> {
  const claims = await readClaims();
  if (!claims) return null;
  const me = await loadMe(claims.sub);
  return me && me.active && me.tv === claims.tv ? me : null;
}

/** Guard pour pages / layouts : redirige au lieu de lever. */
export async function requireRole(...allowed: Role[]) {
  const me = await getMe();
  if (!me) redirect("/login");
  if (!allowed.includes(me.role)) redirect(ROLE_HOME[me.role]); // jamais de fuite entre rôles
  return me;
}

export async function requirePermission(perm: Permission) {
  const me = await getMe();
  if (!me) redirect("/login");
  if (!me.perms.has(perm)) redirect(ROLE_HOME[me.role]);
  return me;
}

/** Guard pour server actions : lève au lieu de rediriger (le client affiche un toast). */
export class ForbiddenError extends Error {}
export async function authorize(perm: Permission) {
  const me = await getMe();
  if (!me || !me.perms.has(perm)) throw new ForbiddenError("Accès refusé");
  return me;
}
