import "server-only";
import { after } from "next/server";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";

/** Écriture après la réponse : la traçabilité ne ralentit jamais l'utilisateur. */
export function audit(actorId: string, action: string, entity: string, entityId?: string | null, meta?: Record<string, unknown>) {
  after(() => db.insert(auditLogs).values({ actorId, action, entity, entityId: entityId ?? null, meta: meta ?? null }).then(() => undefined));
}
