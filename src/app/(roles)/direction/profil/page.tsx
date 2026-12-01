import { Suspense } from "react";
import { requireRole } from "@/server/auth/session";
import { ROLE_LABEL } from "@/lib/roles";
import { initials } from "@/lib/format";
import { Badge, PageHeader } from "@/components/ui/primitives";
import { PageSkeleton } from "@/modules/direction/components/page-skeleton";

async function Content() {
  const me = await requireRole("admin");
  const rows: [string, string][] = [
    ["Matricule", me.login.toUpperCase()],
    ["Rôle", ROLE_LABEL[me.role]],
    ...(me.phone ? [["Téléphone", me.phone] as [string, string]] : []),
    ["Droits actifs", `${me.perms.size} permissions`],
  ];
  return (
    <div className="space-y-5">
      <PageHeader title="Mon profil" subtitle="Informations et sécurité de votre compte." />
      <div className="relative max-w-2xl overflow-hidden rounded-3xl border border-line bg-surface">
        <div aria-hidden className="flex h-1">{["bg-flag-blue", "bg-flag-yellow", "bg-flag-red"].map((c) => <span key={c} className={`${c} flex-1`} />)}</div>
        <div className="p-6">
          <div className="flex items-center gap-4">
            <span className="grid size-16 place-items-center rounded-2xl bg-navy-50 text-xl font-bold text-navy">{initials(me.fullName)}</span>
            <div>
              <p className="text-lg font-semibold text-navy">{me.fullName}</p>
              <div className="mt-1.5 flex gap-2"><Badge tone="navy">{ROLE_LABEL[me.role]}</Badge><Badge tone="green" dot>Actif</Badge></div>
            </div>
          </div>
          <dl className="mt-6 divide-y divide-line border-t border-line">
            {rows.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-4 py-3.5 text-sm"><dt className="text-muted">{k}</dt><dd className="font-semibold text-navy">{v}</dd></div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Content /></Suspense>;
}
