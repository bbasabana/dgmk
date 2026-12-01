"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Button, Card, PageHeader, Segmented, cn } from "@/components/ui/primitives";
import { StatCard } from "@/components/ui/stat";
import { BarsChart, DonutChart, TrendChart } from "@/components/ui/charts";
import { fmtCdf, fmtNumber } from "@/lib/format";
import { exportExcel, exportPdf, type ExportCol } from "@/lib/export";
import type { Filters } from "@/lib/filters";
import { resolveRange } from "@/lib/filters";
import type { Options } from "@/server/direction/lookups";
import type { Dim, Row } from "@/server/direction/reports";
import { fetchReport } from "@/server/direction/actions/reads";
import { toast } from "@/stores/toast-store";
import { FilterBar } from "./filter-bar";
import { DrillPanel, isDrillDim } from "./drill-panel";
import type { Constraint } from "@/server/direction/reports";
import type { Datum } from "@/components/ui/charts";
import { DIM_LABEL, fmtBucket, labelize } from "../labels";
import { DataTable, type Column } from "@/components/ui/data-table";

type Data = { rows: Row[]; total: number; count: number };
const DIM_ITEMS: { id: Dim; label: string }[] = [
  { id: "commune", label: "Commune" }, { id: "market", label: "Marché" }, { id: "agent", label: "Agent" }, { id: "method", label: "Paiement" },
  { id: "operator", label: "Opérateur" }, { id: "space", label: "Espace" }, { id: "day", label: "Jour" }, { id: "week", label: "Semaine" }, { id: "month", label: "Mois" },
];
const isTime = (d: Dim) => d === "day" || d === "week" || d === "month";

export function ReportBuilder({ initial, initialFilters, options }: { initial: Data; initialFilters: Filters; options: Options }) {
  const [filters, setFilters] = useState(initialFilters);
  const [dim, setDim] = useState<Dim>("commune");
  const [metric, setMetric] = useState<"cdf" | "count">("cdf");
  const [chart, setChart] = useState<"bars" | "donut" | "line">("bars");
  const [data, setData] = useState(initial);
  const [pending, start] = useTransition();
  const [exporting, setExporting] = useState<"xlsx" | "pdf" | null>(null);
  const [drill, setDrill] = useState<Constraint | null>(null);
  const [drillOpen, setDrillOpen] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    start(async () => {
      try { setData(await fetchReport(filters, dim)); }
      catch { toast.error("alert", "Chargement impossible", "Vérifiez votre connexion puis réessayez."); }
    });
  }, [filters, dim]);

  const rows = useMemo(() => labelize(dim, data.rows), [dim, data.rows]);
  const time = isTime(dim);
  const chartRows = time ? rows.map((r) => ({ ...r, label: r.key })) : rows.slice(0, 14);

  const cols: ExportCol<Row>[] = [
    { header: DIM_LABEL[dim], value: (r) => r.label }, { header: "Tickets", value: (r) => r.count },
    { header: "Montant (FC)", value: (r) => r.total }, { header: "Part (%)", value: (r) => (data.total ? Math.round((r.total / data.total) * 1000) / 10 : 0) },
    { header: "Moyenne (FC)", value: (r) => (r.count ? Math.round(r.total / r.count) : 0) },
  ];
  const range = resolveRange(filters);
  const subtitle = `Rapport par ${DIM_LABEL[dim].toLowerCase()} · ${new Intl.DateTimeFormat("fr-FR").format(range.from)} → ${new Intl.DateTimeFormat("fr-FR").format(new Date(range.to.getTime() - 1))}`;

  const run = async (kind: "xlsx" | "pdf") => {
    setExporting(kind);
    try {
      if (kind === "xlsx") await exportExcel(rows, cols, `rapport-${dim}`, `Par ${DIM_LABEL[dim]}`);
      else await exportPdf({ title: "Rapport des recettes", subtitle, rows, cols, name: `rapport-${dim}`, summary: [["Recettes", fmtCdf(data.total)], ["Tickets", fmtNumber(data.count)], ["Ticket moyen", fmtCdf(data.count ? data.total / data.count : 0)], ["Lignes", String(rows.length)]] });
      toast.success("Export prêt", kind === "xlsx" ? "Le fichier Excel a été téléchargé." : "Le rapport PDF a été téléchargé.");
    } catch { toast.error("file", "Export impossible", "Réessayez dans un instant."); }
    setExporting(null);
  };

  const canDrill = isDrillDim(dim);
  const open = (r: Datum) => {
    if (!isDrillDim(dim) || !r.key || r.key === "none") return;
    setDrill({ dim, key: r.key, label: r.label });
    setDrillOpen(true);
  };
  const columns: Column<Row>[] = [
    { key: "l", header: DIM_LABEL[dim], primary: true, cell: (r) => <span className="font-medium text-navy">{time ? fmtBucket(dim, r.key) : r.label}</span> },
    { key: "c", header: "Tickets", align: "right", cell: (r) => fmtNumber(r.count) },
    { key: "t", header: "Montant", align: "right", cell: (r) => <span className="font-semibold">{fmtCdf(r.total)}</span> },
    { key: "p", header: "Part", align: "right", cell: (r) => (
      <div className="flex items-center justify-end gap-2"><div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-line sm:block"><div className="h-full rounded-full bg-navy" style={{ width: `${data.total ? (r.total / data.total) * 100 : 0}%` }} /></div><span>{data.total ? ((r.total / data.total) * 100).toFixed(1) : 0} %</span></div>) },
    { key: "a", header: "Moyenne", align: "right", hideOnMobile: true, cell: (r) => fmtCdf(r.count ? r.total / r.count : 0) },
  ];

  return (
    <>
      <PageHeader title="Rapports" subtitle="Croisez les recettes par commune, marché, agent, mode de paiement ou période · puis exportez." actions={
        <>
          <Button variant="secondary" size="sm" icon="download" loading={exporting === "xlsx"} onClick={() => run("xlsx")}>Excel</Button>
          <Button size="sm" icon="file" loading={exporting === "pdf"} onClick={() => run("pdf")}>PDF</Button>
        </>
      } />
      <FilterBar value={filters} onChange={setFilters} options={options} agents />

      <Card className="mb-5 p-3 sm:p-4">
        <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-muted">Regrouper par</p>
        <Segmented value={dim} onChange={(d) => { setDim(d); setChart(isTime(d) ? "line" : "bars"); }} items={DIM_ITEMS} />
      </Card>

      <div className={cn("space-y-5 transition-opacity", pending && "pointer-events-none opacity-50")}>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard label="Recettes" icon="wallet" value={data.total} format={fmtCdf} accent="bg-brand-green-50 text-brand-green" />
          <StatCard label="Tickets" icon="file" value={data.count} format={fmtNumber} />
          <StatCard label="Ticket moyen" icon="cash" value={data.count ? data.total / data.count : 0} format={fmtCdf} accent="bg-flag-yellow/25 text-[#7a5200]" />
          <StatCard label="Lignes" icon="grid" value={rows.length} format={fmtNumber} hint={`par ${DIM_LABEL[dim].toLowerCase()}`} accent="bg-flag-blue/10 text-[#0450b8]" />
        </div>

        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-navy">Visualisation</h2>
            <div className="flex flex-wrap gap-2">
              <Segmented value={metric} onChange={setMetric} items={[{ id: "cdf", label: "Montant" }, { id: "count", label: "Tickets" }]} />
              <Segmented value={chart} onChange={setChart} items={time ? [{ id: "line", label: "Courbe" }, { id: "bars", label: "Barres" }] : [{ id: "bars", label: "Barres" }, { id: "donut", label: "Anneau" }]} />
            </div>
          </div>
          {time && chart === "line" ? <TrendChart data={chartRows} unit={metric} formatX={(s) => fmtBucket(dim, s)} />
            : time ? <BarsChart data={chartRows.map((r) => ({ ...r, label: fmtBucket(dim, r.key) }))} unit={metric} horizontal={false} />
            : chart === "donut" ? <DonutChart data={chartRows} unit={metric} height={240} onSelect={canDrill ? open : undefined} />
            : <BarsChart data={chartRows} unit={metric} onSelect={canDrill ? open : undefined} />}
        </Card>

        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-semibold text-navy">Détail</h2>
            <p className="text-xs text-muted">{rows.length} ligne{rows.length > 1 ? "s" : ""}</p>
          </div>
          <DataTable columns={columns} rows={rows} rowKey={(r) => r.key} loading={pending} onRowClick={canDrill ? open : undefined} empty={{ icon: "report", title: "Aucune recette sur cette période", text: "Élargissez la période ou retirez des filtres." }} />
          {rows.length > 0 && (
            <div className="flex items-center justify-between border-t border-line bg-navy-50/50 px-5 py-3 text-sm font-semibold text-navy">
              <span>Total</span><span className="tabular-nums">{fmtNumber(data.count)} tickets · {fmtCdf(data.total)}</span>
            </div>
          )}
        </Card>
      </div>
      <DrillPanel open={drillOpen} onClose={() => setDrillOpen(false)} filters={filters} start={drill} periodLabel={subtitle.split(" · ")[1] ?? ""} />
    </>
  );
}
