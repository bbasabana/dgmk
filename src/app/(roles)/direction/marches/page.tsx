import { Suspense } from "react";
import { PageSkeleton } from "@/modules/direction/components/page-skeleton";
import { connection } from "next/server";
import { requirePermission } from "@/server/auth/session";
import { listMarkets } from "@/server/direction/queries";
import { getOptions } from "@/server/direction/lookups";
import { MarketsView } from "@/modules/direction/components/markets-view";

async function Content() {
  await connection();
  const [me, markets, options] = await Promise.all([requirePermission("markets.view"), listMarkets(), getOptions()]);
  return <MarketsView markets={markets} options={options} canManage={me.perms.has("markets.manage")} />;
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Content /></Suspense>;
}
