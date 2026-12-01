import { Suspense } from "react";
import { PageSkeleton } from "@/modules/direction/components/page-skeleton";
import { connection } from "next/server";
import { requirePermission } from "@/server/auth/session";
import { listAgents } from "@/server/direction/queries";
import { getOptions } from "@/server/direction/lookups";
import { AgentsView } from "@/modules/direction/components/agents-view";

async function Content() {
  await connection();
  const [me, agents, options] = await Promise.all([requirePermission("agents.view"), listAgents(), getOptions()]);
  return <AgentsView agents={agents} options={options} canManage={me.perms.has("agents.manage")} />;
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Content /></Suspense>;
}
