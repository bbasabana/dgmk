import { Suspense } from "react";
import { PageSkeleton } from "@/modules/direction/components/page-skeleton";
import { connection } from "next/server";
import { requirePermission } from "@/server/auth/session";
import { getTariffMap, listStalls } from "@/server/direction/queries";
import { getOptions } from "@/server/direction/lookups";
import { StallsView } from "@/modules/direction/components/stalls-view";

async function Content() {
  await connection();
  const [me, initial, options, tariffs] = await Promise.all([requirePermission("stalls.view"), listStalls({}), getOptions(), getTariffMap()]);
  return <StallsView initial={initial} options={options} tariffs={tariffs} canManage={me.perms.has("stalls.manage")} />;
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Content /></Suspense>;
}
