"use client";

import { useState } from "react";
import { Badge, Button, Modal } from "@/components/ui/primitives";
import { QrCode } from "@/components/ui/qr";
import { exportTicketPdf } from "@/lib/export";
import { fmtCdf, fmtDateTime, fmtWeekday } from "@/lib/format";
import { METHOD_LABEL, OPERATOR_LABEL, SPACE_LABEL, type Operator, type PaymentMethod, type SpaceType } from "@/lib/constants";
import { toast } from "@/stores/toast-store";
import type { PaymentRow } from "@/server/direction/queries";

export const methodText = (p: Pick<PaymentRow, "method" | "operator">) =>
  p.method === "mobile_money" && p.operator ? OPERATOR_LABEL[p.operator as Operator] : METHOD_LABEL[p.method as PaymentMethod];

export function TicketModal({ payment, onClose }: { payment: PaymentRow | null; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const p = payment;
  const qr = p ? `DGMK|${p.ticketNo}|${p.qrToken}` : "";
  const stall = p ? `${SPACE_LABEL[p.stallType as SpaceType]} ${p.stallCode}` : "";
  const rows: [string, string][] = p ? [
    ["Jour", fmtWeekday(p.paidAt)], ["Date", fmtDateTime(p.paidAt)], ["Agent", p.agentName ?? ""], ["Marché", p.marketName], ["Commune", p.communeName],
    ["Espace", stall], ["Occupant", p.occupantName ?? ""], ["Paiement", methodText(p)], ...(p.reference ? [["Référence", p.reference] as [string, string]] : []),
  ] : [];

  return (
    <Modal open={!!p} onClose={onClose} title="Ticket de paiement" subtitle={p?.ticketNo} size="sm">
      {p && (
        <div className="space-y-5">
          <div className="flex flex-col items-center gap-3 rounded-3xl bg-navy-50/60 p-5">
            <Badge tone="green" dot>Payé</Badge>
            <p className="text-3xl font-semibold tabular-nums text-navy">{fmtCdf(p.amountCdf)}</p>
            <QrCode value={qr} />
          </div>
          <dl className="divide-y divide-line/70 text-sm">
            {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-muted">{k}</dt><dd className="text-right font-medium capitalize text-navy">{v}</dd></div>)}
          </dl>
          <Button className="w-full" icon="download" loading={busy} onClick={async () => {
            setBusy(true);
            try {
              await exportTicketPdf({ ticketNo: p.ticketNo, day: fmtWeekday(p.paidAt), date: fmtDateTime(p.paidAt), agent: p.agentName ?? "", market: p.marketName, commune: p.communeName, stall, amount: fmtCdf(p.amountCdf), method: methodText(p), qr });
              toast.success("Ticket téléchargé", "Le PDF du ticket est prêt à imprimer.");
            } catch { toast.error("file", "Export impossible", "Réessayez dans un instant."); }
            setBusy(false);
          }}>Télécharger le ticket PDF</Button>
        </div>
      )}
    </Modal>
  );
}
