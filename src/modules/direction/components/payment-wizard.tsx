"use client";

import { useEffect, useState } from "react";
import { Badge, Modal, SelectField, TextField, Wizard, cn } from "@/components/ui/primitives";
import { METHOD_LABEL, OPERATOR_LABEL, OPERATORS, PAYMENT_METHODS, SPACE_LABEL, type PaymentMethod, type SpaceType, type Operator } from "@/lib/constants";
import { fmtCdf } from "@/lib/format";
import { fetchStalls } from "@/server/direction/actions/reads";
import { createPayment } from "@/server/direction/actions/payments";
import type { Options } from "@/server/direction/lookups";
import type { StallRow } from "@/server/direction/queries";
import { toast } from "@/stores/toast-store";

const STEPS = ["Marché", "Espace", "Paiement"];

export function PaymentWizard({ open, onClose, options, onDone }: { open: boolean; onClose: () => void; options: Options; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [communeId, setCommuneId] = useState("");
  const [marketId, setMarketId] = useState("");
  const [q, setQ] = useState("");
  const [stalls, setStalls] = useState<StallRow[]>([]);
  const [stall, setStall] = useState<StallRow | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [operator, setOperator] = useState<Operator | "">("");
  const [reference, setReference] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (!open) { setStep(0); setStall(null); setMethod("cash"); setOperator(""); setReference(""); setAmount(""); setQ(""); } }, [open]);
  useEffect(() => {
    if (!marketId || step !== 1) return;
    const t = setTimeout(() => fetchStalls({ marketId, q: q || undefined, status: "active" }).then((r) => setStalls(r.rows)).catch(() => toast.error("alert", "Chargement impossible", "Réessayez.")), 200);
    return () => clearTimeout(t);
  }, [marketId, q, step]);

  const markets = options.markets.filter((m) => m.active && (!communeId || m.communeId === communeId));
  const canNext = step === 0 ? !!marketId : step === 1 ? !!stall : method === "cash" || (!!operator && !!reference.trim());

  const next = async () => {
    if (step < 2) return setStep(step + 1);
    setBusy(true);
    const r = await createPayment({ stallId: stall!.id, method, operator: method === "mobile_money" ? operator : undefined, reference: reference || undefined, amountCdf: amount ? Number(amount) : undefined });
    setBusy(false);
    if (!r.ok) return toast.error("alert", "Enregistrement impossible", r.error);
    toast.success("Recette enregistrée", `Ticket ${r.ticketNo} · ${fmtCdf(r.amountCdf)}`);
    onDone(); onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Nouvelle recette" subtitle="Enregistrer un paiement et générer son ticket" size="md">
      <Wizard steps={STEPS} step={step} onBack={() => (step === 0 ? onClose() : setStep(step - 1))} onNext={next} canNext={canNext} loading={busy} nextLabel={step === 2 ? "Enregistrer" : undefined}>
        {step === 0 && (
          <div className="space-y-5">
            <SelectField label="Commune" icon="pin" placeholder="Toutes les communes" value={communeId} options={options.communes.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => { setCommuneId(v); setMarketId(""); }} />
            <SelectField label="Marché" icon="market" placeholder="Choisir un marché" value={marketId} options={markets.map((m) => ({ value: m.id, label: m.name }))} onChange={(v) => { setMarketId(v); setStall(null); }} />
          </div>
        )}
        {step === 1 && (
          <div className="space-y-4">
            <TextField label="Rechercher un espace" icon="search" placeholder="Code, libellé ou occupant" value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {stalls.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => setStall(s)} className={cn("flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-colors", stall?.id === s.id ? "border-navy bg-navy-50" : "border-line hover:bg-navy-50/50")}>
                    <div className="min-w-0"><p className="truncate font-semibold text-navy">{SPACE_LABEL[s.type as SpaceType]} · {s.code}</p><p className="truncate text-xs text-muted">{s.occupantName ?? "Sans occupant"}</p></div>
                    <Badge tone="gold">{fmtCdf(s.feeCdf)}</Badge>
                  </button>
                </li>
              ))}
              {!stalls.length && <li className="py-8 text-center text-sm text-muted">Aucun espace trouvé dans ce marché.</li>}
            </ul>
          </div>
        )}
        {step === 2 && stall && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-navy-50 p-4 text-sm"><p className="font-semibold text-navy">{SPACE_LABEL[stall.type as SpaceType]} {stall.code}</p><p className="text-muted">{stall.marketName} · montant dû {fmtCdf(stall.feeCdf)}</p></div>
            <div className="grid grid-cols-2 gap-3">
              {PAYMENT_METHODS.map((m) => (
                <button key={m} type="button" onClick={() => setMethod(m)} className={cn("rounded-2xl border p-4 text-left font-semibold transition-colors", method === m ? "border-navy bg-navy text-white" : "border-line text-navy hover:bg-navy-50")}>{METHOD_LABEL[m]}</button>
              ))}
            </div>
            {method === "mobile_money" && (
              <>
                <SelectField label="Opérateur" icon="phone" placeholder="Choisir" value={operator} options={OPERATORS.map((o) => ({ value: o, label: OPERATOR_LABEL[o] }))} onChange={(v) => setOperator(v as Operator)} />
                <TextField label="Référence de transaction" icon="badge" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="ex. TX8F2A91" />
              </>
            )}
            <TextField label="Montant (FC)" icon="cash" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder={String(stall.feeCdf)} hint="Laissez vide pour le tarif de l'espace." />
          </div>
        )}
      </Wizard>
    </Modal>
  );
}
