"use client";

import { useEffect, useRef } from "react";
import { animate, motion, useInView } from "motion/react";
import { Icon, type IconName } from "./icons";
import { Card, cn, ease } from "./primitives";

/** Nombre qui « monte » jusqu'à sa valeur. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const prev = useRef(0);
  useEffect(() => {
    if (!inView || !ref.current) return;
    const el = ref.current;
    const c = animate(prev.current, value, { duration: 0.9, ease, onUpdate: (v) => { el.textContent = format(v); } });
    prev.current = value;
    return () => c.stop();
  }, [value, inView, format]);
  return <span ref={ref} className="tabular-nums">{format(0)}</span>;
}

export function StatCard({ label, value, format, delta, icon, accent = "bg-navy-50 text-navy", hint }: {
  label: string; value: number; format: (n: number) => string; delta?: number | null; icon: IconName; accent?: string; hint?: string;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease }}>
      <Card className="h-full p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-2xl", accent)}><Icon name={icon} size={18} /></span>
        </div>
        <p className="mt-3 text-2xl font-semibold tracking-tight text-navy sm:text-[1.7rem]"><CountUp value={value} format={format} /></p>
        <div className="mt-1.5 flex items-center gap-2 text-xs">
          {delta !== undefined && delta !== null && (
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold", delta >= 0 ? "bg-brand-green-50 text-brand-green" : "bg-flag-red/10 text-danger")}>
              <Icon name={delta >= 0 ? "trend" : "trendDown"} size={12} />{delta >= 0 ? "+" : ""}{delta.toFixed(1)}%
            </span>
          )}
          {hint && <span className="text-muted">{hint}</span>}
        </div>
      </Card>
    </motion.div>
  );
}
