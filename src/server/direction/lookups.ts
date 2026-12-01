import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { communes, markets, users } from "@/db/schema";

export type Options = {
  communes: { id: string; name: string }[];
  markets: { id: string; name: string; communeId: string; active: boolean }[];
  agents: { id: string; name: string; login: string }[];
};

/** Listes courtes pour les filtres et formulaires (3 requêtes en parallèle). */
export async function getOptions(): Promise<Options> {
  const [c, m, a] = await Promise.all([
    db.select({ id: communes.id, name: communes.name }).from(communes).orderBy(asc(communes.name)),
    db.select({ id: markets.id, name: markets.name, communeId: markets.communeId, active: markets.active }).from(markets).orderBy(asc(markets.name)),
    db.select({ id: users.id, name: users.fullName, login: users.login }).from(users).where(eq(users.role, "agent")).orderBy(asc(users.fullName)),
  ]);
  return { communes: c, markets: m, agents: a };
}
