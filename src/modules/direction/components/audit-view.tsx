"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Badge, Button, Card, PageHeader, SelectField } from "@/components/ui/primitives";
import { DataTable, type Column } from "@/components/ui/data-table";
import { fmtDateTime } from "@/lib/format";
import type { AuditRow, Cursor } from "@/server/direction/queries";
import { fetchAudit } from "@/server/direction/actions/reads";
import { toast } from "@/stores/toast-store";

type Page = { rows: AuditRow[]; next: Cursor };
const GROUPS = [["", "Toutes les actions"], ["user.", "Utilisateurs"], ["pos.", "POS"], ["market.", "Marchés"], ["stall.", "Espaces"], ["payment.", "Paiements"], ["settings.", "Paramètres"], ["role.", "Rôles"]];
const LABEL: Record<string, string> = {
  "user.create": "Utilisateur créé", "user.update": "Utilisateur modifié", "user.activate": "Compte réactivé", "user.deactivate": "Compte désactivé", "user.reset_password": "Mot de passe réinitialisé",
  "user.unlock": "Compte déverrouillé", "user.revoke_all": "Tous les accès réinitialisés", "pos.block": "POS bloqué", "pos.unblock": "POS débloqué", "agent.assign": "Agent affecté",
  "market.create": "Marché créé", "market.update": "Marché modifié", "market.activate": "Marché activé", "market.deactivate": "Marché désactivé", "stall.create": "Espace créé", "stall.import": "Import d'espaces",
  "stall.update": "Espace modifié", "stall.activate": "Espace activé", "stall.deactivate": "Espace désactivé", "payment.create": "Recette enregistrée", "settings.tariffs": "Tarifs modifiés", "settings.splits": "Répartition modifiée", "role.permissions": "Droits modifiés",
};
const tone = (a: string) => (a.includes("deactivate") || a.includes("block") || a.includes("revoke") || a.includes("reset") ? "red" : a.includes("create") || a.includes("import") ? "green" : a.startsWith("settings") || a.startsWith("role") ? "gold" : "navy") as "red" | "green" | "gold" | "navy";

export function AuditView({ initial }: { initial: Page }) {
  const [page, setPage] = useState(initial);
  const [group, setGroup] = useState("");
  const [pending, start] = useTransition();
  const [more, setMore] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    start(async () => { try { setPage(await fetchAudit(null, group || undefined)); } catch { toast.error("alert", "Chargement impossible", "Réessayez."); } });
  }, [group]);

  const columns: Column<AuditRow>[] = [
    { key: "d", header: "Date", cell: (r) => <span className="whitespace-nowrap">{fmtDateTime(r.at)}</span> },
    { key: "a", header: "Action", primary: true, cell: (r) => <Badge tone={tone(r.action)}>{LABEL[r.action] ?? r.action}</Badge> },
    { key: "u", header: "Par", cell: (r) => r.actor ?? "Système" },
    { key: "e", header: "Objet", hideOnMobile: true, cell: (r) => <span className="font-mono text-xs text-muted">{r.entity}{r.entityId ? ` · ${r.entityId.slice(0, 8)}` : ""}</span> },
    { key: "m", header: "Détail", hideOnMobile: true, cell: (r) => <span className="line-clamp-1 max-w-xs font-mono text-xs text-muted">{r.meta ? JSON.stringify(r.meta) : ""}</span> },
  ];

  return (
    <>
      <PageHeader title="Journal d'audit" subtitle="Traçabilité complète : qui a fait quoi, et quand. Les entrées ne peuvent être ni modifiées ni supprimées depuis l'application." />
      <Card className="mb-5 p-4 sm:max-w-sm"><SelectField label="Type d'action" value={group} options={GROUPS.map(([v, l]) => ({ value: v, label: l }))} onChange={setGroup} /></Card>
      <Card className="overflow-hidden p-0">
        <div className={pending ? "opacity-50 transition-opacity" : "transition-opacity"}><DataTable columns={columns} rows={page.rows} rowKey={(r) => r.id} loading={pending} empty={{ icon: "history", title: "Aucune action enregistrée" }} /></div>
        {page.next && <div className="border-t border-line p-4 text-center"><Button variant="soft" size="sm" loading={more} onClick={async () => { setMore(true); try { const r = await fetchAudit(page.next, group || undefined); setPage({ rows: [...page.rows, ...r.rows], next: r.next }); } catch { toast.error("alert", "Chargement impossible", "Réessayez."); } setMore(false); }}>Charger plus</Button></div>}
      </Card>
    </>
  );
}
