"use client";

import { useEffect, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtCdf, fmtCompact, fmtNumber } from "@/lib/format";

export const CHART_COLORS = ["#010961", "#026bfc", "#fdcf02", "#1b8a1a", "#fb0202", "#b45d04", "#7a86d8", "#7ccf7c"];

/** Recharts mesure le DOM : on ne rend qu'après montage pour éviter tout écart d'hydratation. */
function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}

export type Datum = { key?: string; label: string; total: number; count?: number };

function Tip({ active, payload, label, unit, hint }: { active?: boolean; payload?: { value: number; payload: Datum }[]; label?: string; unit: "cdf" | "count"; hint?: boolean }) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="rounded-2xl border border-line bg-surface px-3 py-2 text-sm">
      <p className="font-semibold text-navy">{label ?? p.payload.label}</p>
      <p className="text-muted">{unit === "cdf" ? fmtCdf(p.value) : `${fmtNumber(p.value)} tickets`}</p>
      {hint && <p className="mt-1 text-[11px] font-medium text-flag-blue">Cliquer pour explorer</p>}
    </div>
  );
}

const axis = { fontSize: 11, fill: "#5b6190" } as const;

export function TrendChart({ data, unit = "cdf", kind = "area", height = 280, formatX }: {
  data: Datum[]; unit?: "cdf" | "count"; kind?: "area" | "line"; height?: number; formatX?: (s: string) => string;
}) {
  const mounted = useMounted();
  const d = data.map((x) => ({ ...x, v: unit === "cdf" ? x.total : (x.count ?? 0) }));
  if (!mounted) return <div style={{ height }} />;
  const common = { data: d, margin: { top: 8, right: 8, left: -8, bottom: 0 } };
  const grid = <CartesianGrid stroke="#e8eaf6" vertical={false} />;
  const xa = <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} minTickGap={24} tickFormatter={formatX} />;
  const ya = <YAxis tick={axis} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => fmtCompact(v)} />;
  const tip = <Tooltip content={<Tip unit={unit} />} cursor={{ stroke: "#c9cdea" }} />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      {kind === "area" ? (
        <AreaChart {...common}>
          <defs><linearGradient id="g-trend" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#026bfc" stopOpacity={0.35} /><stop offset="100%" stopColor="#026bfc" stopOpacity={0} /></linearGradient></defs>
          {grid}{xa}{ya}{tip}
          <Area type="monotone" dataKey="v" stroke="#010961" strokeWidth={2.5} fill="url(#g-trend)" isAnimationActive animationDuration={900} />
        </AreaChart>
      ) : (
        <LineChart {...common}>{grid}{xa}{ya}{tip}<Line type="monotone" dataKey="v" stroke="#010961" strokeWidth={2.5} dot={false} animationDuration={900} /></LineChart>
      )}
    </ResponsiveContainer>
  );
}

export function BarsChart({ data, unit = "cdf", horizontal = true, height, colorIndex, onSelect }: {
  data: Datum[]; unit?: "cdf" | "count"; horizontal?: boolean; height?: number; colorIndex?: number; onSelect?: (d: Datum) => void;
}) {
  const mounted = useMounted();
  const d = data.map((x) => ({ ...x, v: unit === "cdf" ? x.total : (x.count ?? 0) }));
  const h = height ?? (horizontal ? Math.max(160, d.length * 38 + 16) : 260);
  if (!mounted) return <div style={{ height: h }} />;
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={d} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 4, right: 12, left: horizontal ? 4 : -8, bottom: 0 }}>
        <CartesianGrid stroke="#e8eaf6" horizontal={!horizontal} vertical={horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => fmtCompact(v)} />
            <YAxis type="category" dataKey="label" tick={{ ...axis, fill: "#0a0f3a" }} tickLine={false} axisLine={false} width={104} />
          </>
        ) : (
          <>
            <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} interval={0} />
            <YAxis tick={axis} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => fmtCompact(v)} />
          </>
        )}
        <Tooltip content={<Tip unit={unit} hint={!!onSelect} />} cursor={{ fill: "#eef0fb" }} />
        <Bar dataKey="v" radius={horizontal ? [0, 10, 10, 0] : [10, 10, 0, 0]} animationDuration={800} maxBarSize={26} style={onSelect ? { cursor: "pointer" } : undefined} onClick={(_, i) => onSelect?.(d[i])}>
          {d.map((_, i) => <Cell key={i} fill={CHART_COLORS[(colorIndex ?? (i === 0 ? 0 : 1)) % CHART_COLORS.length]} fillOpacity={colorIndex === undefined && i > 0 ? 0.85 : 1} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data, unit = "cdf", height = 220, onSelect }: { data: Datum[]; unit?: "cdf" | "count"; height?: number; onSelect?: (d: Datum) => void }) {
  const mounted = useMounted();
  const d = data.map((x) => ({ ...x, v: unit === "cdf" ? x.total : (x.count ?? 0) })).filter((x) => x.v > 0);
  const sum = d.reduce((a, b) => a + b.v, 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative shrink-0" style={{ width: height, height }}>
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={d} dataKey="v" nameKey="label" innerRadius="62%" outerRadius="100%" paddingAngle={2} stroke="none" animationDuration={900} style={onSelect ? { cursor: "pointer" } : undefined} onClick={(_, i) => onSelect?.(d[i])}>
                {d.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Tooltip content={<Tip unit={unit} hint={!!onSelect} />} />
            </PieChart>
          </ResponsiveContainer>
        )}
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div><p className="text-lg font-semibold text-navy">{unit === "cdf" ? fmtCompact(sum) : fmtNumber(sum)}</p><p className="text-[11px] uppercase tracking-wider text-muted">{unit === "cdf" ? "FC" : "tickets"}</p></div>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-2 text-sm">
        {d.map((x, i) => (
          <li key={x.label}>
            <button type="button" disabled={!onSelect} onClick={() => onSelect?.(x)} className="flex w-full items-center gap-2 rounded-lg px-1 py-0.5 text-left transition-colors enabled:hover:bg-navy-50">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
              <span className="min-w-0 flex-1 truncate">{x.label}</span>
              <span className="tabular-nums text-muted">{sum ? Math.round((x.v / sum) * 100) : 0}%</span>
            </button>
          </li>
        ))}
        {!d.length && <li className="text-muted">Aucune donnée sur la période.</li>}
      </ul>
    </div>
  );
}
