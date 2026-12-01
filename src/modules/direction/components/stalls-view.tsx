"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, IconButton, PageHeader, SelectField, Switch, TextField } from "@/components/ui/primitives";
import { DataTable, type Column } from "@/components/ui/data-table";
import { SPACE_LABEL, SPACE_TYPES, type SpaceType } from "@/lib/constants";
import { fmtCdf, fmtNumber } from "@/lib/format";
import type { Options } from "@/server/direction/lookups";
import type { StallRow } from "@/server/direction/queries";
import { fetchStalls } from "@/server/direction/actions/reads";
import { setStallActive } from "@/server/direction/actions/stalls";
import { toast } from "@/stores/toast-store";
import { StallEditDialog, StallImportDialog, StallQrDialog, StallWizard } from "./stall-dialogs";

type Data = { rows: StallRow[]; total: number; size: number };

export function StallsView({ initial, options, tariffs, canManage }: { initial: Data; options: Options; tariffs: Record<string, number>; canManage: boolean }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [f, setF] = useState({ q: "", communeId: "", marketId: "", type: "", status: "", page: 0 });
  const [pending, start] = useTransition();
  const [wizard, setWizard] = useState(false);
  const [importing, setImporting] = useState(false);
  const [edit, setEdit] = useState<StallRow | null>(null);
  const [qr, setQr] = useState<StallRow | null>(null);
  const first = useRef(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => start(async () => {
      try { setData(await fetchStalls({ q: f.q || undefined, communeId: f.communeId || undefined, marketId: f.marketId || undefined, type: f.type || undefined, status: f.status || undefined, page: f.page })); }
      catch { toast.error("alert", "Chargement impossible", "Réessayez."); }
    }), f.q ? 250 : 0);
    return () => clearTimeout(t);
  }, [f, tick]);

  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, page: 0, ...p }));
  const reload = () => { setTick((t) => t + 1); router.refresh(); };
  const markets = options.markets.filter((m) => !f.communeId || m.communeId === f.communeId);
  const pages = Math.max(1, Math.ceil(data.total / data.size));

  const toggle = async (s: StallRow, v: boolean) => {
    const r = await setStallActive(s.id, v);
    if (!r.ok) return toast.error("alert", "Action impossible", r.error);
    setData((d) => ({ ...d, rows: d.rows.map((x) => (x.id === s.id ? { ...x, active: v } : x)) }));
    toast.success(v ? "Espace activé" : "Espace désactivé", s.code);
  };

  const columns: Column<StallRow>[] = [
    { key: "c", header: "Espace", primary: true, cell: (s) => <div><p className="font-semibold text-navy">{SPACE_LABEL[s.type as SpaceType]} · <span className="font-mono text-[13px]">{s.code}</span></p>{s.label && <p className="text-xs text-muted">{s.label}</p>}</div> },
    { key: "m", header: "Marché", cell: (s) => <div className="min-w-0"><p className="truncate">{s.marketName}</p><p className="truncate text-xs text-muted">{s.communeName}</p></div> },
    { key: "o", header: "Occupant", cell: (s) => <div className="min-w-0"><p className="truncate">{s.occupantName ?? ""}</p>{s.occupantPhone && <p className="text-xs text-muted">{s.occupantPhone}</p>}</div> },
    { key: "f", header: "Tarif", align: "right", cell: (s) => <Badge tone="gold">{fmtCdf(s.feeCdf)}</Badge> },
    { key: "p", header: "Payé 30 j", align: "right", hideOnMobile: true, cell: (s) => fmtCdf(s.paid30) },
    { key: "a", header: "Actif", cell: (s) => <Switch checked={s.active} label={`Activer ${s.code}`} disabled={!canManage} onChange={(v) => toggle(s, v)} /> },
    { key: "x", header: "", cell: (s) => <div className="flex"><IconButton icon="qr" label="QR code" onClick={() => setQr(s)} />{canManage && <IconButton icon="edit" label="Modifier" onClick={() => setEdit(s)} />}</div> },
  ];

  return (
    <>
      <PageHeader title="Espaces & étalages" subtitle="Tables, étalages, kiosques, boutiques, magasins, pavillons et espaces libres · avec le montant à payer par passage."
        actions={canManage && <><Button variant="secondary" size="sm" icon="upload" onClick={() => setImporting(true)}>Importer</Button><Button size="sm" icon="plus" onClick={() => setWizard(true)}>Nouvel espace</Button></>} />

      <Card className="mb-5 grid gap-x-5 gap-y-4 p-4 sm:grid-cols-2 xl:grid-cols-5">
        <TextField label="Rechercher" icon="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Code, libellé, occupant" />
        <SelectField label="Commune" placeholder="Toutes" value={f.communeId} options={options.communes.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => set({ communeId: v, marketId: "" })} />
        <SelectField label="Marché" placeholder="Tous" value={f.marketId} options={markets.map((m) => ({ value: m.id, label: m.name }))} onChange={(v) => set({ marketId: v })} />
        <SelectField label="Type" placeholder="Tous" value={f.type} options={SPACE_TYPES.map((t) => ({ value: t, label: SPACE_LABEL[t] }))} onChange={(v) => set({ type: v })} />
        <SelectField label="Statut" placeholder="Tous" value={f.status} options={[{ value: "active", label: "Actifs" }, { value: "inactive", label: "Inactifs" }]} onChange={(v) => set({ status: v })} />
      </Card>

      <Card className="overflow-hidden p-0">
        <div className={pending ? "opacity-50 transition-opacity" : "transition-opacity"}>
          <DataTable columns={columns} rows={data.rows} rowKey={(s) => s.id} loading={pending} empty={{ icon: "grid", title: "Aucun espace", text: "Ajoutez un espace ou importez un fichier Excel.", action: canManage ? <Button size="sm" icon="plus" onClick={() => setWizard(true)}>Nouvel espace</Button> : undefined }} />
        </div>
        <div className="flex items-center justify-between border-t border-line bg-navy-50/50 px-5 py-3 text-sm">
          <span className="font-semibold text-navy">{fmtNumber(data.total)} espace{data.total > 1 ? "s" : ""}</span>
          <div className="flex items-center gap-1">
            <IconButton icon="chevronLeft" label="Page précédente" disabled={f.page === 0} onClick={() => setF({ ...f, page: f.page - 1 })} />
            <span className="px-2 tabular-nums text-muted">{f.page + 1} / {pages}</span>
            <IconButton icon="chevronRight" label="Page suivante" disabled={f.page + 1 >= pages} onClick={() => setF({ ...f, page: f.page + 1 })} />
          </div>
        </div>
      </Card>

      <StallWizard open={wizard} onClose={() => setWizard(false)} options={options} tariffs={tariffs} onDone={reload} />
      <StallImportDialog open={importing} onClose={() => setImporting(false)} options={options} onDone={reload} />
      <StallEditDialog stall={edit} onClose={() => setEdit(null)} onDone={reload} />
      <StallQrDialog stall={qr} onClose={() => setQr(null)} />
    </>
  );
}
