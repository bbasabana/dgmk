// Edge-safe : utilisé par le schéma, le serveur et l'interface.
export const MARKET_CATEGORIES = ["reference", "provincial", "municipal", "autre"] as const;
export type MarketCategory = (typeof MARKET_CATEGORIES)[number];
export const CATEGORY_INFO: Record<MarketCategory, { label: string; hint: string }> = {
  reference: { label: "Marché de référence", hint: "Grands marchés centraux (ex. Marché Central) · plus forts volumes." },
  provincial: { label: "Marché provincial", hint: "Marchés d'envergure provinciale, gérés au niveau de la Ville." },
  municipal: { label: "Marché municipal", hint: "Marché de commune, suivi par le bourgmestre." },
  autre: { label: "Autre marché", hint: "Marchés de quartier, marchés spontanés, sites temporaires." },
};

export const SPACE_TYPES = ["table", "etalage", "kiosque", "boutique", "magasin", "pavillon", "espace_libre"] as const;
export type SpaceType = (typeof SPACE_TYPES)[number];
export const SPACE_LABEL: Record<SpaceType, string> = {
  table: "Table", etalage: "Étalage", kiosque: "Kiosque", boutique: "Boutique",
  magasin: "Magasin", pavillon: "Pavillon", espace_libre: "Espace libre",
};
/** Tarifs par défaut (FC / passage) · modifiables dans Paramètres. */
export const DEFAULT_TARIFF: Record<SpaceType, number> = {
  table: 500, etalage: 200, kiosque: 1000, boutique: 2000, magasin: 3000, pavillon: 2500, espace_libre: 200,
};
export const SPACE_PREFIX: Record<SpaceType, string> = {
  table: "TB", etalage: "ET", kiosque: "KS", boutique: "BT", magasin: "MG", pavillon: "PV", espace_libre: "EL",
};

export const PAYMENT_METHODS = ["cash", "mobile_money"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const METHOD_LABEL: Record<PaymentMethod, string> = { cash: "Espèces", mobile_money: "Mobile Money" };

export const OPERATORS = ["mpesa", "airtel_money", "orange_money", "africell_money"] as const;
export type Operator = (typeof OPERATORS)[number];
export const OPERATOR_LABEL: Record<Operator, string> = {
  mpesa: "M-Pesa (Vodacom)", airtel_money: "Airtel Money", orange_money: "Orange Money", africell_money: "Africell Money",
};

export const ROLE_PREFIX = { admin: "DGMK", ministere: "MIN", bourgmestre: "BGM", chef_marche: "CHM", agent: "AGT" } as const;
