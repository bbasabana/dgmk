import type { Role } from "./roles";

export const PERMISSIONS = {
  "dashboard.view": { group: "Pilotage", label: "Voir le tableau de bord" },
  "reports.view": { group: "Pilotage", label: "Consulter les rapports" },
  "reports.export": { group: "Pilotage", label: "Exporter (Excel / PDF)" },
  "payments.view": { group: "Recettes", label: "Voir les recettes et tickets" },
  "payments.create": { group: "Recettes", label: "Enregistrer une recette" },
  "markets.view": { group: "Marchés", label: "Voir communes et marchés" },
  "markets.manage": { group: "Marchés", label: "Créer / modifier des marchés" },
  "stalls.view": { group: "Marchés", label: "Voir les espaces (étalages, boutiques…)" },
  "stalls.manage": { group: "Marchés", label: "Créer / importer / modifier des espaces" },
  "users.view": { group: "Équipe", label: "Voir les utilisateurs" },
  "users.manage": { group: "Équipe", label: "Créer / modifier des utilisateurs" },
  "users.reset": { group: "Équipe", label: "Réinitialiser les accès" },
  "agents.view": { group: "Équipe", label: "Voir les agents et POS" },
  "agents.manage": { group: "Équipe", label: "Affecter, bloquer / débloquer un POS" },
  "roles.manage": { group: "Système", label: "Gérer les rôles et droits" },
  "settings.manage": { group: "Système", label: "Modifier tarifs et répartition" },
  "audit.view": { group: "Système", label: "Consulter le journal d'audit" },
} as const;

export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

/** Droits par défaut (écrits en base au seed, puis modifiables par l'admin). */
export const DEFAULT_ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  admin: ALL_PERMISSIONS,
  ministere: ["dashboard.view", "reports.view", "reports.export", "payments.view", "markets.view", "stalls.view", "agents.view"],
  bourgmestre: ["dashboard.view", "reports.view", "reports.export", "payments.view", "markets.view", "stalls.view", "agents.view"],
  chef_marche: ["dashboard.view", "reports.view", "payments.view", "markets.view", "stalls.view", "stalls.manage", "agents.view"],
  agent: ["payments.create", "stalls.view"],
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  admin: "Contrôle total : utilisateurs, marchés, tarifs, droits.",
  ministere: "Supervision nationale : rapports et recettes de toute la Ville.",
  bourgmestre: "Suivi des recettes et marchés de sa commune.",
  chef_marche: "Gestion quotidienne et tableau de bord de son marché.",
  agent: "Contrôleur terrain avec POS Android : enregistre les paiements.",
};
