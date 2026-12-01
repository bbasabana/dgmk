"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Card, PageHeader, Switch } from "@/components/ui/primitives";
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatCard } from "@/components/ui/stat";
import { fmtCdf, fmtDateTime, fmtNumber, initials } from "@/lib/format";
import type { Options } from "@/server/direction/lookups";
import type { AgentRow } from "@/server/direction/queries";
import { assignAgent, setPosEnabled } from "@/server/direction/actions/users";
import { toast } from "@/stores/toast-store";

function Mini({ value, onChange, options, placeholder, disabled }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; placeholder: string; disabled?: boolean }) {
  return (
    <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} onClick={(e) => e.stopPropagation()}
      className="h-9 w-full min-w-32 rounded-full border border-line bg-surface px-3 text-sm text-navy outline-none focus:border-navy disabled:opacity-60">
      <option value="">{placeholder}</option>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function AgentsView({ agents, options, canManage }: { agents: AgentRow[]; options: Options; canManage: boolean }) {
  const router = useRouter();
  const [list, setList] = useState(agents);
  const todayTotal = list.reduce((a, x) => a + x.today, 0);
  const blocked = list.filter((a) => !a.posEnabled || !a.active).length;
  const working = list.filter((a) => a.ticketsToday > 0).length;

  const patch = (id: string, p: Partial<AgentRow>) => setList((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const pos = async (a: AgentRow, v: boolean) => {
    patch(a.id, { posEnabled: v });
    const r = await setPosEnabled(a.id, v);
    if (!r.ok) { patch(a.id, { posEnabled: !v }); return toast.error("lock", "Action impossible", r.error); }
    toast.success(v ? "POS débloqué" : "POS bloqué", a.fullName);
  };
  const assign = async (a: AgentRow, communeId: string, marketId: string) => {
    const r = await assignAgent(a.id, communeId || null, marketId || null);
    if (!r.ok) return toast.error("alert", "Affectation impossible", r.error);
    patch(a.id, { communeId: communeId || null, marketId: marketId || null });
    toast.success("Affectation enregistrée", `${a.fullName} → ${options.communes.find((c) => c.id === communeId)?.name ?? "aucune commune"}`);
    router.refresh();
  };

  const columns: Column<AgentRow>[] = [
    { key: "n", header: "Agent", primary: true, cell: (a) => (
      <div className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-navy-50 text-xs font-semibold text-navy">{initials(a.fullName)}</span>
        <div className="min-w-0"><p className="truncate font-semibold text-navy">{a.fullName}</p><p className="font-mono text-xs text-muted">{a.login.toUpperCase()}</p></div></div>) },
    { key: "c", header: "Commune", cell: (a) => <Mini value={a.communeId ?? ""} placeholder="Non affecté" disabled={!canManage} options={options.communes.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => assign(a, v, "")} /> },
    { key: "m", header: "Marché", cell: (a) => <Mini value={a.marketId ?? ""} placeholder="Au choix de l'agent" disabled={!canManage || !a.communeId} options={options.markets.filter((m) => m.communeId === a.communeId).map((m) => ({ value: m.id, label: m.name }))} onChange={(v) => assign(a, a.communeId ?? "", v)} /> },
    { key: "t", header: "Aujourd'hui", align: "right", cell: (a) => <div><p className="font-semibold text-navy">{fmtCdf(a.today)}</p><p className="text-xs text-muted">{fmtNumber(a.ticketsToday)} tickets</p></div> },
    { key: "d", header: "30 jours", align: "right", hideOnMobile: true, cell: (a) => fmtCdf(a.d30) },
    { key: "l", header: "Dernier encaissement", hideOnMobile: true, cell: (a) => (a.lastPaymentAt ? fmtDateTime(a.lastPaymentAt) : "") },
    { key: "p", header: "POS", cell: (a) => <div className="flex items-center gap-2"><Switch checked={a.posEnabled} label={`POS de ${a.fullName}`} disabled={!canManage || !a.active} onChange={(v) => pos(a, v)} />{!a.active && <Badge tone="red">Compte désactivé</Badge>}</div> },
  ];

  return (
    <>
      <PageHeader title="Agents & POS" subtitle="Contrôleurs terrain : affectation par commune, suivi des encaissements du jour, blocage du POS Android à distance." />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Agents" icon="users" value={list.length} format={fmtNumber} />
        <StatCard label="Actifs aujourd'hui" icon="pos" value={working} format={fmtNumber} hint="ont encaissé" accent="bg-brand-green-50 text-brand-green" />
        <StatCard label="POS bloqués" icon="ban" value={blocked} format={fmtNumber} accent="bg-flag-red/10 text-danger" />
        <StatCard label="Encaissé aujourd'hui" icon="wallet" value={todayTotal} format={fmtCdf} accent="bg-flag-yellow/25 text-[#7a5200]" />
      </div>
      <Card className="overflow-hidden p-0">
        <DataTable columns={columns} rows={list} rowKey={(a) => a.id} empty={{ icon: "pos", title: "Aucun agent", text: "Créez des utilisateurs avec le rôle « Agent collecteur » pour les voir ici." }} />
      </Card>
    </>
  );
}
