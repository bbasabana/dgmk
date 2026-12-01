import { Suspense } from "react";
import { PageSkeleton } from "@/modules/direction/components/page-skeleton";
import { connection } from "next/server";
import { requirePermission } from "@/server/auth/session";
import { getDashboard } from "@/server/direction/reports";
import { getOptions } from "@/server/direction/lookups";
import { DashboardView } from "@/modules/direction/components/dashboard-view";
import type { Filters } from "@/lib/filters";

const DEFAULTS: Filters = { period: "30d" };

async function Content() {
  await connection(); // les périodes dépendent de l'heure courante : rendu à la requête
  const [, data, options] = await Promise.all([requirePermission("dashboard.view"), getDashboard(DEFAULTS), getOptions()]);
  return <DashboardView initial={data} initialFilters={DEFAULTS} options={options} />;
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Content /></Suspense>;
}
