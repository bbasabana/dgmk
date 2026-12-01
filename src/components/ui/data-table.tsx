"use client";

import { motion } from "motion/react";
import { cn, EmptyState, Skeleton } from "./primitives";
import type { IconName } from "./icons";

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  align?: "left" | "right";
  /** Première colonne affichée comme titre de la carte sur mobile */
  primary?: boolean;
  hideOnMobile?: boolean;
  width?: string;
};

/** Tableau sur écran large, liste de cartes sur mobile : jamais de défilement horizontal. */
export function DataTable<T>({ columns, rows, rowKey, loading, empty, onRowClick }: {
  columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; loading?: boolean; onRowClick?: (r: T) => void;
  empty?: { icon?: IconName; title: string; text?: string; action?: React.ReactNode };
}) {
  if (loading && !rows.length) return <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>;
  if (!rows.length) return <EmptyState icon={empty?.icon} title={empty?.title ?? "Aucun résultat"} text={empty?.text} action={empty?.action} />;

  const primary = columns.find((c) => c.primary) ?? columns[0];
  return (
    <>
      {/* ≥ md : tableau */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} style={{ width: c.width }} className={cn("sticky top-0 whitespace-nowrap border-b border-line bg-surface px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted", c.align === "right" ? "text-right" : "text-left")}>{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <motion.tr key={rowKey(r)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: Math.min(i, 12) * 0.02 }}
                onClick={onRowClick ? () => onRowClick(r) : undefined} className={cn("group", onRowClick && "cursor-pointer")}>
                {columns.map((c) => (
                  <td key={c.key} className={cn("border-b border-line/60 px-4 py-3 align-middle transition-colors group-hover:bg-navy-50/60", c.align === "right" && "text-right tabular-nums")}>{c.cell(r)}</td>
                ))}
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* < md : cartes */}
      <ul className="divide-y divide-line/70 md:hidden">
        {rows.map((r) => (
          <li key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={cn("space-y-2 px-4 py-3.5", onRowClick && "active:bg-navy-50")}>
            <div className="font-semibold text-navy">{primary.cell(r)}</div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
              {columns.filter((c) => c !== primary && !c.hideOnMobile).map((c) => (
                <div key={c.key} className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">{c.header}</dt>
                  <dd className="truncate">{c.cell(r)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
