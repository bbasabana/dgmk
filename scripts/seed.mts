// npm run db:seed — idempotent. Données de référence + administrateur par défaut.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { randomBytes, scrypt } from "node:crypto";
import { communes, revenueSplits, rolePermissions, tariffs, users } from "../src/db/schema";
import { DEFAULT_TARIFF, SPACE_TYPES } from "../src/lib/constants";
import { DEFAULT_ROLE_PERMISSIONS } from "../src/lib/permissions";
import { ROLES } from "../src/lib/roles";

const N = 2 ** 15;
const hash = (p: string) => new Promise<string>((res, rej) => {
  const salt = randomBytes(16);
  scrypt(p, salt, 64, { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => e ? rej(e) : res(`scrypt$${N}$${salt.toString("base64")}$${k.toString("base64")}`));
});

const db = drizzle(neon(process.env.DATABASE_URL!));

const COMMUNES = ["Bandalungwa", "Barumbu", "Bumbu", "Gombe", "Kalamu", "Kasa-Vubu", "Kimbanseke", "Kinshasa", "Kintambo", "Kisenso", "Lemba", "Limete", "Lingwala", "Makala", "Maluku", "Masina", "Matete", "Mont-Ngafula", "Ndjili", "Ngaba", "Ngaliema", "Ngiri-Ngiri", "Nsele", "Selembao"];
await db.insert(communes).values(COMMUNES.map((name) => ({ name }))).onConflictDoNothing();
await db.insert(tariffs).values(SPACE_TYPES.map((t) => ({ spaceType: t, amountCdf: DEFAULT_TARIFF[t] }))).onConflictDoNothing();

const splitCount = (await db.select().from(revenueSplits)).length;
if (!splitCount) await db.insert(revenueSplits).values([
  { label: "Bénéficiaire 1", percent: 40, position: 0 },
  { label: "Bénéficiaire 2", percent: 30, position: 1 },
  { label: "Marché concerné", percent: 30, position: 2 },
]);

await db.insert(rolePermissions).values(
  ROLES.flatMap((role) => DEFAULT_ROLE_PERMISSIONS[role].map((permission) => ({ role, permission }))),
).onConflictDoNothing();

const login = (process.env.SEED_ADMIN_LOGIN ?? "dgmk-0001").toLowerCase();
const pwd = process.env.SEED_ADMIN_PASSWORD ?? randomBytes(12).toString("base64url");
const rows = await db.insert(users).values({ login, fullName: "Administrateur DGMK", role: "admin", passwordHash: await hash(pwd) }).onConflictDoNothing().returning({ id: users.id });

console.log("Référentiels OK (24 communes, tarifs, répartition, droits).");
console.log(rows.length ? `Admin créé — matricule: ${login} / mot de passe: ${pwd}` : `Admin « ${login} » existe déjà (inchangé).`);
