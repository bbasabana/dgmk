import { Suspense } from "react";
import { PageSkeleton } from "@/modules/direction/components/page-skeleton";
import { requirePermission } from "@/server/auth/session";
import { listUsers } from "@/server/direction/queries";
import { getOptions } from "@/server/direction/lookups";
import { UsersView } from "@/modules/direction/components/users-view";

async function Content() {
  const [me, users, options] = await Promise.all([requirePermission("users.view"), listUsers(), getOptions()]);
  return <UsersView initial={users} options={options} can={{ manage: me.perms.has("users.manage"), reset: me.perms.has("users.reset") }} />;
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Content /></Suspense>;
}
