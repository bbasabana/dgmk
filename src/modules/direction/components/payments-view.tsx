"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Badge, Button, Card, PageHeader } from "@/components/ui/primitives";
import { DataTable, type Column } from "@/components/ui/data-table";
import { exportExcel, exportPdf, type ExportCol } from "@/lib/export";
import { fmtCdf, fmtDateTime, fmtNumber } from "@/lib/format";
import { SPACE_LABEL, type SpaceType } from "@/lib/constants";
import type { Filters } from "@/lib/filters";
import type { Options } from "@/server/direction/lookups";
import type { Cursor, PaymentRow } from "@/server/direction/queries";
import { fetchPayments, fetchPaymentsExport } from "@/server/direction/actions/reads";
import { toast } from "@/stores/toast-store";
import { FilterBar } from "./filter-bar";
import { PaymentWizard } from "./payment-wizard";
import { TicketModal, methodText } from "./ticket-modal";

type Page = { rows: PaymentRow[]; next: Cursor };

const COLS: ExportCol<PaymentRow>[] = [
  { header: "Ticket", value: (r) => r.ticketNo }, { header: "Date", value: (r) => fmtDateTime(r.paidAt) }, { header: "Commune", value: (r) => r.communeName },
  { header: "Marché", value: (r) => r.marketName }, { header: "Espace", value: (r) => `${SPACE_LABEL[r.stallType as SpaceType]} ${r.stallCode}` }, { header: "Occupant", value: (r) => r.occupantName ?? "" },
  { header: "Agent", value: (r) => r.agentName ?? "" }, { header: "Mode", value: (r) => methodText(r) }, { header: "Référence", value: (r) => r.reference ?? "" }, { header: "Montant (FC)", value: (r) => r.amountCdf },
];

export function PaymentsView({ initial, initialFilters, options, canCreate, canExport }: { initial: Page; initialFilters: Filters; options: Options; canCreate: boolean; canExport: boolean }) {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(initial);
  const [pending, start] = useTransition();
  const [more, setMore] = useState(false);
  const [ticket, setTicket] = useState<PaymentRow | null>(null);
  const [wizard, setWizard] = useState(false);
  const [exporting, setExporting] = useState<"xlsx" | "pdf" | null>(null);
  const first = useRef(true);

  const reload = useCallback(() => start(async () => {
    try { setPage(await fetchPayments(filters, null)); } catch { toast.error("alert", "Chargement impossible", "Réessayez."); }
  }), [filters]);
  useEffect(() => { if (first.current) { first.current = false; return; } reload(); }, [reload]);

  const loadMore = async () => {
    if (!page.next) return;
    setMore(true);
    try { const r = await fetchPayments(filters, page.next); setPage({ rows: [...page.rows, ...r.rows], next: r.next }); } catch { toast.error("alert", "Chargement impossible", "Réessayez."); }
    setMore(false);
  };

  const run = async (kind: "xlsx" | "pdf") => {
    setExporting(kind);
    try {
      const rows = await fetchPaymentsExport(filters);
      const total = rows.reduce((a, r) => a + r.amountCdf, 0);
      if (kind === "xlsx") await exportExcel(rows, COLS, "recettes", "Recettes");
      else await exportPdf({ title: "Journal des recettes", subtitle: `${fmtNumber(rows.length)} tickets`, rows, cols: COLS.filter((c) => !["Occupant", "Référence", "Commune"].includes(c.header)), name: "recettes", summary: [["Recettes", fmtCdf(total)], ["Tickets", fmtNumber(rows.length)]] });
      toast.success("Export prêt", `${fmtNumber(rows.length)} lignes exportées.`);
    } catch { toast.error("file", "Export impossible", "Vérifiez vos droits ou réessayez."); }
    setExporting(null);
  };

  const columns: Column<PaymentRow>[] = [
    { key: "t", header: "Ticket", primary: true, cell: (r) => <span className="font-mono text-[13px] font-semibold text-navy">{r.ticketNo}</span> },
    { key: "d", header: "Date", cell: (r) => <span className="whitespace-nowrap">{fmtDateTime(r.paidAt)}</span> },
    { key: "m", header: "Marché", cell: (r) => <div className="min-w-0"><p className="truncate">{r.marketName}</p><p className="truncate text-xs text-muted">{r.communeName}</p></div> },
    { key: "s", header: "Espace", cell: (r) => `${SPACE_LABEL[r.stallType as SpaceType]} ${r.stallCode}` },
    { key: "a", header: "Agent", hideOnMobile: true, cell: (r) => r.agentName ?? "" },
    { key: "p", header: "Mode", cell: (r) => <Badge tone={r.method === "cash" ? "gold" : "blue"}>{methodText(r)}</Badge> },
    { key: "x", header: "Montant", align: "right", cell: (r) => <span className="font-semibold text-navy">{fmtCdf(r.amountCdf)}</span> },
  ];

  return (
    <>
      <PageHeader title="Recettes" subtitle="Tous les paiements encaissés : par commune, marché, espace et agent. Touchez une ligne pour ouvrir le ticket." actions={
        <>
          {canExport && <><Button variant="secondary" size="sm" icon="download" loading={exporting === "xlsx"} onClick={() => run("xlsx")}>Excel</Button><Button variant="secondary" size="sm" icon="file" loading={exporting === "pdf"} onClick={() => run("pdf")}>PDF</Button></>}
          {canCreate && <Button size="sm" icon="plus" onClick={() => setWizard(true)}>Nouvelle recette</Button>}
        </>
      } />
      <FilterBar value={filters} onChange={setFilters} options={options} agents />
      <Card className="overflow-hidden p-0">
        <div className={pending ? "opacity-50 transition-opacity" : "transition-opacity"}>
          <DataTable columns={columns} rows={page.rows} rowKey={(r) => r.id} loading={pending} onRowClick={setTicket} empty={{ icon: "cash", title: "Aucune recette", text: "Aucun paiement ne correspond à ces filtres." }} />
        </div>
        {page.next && <div className="border-t border-line p-4 text-center"><Button variant="soft" size="sm" loading={more} onClick={loadMore}>Charger plus</Button></div>}
      </Card>
      <TicketModal payment={ticket} onClose={() => setTicket(null)} />
      <PaymentWizard open={wizard} onClose={() => setWizard(false)} options={options} onDone={reload} />
    </>
  );
}
