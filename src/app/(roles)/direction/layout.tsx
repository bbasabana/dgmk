import { Suspense } from "react";
import { requireRole } from "@/server/auth/session";
import { ROLE_LABEL } from "@/lib/roles";
import { DirectionShell } from "@/modules/direction/components/shell";
import { BrandLogo } from "@/components/login/brand-logo";

async function Guard({ children }: { children: React.ReactNode }) {
  const me = await requireRole("admin");
  return <DirectionShell user={{ name: me.fullName, roleLabel: ROLE_LABEL[me.role], login: me.login }} perms={[...me.perms]}>{children}</DirectionShell>;
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center bg-background">
      <div className="w-56 animate-pulse"><BrandLogo variant="lockup" className="h-auto w-full" /></div>
    </div>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<Splash />}><Guard>{children}</Guard></Suspense>;
}
