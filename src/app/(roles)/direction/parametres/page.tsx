import { Suspense } from "react";
import { PageSkeleton } from "@/modules/direction/components/page-skeleton";
import { requirePermission } from "@/server/auth/session";
import { getSettings } from "@/server/direction/queries";
import { SettingsView } from "@/modules/direction/components/settings-view";

async function Content() {
  const [, s] = await Promise.all([requirePermission("settings.manage"), getSettings()]);
  return <SettingsView tariffs={Object.fromEntries(s.tariffs.map((t) => [t.spaceType, t.amountCdf]))} splits={s.splits} />;
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Content /></Suspense>;
}
