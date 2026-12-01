"use client";

import { useState } from "react";
import { Badge, Button, Card, IconButton, PageHeader, TextField } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { DEFAULT_TARIFF, SPACE_LABEL, SPACE_TYPES } from "@/lib/constants";
import { fmtCdf } from "@/lib/format";
import { saveSplits, saveTariffs } from "@/server/direction/actions/settings";
import { toast } from "@/stores/toast-store";

type Split = { label: string; percent: string };

export function SettingsView({ tariffs, splits }: { tariffs: Record<string, number>; splits: { label: string; percent: number }[] }) {
  const [t, setT] = useState<Record<string, string>>(() => Object.fromEntries(SPACE_TYPES.map((k) => [k, String(tariffs[k] ?? DEFAULT_TARIFF[k])])));
  const [s, setS] = useState<Split[]>(() => splits.map((x) => ({ label: x.label, percent: String(x.percent) })));
  const [busy, setBusy] = useState<"t" | "s" | null>(null);
  const sum = Math.round(s.reduce((a, b) => a + (Number(b.percent) || 0), 0) * 100) / 100;

  const saveT = async () => {
    setBusy("t");
    const r = await saveTariffs(Object.fromEntries(SPACE_TYPES.map((k) => [k, Number(t[k] || 0)])));
    setBusy(null);
    r.ok ? toast.success("Tarifs enregistrés", "S'appliquent aux nouveaux espaces.") : toast.error("alert", "Enregistrement impossible", r.error);
  };
  const saveS = async () => {
    setBusy("s");
    const r = await saveSplits(s.map((x) => ({ label: x.label, percent: Number(x.percent) || 0 })));
    setBusy(null);
    r.ok ? toast.success("Répartition enregistrée", "Appliquée aux rapports et au tableau de bord.") : toast.error("alert", "Répartition invalide", r.error);
  };

  return (
    <>
      <PageHeader title="Tarifs & répartition" subtitle="Montant à payer par type d'espace et règle de répartition des recettes entre les bénéficiaires." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h2 className="font-semibold text-navy">Tarifs par passage</h2>
          <p className="mb-5 text-sm text-muted">Montant en francs congolais (ex. 500 FC par table). Un espace peut avoir un tarif particulier.</p>
          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
            {SPACE_TYPES.map((k) => <TextField key={k} label={SPACE_LABEL[k]} icon="cash" inputMode="numeric" value={t[k]} onChange={(e) => setT({ ...t, [k]: e.target.value.replace(/\D/g, "") })} trailing={<span className="text-xs font-semibold text-muted">FC</span>} />)}
          </div>
          <div className="mt-6 flex justify-end"><Button loading={busy === "t"} onClick={saveT}>Enregistrer les tarifs</Button></div>
        </Card>

        <Card>
          <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-navy">Répartition des recettes</h2><p className="mb-5 text-sm text-muted">Définie par le système : doit totaliser 100 %.</p></div>
            <Badge tone={sum === 100 ? "green" : "red"} dot>{sum} %</Badge></div>
          <ul className="space-y-4">
            {s.map((x, i) => (
              <li key={i} className="grid grid-cols-[1fr_6.5rem_auto] items-end gap-3">
                <TextField label={`Bénéficiaire ${i + 1}`} value={x.label} onChange={(e) => setS(s.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} />
                <TextField label="Part %" inputMode="decimal" value={x.percent} onChange={(e) => setS(s.map((y, j) => (j === i ? { ...y, percent: e.target.value.replace(/[^\d.]/g, "") } : y)))} />
                <IconButton icon="close" label="Retirer" disabled={s.length <= 1} onClick={() => setS(s.filter((_, j) => j !== i))} />
              </li>
            ))}
          </ul>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-line"><div className="flex h-full">{s.map((x, i) => <div key={i} className="h-full transition-all duration-300" style={{ width: `${Math.min(100, Number(x.percent) || 0)}%`, background: ["#010961", "#026bfc", "#fdcf02", "#1b8a1a", "#fb0202"][i % 5] }} />)}</div></div>
          <p className="mt-2 text-xs text-muted">Exemple : sur 100 000 FC → {s.map((x) => `${x.label || "…"} ${fmtCdf(((Number(x.percent) || 0) * 1000))}`).join(" · ")}</p>
          <div className="mt-6 flex flex-wrap justify-between gap-2">
            <Button variant="soft" size="sm" icon="plus" disabled={s.length >= 8} onClick={() => setS([...s, { label: "", percent: "0" }])}>Ajouter un bénéficiaire</Button>
            <Button loading={busy === "s"} disabled={sum !== 100} onClick={saveS}>Enregistrer la répartition</Button>
          </div>
        </Card>

        <Card className="xl:col-span-2">
          <h2 className="mb-4 flex items-center gap-2 font-semibold text-navy"><Icon name="shield" size={18} />Sécurité de la plateforme</h2>
          <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {[["Verrouillage", "5 échecs → 15 min"], ["Session", "8 heures, cookie sécurisé"], ["Mots de passe", "Hachage scrypt (N=32768)"], ["Traçabilité", "Toutes les actions sensibles journalisées"]].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-navy-50/60 p-4"><dt className="text-xs font-semibold uppercase tracking-wider text-muted">{k}</dt><dd className="mt-1 font-medium text-navy">{v}</dd></div>
            ))}
          </dl>
        </Card>
      </div>
    </>
  );
}
