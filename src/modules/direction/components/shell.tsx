"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Icon } from "@/components/ui/icons";
import { ConfirmDialog, IconButton, cn, ease } from "@/components/ui/primitives";
import { BrandLogo } from "@/components/login/brand-logo";
import { Toaster } from "@/components/ui/toaster";
import { logoutAction } from "@/app/(auth)/logout";
import { initials } from "@/lib/format";
import { NAV } from "../nav";

type User = { name: string; roleLabel: string; login: string };

function UserMenu({ user, perms }: { user: User; perms: string[] }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const item = "flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-navy transition-colors hover:bg-navy-50";
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
        className={cn("group flex h-12 items-center gap-3 rounded-2xl border bg-surface py-1 pl-1 pr-2 transition-colors active:scale-[.98]", open ? "border-navy" : "border-line hover:border-navy/40")}>
        <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-[13px] font-bold tracking-wide text-white">
          {initials(user.name)}
          <span aria-hidden className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-surface bg-brand-green" />
        </span>
        <span className="hidden min-w-0 text-left sm:block">
          <span className="block max-w-[11rem] truncate text-[13px] font-semibold leading-tight text-navy">{user.name}</span>
          <span className="mt-0.5 block max-w-[11rem] truncate text-[11px] font-medium leading-tight text-brand-green">{user.roleLabel}</span>
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="grid size-7 place-items-center rounded-lg bg-navy-50 text-navy"><Icon name="chevronDown" size={15} /></motion.span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} transition={{ duration: 0.16, ease }}
            className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right rounded-2xl border border-line bg-surface p-2">
            <div className="px-3 pb-2 pt-1.5">
              <p className="truncate text-sm font-semibold text-navy">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.login.toUpperCase()} · {user.roleLabel}</p>
            </div>
            <div className="my-1 h-px bg-line" />
            <Link role="menuitem" href="/direction/profil" onClick={() => setOpen(false)} className={item}><Icon name="users" size={18} />Profil</Link>
            {perms.includes("settings.manage") && <Link role="menuitem" href="/direction/parametres" onClick={() => setOpen(false)} className={item}><Icon name="settings" size={18} />Paramètres</Link>}
            <div className="my-1 h-px bg-line" />
            <button role="menuitem" type="button" onClick={() => { setOpen(false); setConfirm(true); }} className={cn(item, "text-flag-red hover:bg-flag-red/10")}><Icon name="logout" size={18} />Déconnexion</button>
          </motion.div>
        )}
      </AnimatePresence>
      {typeof document !== "undefined" && createPortal(
      <ConfirmDialog open={confirm} onClose={() => !busy && setConfirm(false)} loading={busy} tone="danger" confirmLabel="Se déconnecter"
        title="Se déconnecter ?" message="Votre session sera fermée sur cet appareil. Vous devrez vous identifier de nouveau pour accéder à la Direction."
        onConfirm={() => { setBusy(true); void logoutAction(); }} />,
        document.body)}
    </div>
  );
}

function NavList({ perms, onNavigate }: { perms: string[]; onNavigate?: () => void }) {
  const path = usePathname();
  const active = (href: string) => (href === "/direction" ? path === href : path.startsWith(href));
  return (
    <nav className="space-y-5">
      {NAV.map((g) => {
        const items = g.items.filter((i) => perms.includes(i.perm));
        if (!items.length) return null;
        return (
          <div key={g.group}>
            <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted/80">{g.group}</p>
            <ul className="space-y-0.5">
              {items.map((i) => {
                const on = active(i.href);
                return (
                  <li key={i.href}>
                    <Link href={i.href} onClick={onNavigate} aria-current={on ? "page" : undefined}
                      className={cn("group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-flag-blue/40",
                        on ? "bg-navy-50 font-semibold text-navy" : "font-medium text-navy/70 hover:bg-navy-50/60 hover:text-navy")}>
                      {on && <motion.span layoutId="nav-bar" className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-brand-green" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                      <span className={cn("transition-colors", on ? "text-brand-green" : "text-navy/45 group-hover:text-navy/70")}><Icon name={i.icon} size={18} /></span>
                      <span>{i.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function SidebarBody({ perms, onNavigate }: { perms: string[]; onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="relative mb-6 overflow-hidden rounded-2xl px-1">
        <BrandLogo variant="lockup" className="h-auto w-full max-w-[13.5rem] select-none" />
        <span aria-hidden className="animate-sheen pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1"><NavList perms={perms} onNavigate={onNavigate} /></div>
    </div>
  );
}

export function DirectionShell({ user, perms, children }: { user: User; perms: string[]; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-dvh bg-background lg:pl-72">
        {/* Bandeau tricolore */}
        <div aria-hidden className="fixed inset-x-0 top-0 z-40 flex h-1">
          {["bg-flag-blue", "bg-flag-yellow", "bg-flag-red"].map((c, i) => (
            <motion.span key={c} className={`${c} h-full flex-1 origin-left`} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.6, delay: i * 0.15, ease }} />
          ))}
        </div>

        {/* Sidebar fixe ≥ lg */}
        <motion.aside initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.5, ease }} className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-line bg-surface p-5 pt-6 lg:block">
          <SidebarBody perms={perms} />
        </motion.aside>

        {/* Barre du haut < lg */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-surface/95 px-3 pt-1 backdrop-blur lg:hidden">
          <IconButton icon="menu" label="Ouvrir le menu" onClick={() => setOpen(true)} />
          <BrandLogo variant="lockup" className="h-9 w-auto select-none" />
          <div className="ml-auto"><UserMenu user={user} perms={perms} /></div>
        </header>

        {/* Tiroir mobile / tablette */}
        <AnimatePresence>
          {open && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <motion.div className="absolute inset-0 bg-navy/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
              <motion.aside className="absolute inset-y-0 left-0 w-[min(20rem,88vw)] border-r border-line bg-surface p-5 pt-[max(1.5rem,env(safe-area-inset-top))]"
                initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", stiffness: 320, damping: 34 }}
                drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0.5, right: 0 }} onDragEnd={(_, i) => i.offset.x < -70 && setOpen(false)}>
                <SidebarBody perms={perms} onNavigate={() => setOpen(false)} />
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Barre utilisateur ≥ lg */}
        <div className="sticky top-1 z-30 hidden justify-end px-10 pt-4 lg:flex"><UserMenu user={user} perms={perms} /></div>

        <main className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-4">
          <motion.div key={path} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }}>{children}</motion.div>
        </main>
        <Toaster />
      </div>
    </MotionConfig>
  );
}
