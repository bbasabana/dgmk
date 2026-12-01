import type { IconName } from "@/components/ui/icons";
import type { Permission } from "@/lib/permissions";

export type NavItem = { href: string; label: string; icon: IconName; perm: Permission };
export const NAV: { group: string; items: NavItem[] }[] = [
  { group: "Pilotage", items: [
    { href: "/direction", label: "Tableau de bord", icon: "dashboard", perm: "dashboard.view" },
    { href: "/direction/rapports", label: "Rapports", icon: "report", perm: "reports.view" },
  ] },
  { group: "Terrain", items: [
    { href: "/direction/recettes", label: "Recettes", icon: "cash", perm: "payments.view" },
    { href: "/direction/marches", label: "Communes & marchés", icon: "market", perm: "markets.view" },
    { href: "/direction/espaces", label: "Espaces & étalages", icon: "grid", perm: "stalls.view" },
  ] },
  { group: "Équipe", items: [
    { href: "/direction/utilisateurs", label: "Utilisateurs", icon: "users", perm: "users.view" },
    { href: "/direction/agents", label: "Agents & POS", icon: "pos", perm: "agents.view" },
    { href: "/direction/roles", label: "Rôles & droits", icon: "shield", perm: "roles.manage" },
  ] },
  { group: "Système", items: [
    { href: "/direction/parametres", label: "Tarifs & répartition", icon: "settings", perm: "settings.manage" },
    { href: "/direction/audit", label: "Journal d'audit", icon: "history", perm: "audit.view" },
  ] },
];
