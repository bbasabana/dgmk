"use client";

import { useEffect, useRef, useState } from "react";
import { Badge, Button, Modal, SelectField, TextField, Wizard, cn } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { QrCode } from "@/components/ui/qr";
import { DEFAULT_TARIFF, SPACE_LABEL, SPACE_TYPES, type SpaceType } from "@/lib/constants";
import { downloadTemplate, readSheet } from "@/lib/export";
import { fmtCdf, fmtNumber } from "@/lib/format";
import { createStall, importStalls, updateStall } from "@/server/direction/actions/stalls";
import type { Options } from "@/server/direction/lookups";
import type { StallRow } from "@/server/direction/queries";
import { toast } from "@/stores/toast-store";

// ───────── Création en 3 étapes
export function StallWizard({ open, onClose, options, tariffs, onDone }: { open: boolean; onClose: () => void; options: Options; tariffs: Record<string, number>; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [communeId, setCommuneId] = useState("");
  const [marketId, setMarketId] = useState("");
  const [type, setType] = useState<SpaceType>("table");
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [occupantName, setOccupantName] = useState("");
  const [occupantPhone, setOccupantPhone] = useState("");
  const [fee, setFee] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!open) { setStep(0); setCode(""); setLabel(""); setOccupantName(""); setOccupantPhone(""); setFee(""); } }, [open]);

  const markets = options.markets.filter((m) => m.active && (!communeId || m.communeId === communeId));
  const price = tariffs[type] ?? DEFAULT_TARIFF[type];
  const next = async () => {
    if (step < 2) return setStep(step + 1);
    setBusy(true);
    const r = await createStall({ marketId, type, code, label, occupantName, occupantPhone, feeCdf: fee || undefined });
    setBusy(false);
    if (!r.ok) return toast.error("alert", "Création impossible", r.error);
    toast.success("Espace enregistré", `${SPACE_LABEL[type]} ${r.code}`);
    onDone(); onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Nouvel espace" subtitle="Table, étalage, kiosque, boutique, magasin, pavillon ou espace libre" size="md">
      <Wizard steps={["Marché", "Espace", "Occupant & tarif"]} step={step} onBack={() => (step === 0 ? onClose() : setStep(step - 1))} onNext={next} canNext={step === 0 ? !!marketId : true} loading={busy} nextLabel={step === 2 ? "Enregistrer" : undefined}>
        {step === 0 && (
          <div className="space-y-5">
            <SelectField label="Commune" icon="pin" placeholder="Toutes les communes" value={communeId} options={options.communes.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => { setCommuneId(v); setMarketId(""); }} />
            <SelectField label="Marché" icon="market" placeholder="Choisir un marché" value={marketId} options={markets.map((m) => ({ value: m.id, label: m.name }))} onChange={setMarketId} />
          </div>
        )}
        {step === 1 && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {SPACE_TYPES.map((t) => (
                <button key={t} type="button" onClick={() => setType(t)} className={cn("rounded-2xl border p-3 text-left transition-colors", type === t ? "border-navy bg-navy text-white" : "border-line hover:bg-navy-50")}>
                  <p className="font-semibold">{SPACE_LABEL[t]}</p><p className={cn("text-xs", type === t ? "text-white/70" : "text-muted")}>{fmtCdf(tariffs[t] ?? DEFAULT_TARIFF[t])}</p>
                </button>
              ))}
            </div>
            <TextField label="Code (optionnel)" icon="badge" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Généré automatiquement (ex. TB-0042)" />
            <TextField label="Libellé (optionnel)" icon="edit" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="ex. Allée des légumes, n°12" />
          </div>
        )}
        {step === 2 && (
          <div className="space-y-5">
            <TextField label="Occupant" icon="users" value={occupantName} onChange={(e) => setOccupantName(e.target.value)} placeholder="Nom du vendeur / de l'enseigne" />
            <TextField label="Téléphone de l'occupant" icon="phone" inputMode="tel" value={occupantPhone} onChange={(e) => setOccupantPhone(e.target.value)} placeholder="0812 345 678" />
            <TextField label="Montant par passage (FC)" icon="cash" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value.replace(/\D/g, ""))} placeholder={String(price)} hint={`Tarif ${SPACE_LABEL[type].toLowerCase()} : ${fmtCdf(price)}. Laissez vide pour l'appliquer.`} />
          </div>
        )}
      </Wizard>
    </Modal>
  );
}

// ───────── Modification
export function StallEditDialog({ stall, onClose, onDone }: { stall: StallRow | null; onClose: () => void; onDone: () => void }) {
  const [v, setV] = useState({ occupantName: "", occupantPhone: "", label: "", fee: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (stall) setV({ occupantName: stall.occupantName ?? "", occupantPhone: stall.occupantPhone ?? "", label: stall.label ?? "", fee: String(stall.feeCdf) }); }, [stall]);
  return (
    <Modal open={!!stall} onClose={onClose} title="Modifier l'espace" subtitle={stall ? `${SPACE_LABEL[stall.type as SpaceType]} ${stall.code} · ${stall.marketName}` : undefined} size="sm">
      <div className="space-y-5">
        <TextField label="Occupant" icon="users" value={v.occupantName} onChange={(e) => setV({ ...v, occupantName: e.target.value })} />
        <TextField label="Téléphone" icon="phone" inputMode="tel" value={v.occupantPhone} onChange={(e) => setV({ ...v, occupantPhone: e.target.value })} />
        <TextField label="Libellé" icon="edit" value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} />
        <TextField label="Montant par passage (FC)" icon="cash" inputMode="numeric" value={v.fee} onChange={(e) => setV({ ...v, fee: e.target.value.replace(/\D/g, "") })} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Annuler</Button>
          <Button loading={busy} onClick={async () => {
            setBusy(true);
            const r = await updateStall(stall!.id, { occupantName: v.occupantName, occupantPhone: v.occupantPhone, label: v.label, feeCdf: Number(v.fee) });
            setBusy(false);
            if (!r.ok) return toast.error("phone", "Modification impossible", r.error);
            toast.success("Espace mis à jour", stall!.code); onDone(); onClose();
          }}>Enregistrer</Button>
        </div>
      </div>
    </Modal>
  );
}

// ───────── Code QR de l'espace
export function StallQrDialog({ stall, onClose }: { stall: StallRow | null; onClose: () => void }) {
  return (
    <Modal open={!!stall} onClose={onClose} title="QR code de l'espace" subtitle="À afficher sur l'espace · scanné par le POS de l'agent" size="sm">
      {stall && (
        <div className="flex flex-col items-center gap-4 pb-2 text-center">
          <QrCode value={`DGMK-STALL|${stall.qrToken}`} size={220} />
          <div><p className="text-lg font-semibold text-navy">{SPACE_LABEL[stall.type as SpaceType]} {stall.code}</p><p className="text-sm text-muted">{stall.marketName} · {stall.communeName}</p></div>
          <Badge tone="gold">{fmtCdf(stall.feeCdf)} / passage</Badge>
        </div>
      )}
    </Modal>
  );
}

// ───────── Import Excel / CSV
const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
const TYPE_ALIAS: Record<string, SpaceType> = { table: "table", etalage: "etalage", kiosque: "kiosque", boutique: "boutique", magasin: "magasin", pavillon: "pavillon", "espace libre": "espace_libre", espace_libre: "espace_libre", libre: "espace_libre" };

type Parsed = { type: SpaceType; code?: string; label?: string; occupantName?: string; occupantPhone?: string; feeCdf?: number };

export function StallImportDialog({ open, onClose, options, onDone }: { open: boolean; onClose: () => void; options: Options; onDone: () => void }) {
  const [marketId, setMarketId] = useState("");
  const [rows, setRows] = useState<Parsed[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!open) { setRows([]); setErrors([]); setFileName(""); setMarketId(""); } }, [open]);

  const load = async (file: File) => {
    setFileName(file.name);
    try {
      const raw = await readSheet(file);
      const ok: Parsed[] = [], bad: string[] = [];
      raw.forEach((r, i) => {
        const g = (...keys: string[]) => { for (const k of Object.keys(r)) if (keys.includes(norm(k))) return r[k]; return ""; };
        const type = TYPE_ALIAS[norm(g("type", "type d'espace", "espace"))];
        if (!type) return bad.push(`Ligne ${i + 2} : type inconnu « ${String(g("type", "espace")) || "vide"} »`);
        const fee = String(g("tarif", "montant", "fee")).replace(/\D/g, "");
        ok.push({ type, code: String(g("code")).trim() || undefined, label: String(g("libelle", "label")).trim() || undefined, occupantName: String(g("occupant", "nom")).trim() || undefined, occupantPhone: String(g("telephone", "tel", "phone")).trim() || undefined, feeCdf: fee ? Number(fee) : undefined });
      });
      setRows(ok); setErrors(bad.slice(0, 5));
      if (!ok.length) toast.error("file", "Fichier vide ou illisible", "Utilisez le modèle Excel fourni.");
    } catch { toast.error("file", "Lecture impossible", "Le fichier doit être un .xlsx ou .csv valide."); }
  };

  const submit = async () => {
    setBusy(true);
    const r = await importStalls(marketId, rows);
    setBusy(false);
    if (!r.ok) return toast.error("file", "Import impossible", r.error);
    toast.success("Import terminé", `${fmtNumber(r.inserted)} espaces ajoutés${r.skipped ? `, ${fmtNumber(r.skipped)} déjà existants ignorés` : ""}.`);
    onDone(); onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Importer des espaces" subtitle="Fichier Excel ou CSV : un espace par ligne" size="md">
      <div className="space-y-5">
        <SelectField label="Marché de destination" icon="market" placeholder="Choisir un marché" value={marketId} options={options.markets.map((m) => ({ value: m.id, label: `${m.name} · ${options.communes.find((c) => c.id === m.communeId)?.name}` }))} onChange={setMarketId} />
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) load(f); }}
          onClick={() => input.current?.click()} role="button" tabIndex={0}
          className={cn("grid cursor-pointer place-items-center gap-2 rounded-3xl border-2 border-dashed p-8 text-center transition-colors", drag ? "border-navy bg-navy-50" : "border-line hover:bg-navy-50/50")}>
          <span className="grid size-12 place-items-center rounded-2xl bg-navy-50 text-navy"><Icon name="upload" size={22} /></span>
          <p className="font-semibold text-navy">{fileName || "Déposez votre fichier ici ou touchez pour parcourir"}</p>
          <p className="text-xs text-muted">.xlsx ou .csv · colonnes : type, code, libellé, occupant, téléphone, tarif</p>
          <input ref={input} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = ""; }} />
        </div>
        <Button variant="soft" size="sm" icon="download" onClick={() => downloadTemplate(["type", "code", "libelle", "occupant", "telephone", "tarif"], [["table", "", "Allée légumes 1", "Mama Rose", "0812345678", 500], ["kiosque", "", "", "Ets Kimia", "", ""]], "modele-import-espaces")}>Télécharger le modèle Excel</Button>
        {rows.length > 0 && (
          <div className="rounded-2xl border border-line p-4 text-sm">
            <p className="font-semibold text-navy">{fmtNumber(rows.length)} espaces prêts à importer</p>
            <ul className="mt-2 space-y-1 text-muted">{rows.slice(0, 4).map((r, i) => <li key={i}>{SPACE_LABEL[r.type]} {r.code ?? "(code auto)"} · {r.occupantName ?? "sans occupant"}</li>)}{rows.length > 4 && <li>… et {rows.length - 4} autres</li>}</ul>
          </div>
        )}
        {errors.length > 0 && <div className="rounded-2xl bg-flag-red/10 p-4 text-sm text-danger"><p className="font-semibold">Lignes ignorées</p><ul className="mt-1 list-disc pl-4">{errors.map((e) => <li key={e}>{e}</li>)}</ul></div>}
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Annuler</Button><Button loading={busy} disabled={!marketId || !rows.length} onClick={submit} icon="upload">Importer</Button></div>
      </div>
    </Modal>
  );
}
