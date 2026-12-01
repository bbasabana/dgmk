"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Badge, Button, Card, PageHeader, SelectField, TextField } from "@/components/ui/primitives";
import { DataTable, type Column } from "@/components/ui/data-table";
import { ROLES, ROLE_LABEL, type Role } from "@/lib/roles";
import { fmtDateTime, initials } from "@/lib/format";
import type { Options } from "@/server/direction/lookups";
import type { UserRow } from "@/server/direction/queries";
import { fetchUsers } from "@/server/direction/actions/reads";
import { toast } from "@/stores/toast-store";
import { CredentialsDialog, ROLE_TONE, RevokeAllDialog, UserDetailDialog, UserWizard } from "./user-dialogs";

export function UsersView({ initial, options, can }: { initial: UserRow[]; options: Options; can: { manage: boolean; reset: boolean } }) {
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [tick, setTick] = useState(0);
  const [pending, start] = useTransition();
  const [wizard, setWizard] = useState(false);
  const [sel, setSel] = useState<UserRow | null>(null);
  const [creds, setCreds] = useState<{ name: string; login: string; password: string } | null>(null);
  const [revoke, setRevoke] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => start(async () => {
      try { setRows(await fetchUsers({ q: q || undefined, role: role || undefined })); } catch { toast.error("alert", "Chargement impossible", "Réessayez."); }
    }), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q, role, tick]);

  // garde la fiche ouverte synchronisée après une action
  useEffect(() => { if (sel) setSel(rows.find((r) => r.id === sel.id) ?? sel); }, [rows]);
  const reload = () => setTick((t) => t + 1);

  const columns: Column<UserRow>[] = [
    { key: "n", header: "Utilisateur", primary: true, cell: (u) => (
      <div className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-navy-50 text-xs font-semibold text-navy">{initials(u.fullName)}</span>
        <div className="min-w-0"><p className="truncate font-semibold text-navy">{u.fullName}</p><p className="font-mono text-xs text-muted">{u.login.toUpperCase()}</p></div></div>) },
    { key: "r", header: "Rôle", cell: (u) => <Badge tone={ROLE_TONE[u.role as Role]}>{ROLE_LABEL[u.role as Role]}</Badge> },
    { key: "a", header: "Affectation", cell: (u) => <div className="min-w-0"><p className="truncate">{u.marketName ?? u.communeName ?? "Toute la Ville"}</p>{u.marketName && <p className="truncate text-xs text-muted">{u.communeName}</p>}</div> },
    { key: "t", header: "Téléphone", hideOnMobile: true, cell: (u) => u.phone ?? "" },
    { key: "l", header: "Dernière connexion", hideOnMobile: true, cell: (u) => (u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : "") },
    { key: "s", header: "Statut", cell: (u) => <div className="flex flex-wrap gap-1"><Badge tone={u.active ? "green" : "red"} dot>{u.active ? "Actif" : "Désactivé"}</Badge>{u.role === "agent" && !u.posEnabled && <Badge tone="red">POS bloqué</Badge>}</div> },
  ];

  return (
    <>
      <PageHeader title="Utilisateurs" subtitle="Créez les accès : direction, ministère, bourgmestres, chefs de marché et agents terrain (POS)."
        actions={<>{can.reset && <Button variant="secondary" size="sm" icon="refresh" onClick={() => setRevoke(true)}>Réinitialiser tous les accès</Button>}{can.manage && <Button size="sm" icon="plus" onClick={() => setWizard(true)}>Nouvel utilisateur</Button>}</>} />
      <Card className="mb-5 grid gap-x-5 gap-y-4 p-4 sm:grid-cols-2">
        <TextField label="Rechercher" icon="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, matricule ou téléphone" />
        <SelectField label="Rôle" placeholder="Tous les rôles" value={role} options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} onChange={setRole} />
      </Card>
      <Card className="overflow-hidden p-0">
        <div className={pending ? "opacity-50 transition-opacity" : "transition-opacity"}>
          <DataTable columns={columns} rows={rows} rowKey={(u) => u.id} loading={pending} onRowClick={setSel} empty={{ icon: "users", title: "Aucun utilisateur", text: "Créez le premier accès.", action: can.manage ? <Button size="sm" icon="plus" onClick={() => setWizard(true)}>Nouvel utilisateur</Button> : undefined }} />
        </div>
        <div className="border-t border-line bg-navy-50/50 px-5 py-3 text-sm font-semibold text-navy">{rows.length} utilisateur{rows.length > 1 ? "s" : ""}</div>
      </Card>
      <UserWizard open={wizard} onClose={() => setWizard(false)} options={options} onDone={reload} onCreds={setCreds} />
      <UserDetailDialog user={sel} options={options} onClose={() => setSel(null)} onDone={reload} onCreds={setCreds} canManage={can.manage} canReset={can.reset} />
      <RevokeAllDialog open={revoke} onClose={() => setRevoke(false)} onDone={reload} />
      <CredentialsDialog creds={creds} onClose={() => setCreds(null)} />
    </>
  );
}
