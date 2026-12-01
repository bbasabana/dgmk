import { Suspense } from "react";
import { PageSkeleton } from "@/modules/direction/components/page-skeleton";
import { requirePermission } from "@/server/auth/session";
import { listAudit } from "@/server/direction/queries";
import { AuditView } from "@/modules/direction/components/audit-view";

async function Content() {
  const [, initial] = await Promise.all([requirePermission("audit.view"), listAudit(null)]);
  return <AuditView initial={initial} />;
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Content /></Suspense>;
}
