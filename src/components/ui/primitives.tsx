"use client";

import { forwardRef, useEffect, useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icon, type IconName } from "./icons";
import { toast } from "@/stores/toast-store";

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export const ease = [0.22, 1, 0.36, 1] as const;

// ───────── Button
type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "soft";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-navy text-white hover:bg-navy-700",
  secondary: "border border-line bg-surface text-navy hover:bg-navy-50",
  ghost: "text-navy hover:bg-navy-50",
  soft: "bg-navy-50 text-navy hover:bg-[#e2e6f8]",
  danger: "bg-danger text-white hover:brightness-110",
};

export function Button({ variant = "primary", size = "md", loading, icon, children, className, disabled, ...rest }: {
  variant?: BtnVariant; size?: "sm" | "md"; loading?: boolean; icon?: IconName;
} & Omit<React.ComponentProps<typeof motion.button>, "children"> & { children?: React.ReactNode }) {
  return (
    <motion.button
      whileTap={{ scale: 0.96 }}
      disabled={disabled || loading}
      className={cn("relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-9 px-4 text-sm" : "h-12 px-6 text-[15px]", BTN[variant], className)}
      {...rest}
    >
      {loading ? <span className="size-4 animate-spin rounded-full border-2 border-current/30 border-t-current" /> : icon && <Icon name={icon} size={size === "sm" ? 16 : 18} />}
      {children}
    </motion.button>
  );
}

export function IconButton({ icon, label, className, ...rest }: { icon: IconName; label: string } & React.ComponentProps<"button">) {
  return (
    <button aria-label={label} title={label} className={cn("grid size-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-navy-50 hover:text-navy active:scale-90 disabled:opacity-40", className)} {...rest}>
      <Icon name={icon} size={18} />
    </button>
  );
}

// ───────── Badge
const TONES = {
  navy: "bg-navy-50 text-navy", green: "bg-brand-green-50 text-brand-green", gold: "bg-flag-yellow/25 text-[#7a5200]",
  red: "bg-flag-red/10 text-danger", blue: "bg-flag-blue/10 text-[#0450b8]", gray: "bg-line/70 text-muted",
} as const;
export type Tone = keyof typeof TONES;
export const Badge = ({ tone = "navy", children, dot }: { tone?: Tone; children: React.ReactNode; dot?: boolean }) => (
  <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", TONES[tone])}>
    {dot && <span className="size-1.5 rounded-full bg-current" />}{children}
  </span>
);

// ───────── Card / header / états
export const Card = ({ className, children, ...r }: React.ComponentProps<"div">) => (
  <div className={cn("rounded-3xl border border-line bg-surface p-5", className)} {...r}>{children}</div>
);

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }} className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-navy sm:text-[1.75rem]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </motion.div>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div className={cn("animate-pulse rounded-2xl bg-line/60", className)} />;

export function EmptyState({ icon = "search", title, text, action }: { icon?: IconName; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="grid place-items-center px-6 py-14 text-center">
      <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} className="mb-4 grid size-16 place-items-center rounded-3xl bg-navy-50 text-navy">
        <Icon name={icon} size={28} />
      </motion.div>
      <p className="font-semibold text-navy">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// ───────── Champs (même langage que le login : trait en dessous, focus tricolore)
const Underline = () => (
  <span aria-hidden className="absolute -bottom-0.5 left-0 flex h-0.5 w-full origin-left scale-x-0 transition-transform duration-300 ease-out group-focus-within:scale-x-100">
    <i className="flex-1 bg-flag-blue" /><i className="flex-1 bg-flag-yellow" /><i className="flex-1 bg-flag-red" />
  </span>
);

type FieldBase = { label: string; hint?: string; error?: string; icon?: IconName; trailing?: React.ReactNode };

export const TextField = forwardRef<HTMLInputElement, FieldBase & React.ComponentProps<"input">>(function TextField({ label, hint, error, icon, trailing, className, ...rest }, ref) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wider text-muted">{label}</label>
      <div className={cn("group relative flex h-12 items-center gap-3 border-b-2", error ? "border-flag-red" : "border-line")}>
        {icon && <span className="text-muted transition-colors group-focus-within:text-navy"><Icon name={icon} size={18} /></span>}
        <input id={id} ref={ref} className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-none placeholder:text-muted/50 disabled:opacity-60" {...rest} />
        {trailing}
        <Underline />
      </div>
      {(error || hint) && <p className={cn("mt-1.5 text-xs", error ? "text-danger" : "text-muted")}>{error ?? hint}</p>}
    </div>
  );
});

export function SelectField({ label, hint, error, icon, options, placeholder, value, onChange, className, disabled }: FieldBase & {
  options: { value: string; label: string }[]; placeholder?: string; value: string; onChange: (v: string) => void; className?: string; disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wider text-muted">{label}</label>
      <div className={cn("group relative flex h-12 items-center gap-3 border-b-2", error ? "border-flag-red" : "border-line")}>
        {icon && <span className="text-muted group-focus-within:text-navy"><Icon name={icon} size={18} /></span>}
        <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}
          className={cn("h-full min-w-0 flex-1 appearance-none bg-transparent pr-7 text-[16px] outline-none disabled:opacity-60", value ? "text-foreground" : "text-muted/60")}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <span className="pointer-events-none absolute right-0 text-muted"><Icon name="chevronDown" size={16} /></span>
        <Underline />
      </div>
      {(error || hint) && <p className={cn("mt-1.5 text-xs", error ? "text-danger" : "text-muted")}>{error ?? hint}</p>}
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50", checked ? "bg-brand-green-500" : "bg-line")}>
      <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 32 }} className={cn("absolute top-1 size-5 rounded-full bg-white", checked ? "right-1" : "left-1")} />
    </button>
  );
}

export function Segmented<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[] }) {
  const gid = useId();
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-full bg-navy-50 p-1 [scrollbar-width:none]">
      {items.map((i) => (
        <button key={i.id} type="button" onClick={() => onChange(i.id)} className={cn("relative whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors", value === i.id ? "text-white" : "text-navy hover:text-navy-700")}>
          {value === i.id && <motion.span layoutId={`seg-${gid}`} className="absolute inset-0 rounded-full bg-navy" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
          <span className="relative">{i.label}</span>
        </button>
      ))}
    </div>
  );
}

// ───────── Modal / feuille (bottom-sheet sur mobile)
export function Modal({ open, onClose, title, subtitle, children, size = "md" }: {
  open: boolean; onClose: () => void; title: string; subtitle?: string; children: React.ReactNode; size?: "sm" | "md" | "lg" | "xl";
}) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [open, onClose]);

  const w = { sm: "sm:max-w-md", md: "sm:max-w-xl", lg: "sm:max-w-3xl", xl: "sm:max-w-5xl" }[size];
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal aria-label={title}>
          <motion.div className="absolute inset-0 bg-navy/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            className={cn("relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[2rem] border border-line bg-surface sm:rounded-[2rem]", w)}
            initial={{ y: "100%", opacity: 0.6 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "100%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.4 }} dragListener={false}
          >
            <div aria-hidden className="mx-auto mt-3 h-1.5 w-10 shrink-0 rounded-full bg-line sm:hidden" />
            <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-4 sm:pt-6">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-navy">{title}</h2>
                {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
              </div>
              <IconButton icon="close" label="Fermer" onClick={onClose} className="-mr-2 -mt-1" />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = "Confirmer", tone = "primary", typeToConfirm, loading }: {
  open: boolean; onClose: () => void; onConfirm: (typed: string) => void; title: string; message: React.ReactNode;
  confirmLabel?: string; tone?: "primary" | "danger"; typeToConfirm?: string; loading?: boolean;
}) {
  const [typed, setTyped] = useState("");
  useEffect(() => { if (!open) setTyped(""); }, [open]);
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <div className="space-y-5">
        <div className="text-sm leading-relaxed text-muted">{message}</div>
        {typeToConfirm && <TextField label={`Tapez ${typeToConfirm} pour confirmer`} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Annuler</Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} loading={loading} disabled={!!typeToConfirm && typed !== typeToConfirm} onClick={() => onConfirm(typed)}>{confirmLabel}</Button>
        </div>
      </div>
    </Modal>
  );
}

// ───────── Assistant multi-étapes
export function Wizard({ steps, step, children, onBack, onNext, nextLabel, loading, canNext = true }: {
  steps: string[]; step: number; children: React.ReactNode; onBack: () => void; onNext: () => void; nextLabel?: string; loading?: boolean; canNext?: boolean;
}) {
  const [dir, setDir] = useState(1);
  const [prev, setPrev] = useState(step);
  if (prev !== step) { setDir(step > prev ? 1 : -1); setPrev(step); }
  const last = step === steps.length - 1;
  return (
    <div>
      <div className="mb-6">
        <div className="flex items-center gap-2">
          {steps.map((s, i) => (
            <div key={s} className="flex flex-1 flex-col gap-1.5">
              <div className="h-1.5 overflow-hidden rounded-full bg-line">
                <motion.div className="h-full rounded-full bg-navy" initial={false} animate={{ width: i <= step ? "100%" : "0%" }} transition={{ duration: 0.4, ease }} />
              </div>
              <span className={cn("hidden text-[11px] font-semibold uppercase tracking-wider sm:block", i === step ? "text-navy" : "text-muted/60")}>{s}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted sm:hidden">Étape {step + 1}/{steps.length} · {steps[step]}</p>
      </div>
      <div className="relative overflow-hidden">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div key={step} custom={dir}
            variants={{ in: (d: number) => ({ x: 40 * d, opacity: 0 }), show: { x: 0, opacity: 1 }, out: (d: number) => ({ x: -40 * d, opacity: 0 }) }}
            initial="in" animate="show" exit="out" transition={{ duration: 0.24, ease }}>
            {children}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="mt-7 flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={onBack} icon={step === 0 ? undefined : "chevronLeft"}>{step === 0 ? "Annuler" : "Retour"}</Button>
        <Button onClick={onNext} loading={loading} disabled={!canNext}>{nextLabel ?? (last ? "Terminer" : "Continuer")}</Button>
      </div>
    </div>
  );
}

export function CopyButton({ text, label = "Copier" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button variant="soft" size="sm" icon={done ? "check" : "copy"} onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600); } catch { toast.error("alert", "Copie impossible", "Sélectionnez le texte manuellement."); }
    }}>{done ? "Copié" : label}</Button>
  );
}
