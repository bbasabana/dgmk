// npm run db:demo          → données de DÉMONSTRATION (marchés, agents, étalages, ~45 jours de recettes)
// npm run db:demo -- purge → supprime toutes ces données (garde communes, tarifs, droits et comptes admin)
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { randomBytes, randomInt, scrypt } from "node:crypto";
import { eq, ne, sql } from "drizzle-orm";
import { communes, markets, payments, stalls, users } from "../src/db/schema";
import { SPACE_PREFIX, SPACE_TYPES, type SpaceType } from "../src/lib/constants";

const db = drizzle(neon(process.env.DATABASE_URL!));

if (process.argv.includes("purge")) {
  await db.delete(payments); await db.delete(stalls); await db.delete(markets); await db.delete(users).where(ne(users.role, "admin"));
  console.log("Données de démonstration supprimées."); process.exit(0);
}

const N = 2 ** 15;
const hash = (p: string) => new Promise<string>((res, rej) => {
  const salt = randomBytes(16);
  scrypt(p, salt, 64, { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => e ? rej(e) : res(`scrypt$${N}$${salt.toString("base64")}$${k.toString("base64")}`));
});
const pick = <T,>(a: readonly T[]) => a[randomInt(a.length)];
const weighted = <T,>(items: [T, number][]) => { let r = randomInt(1000) / 1000 * items.reduce((a, b) => a + b[1], 0); for (const [v, w] of items) if ((r -= w) <= 0) return v; return items[0][0]; };

const cm = new Map((await db.select().from(communes)).map((c) => [c.name, c.id]));
const MARKETS: [string, string, "reference" | "provincial" | "municipal" | "autre"][] = [
  ["Marché Central", "Kinshasa", "reference"], ["Marché de la Liberté", "Masina", "provincial"], ["Marché Gambela", "Kasa-Vubu", "provincial"], ["Marché Zando", "Kinshasa", "reference"],
  ["Marché de Ngiri-Ngiri", "Ngiri-Ngiri", "municipal"], ["Marché de Matete", "Matete", "municipal"], ["Marché de Lemba", "Lemba", "municipal"], ["Marché de Bandalungwa", "Bandalungwa", "municipal"],
  ["Marché de Ndjili", "Ndjili", "municipal"], ["Marché de Kintambo", "Kintambo", "municipal"], ["Marché de Limete", "Limete", "municipal"], ["Marché de Ngaliema", "Ngaliema", "autre"],
];
const mk = await db.insert(markets).values(MARKETS.map(([name, c, category]) => ({ name, category, communeId: cm.get(c)!, capacity: 300 + randomInt(900) }))).onConflictDoNothing().returning();
console.log(mk.length, "marchés");

const pwd = process.env.DEMO_PASSWORD ?? "Demo-2026!";
const ph = await hash(pwd);
const NAMES = ["Jean-Pierre Mbuyi", "Marie Kabongo", "Patrick Lunda", "Grâce Ngalula", "Joël Mukendi", "Esther Tshimanga", "Blaise Kalala", "Nadège Mwamba", "Christian Ilunga", "Sarah Kasongo", "Fiston Mbala", "Léa Kitenge"];
const agents: { id: string; communeId: string }[] = [];
for (const m of mk) for (let i = 0; i < (m.category === "reference" ? 2 : 1); i++) {
  const n = (await db.execute(sql`select nextval('matricule_seq')::int as n`)).rows[0] as { n: number };
  const [u] = await db.insert(users).values({ login: `agt-${String(n.n).padStart(4, "0")}`, fullName: pick(NAMES) + (i ? " Jr" : ""), role: "agent", passwordHash: ph, communeId: m.communeId, marketId: m.id }).returning();
  agents.push({ id: u.id, communeId: m.communeId });
}
console.log(agents.length, "agents");

const FEE: Record<SpaceType, number> = { table: 500, etalage: 200, kiosque: 1000, boutique: 2000, magasin: 3000, pavillon: 2500, espace_libre: 200 };
const OCC = ["Mama Rose", "Papa Albert", "Tantine Julie", "Maman Béa", "Ets Kimia", "Mr Lukusa", "Mama Nzuzi", "Ets Beauté", "Papa Dieudonné", "Mama Christelle"];
const allStalls: { id: string; marketId: string; communeId: string; type: SpaceType; fee: number }[] = [];
for (const m of mk) {
  const count = m.category === "reference" ? 140 : m.category === "provincial" ? 90 : 45;
  const counters = new Map<SpaceType, number>();
  const rows = Array.from({ length: count }, () => {
    const type = weighted<SpaceType>([["table", 55], ["etalage", 20], ["kiosque", 8], ["boutique", 6], ["magasin", 3], ["pavillon", 2], ["espace_libre", 6]]);
    const n = (counters.get(type) ?? 0) + 1; counters.set(type, n);
    return { marketId: m.id, type, code: `${SPACE_PREFIX[type]}-${String(n).padStart(4, "0")}`, occupantName: pick(OCC), feeCdf: FEE[type] };
  });
  const ins = await db.insert(stalls).values(rows).returning();
  ins.forEach((s) => allStalls.push({ id: s.id, marketId: m.id, communeId: m.communeId, type: s.type, fee: s.feeCdf }));
}
console.log(allStalls.length, "espaces");

const DAYS = 45, now = Date.now(), dayMs = 86_400_000;
let seq = 0, total = 0;
let batch: (typeof payments.$inferInsert)[] = [];
const flush = async () => { if (batch.length) { await db.insert(payments).values(batch); total += batch.length; batch = []; } };
for (let d = DAYS; d >= 0; d--) {
  const base = now - d * dayMs;
  const dow = new Date(base).getUTCDay();
  const prob = (dow === 0 ? 0.35 : 0.62) * (0.75 + (DAYS - d) / DAYS * 0.35); // croissance progressive
  for (const s of allStalls) {
    if (Math.random() > prob) continue;
    const ag = agents.filter((a) => a.communeId === s.communeId);
    const method = Math.random() < 0.62 ? "cash" : "mobile_money";
    const t = new Date(base); t.setUTCHours(6 + randomInt(10), randomInt(60), randomInt(60)); // 07h–17h Kinshasa
    if (t.getTime() > now) continue;
    batch.push({
      ticketNo: `DGMK-${t.toISOString().slice(2, 10).replace(/-/g, "")}-${(++seq).toString(36).toUpperCase().padStart(6, "0")}`,
      stallId: s.id, marketId: s.marketId, communeId: s.communeId, agentId: pick(ag).id, amountCdf: s.fee, method,
      operator: method === "mobile_money" ? weighted<"mpesa" | "airtel_money" | "orange_money" | "africell_money">([["mpesa", 45], ["airtel_money", 25], ["orange_money", 22], ["africell_money", 8]]) : null,
      reference: method === "mobile_money" ? `TX${randomBytes(4).toString("hex").toUpperCase()}` : null, paidAt: t,
    });
    if (batch.length >= 1000) await flush();
  }
}
await flush();
console.log(total, "recettes");
console.log(`Mot de passe de tous les agents de démo : ${pwd}`);
