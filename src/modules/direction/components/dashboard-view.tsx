"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Badge, Card, PageHeader, Segmented, cn } from "@/components/ui/primitives";
import { StatCard } from "@/components/ui/stat";
import { BarsChart, DonutChart, TrendChart } from "@/components/ui/charts";
import { fmtCdf, fmtCompact, fmtNumber } from "@/lib/format";
import { fmtDate } from "@/lib/format";
import type { Filters } from "@/lib/filters";
import type { Options } from "@/server/direction/lookups";
import type { Dashboard } from "@/server/direction/reports";
import { fetchDashboard } from "@/server/direction/actions/reads";
import type { Constraint, DrillDim } from "@/server/direction/reports";
import type { Datum } from "@/components/ui/charts";
import { toast } from "@/stores/toast-store";
import { FilterBar } from "./filter-bar";
import { DrillPanel } from "./drill-panel";
import { fmtBucket, labelize } from "../labels";

const pct = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : null);

function Panel({ title, subtitle, right, children, className }: { title: string; subtitle?: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-semibold text-navy">{title}</h2>{subtitle && <p className="text-xs text-muted">{subtitle}</p>}</div>
        {right}
      </div>
      {children}
    </Card>
  );
}

export function DashboardView({ initial, initialFilters, options }: { initial: Dashboard; initialFilters: Filters; options: Options }) {
  const [filters, setFilters] = useState(initialFilters);
  const [data, setData] = useState(initial);
  const [pending, start] = useTransition();
  const [metric, setMetric] = useState<"cdf" | "count">("cdf");
  const [kind, setKind] = useState<"area" | "line">("area");
  const [drill, setDrill] = useState<Constraint | null>(null);
  const [drillOpen, setDrillOpen] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    start(async () => {
      try { setData(await fetchDashboard(filters)); }
      catch { toast.error("alert", "Chargement impossible", "Vérifiez votre connexion puis réessayez."); }
    });
  }, [filters]);

  const k = data.kpi;
  const coverage = k.activeStalls ? (k.stalls / k.activeStalls) * 100 : 0;
  const series = data.series.map((r) => ({ ...r, label: r.key }));
  const methods = labelize("method", data.byMethod);
  const operators = labelize("operator", data.byOperator);
  const spaces = labelize("space", data.bySpace);
  const select = (dim: DrillDim) => (d: Datum) => {
    if (!d.key || d.key === "none") return;
    setDrill({ dim, key: d.key, label: d.label });
    setDrillOpen(true);
  };
  const periodLabel = `${fmtDate(data.range.from)} au ${fmtDate(new Date(new Date(data.range.to).getTime() - 1))}`;

  return (
    <>
      <PageHeader title="Tableau de bord" subtitle={`Recettes des marchés de Kinshasa · du ${fmtDate(data.range.from)} au ${fmtDate(new Date(new Date(data.range.to).getTime() - 1))}`} />
      <FilterBar value={filters} onChange={setFilters} options={options} agents />

      <div className={cn("space-y-5 transition-opacity duration-200", pending && "pointer-events-none opacity-50")}>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
          <StatCard label="Recettes" icon="wallet" value={k.total} format={(n) => fmtCdf(n)} delta={pct(k.total, k.prev.total)} hint="vs période préc." accent="bg-brand-green-50 text-brand-green" />
          <StatCard label="Tickets" icon="file" value={k.count} format={fmtNumber} delta={pct(k.count, k.prev.count)} hint="vs période préc." />
          <StatCard label="Ticket moyen" icon="cash" value={k.avg} format={(n) => fmtCdf(n)} accent="bg-flag-yellow/25 text-[#7a5200]" />
          <StatCard label="Couverture" icon="grid" value={coverage} format={(n) => `${n.toFixed(0)} %`} hint={`${fmtNumber(k.stalls)} / ${fmtNumber(k.activeStalls)} espaces`} accent="bg-flag-blue/10 text-[#0450b8]" />
          <StatCard label="Agents actifs" icon="pos" value={k.agents} format={fmtNumber} hint="ont encaissé" accent="bg-flag-red/10 text-danger" />
        </div>

        <Panel title="Évolution des recettes" subtitle={data.seriesDim === "day" ? "Par jour" : data.seriesDim === "week" ? "Par semaine" : "Par mois"}
          right={<div className="flex flex-wrap gap-2"><Segmented value={metric} onChange={setMetric} items={[{ id: "cdf", label: "Montant" }, { id: "count", label: "Tickets" }]} /><Segmented value={kind} onChange={setKind} items={[{ id: "area", label: "Aire" }, { id: "line", label: "Courbe" }]} /></div>}>
          <TrendChart data={series} unit={metric} kind={kind} formatX={(s) => fmtBucket(data.seriesDim, s)} />
        </Panel>

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Modes de paiement" subtitle="Espèces et Mobile Money"><DonutChart data={methods} onSelect={select("method")} /></Panel>
          <Panel title="Opérateurs Mobile Money" subtitle="M-Pesa, Airtel, Orange, Africell"><BarsChart data={operators} colorIndex={1} onSelect={select("operator")} /></Panel>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Recettes par commune" subtitle="Top 12"><BarsChart data={data.byCommune} onSelect={select("commune")} /></Panel>
          <Panel title="Recettes par marché" subtitle="Top 8"><BarsChart data={data.byMarket} colorIndex={3} onSelect={select("market")} /></Panel>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Agents terrain" subtitle="Classement par recettes encaissées"><BarsChart data={data.byAgent} colorIndex={5} onSelect={select("agent")} /></Panel>
          <Panel title="Par type d'espace" subtitle="Table, étalage, kiosque, boutique…"><DonutChart data={spaces} onSelect={select("space")} /></Panel>
        </div>

        <Panel title="Répartition des recettes" subtitle="Calculée selon les règles définies dans Tarifs & répartition">
          <div className="grid gap-3 sm:grid-cols-3">
            {data.splits.map((s) => (
              <div key={s.label} className="rounded-2xl border border-line p-4">
                <div className="flex items-center justify-between"><p className="text-sm font-medium text-navy">{s.label}</p><Badge tone="navy">{s.percent} %</Badge></div>
                <p className="mt-2 text-xl font-semibold tabular-nums text-navy">{fmtCdf((k.total * s.percent) / 100)}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">Total encaissé : {fmtCompact(k.total)} FC sur {fmtNumber(k.count)} tickets.</p>
        </Panel>
      </div>
      <DrillPanel open={drillOpen} onClose={() => setDrillOpen(false)} filters={filters} start={drill} periodLabel={periodLabel} />
    </>
  );
}
