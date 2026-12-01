// Edge-safe: imported by proxy.ts and client code. No Node-only imports here.
export const ROLES = ["admin", "ministere", "bourgmestre", "chef_marche", "agent"] as const;
export type Role = (typeof ROLES)[number];

/** One isolated folder per role under src/app/(roles)/<segment>. */
export const ROLE_HOME: Record<Role, string> = {
  admin: "/direction",
  ministere: "/ministere",
  bourgmestre: "/bourgmestre",
  chef_marche: "/chef-marche",
  agent: "/agent",
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Direction Générale",
  ministere: "Ministère",
  bourgmestre: "Bourgmestre",
  chef_marche: "Chef de marché",
  agent: "Agent collecteur",
};

export const roleFromPath = (pathname: string): Role | null =>
  ROLES.find((r) => pathname === ROLE_HOME[r] || pathname.startsWith(ROLE_HOME[r] + "/")) ?? null;
