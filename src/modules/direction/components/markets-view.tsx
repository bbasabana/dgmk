"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, IconButton, PageHeader, SelectField, Switch, TextField, type Tone } from "@/components/ui/primitives";
import { DataTable, type Column } from "@/components/ui/data-table";
import { CATEGORY_INFO, MARKET_CATEGORIES, type MarketCategory } from "@/lib/constants";
import { fmtCdf, fmtNumber } from "@/lib/format";
import type { Options } from "@/server/direction/lookups";
import type { MarketRow } from "@/server/direction/queries";
import { setMarketActive } from "@/server/direction/actions/markets";
import { toast } from "@/stores/toast-store";
import { MarketWizard } from "./market-wizard";

const TONE: Record<MarketCategory, Tone> = { reference: "navy", provincial: "blue", municipal: "green", autre: "gray" };

export function MarketsView({ markets, options, canManage }: { markets: MarketRow[]; options: Options; canManage: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [communeId, setCommuneId] = useState("");
  const [category, setCategory] = useState("");
  const [edit, setEdit] = useState<MarketRow | null>(null);
  const [wizard, setWizard] = useState(false);

  const rows = useMemo(() => markets.filter((m) => (!communeId || m.communeId === communeId) && (!category || m.category === category) && (!q || m.name.toLowerCase().includes(q.toLowerCase()))), [markets, q, communeId, category]);
  const withoutMarket = options.communes.filter((c) => !markets.some((m) => m.communeId === c.id));
  const totalRev = rows.reduce((a, m) => a + m.rev30, 0);

  const toggle = async (m: MarketRow, v: boolean) => {
    const r = await setMarketActive(m.id, v);
    if (!r.ok) return toast.error("alert", "Action impossible", r.error);
    toast.success(v ? "Marché activé" : "Marché désactivé", m.name); router.refresh();
  };

  const columns: Column<MarketRow>[] = [
    { key: "n", header: "Marché", primary: true, cell: (m) => <div><p className="font-semibold text-navy">{m.name}</p><p className="text-xs text-muted">{m.address ?? "Adresse non renseignée"}</p></div> },
    { key: "c", header: "Commune", cell: (m) => m.communeName },
    { key: "k", header: "Catégorie", cell: (m) => <Badge tone={TONE[m.category as MarketCategory]}>{CATEGORY_INFO[m.category as MarketCategory].label.replace("Marché ", "")}</Badge> },
    { key: "s", header: "Espaces", align: "right", cell: (m) => fmtNumber(m.stalls) },
    { key: "r", header: "Recettes 30 j", align: "right", cell: (m) => <span className="font-semibold">{fmtCdf(m.rev30)}</span> },
    { key: "a", header: "Actif", cell: (m) => <Switch checked={m.active} label={`Activer ${m.name}`} disabled={!canManage} onChange={(v) => toggle(m, v)} /> },
    { key: "e", header: "", hideOnMobile: false, cell: (m) => canManage ? <IconButton icon="edit" label="Modifier" onClick={() => { setEdit(m); setWizard(true); }} /> : null },
  ];

  return (
    <>
      <PageHeader title="Communes & marchés" subtitle={`${markets.length} marchés dans ${new Set(markets.map((m) => m.communeId)).size} communes. Chaque marché appartient à une commune et à une catégorie.`}
        actions={canManage && <Button size="sm" icon="plus" onClick={() => { setEdit(null); setWizard(true); }}>Nouveau marché</Button>} />

      <Card className="mb-5 grid gap-x-5 gap-y-4 p-4 sm:grid-cols-3">
        <TextField label="Rechercher" icon="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom du marché" />
        <SelectField label="Commune" placeholder="Toutes" value={communeId} options={options.communes.map((c) => ({ value: c.id, label: c.name }))} onChange={setCommuneId} />
        <SelectField label="Catégorie" placeholder="Toutes" value={category} options={MARKET_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_INFO[c].label }))} onChange={setCategory} />
      </Card>

      <Card className="overflow-hidden p-0">
        <DataTable columns={columns} rows={rows} rowKey={(m) => m.id} empty={{ icon: "market", title: "Aucun marché", text: "Créez le premier marché d'une commune.", action: canManage ? <Button size="sm" icon="plus" onClick={() => setWizard(true)}>Nouveau marché</Button> : undefined }} />
        {rows.length > 0 && <div className="flex justify-between border-t border-line bg-navy-50/50 px-5 py-3 text-sm font-semibold text-navy"><span>{rows.length} marché{rows.length > 1 ? "s" : ""}</span><span className="tabular-nums">{fmtCdf(totalRev)}</span></div>}
      </Card>

      {withoutMarket.length > 0 && (
        <Card className="mt-5">
          <p className="font-semibold text-navy">Communes sans marché enregistré ({withoutMarket.length})</p>
          <div className="mt-3 flex flex-wrap gap-2">{withoutMarket.map((c) => <Badge key={c.id} tone="gold">{c.name}</Badge>)}</div>
        </Card>
      )}

      <MarketWizard open={wizard} onClose={() => setWizard(false)} options={options} market={edit} onDone={() => router.refresh()} />
    </>
  );
}
