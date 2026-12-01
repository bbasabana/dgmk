import { Suspense } from "react";
import { PageSkeleton } from "@/modules/direction/components/page-skeleton";
import { requirePermission } from "@/server/auth/session";
import { getRolePermissions } from "@/server/direction/queries";
import { RolesView } from "@/modules/direction/components/roles-view";

async function Content() {
  const [, map] = await Promise.all([requirePermission("roles.manage"), getRolePermissions()]);
  return <RolesView initial={map} />;
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Content /></Suspense>;
}
