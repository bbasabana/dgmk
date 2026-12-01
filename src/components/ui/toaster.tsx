"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useToastStore, type Toast } from "@/stores/toast-store";

const DURATION = 4500;

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <div aria-live="assertive" className="pointer-events-none fixed inset-x-0 top-0 z-[70] mx-auto max-w-md px-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-6">
      <AnimatePresence>{toasts.map((t) => <ToastCard key={t.id} toast={t} />)}</AnimatePresence>
    </div>
  );
}

function ToastCard({ toast }: { toast: Toast }) {
  const dismiss = useToastStore((s) => s.dismiss);
  const sad = toast.icon !== "happy";

  useEffect(() => {
    if (sad) navigator.vibrate?.([30, 40, 30]); // petit retour haptique sur Android
    const t = setTimeout(() => dismiss(toast.id), DURATION);
    return () => clearTimeout(t);
  }, [toast.id, sad, dismiss]);

  return (
    <motion.div
      role="alert"
      layout
      initial={{ y: -120, opacity: 0, scale: 0.92 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: -120, opacity: 0, transition: { duration: 0.25 } }}
      transition={{ type: "spring", stiffness: 380, damping: 26 }}
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.6, bottom: 0.05 }}
      onDragEnd={(_, i) => { if (i.offset.y < -30 || i.velocity.y < -300) dismiss(toast.id); }}
      className="pointer-events-auto relative flex touch-none items-center gap-3 overflow-hidden rounded-3xl border border-line bg-surface p-3 pr-4"
    >
      <span className={`absolute inset-y-0 left-0 w-1.5 ${sad ? "bg-flag-red" : "bg-brand-green-500"}`} />
      <span className={`ml-1.5 grid size-12 shrink-0 place-items-center rounded-2xl ${sad ? "bg-flag-yellow/25" : "bg-brand-green-50"}`}>
        <Icon name={toast.icon} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold leading-tight text-navy">{toast.title}</p>
        <p className="mt-0.5 text-sm leading-snug text-muted">{toast.message}</p>
      </div>
      {/* barre de temps */}
      <motion.span className={`absolute bottom-0 left-0 h-0.5 w-full origin-left ${sad ? "bg-flag-red/60" : "bg-brand-green-500/60"}`} initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} transition={{ duration: DURATION / 1000, ease: "linear" }} />
    </motion.div>
  );
}

const face = { width: 34, height: 34, viewBox: "0 0 40 40", fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

function SadFace() {
  return (
    <motion.svg {...face} initial={{ rotate: -12, scale: 0.6 }} animate={{ rotate: [-12, 8, -4, 0], scale: 1 }} transition={{ duration: 0.6 }}>
      <circle cx="20" cy="20" r="16" fill="#fdcf02" stroke="#b45d04" strokeWidth="2" />
      {/* sourcils inclinés */}
      <path d="M10.5 13.5l5-1.8M29.5 13.5l-5-1.8" stroke="#6b3a00" strokeWidth="2" />
      {/* yeux qui clignent */}
      <motion.g style={{ transformOrigin: "20px 17px" }} animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 3, repeat: Infinity, times: [0, 0.9, 0.95, 1] }}>
        <circle cx="14.5" cy="17" r="2" fill="#2b1500" /><circle cx="25.5" cy="17" r="2" fill="#2b1500" />
      </motion.g>
      {/* bouche triste */}
      <path d="M13.5 28c1.6-3.2 11.4-3.2 13 0" stroke="#2b1500" strokeWidth="2.2" />
      {/* larme */}
      <motion.path d="M27.5 19.5c-1.6 2.2-2.4 3.2-2.4 4.3a2.4 2.4 0 004.8 0c0-1.1-.8-2.1-2.4-4.3z" fill="#26a9ff" stroke="#026bfc" strokeWidth="1"
        initial={{ y: -2, opacity: 0 }} animate={{ y: [-2, 0, 7], opacity: [0, 1, 0] }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 0.6, delay: 0.5 }} />
    </motion.svg>
  );
}

function HappyFace() {
  return (
    <motion.svg {...face} initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 12 }}>
      <circle cx="20" cy="20" r="16" fill="#1b8a1a" />
      <circle cx="14.5" cy="17" r="2" fill="#fff" /><circle cx="25.5" cy="17" r="2" fill="#fff" />
      <path d="M12.5 24c2 4.5 13 4.5 15 0" stroke="#fff" strokeWidth="2.4" />
    </motion.svg>
  );
}

const glyph = { width: 30, height: 30, viewBox: "0 0 24 24", fill: "none", stroke: "#010961", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Icon({ name }: { name: Toast["icon"] }) {
  switch (name) {
    case "sad": return <SadFace />;
    case "happy": return <HappyFace />;
    case "key":
      // la clé se balance comme si elle ne tournait pas dans la serrure
      return (
        <motion.svg {...glyph} initial={{ rotate: 0 }} animate={{ rotate: [0, -25, 18, -12, 6, 0] }} transition={{ duration: 0.8, delay: 0.15 }}>
          <circle cx="8" cy="15" r="4.5" fill="#fdcf02" />
          <path d="M11.5 11.5L21 2M17 6l3 3M14.5 8.5l2.5 2.5" />
        </motion.svg>
      );
    case "phone":
      return (
        <motion.svg {...glyph} animate={{ rotate: [0, -14, 14, -10, 10, 0] }} transition={{ duration: 0.7, delay: 0.15 }}>
          <rect x="6.5" y="2" width="11" height="20" rx="2.5" fill="#fdcf02" />
          <path d="M11 18.5h2" />
        </motion.svg>
      );
    case "badge":
      return (
        <motion.svg {...glyph} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 12, delay: 0.1 }}>
          <rect x="3" y="4" width="18" height="16" rx="2.5" fill="#fdcf02" />
          <circle cx="9" cy="11" r="2" /><path d="M6 16c.6-1.6 2-2.2 3-2.2s2.4.6 3 2.2M14.5 9.5H18M14.5 13H18" />
        </motion.svg>
      );
    case "alert":
      return (
        <motion.svg {...glyph} initial={{ scale: 0.6 }} animate={{ scale: [0.6, 1.15, 1] }} transition={{ duration: 0.4 }}>
          <path d="M12 3l10 18H2L12 3z" fill="#fdcf02" /><path d="M12 10v5M12 18.2v.1" />
        </motion.svg>
      );
    case "file":
      return (
        <motion.svg {...glyph} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 14 }}>
          <path d="M6 2h8l5 5v15H6z" fill="#fdcf02" /><path d="M14 2v5h5M9 13h7M9 17h7" />
        </motion.svg>
      );
    case "lock":
      return (
        <motion.svg {...glyph} animate={{ x: [0, -3, 3, -2, 0] }} transition={{ duration: 0.5, delay: 0.15 }}>
          <rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" fill="#fdcf02" /><path d="M8 10.5V8a4 4 0 018 0v2.5" />
        </motion.svg>
      );
  }
}
