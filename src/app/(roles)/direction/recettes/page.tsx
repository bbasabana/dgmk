import { Suspense } from "react";
import { PageSkeleton } from "@/modules/direction/components/page-skeleton";
import { connection } from "next/server";
import { requirePermission } from "@/server/auth/session";
import { listPayments } from "@/server/direction/queries";
import { getOptions } from "@/server/direction/lookups";
import { PaymentsView } from "@/modules/direction/components/payments-view";
import type { Filters } from "@/lib/filters";

const DEFAULTS: Filters = { period: "7d" };

async function Content() {
  await connection();
  const [me, initial, options] = await Promise.all([requirePermission("payments.view"), listPayments(DEFAULTS, null), getOptions()]);
  return <PaymentsView initial={initial} initialFilters={DEFAULTS} options={options} canCreate={me.perms.has("payments.create")} canExport={me.perms.has("reports.export")} />;
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Content /></Suspense>;
}
