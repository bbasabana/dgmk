import { METHOD_LABEL, OPERATOR_LABEL, SPACE_LABEL, type Operator, type PaymentMethod, type SpaceType } from "@/lib/constants";
import type { Dim, Row } from "@/server/direction/reports";

/** Remplace les clés techniques (cash, mpesa, table…) par des libellés lisibles. */
export function labelize(dim: Dim, rows: Row[]): Row[] {
  const f = (k: string) =>
    dim === "method" ? METHOD_LABEL[k as PaymentMethod] ?? k
    : dim === "operator" ? (k === "cash" ? "Espèces" : OPERATOR_LABEL[k as Operator] ?? k)
    : dim === "space" ? SPACE_LABEL[k as SpaceType] ?? k : null;
  return rows.map((r) => { const l = f(r.key); return l ? { ...r, label: l } : r; });
}

export const DIM_LABEL: Record<Dim, string> = {
  day: "Jour", week: "Semaine", month: "Mois", commune: "Commune", market: "Marché", agent: "Agent", method: "Mode de paiement", operator: "Opérateur", space: "Type d'espace",
};

export function fmtBucket(dim: Dim | "day" | "week" | "month", key: string) {
  const [y, m, d] = key.split("-");
  if (dim === "month") return `${["jan", "fév", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"][Number(m) - 1]} ${y.slice(2)}`;
  return `${d}/${m}`;
}
