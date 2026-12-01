import { z } from "zod";
import { OPERATORS, PAYMENT_METHODS, SPACE_TYPES } from "./constants";

export const PERIODS = [
  { id: "today", label: "Aujourd'hui" },
  { id: "7d", label: "7 jours" },
  { id: "30d", label: "30 jours" },
  { id: "month", label: "Ce mois" },
  { id: "90d", label: "90 jours" },
  { id: "custom", label: "Personnalisé" },
] as const;
export type PeriodId = (typeof PERIODS)[number]["id"];

export const filtersSchema = z.object({
  period: z.enum(["today", "7d", "30d", "month", "90d", "custom"]).default("30d"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  communeId: z.string().uuid().optional(),
  marketId: z.string().uuid().optional(),
  agentId: z.string().uuid().optional(),
  method: z.enum(PAYMENT_METHODS).optional(),
  operator: z.enum(OPERATORS).optional(),
  spaceType: z.enum(SPACE_TYPES).optional(),
});
export type Filters = z.infer<typeof filtersSchema>;

const DAY = 86_400_000;
const KIN_OFFSET = 60 * 60_000; // Africa/Kinshasa = UTC+1, pas d'heure d'été

/** Début de journée à Kinshasa, exprimé en instant UTC. */
const startOfKinDay = (t: number) => Math.floor((t + KIN_OFFSET) / DAY) * DAY - KIN_OFFSET;
const parseDay = (s: string) => new Date(`${s}T00:00:00+01:00`).getTime();

export function resolveRange(f: Filters, now = Date.now()): { from: Date; to: Date; days: number } {
  const today = startOfKinDay(now);
  let from = today, to = today + DAY;
  switch (f.period) {
    case "7d": from = today - 6 * DAY; break;
    case "30d": from = today - 29 * DAY; break;
    case "90d": from = today - 89 * DAY; break;
    case "month": {
      const d = new Date(now + KIN_OFFSET);
      from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - KIN_OFFSET;
      break;
    }
    case "custom":
      if (f.from) from = parseDay(f.from);
      if (f.to) to = parseDay(f.to) + DAY;
      break;
  }
  if (to <= from) to = from + DAY;
  return { from: new Date(from), to: new Date(to), days: Math.max(1, Math.round((to - from) / DAY)) };
}
