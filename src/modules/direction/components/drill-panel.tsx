"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Badge, Button, IconButton, Segmented, Skeleton, cn } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { StatCard } from "@/components/ui/stat";
import { BarsChart, DonutChart, TrendChart, type Datum } from "@/components/ui/charts";
import { exportExcel } from "@/lib/export";
import { fmtCdf, fmtNumber } from "@/lib/format";
import { SPACE_LABEL, type SpaceType } from "@/lib/constants";
import type { Filters } from "@/lib/filters";
import type { Constraint, Drill, DrillDim } from "@/server/direction/reports";
import { fetchDrill } from "@/server/direction/actions/reads";
import { toast } from "@/stores/toast-store";
import { DIM_LABEL, fmtBucket, labelize } from "../labels";

export const DRILLABLE: DrillDim[] = ["commune", "market", "agent", "method", "operator", "space"];
export const isDrillDim = (d: string): d is DrillDim => (DRILLABLE as string[]).includes(d);

const pct = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : null);

function Block({ title, subtitle, right, children, className }: { title: string; subtitle?: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-3xl border border-line bg-surface p-5", className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div><h3 className="font-semibold text-navy">{title}</h3>{subtitle && <p className="text-xs text-muted">{subtitle}</p>}</div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function DrillPanel({ open, onClose, filters, start, periodLabel }: {
  open: boolean; onClose: () => void; filters: Filters; start: Constraint | null; periodLabel: string;
}) {
  const [stack, setStack] = useState<Constraint[]>([]);
  const [data, setData] = useState<Drill | null>(null);
  const [loading, setLoading] = useState(false);
  const [metric, setMetric] = useState<"cdf" | "count">("cdf");
  const ticket = useRef(0);
  const body = useRef<HTMLDivElement>(null);

  // Ouverture : on repart de la sélection cliquée.
  useEffect(() => { if (open && start) { setStack([start]); setData(null); } }, [open, start]);

  // Chaque changement de sélection recharge le détail (la dernière requête gagne).
  useEffect(() => {
    if (!open || !stack.length) return;
    const id = ++ticket.current;
    body.current?.scrollTo({ top: 0, behavior: "smooth" });
    setLoading(true);
    fetchDrill(filters, stack)
      .then((d) => { if (id === ticket.current) setData(d); })
      .catch(() => { if (id === ticket.current) toast.error("alert", "Chargement impossible", "Vérifiez votre connexion puis réessayez."); })
      .finally(() => { if (id === ticket.current) setLoading(false); });
  }, [open, stack, filters]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [open, onClose]);

  const drillDeeper = (dim: DrillDim) => (d: Datum) => {
    if (!d.key || d.key === "none") return;
    setStack((s) => [...s, { dim, key: d.key!, label: d.label }]);
  };
  const last = stack[stack.length - 1];
  const k = data?.kpi;

  const exportSeries = async () => {
    if (!data) return;
    await exportExcel(data.series, [
      { header: "Période", value: (r) => r.key }, { header: "Tickets", value: (r) => r.count }, { header: "Montant (FC)", value: (r) => r.total },
    ], `detail-${last?.label ?? "selection"}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-"), "Évolution");
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && last && (
        <div className="fixed inset-0 z-[70]" role="dialog" aria-modal aria-label={`Détail : ${last.label}`}>
          <motion.div className="absolute inset-0 bg-navy/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            className="absolute inset-y-0 right-0 flex w-full flex-col border-l border-line bg-background sm:w-[min(1120px,96vw)] sm:rounded-l-[2rem]"
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 300, damping: 34 }}
          >
            {/* En-tête */}
            <header className="shrink-0 border-b border-line bg-surface px-5 pb-4 pt-5 sm:rounded-tl-[2rem] sm:px-8">
              <div aria-hidden className="absolute inset-x-0 top-0 flex h-1 sm:rounded-tl-[2rem] sm:overflow-hidden">{["bg-flag-blue", "bg-flag-yellow", "bg-flag-red"].map((c) => <span key={c} className={`${c} flex-1`} />)}</div>
              <nav aria-label="Chemin d'exploration" className="mb-2 flex flex-wrap items-center gap-1 text-xs text-muted">
                <button type="button" onClick={onClose} className="rounded-md px-1.5 py-0.5 font-medium hover:bg-navy-50 hover:text-navy">Vue d'ensemble</button>
                {stack.map((c, i) => (
                  <span key={`${c.dim}-${c.key}`} className="flex items-center gap-1">
                    <Icon name="chevronRight" size={12} />
                    <button type="button" disabled={i === stack.length - 1} onClick={() => setStack((s) => s.slice(0, i + 1))}
                      className={cn("rounded-md px-1.5 py-0.5", i === stack.length - 1 ? "font-semibold text-navy" : "font-medium hover:bg-navy-50 hover:text-navy")}>
                      {DIM_LABEL[c.dim]} : {c.label}
                    </button>
                  </span>
                ))}
              </nav>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="truncate text-2xl font-semibold tracking-tight text-navy">{last.label}</h2>
                  <p className="text-sm text-muted">{DIM_LABEL[last.dim]} · {periodLabel}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {stack.length > 1 && <Button variant="ghost" size="sm" onClick={() => setStack((s) => s.slice(0, -1))}>Retour</Button>}
                  <Button variant="secondary" size="sm" icon="download" onClick={exportSeries} disabled={!data}>Excel</Button>
                  <IconButton icon="close" label="Fermer" onClick={onClose} />
                </div>
              </div>
            </header>

            {/* Corps */}
            <div ref={body} className="relative min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8">
              {!data ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>
                  <Skeleton className="h-72" /><Skeleton className="h-72" />
                </div>
              ) : (
                <div className={cn("space-y-5 transition-opacity duration-200", loading && "pointer-events-none opacity-50")}>
                  <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                    <StatCard label="Recettes" icon="wallet" value={k!.total} format={(n) => fmtCdf(n)} delta={pct(k!.total, k!.prev.total)} hint="vs période préc." accent="bg-brand-green-50 text-brand-green" />
                    <StatCard label="Tickets" icon="file" value={k!.count} format={fmtNumber} delta={pct(k!.count, k!.prev.count)} hint="vs période préc." />
                    <StatCard label="Ticket moyen" icon="cash" value={k!.avg} format={(n) => fmtCdf(n)} accent="bg-flag-yellow/25 text-[#7a5200]" />
                    <StatCard label="Part du périmètre" icon="report" value={data.share} format={(n) => `${n.toFixed(1)} %`}
                      hint={data.rank ? `n° ${data.rank.position} sur ${data.rank.of}` : `${fmtNumber(k!.stalls)} espaces`} accent="bg-flag-blue/10 text-[#0450b8]" />
                  </div>

                  <Block title="Évolution" subtitle={data.seriesDim === "day" ? "Par jour" : data.seriesDim === "week" ? "Par semaine" : "Par mois"}
                    right={<Segmented value={metric} onChange={setMetric} items={[{ id: "cdf", label: "Montant" }, { id: "count", label: "Tickets" }]} />}>
                    <TrendChart data={data.series.map((r) => ({ ...r, label: r.key }))} unit={metric} formatX={(s) => fmtBucket(data.seriesDim, s)} />
                  </Block>

                  {data.breakdowns.length > 0 && (
                    <div>
                      <p className="mb-3 flex items-center gap-2 text-sm font-medium text-navy"><Icon name="search" size={16} />Cliquez sur une barre pour explorer plus loin</p>
                      <div className="grid gap-5 lg:grid-cols-2">
                        {data.breakdowns.map((b) => {
                          const rows = labelize(b.dim, b.rows);
                          const donut = b.dim === "method" || b.dim === "space" || b.dim === "operator";
                          return (
                            <Block key={b.dim} title={`Par ${DIM_LABEL[b.dim].toLowerCase()}`} subtitle={rows.length ? `${rows.length} élément${rows.length > 1 ? "s" : ""}` : undefined}>
                              {rows.length === 0 ? <p className="py-8 text-center text-sm text-muted">Aucune donnée sur la période.</p>
                                : donut ? <DonutChart data={rows} onSelect={drillDeeper(b.dim)} />
                                : <BarsChart data={rows} colorIndex={b.dim === "market" ? 3 : b.dim === "agent" ? 5 : undefined} onSelect={drillDeeper(b.dim)} />}
                            </Block>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <Block title="Affluence par heure" subtitle="Heure d'encaissement (Kinshasa)">
                    <BarsChart data={data.hours} horizontal={false} colorIndex={1} height={220} />
                  </Block>

                  <Block title="Espaces les plus rentables" subtitle="Top 10 sur la période">
                    {data.topStalls.length === 0 ? <p className="py-6 text-center text-sm text-muted">Aucun encaissement.</p> : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[34rem] border-separate border-spacing-0 text-sm">
                          <thead><tr className="text-left text-[11px] uppercase tracking-wider text-muted">
                            <th className="pb-2 pr-3 font-semibold">#</th><th className="pb-2 pr-3 font-semibold">Espace</th><th className="pb-2 pr-3 font-semibold">Marché</th>
                            <th className="pb-2 pr-3 text-right font-semibold">Tickets</th><th className="pb-2 text-right font-semibold">Recettes</th>
                          </tr></thead>
                          <tbody>
                            {data.topStalls.map((s, i) => (
                              <tr key={`${s.market}-${s.code}`}>
                                <td className="border-t border-line py-2.5 pr-3 text-muted">{i + 1}</td>
                                <td className="border-t border-line py-2.5 pr-3">
                                  <span className="font-semibold text-navy">{s.code}</span> <Badge tone="navy">{SPACE_LABEL[s.type as SpaceType] ?? s.type}</Badge>
                                  {s.occupant && <p className="text-xs text-muted">{s.occupant}</p>}
                                </td>
                                <td className="border-t border-line py-2.5 pr-3">{s.market}</td>
                                <td className="border-t border-line py-2.5 pr-3 text-right tabular-nums">{fmtNumber(s.count)}</td>
                                <td className="border-t border-line py-2.5 text-right font-semibold tabular-nums text-navy">{fmtCdf(s.total)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Block>
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

