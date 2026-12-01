"use client";

import { useEffect, useState } from "react";
import { Modal, SelectField, TextField, Wizard, cn } from "@/components/ui/primitives";
import { CATEGORY_INFO, MARKET_CATEGORIES, type MarketCategory } from "@/lib/constants";
import { createMarket, updateMarket } from "@/server/direction/actions/markets";
import type { Options } from "@/server/direction/lookups";
import type { MarketRow } from "@/server/direction/queries";
import { toast } from "@/stores/toast-store";

const STEPS = ["Localisation", "Catégorie", "Détails"];

export function MarketWizard({ open, onClose, options, market, onDone }: { open: boolean; onClose: () => void; options: Options; market: MarketRow | null; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [communeId, setCommuneId] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<MarketCategory>("municipal");
  const [address, setAddress] = useState("");
  const [capacity, setCapacity] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(0); setCommuneId(market?.communeId ?? ""); setName(market?.name ?? ""); setCategory((market?.category as MarketCategory) ?? "municipal");
    setAddress(market?.address ?? ""); setCapacity(market?.capacity ? String(market.capacity) : "");
  }, [open, market]);

  const canNext = step === 0 ? !!communeId && name.trim().length >= 3 : true;
  const siblings = options.markets.filter((m) => m.communeId === communeId && m.id !== market?.id);

  const next = async () => {
    if (step < 2) return setStep(step + 1);
    setBusy(true);
    const payload = { name, communeId, category, address, capacity };
    const r = market ? await updateMarket(market.id, payload) : await createMarket(payload);
    setBusy(false);
    if (!r.ok) return toast.error("alert", "Enregistrement impossible", r.error);
    toast.success(market ? "Marché mis à jour" : "Marché créé", name);
    onDone(); onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={market ? "Modifier le marché" : "Nouveau marché"} subtitle="Un marché est rattaché à une commune de Kinshasa" size="md">
      <Wizard steps={STEPS} step={step} onBack={() => (step === 0 ? onClose() : setStep(step - 1))} onNext={next} canNext={canNext} loading={busy} nextLabel={step === 2 ? (market ? "Enregistrer" : "Créer le marché") : undefined}>
        {step === 0 && (
          <div className="space-y-5">
            <SelectField label="Commune" icon="pin" placeholder="Choisir la commune" value={communeId} options={options.communes.map((c) => ({ value: c.id, label: c.name }))} onChange={setCommuneId} />
            <TextField label="Nom du marché" icon="market" value={name} onChange={(e) => setName(e.target.value)} placeholder="ex. Marché de la Liberté" />
            {communeId && siblings.length > 0 && <p className="rounded-2xl bg-navy-50 p-3 text-xs text-muted">Marchés déjà enregistrés dans cette commune : <b className="text-navy">{siblings.map((m) => m.name).join(", ")}</b></p>}
          </div>
        )}
        {step === 1 && (
          <div className="grid gap-3">
            {MARKET_CATEGORIES.map((c) => (
              <button key={c} type="button" onClick={() => setCategory(c)} className={cn("rounded-2xl border p-4 text-left transition-colors", category === c ? "border-navy bg-navy-50" : "border-line hover:bg-navy-50/50")}>
                <p className="font-semibold text-navy">{CATEGORY_INFO[c].label}</p><p className="mt-0.5 text-sm text-muted">{CATEGORY_INFO[c].hint}</p>
              </button>
            ))}
          </div>
        )}
        {step === 2 && (
          <div className="space-y-5">
            <TextField label="Adresse / repère" icon="pin" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="ex. Avenue du Marché, près de la gare" />
            <TextField label="Capacité estimée (nombre d'espaces)" icon="grid" inputMode="numeric" value={capacity} onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ""))} placeholder="ex. 800" />
          </div>
        )}
      </Wizard>
    </Modal>
  );
}
