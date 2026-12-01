"use client";

import { useActionState, useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, MotionConfig, animate, useAnimate, motion, useMotionValue, useReducedMotion, useTransform, type Variants } from "motion/react";
import { loginAction, type LoginState } from "@/app/(auth)/login/actions";
import { useLoginStore } from "@/stores/login-store";
import { BrandLogo } from "./brand-logo";
import { Toaster } from "@/components/ui/toaster";
import { toast, type ToastIcon } from "@/stores/toast-store";
import { formatForDisplay, parseIdentifier, type IdKind } from "@/lib/identifier";

const ease = [0.22, 1, 0.36, 1] as const;
const stagger: Variants = { show: { transition: { staggerChildren: 0.08, delayChildren: 0.25 } } };
const rise: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease } },
};

type Msg = [Exclude<ToastIcon, "happy">, string, string];
const messageFor = (s: LoginState): Msg => {
  switch (s.error) {
    case "identifier":
      if (s.idKind === "phone") return ["phone", "Numéro invalide", "Format attendu : 0812 345 678 ou +243 812 345 678."];
      if (s.idKind === "matricule") return ["badge", "Matricule invalide", "Utilisez votre matricule, par exemple DGMK-0142."];
      return ["badge", "Identifiant requis", "Saisissez votre matricule ou votre numéro de téléphone."];
    case "password": return ["key", "Mot de passe trop court", "Il contient au moins 8 caractères."];
    case "locked": return ["lock", "Compte verrouillé", `Trop de tentatives. Réessayez dans ${s.retryInMin ?? 15} min.`];
    case "inactive": return ["lock", "Compte désactivé", "Contactez votre administrateur."];
    // Volontairement identique que le login existe ou non : on ne révèle pas quels comptes existent.
    default: return ["key", "Mot de passe incorrect", "Vérifiez aussi votre matricule ou votre téléphone."];
  }
};

const LABEL: Record<IdKind, string> = { empty: "Matricule ou téléphone", phone: "Téléphone", matricule: "Matricule" };

const useBlur = (v: ReturnType<typeof useMotionValue<number>>) => useTransform(v, (b) => `blur(${b}px)`);

export function LoginScreen() {
  const router = useRouter();
  const { status, showPassword, setStatus, toggleShowPassword, fail } = useLoginStore();
  const [state, formAction, pending] = useActionState(loginAction, {});
  const loginId = useId(), pwdId = useId();
  const [formRef, shake] = useAnimate<HTMLFormElement>();
  const [loginValue, setLoginValue] = useState("");
  const parsed = useMemo(() => parseIdentifier(loginValue), [loginValue]);
  const report = (e: LoginState) => {
    fail();
    toast.error(...messageFor(e));
    shake(formRef.current, { x: [0, -10, 9, -6, 4, 0] }, { duration: 0.45 });
  };
  // Validation côté client d'abord : retour immédiat, sans aller-retour serveur.
  const submit = (fd: FormData) => {
    if (!parsed.ok) return report({ error: "identifier", idKind: parsed.kind });
    if (String(fd.get("password") ?? "").length < 8) return report({ error: "password" });
    formAction(fd);
  };

  // Intro : le logo apparaît au centre de l'écran, pulse, puis rejoint sa place.
  const reduce = useReducedMotion();
  const [docked, setDocked] = useState(false);
  const logoRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<HTMLDivElement>(null);
  const y = useMotionValue(0), scale = useMotionValue(1), opacity = useMotionValue(0), blur = useMotionValue(10);
  useEffect(() => {
    const el = logoRef.current;
    if (!el || reduce) { opacity.set(1); blur.set(0); setDocked(true); return; }
    const r = el.getBoundingClientRect();
    const c = appRef.current?.getBoundingClientRect();
    const dy = (c ? c.top + c.height / 2 : window.innerHeight / 2) - (r.top + r.height / 2);
    y.set(dy); scale.set(1.25); opacity.set(0); blur.set(10);
    let live = true;
    (async () => {
      await Promise.all([animate(opacity, 1, { duration: 0.6 }), animate(blur, 0, { duration: 0.7 }), animate(scale, 1.4, { type: "spring", stiffness: 90, damping: 11 })]);
      await animate(scale, [1.4, 1.32, 1.4], { duration: 0.7, ease: "easeInOut" });
      if (!live) return;
      await Promise.all([animate(y, 0, { type: "spring", stiffness: 70, damping: 16 }), animate(scale, 1, { type: "spring", stiffness: 70, damping: 16 })]);
      if (live) setDocked(true);
    })();
    return () => { live = false; };
  }, [reduce, y, scale, opacity, blur]);

  useEffect(() => { if (pending) setStatus("submitting"); }, [pending, setStatus]);
  useEffect(() => {
    if (state.redirectTo) {
      setStatus("success");
      const t = setTimeout(() => router.replace(state.redirectTo!), 650); // laisse jouer l'animation de succès
      return () => clearTimeout(t);
    }
    if (state.error) report(state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const busy = status === "submitting" || status === "success";

  return (
    <MotionConfig reducedMotion="user">
      {/* Mobile : plein écran façon app native. PC (sm+) : logo + carte centrés. */}
      <div ref={appRef} className="relative flex min-h-dvh flex-col overflow-clip bg-background sm:justify-center">
        <Toaster />
        {/* Fond animé aux couleurs du logo */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="animate-drift absolute -left-24 -top-24 size-72 rounded-full bg-flag-blue/20 blur-3xl" />
          <div className="animate-drift absolute -right-20 top-40 size-60 rounded-full bg-flag-yellow/25 blur-3xl [animation-delay:-3s]" />
          <div className="animate-drift absolute -bottom-24 left-1/4 size-80 rounded-full bg-brand-green-500/15 blur-3xl [animation-delay:-6s]" />
        </div>

        {/* Bandeau tricolore RDC */}
        <div className="absolute inset-x-0 top-0 z-10 flex h-1.5" aria-hidden>
          {["bg-flag-blue", "bg-flag-yellow", "bg-flag-red"].map((c, i) => (
            <motion.span key={c} className={`${c} h-full flex-1 origin-left`} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.6, delay: i * 0.18, ease }} />
          ))}
        </div>

        {/* Logo */}
        <header className="relative z-20 flex flex-1 items-center justify-center px-8 pb-6 pt-[max(2.5rem,env(safe-area-inset-top))] sm:flex-none sm:pb-8">
          <motion.div
            ref={logoRef}
            className="relative w-full max-w-[19rem] overflow-hidden rounded-3xl will-change-transform"
            style={{ y, scale, opacity, filter: useBlur(blur) }}
          >
            <motion.div animate={docked ? { y: [0, -5, 0] } : { y: 0 }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
              <BrandLogo variant="lockup" priority className="h-auto w-full select-none" />
            </motion.div>
            <span aria-hidden className="animate-sheen pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
          </motion.div>
        </header>

        {/* Bottom sheet */}
        <motion.main
          className="relative z-10 mx-auto w-full max-w-md rounded-t-[2rem] border border-b-0 border-line bg-surface px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 sm:rounded-[2rem] sm:border-b"
          initial={{ y: "110%" }}
          animate={{ y: docked ? 0 : "110%" }}
          transition={{ type: "spring", stiffness: 90, damping: 20 }}
        >
          <div aria-hidden className="mx-auto mb-5 h-1.5 w-10 rounded-full bg-line" />
          <motion.div variants={stagger} initial="hidden" animate={docked ? "show" : "hidden"}>
            <motion.div variants={rise}>
              <h1 className="text-2xl font-semibold tracking-tight text-navy">Connexion</h1>
              <p className="mt-1 text-sm text-muted">Accès réservé aux agents et responsables habilités.</p>
            </motion.div>

            <form ref={formRef} action={submit} noValidate className="mt-6 space-y-4">
              <motion.div variants={rise}>
                <label htmlFor={loginId} className="block overflow-hidden text-xs font-semibold uppercase tracking-wider text-muted">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span key={parsed.kind} className="block" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={{ duration: 0.16 }}>
                      {LABEL[parsed.kind]}
                    </motion.span>
                  </AnimatePresence>
                </label>
                <Field
                  id={loginId} name="login" value={loginValue} onChange={(e) => setLoginValue(formatForDisplay(e.target.value))}
                  type="text" autoComplete="username" enterKeyHint="next" inputMode={parsed.kind === "phone" ? "tel" : "text"}
                  autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={32}
                  placeholder={parsed.kind === "phone" ? "0812 345 678" : "DGMK-0142 ou 0812 345 678"} disabled={busy}
                  icon={
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span key={parsed.kind} className="grid" initial={{ scale: 0.4, rotate: -40, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}>
                        {parsed.kind === "phone" ? <PhoneIcon /> : parsed.kind === "matricule" ? <BadgeIcon /> : <UserIcon />}
                      </motion.span>
                    </AnimatePresence>
                  }
                  trailing={
                    <AnimatePresence>
                      {parsed.ok && (
                        <motion.span key="ok" className="mr-2 grid size-6 place-items-center rounded-full bg-brand-green-500 text-white" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                        </motion.span>
                      )}
                    </AnimatePresence>
                  }
                />
              </motion.div>

              <motion.div variants={rise}>
                <label htmlFor={pwdId} className="block text-xs font-semibold uppercase tracking-wider text-muted">Mot de passe</label>
                <Field
                  id={pwdId} name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" enterKeyHint="go" placeholder="••••••••" disabled={busy} icon={<KeyIcon />}
                  trailing={
                    <button type="button" onClick={toggleShowPassword} aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} className="grid size-10 place-items-center rounded-xl text-muted active:scale-90 active:bg-navy-50">
                      <EyeIcon off={showPassword} />
                    </button>
                  }
                />
              </motion.div>

              <motion.div variants={rise}>
                <motion.button
                  type="submit"
                  disabled={busy}
                  whileTap={{ scale: 0.97 }}
                  animate={{ backgroundColor: status === "success" ? "#1b8a1a" : "#010961" }}
                  className="relative grid h-14 w-full place-items-center overflow-hidden rounded-full text-base font-semibold text-white disabled:cursor-wait"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {status === "success" ? (
                      <motion.span key="ok" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 400, damping: 15 }}>
                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, delay: 0.1 }} /></svg>
                      </motion.span>
                    ) : status === "submitting" ? (
                      <motion.span key="spin" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="size-6 animate-spin rounded-full border-[3px] border-white/30 border-t-white" />
                    ) : (
                      <motion.span key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>Se connecter</motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              </motion.div>
            </form>

          </motion.div>
        </motion.main>
      </div>
    </MotionConfig>
  );
}

function Field({ icon, trailing, ...props }: React.ComponentProps<"input"> & { icon: React.ReactNode; trailing?: React.ReactNode }) {
  return (
    <div className="group relative flex h-14 items-center gap-3 border-b-2 border-line">
      <span className="text-muted transition-colors group-focus-within:text-navy">{icon}</span>
      <input {...props} required className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-none placeholder:text-muted/50 disabled:opacity-60" />
      {trailing}
      <span aria-hidden className="absolute -bottom-0.5 left-0 flex h-0.5 w-full origin-left scale-x-0 transition-transform duration-300 ease-out group-focus-within:scale-x-100">
        <i className="flex-1 bg-flag-blue" /><i className="flex-1 bg-flag-yellow" /><i className="flex-1 bg-flag-red" />
      </span>
    </div>
  );
}

const svg = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const PhoneIcon = () => <svg {...svg}><rect x="6.5" y="2" width="11" height="20" rx="2.5" /><path d="M11 18.5h2" /></svg>;
const BadgeIcon = () => <svg {...svg}><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="11" r="2" /><path d="M6 16c.6-1.6 2-2.2 3-2.2s2.4.6 3 2.2M14.5 9.5H18M14.5 13H18" /></svg>;
const UserIcon = () => <svg {...svg}><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-6 8-6s8 2 8 6" /></svg>;
const KeyIcon = () => <svg {...svg}><circle cx="8" cy="15" r="4.5" /><path d="M11.5 11.5L21 2M17 6l3 3M14.5 8.5l2.5 2.5" /></svg>;
const EyeIcon = ({ off }: { off: boolean }) => <svg {...svg}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />{off && <path d="M4 4l16 16" />}</svg>;
