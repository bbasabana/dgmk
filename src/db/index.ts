import "server-only";
import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// HTTP driver: one round-trip per query, no connection pool to warm up
// → stable p95/p99 on serverless cold starts.
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL manquant");

/**
 * Reprise sur erreur réseau transitoire (« fetch failed », reset TCP) : jusqu'à 3 essais avec
 * attente exponentielle + jitter. Les requêtes SQL sont idempotentes côté transport : une erreur
 * réseau avant réponse est rejouée, une erreur SQL (réponse HTTP) ne l'est jamais.
 */
neonConfig.fetchFunction = async (input: RequestInfo | URL, init?: RequestInit) => {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await fetch(input, init);
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 120 * 2 ** attempt + Math.random() * 80));
    }
  }
  throw lastErr;
};

export const db = drizzle(neon(url), { schema });
