import { Suspense } from "react";
import { ROLE_LABEL, type Role } from "@/lib/roles";
import { requireRole } from "@/server/auth/session";
import { logoutAction } from "@/app/(auth)/logout";

async function Name({ role }: { role: Role }) {
  const u = await requireRole(role); // memoised: no second query
  return <>{u.fullName}</>;
}

export function RoleHome({ role }: { role: Role }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 p-6">
      <p className="text-sm text-muted">{ROLE_LABEL[role]}</p>
      <h1 className="text-2xl font-semibold text-navy">
        Bonjour, <Suspense fallback="…"><Name role={role} /></Suspense>
      </h1>
      <p className="text-muted">Espace {ROLE_LABEL[role]} · module à venir.</p>
      <form action={logoutAction} className="mt-auto">
        <button className="h-12 w-full rounded-2xl border border-line bg-surface font-medium text-navy active:scale-[.98]">Se déconnecter</button>
      </form>
    </main>
  );
}
