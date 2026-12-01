import { Suspense } from "react";
import { PageSkeleton } from "@/modules/direction/components/page-skeleton";
import { connection } from "next/server";
import { requirePermission } from "@/server/auth/session";
import { runReport } from "@/server/direction/reports";
import { getOptions } from "@/server/direction/lookups";
import { ReportBuilder } from "@/modules/direction/components/report-builder";
import type { Filters } from "@/lib/filters";

const DEFAULTS: Filters = { period: "30d" };

async function Content() {
  await connection();
  const [, data, options] = await Promise.all([requirePermission("reports.view"), runReport(DEFAULTS, "commune"), getOptions()]);
  return <ReportBuilder initial={data} initialFilters={DEFAULTS} options={options} />;
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Content /></Suspense>;
}
