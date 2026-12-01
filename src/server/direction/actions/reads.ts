"use server";
// Lectures appelées depuis l'interface (filtres dynamiques) · chacune vérifie le droit côté serveur.
import { z } from "zod";
import { authorize } from "@/server/auth/session";
import { filtersSchema } from "@/lib/filters";
import { getDashboard, getDrill, runReport, type Dim } from "../reports";
import { exportPayments, listAudit, listPayments, listStalls, listUsers, type Cursor } from "../queries";

const DIMS = ["day", "week", "month", "commune", "market", "agent", "method", "operator", "space"] as const;

export async function fetchDashboard(raw: unknown) {
  await authorize("dashboard.view");
  return getDashboard(filtersSchema.parse(raw));
}
export async function fetchReport(raw: unknown, dim: Dim) {
  await authorize("reports.view");
  if (!DIMS.includes(dim)) throw new Error("dimension");
  return runReport(filtersSchema.parse(raw), dim);
}
export async function fetchPayments(raw: unknown, cursor: Cursor) {
  await authorize("payments.view");
  return listPayments(filtersSchema.parse(raw), cursor);
}
export async function fetchPaymentsExport(raw: unknown) {
  await authorize("reports.export");
  return exportPayments(filtersSchema.parse(raw));
}
export async function fetchStalls(opts: Parameters<typeof listStalls>[0]) {
  await authorize("stalls.view");
  return listStalls(opts);
}
export async function fetchUsers(opts: Parameters<typeof listUsers>[0]) {
  await authorize("users.view");
  return listUsers(opts);
}
export async function fetchAudit(cursor: Cursor, action?: string) {
  await authorize("audit.view");
  return listAudit(cursor, action);
}

const constraintsSchema = z.array(z.object({
  dim: z.enum(["commune", "market", "agent", "method", "operator", "space"]),
  key: z.string().min(1).max(64),
  label: z.string().max(120),
})).min(1).max(5);

export async function fetchDrill(raw: unknown, constraints: unknown) {
  await authorize("reports.view");
  const cs = constraintsSchema.parse(constraints);
  // Les clés d'identifiants sont validées par leur type (uuid) avant d'atteindre SQL.
  const uuid = z.string().uuid();
  for (const c of cs) if (c.dim === "commune" || c.dim === "market" || c.dim === "agent") uuid.parse(c.key);
  return getDrill(filtersSchema.parse(raw), cs);
}
