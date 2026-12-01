"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Badge, Button, Card, PageHeader, Switch, cn } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { PERMISSIONS, ROLE_DESCRIPTION, type Permission } from "@/lib/permissions";
import { ROLES, ROLE_LABEL, type Role } from "@/lib/roles";
import { saveRolePermissions } from "@/server/direction/actions/settings";
import { toast } from "@/stores/toast-store";
import { ROLE_TONE } from "./user-dialogs";

const GROUPS = [...new Set(Object.values(PERMISSIONS).map((p) => p.group))];

export function RolesView({ initial }: { initial: Record<string, string[]> }) {
  const [role, setRole] = useState<Role>("ministere");
  const [map, setMap] = useState<Record<string, Set<string>>>(() => Object.fromEntries(ROLES.map((r) => [r, new Set(initial[r] ?? [])])));
  const [saved, setSaved] = useState(() => JSON.stringify(Object.fromEntries(ROLES.map((r) => [r, [...(initial[r] ?? [])].sort()]))));
  const [busy, setBusy] = useState(false);
  const locked = role === "admin";
  const perms = locked ? new Set(Object.keys(PERMISSIONS)) : map[role];
  const dirty = JSON.stringify(Object.fromEntries(ROLES.map((r) => [r, [...map[r]].sort()]))) !== saved;

  const toggle = (p: string, v: boolean) => setMap((m) => { const s = new Set(m[role]); if (v) s.add(p); else s.delete(p); return { ...m, [role]: s }; });
  const save = async () => {
    setBusy(true);
    const r = await saveRolePermissions(role, [...map[role]]);
    setBusy(false);
    if (!r.ok) return toast.error("lock", "Enregistrement impossible", r.error);
    setSaved(JSON.stringify(Object.fromEntries(ROLES.map((x) => [x, [...map[x]].sort()]))));
    toast.success("Droits enregistrés", `${ROLE_LABEL[role]} · ${map[role].size} droits`);
  };

  return (
    <>
      <PageHeader title="Rôles & droits" subtitle="Définissez ce que chaque catégorie d'utilisateurs peut voir et faire. Le menu de chacun s'adapte automatiquement à ses droits." actions={<Button size="sm" icon="check" loading={busy} disabled={locked || !dirty} onClick={save}>Enregistrer</Button>} />
      <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <div className="space-y-2">
          {ROLES.map((r) => (
            <button key={r} onClick={() => setRole(r)} className={cn("relative w-full rounded-2xl border p-4 text-left transition-colors", role === r ? "border-navy bg-navy-50" : "border-line bg-surface hover:bg-navy-50/50")}>
              {role === r && <motion.span layoutId="role-bar" className="absolute inset-y-3 left-0 w-1 rounded-full bg-navy" />}
              <div className="flex items-center justify-between gap-2"><p className="font-semibold text-navy">{ROLE_LABEL[r]}</p><Badge tone={ROLE_TONE[r]}>{r === "admin" ? 17 : map[r].size}</Badge></div>
              <p className="mt-1 text-xs text-muted">{ROLE_DESCRIPTION[r]}</p>
            </button>
          ))}
        </div>
        <Card>
          {locked && <p className="mb-4 flex gap-2 rounded-2xl bg-navy-50 p-3 text-sm text-navy"><Icon name="lock" size={18} className="mt-0.5 shrink-0" />La Direction Générale dispose de tous les droits en permanence : ils ne peuvent pas être retirés.</p>}
          <div className="space-y-6">
            {GROUPS.map((g) => (
              <div key={g}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{g}</p>
                <ul className="divide-y divide-line/70 rounded-2xl border border-line">
                  {(Object.entries(PERMISSIONS) as [Permission, { group: string; label: string }][]).filter(([, p]) => p.group === g).map(([k, p]) => (
                    <li key={k} className="flex items-center justify-between gap-4 px-4 py-3"><div><p className="text-sm font-medium text-navy">{p.label}</p><p className="font-mono text-[11px] text-muted">{k}</p></div>
                      <Switch checked={perms.has(k)} disabled={locked} label={p.label} onChange={(v) => toggle(k, v)} /></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
