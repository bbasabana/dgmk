"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Button, Card, Segmented, SelectField, TextField } from "@/components/ui/primitives";
import { OPERATOR_LABEL, METHOD_LABEL, OPERATORS, PAYMENT_METHODS } from "@/lib/constants";
import { PERIODS, type Filters, type PeriodId } from "@/lib/filters";
import type { Options } from "@/server/direction/lookups";

export function FilterBar({ value, onChange, options, agents = false, operators = true }: {
  value: Filters; onChange: (f: Filters) => void; options: Options; agents?: boolean; operators?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const set = (p: Partial<Filters>) => onChange({ ...value, ...p });
  const markets = options.markets.filter((m) => !value.communeId || m.communeId === value.communeId);
  const extra = [value.communeId, value.marketId, value.method, value.operator, value.agentId].filter(Boolean).length;

  const reset = () => onChange({ period: value.period, from: value.from, to: value.to });

  return (
    <Card className="mb-5 p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented<PeriodId> value={value.period} onChange={(period) => set({ period })} items={PERIODS.map((p) => ({ id: p.id, label: p.label }))} />
        <Button variant="soft" size="sm" icon="filter" onClick={() => setOpen((o) => !o)} className="ml-auto">
          Filtres{extra ? ` · ${extra}` : ""}
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {(value.period === "custom" || open) && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
            <div className="grid grid-cols-1 gap-x-5 gap-y-4 pt-4 sm:grid-cols-2 xl:grid-cols-4">
              {value.period === "custom" && (
                <>
                  <TextField label="Du" type="date" value={value.from ?? ""} onChange={(e) => set({ from: e.target.value || undefined })} />
                  <TextField label="Au" type="date" value={value.to ?? ""} onChange={(e) => set({ to: e.target.value || undefined })} />
                </>
              )}
              {open && (
                <>
                  <SelectField label="Commune" placeholder="Toutes les communes" value={value.communeId ?? ""} options={options.communes.map((c) => ({ value: c.id, label: c.name }))}
                    onChange={(v) => set({ communeId: v || undefined, marketId: undefined })} />
                  <SelectField label="Marché" placeholder="Tous les marchés" value={value.marketId ?? ""} options={markets.map((m) => ({ value: m.id, label: m.name }))} onChange={(v) => set({ marketId: v || undefined })} />
                  <SelectField label="Mode de paiement" placeholder="Tous les modes" value={value.method ?? ""} options={PAYMENT_METHODS.map((m) => ({ value: m, label: METHOD_LABEL[m] }))}
                    onChange={(v) => set({ method: (v || undefined) as Filters["method"], operator: v === "cash" ? undefined : value.operator })} />
                  {operators && value.method !== "cash" && (
                    <SelectField label="Opérateur Mobile Money" placeholder="Tous les opérateurs" value={value.operator ?? ""} options={OPERATORS.map((o) => ({ value: o, label: OPERATOR_LABEL[o] }))} onChange={(v) => set({ operator: (v || undefined) as Filters["operator"] })} />
                  )}
                  {agents && <SelectField label="Agent" placeholder="Tous les agents" value={value.agentId ?? ""} options={options.agents.map((a) => ({ value: a.id, label: `${a.name} (${a.login.toUpperCase()})` }))} onChange={(v) => set({ agentId: v || undefined })} />}
                  {extra > 0 && <div className="flex items-end"><Button variant="ghost" size="sm" icon="close" onClick={reset}>Effacer les filtres</Button></div>}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
