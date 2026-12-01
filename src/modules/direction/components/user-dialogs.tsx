"use client";

import { useEffect, useState } from "react";
import { Badge, Button, CopyButton, Modal, SelectField, Switch, TextField, Wizard, cn } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { ROLES, ROLE_LABEL, type Role } from "@/lib/roles";
import { ROLE_DESCRIPTION } from "@/lib/permissions";
import { parseIdentifier } from "@/lib/identifier";
import { formatForDisplay } from "@/lib/identifier";
import { fmtDateTime } from "@/lib/format";
import { createUser, resetPassword, revokeAllAccess, setPosEnabled, setUserActive, unlockUser, updateUser } from "@/server/direction/actions/users";
import type { Options } from "@/server/direction/lookups";
import type { UserRow } from "@/server/direction/queries";
import { toast } from "@/stores/toast-store";

export const ROLE_TONE = { admin: "navy", ministere: "blue", bourgmestre: "gold", chef_marche: "green", agent: "gray" } as const;

// ───────── Identifiants remis une seule fois
export function CredentialsDialog({ creds, onClose }: { creds: { name: string; login: string; password: string } | null; onClose: () => void }) {
  const text = creds ? `DGMK · ${creds.name}\nIdentifiant : ${creds.login}\nMot de passe temporaire : ${creds.password}` : "";
  return (
    <Modal open={!!creds} onClose={onClose} title="Accès créés" subtitle="À transmettre à l'utilisateur" size="sm">
      {creds && (
        <div className="space-y-5">
          <div className="space-y-3 rounded-3xl bg-navy-50 p-5">
            <div><p className="text-xs font-semibold uppercase tracking-wider text-muted">Identifiant</p><p className="font-mono text-xl font-semibold text-navy">{creds.login}</p></div>
            <div><p className="text-xs font-semibold uppercase tracking-wider text-muted">Mot de passe temporaire</p><p className="select-text font-mono text-xl font-semibold tracking-wider text-navy">{creds.password}</p></div>
          </div>
          <p className="flex gap-2 rounded-2xl bg-flag-yellow/25 p-3 text-sm text-[#6b4700]"><Icon name="alert" size={18} className="mt-0.5 shrink-0" />Ce mot de passe ne sera plus affiché. Copiez-le maintenant.</p>
          <div className="flex justify-between gap-2"><CopyButton text={text} label="Copier les accès" /><Button onClick={onClose}>J&apos;ai noté</Button></div>
        </div>
      )}
    </Modal>
  );
}

// ───────── Création en 4 étapes
const STEPS = ["Identité", "Rôle", "Affectation", "Accès"];
export function UserWizard({ open, onClose, options, onDone, onCreds }: { open: boolean; onClose: () => void; options: Options; onDone: () => void; onCreds: (c: { name: string; login: string; password: string }) => void }) {
  const [step, setStep] = useState(0);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<Role>("agent");
  const [communeId, setCommuneId] = useState("");
  const [marketId, setMarketId] = useState("");
  const [posEnabled, setPos] = useState(true);
  const [loginMode, setLoginMode] = useState<"matricule" | "phone">("matricule");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!open) { setStep(0); setFullName(""); setPhone(""); setRole("agent"); setCommuneId(""); setMarketId(""); setPos(true); setLoginMode("matricule"); } }, [open]);

  const p = parseIdentifier(phone);
  const phoneOk = !phone || (p.kind === "phone" && p.ok);
  const needCommune = role === "agent" || role === "bourgmestre";
  const needMarket = role === "chef_marche";
  const markets = options.markets.filter((m) => !communeId || m.communeId === communeId);
  const canNext = step === 0 ? fullName.trim().length >= 3 && phoneOk
    : step === 2 ? (!needCommune || !!communeId) && (!needMarket || !!marketId)
    : step === 3 ? loginMode === "matricule" || (!!phone && phoneOk) : true;

  const next = async () => {
    if (step < 3) return setStep(step + 1);
    setBusy(true);
    const r = await createUser({ fullName, phone: phone || undefined, role, communeId, marketId, posEnabled, loginMode });
    setBusy(false);
    if (!r.ok) return toast.error(r.error.toLowerCase().includes("téléphone") ? "phone" : "badge", "Création impossible", r.error);
    toast.success("Utilisateur créé", fullName);
    onCreds({ name: fullName, login: r.login.toUpperCase(), password: r.password });
    onDone(); onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Nouvel utilisateur" subtitle="Créer un accès à la plateforme et au POS" size="md">
      <Wizard steps={STEPS} step={step} onBack={() => (step === 0 ? onClose() : setStep(step - 1))} onNext={next} canNext={canNext} loading={busy} nextLabel={step === 3 ? "Créer l'utilisateur" : undefined}>
        {step === 0 && (
          <div className="space-y-5">
            <TextField label="Nom complet" icon="users" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="ex. Marie Kabongo" autoComplete="off" />
            <TextField label="Téléphone (optionnel)" icon="phone" inputMode="tel" value={phone} onChange={(e) => setPhone(formatForDisplay(e.target.value))} placeholder="0812 345 678" error={phone && !phoneOk ? "Numéro RDC invalide (08x / 09x)" : undefined} />
          </div>
        )}
        {step === 1 && (
          <div className="grid gap-2.5">
            {ROLES.map((r) => (
              <button key={r} type="button" onClick={() => setRole(r)} className={cn("flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors", role === r ? "border-navy bg-navy-50" : "border-line hover:bg-navy-50/50")}>
                <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2", role === r ? "border-navy bg-navy text-white" : "border-line")}>{role === r && <Icon name="check" size={12} strokeWidth={3.5} />}</span>
                <span><span className="block font-semibold text-navy">{ROLE_LABEL[r]}</span><span className="block text-sm text-muted">{ROLE_DESCRIPTION[r]}</span></span>
              </button>
            ))}
          </div>
        )}
        {step === 2 && (
          <div className="space-y-5">
            <SelectField label={needCommune ? "Commune d'affectation" : "Commune (optionnel)"} icon="pin" placeholder="Choisir la commune" value={communeId} options={options.communes.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => { setCommuneId(v); setMarketId(""); }} />
            {(role === "chef_marche" || role === "agent") && <SelectField label={needMarket ? "Marché" : "Marché par défaut (optionnel)"} icon="market" placeholder="Choisir le marché" value={marketId} options={markets.map((m) => ({ value: m.id, label: m.name }))} onChange={setMarketId} hint={role === "agent" ? "L'agent pourra choisir un autre marché de sa commune depuis le POS." : undefined} />}
            {role === "agent" && <div className="flex items-center justify-between rounded-2xl border border-line p-4"><div><p className="font-semibold text-navy">Accès POS Android</p><p className="text-sm text-muted">Autoriser l&apos;application d&apos;encaissement</p></div><Switch checked={posEnabled} onChange={setPos} label="Accès POS" /></div>}
            {!needCommune && !needMarket && <p className="rounded-2xl bg-navy-50 p-3 text-sm text-muted">Ce rôle voit les données de toute la Ville ; aucune affectation n&apos;est obligatoire.</p>}
          </div>
        )}
        {step === 3 && (
          <div className="space-y-4">
            {(["matricule", "phone"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setLoginMode(m)} className={cn("flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-colors", loginMode === m ? "border-navy bg-navy-50" : "border-line hover:bg-navy-50/50")}>
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-white text-navy"><Icon name={m === "phone" ? "phone" : "badge"} size={18} /></span>
                <span><span className="block font-semibold text-navy">{m === "matricule" ? "Matricule généré automatiquement" : "Numéro de téléphone"}</span>
                  <span className="block text-sm text-muted">{m === "matricule" ? "Le système attribue un matricule unique (ex. AGT-0015)." : phone ? `Connexion avec ${phone}.` : "Renseignez le téléphone à l'étape 1."}</span></span>
              </button>
            ))}
            <div className="rounded-2xl bg-navy-50 p-4 text-sm text-muted"><p className="font-semibold text-navy">Récapitulatif</p>
              <p className="mt-1">{fullName} · {ROLE_LABEL[role]}{communeId ? ` · ${options.communes.find((c) => c.id === communeId)?.name}` : ""}</p>
              <p>Un mot de passe temporaire sera généré et affiché une seule fois.</p></div>
          </div>
        )}
      </Wizard>
    </Modal>
  );
}

// ───────── Fiche utilisateur : édition + actions de sécurité
export function UserDetailDialog({ user, options, onClose, onDone, onCreds, canManage, canReset }: {
  user: UserRow | null; options: Options; onClose: () => void; onDone: () => void; onCreds: (c: { name: string; login: string; password: string }) => void; canManage: boolean; canReset: boolean;
}) {
  const [v, setV] = useState({ fullName: "", role: "agent" as Role, communeId: "", marketId: "", pos: true });
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { if (user) setV({ fullName: user.fullName, role: user.role as Role, communeId: user.communeId ?? "", marketId: user.marketId ?? "", pos: user.posEnabled }); }, [user]);
  if (!user) return null;

  const act = async (key: string, fn: () => Promise<{ ok: boolean; error?: string } & Record<string, unknown>>, ok: string, icon: "alert" | "lock" = "lock") => {
    setBusy(key);
    const r = await fn();
    setBusy(null);
    if (!r.ok) return toast.error(icon, "Action impossible", r.error ?? "Réessayez.");
    toast.success(ok, user.fullName); onDone(); return r;
  };
  const markets = options.markets.filter((m) => !v.communeId || m.communeId === v.communeId);

  return (
    <Modal open onClose={onClose} title={user.fullName} subtitle={`${user.login.toUpperCase()} · créé le ${fmtDateTime(user.createdAt)}`} size="md">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={ROLE_TONE[user.role as Role]}>{ROLE_LABEL[user.role as Role]}</Badge>
          <Badge tone={user.active ? "green" : "red"} dot>{user.active ? "Actif" : "Désactivé"}</Badge>
          {user.role === "agent" && <Badge tone={user.posEnabled ? "blue" : "red"} dot>POS {user.posEnabled ? "autorisé" : "bloqué"}</Badge>}
          <span className="text-xs text-muted">{user.lastLoginAt ? `Dernière connexion ${fmtDateTime(user.lastLoginAt)}` : "Jamais connecté"}</span>
        </div>

        {canManage && (
          <div className="space-y-5">
            <TextField label="Nom complet" icon="users" value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} />
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField label="Rôle" icon="shield" value={v.role} options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} onChange={(r) => setV({ ...v, role: r as Role })} />
              <SelectField label="Commune" icon="pin" placeholder="Aucune" value={v.communeId} options={options.communes.map((c) => ({ value: c.id, label: c.name }))} onChange={(c) => setV({ ...v, communeId: c, marketId: "" })} />
            </div>
            <SelectField label="Marché" icon="market" placeholder="Aucun" value={v.marketId} options={markets.map((m) => ({ value: m.id, label: m.name }))} onChange={(m) => setV({ ...v, marketId: m })} />
            <div className="flex items-center justify-between rounded-2xl border border-line p-4"><div><p className="font-semibold text-navy">Accès POS Android</p><p className="text-sm text-muted">Bloquer le POS sans toucher à l&apos;accès web</p></div><Switch checked={v.pos} onChange={(pos) => setV({ ...v, pos })} label="Accès POS" /></div>
            <div className="flex justify-end"><Button loading={busy === "save"} onClick={() => act("save", () => updateUser({ id: user.id, fullName: v.fullName, role: v.role, communeId: v.communeId || null, marketId: v.marketId || null, posEnabled: v.pos }), "Utilisateur mis à jour")}>Enregistrer</Button></div>
          </div>
        )}

        {(canManage || canReset) && (
          <div className="space-y-3 border-t border-line pt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Sécurité</p>
            <div className="flex flex-wrap gap-2">
              {canReset && <Button variant="secondary" size="sm" icon="key" loading={busy === "pwd"} onClick={async () => { const r = await act("pwd", () => resetPassword(user.id), "Mot de passe réinitialisé"); if (r?.password) onCreds({ name: user.fullName, login: user.login.toUpperCase(), password: String(r.password) }); }}>Réinitialiser le mot de passe</Button>}
              {canReset && <Button variant="secondary" size="sm" icon="lock" loading={busy === "unlock"} onClick={() => act("unlock", () => unlockUser(user.id), "Compte déverrouillé")}>Déverrouiller</Button>}
              {canManage && user.role === "agent" && <Button variant="secondary" size="sm" icon="phone" loading={busy === "pos"} onClick={() => act("pos", () => setPosEnabled(user.id, !user.posEnabled), user.posEnabled ? "POS bloqué" : "POS débloqué")}>{user.posEnabled ? "Bloquer le POS" : "Débloquer le POS"}</Button>}
              {canManage && <Button variant={user.active ? "danger" : "soft"} size="sm" icon="ban" loading={busy === "active"} onClick={() => act("active", () => setUserActive(user.id, !user.active), user.active ? "Compte désactivé" : "Compte activé")}>{user.active ? "Désactiver le compte" : "Réactiver le compte"}</Button>}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ───────── Réinitialisation globale
export function RevokeAllDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!open) setTyped(""); }, [open]);
  return (
    <Modal open={open} onClose={onClose} title="Réinitialiser tous les accès" subtitle="Action sensible" size="sm">
      <div className="space-y-5">
        <p className="flex gap-2 rounded-2xl bg-flag-red/10 p-3 text-sm text-danger"><Icon name="alert" size={18} className="mt-0.5 shrink-0" />Tous les utilisateurs (sauf vous) seront déconnectés du web et des POS, et les verrouillages levés. Ils devront se reconnecter.</p>
        <TextField label="Tapez REINITIALISER pour confirmer" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Annuler</Button>
          <Button variant="danger" loading={busy} disabled={typed !== "REINITIALISER"} onClick={async () => {
            setBusy(true); const r = await revokeAllAccess(typed); setBusy(false);
            if (!r.ok) return toast.error("lock", "Action impossible", r.error);
            toast.success("Accès réinitialisés", `${r.count} utilisateur${r.count > 1 ? "s" : ""} déconnecté${r.count > 1 ? "s" : ""}.`); onDone(); onClose();
          }}>Tout réinitialiser</Button>
        </div>
      </div>
    </Modal>
  );
}
