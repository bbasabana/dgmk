const nf = new Intl.NumberFormat("fr-FR");
// espace insécable « classique » : l'espace fine (U+202F) de fr-FR est invisible dans certaines polices
export const fmtNumber = (n: number) => nf.format(Math.round(n)).replace(/\u202f/g, "\u00a0");
export const fmtCdf = (n: number) => `${fmtNumber(n)}\u00a0FC`;
export const fmtCompact = (n: number) =>
  Math.abs(n) >= 1e9 ? `${(n / 1e9).toFixed(1)} Md` : Math.abs(n) >= 1e6 ? `${(n / 1e6).toFixed(1)} M` : Math.abs(n) >= 1e3 ? `${(n / 1e3).toFixed(0)} k` : String(Math.round(n));
export const fmtDateTime = (d: Date | string) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Kinshasa" }).format(new Date(d));
export const fmtDate = (d: Date | string) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Africa/Kinshasa" }).format(new Date(d));
export const fmtWeekday = (d: Date | string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: "Africa/Kinshasa" }).format(new Date(d));
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toUpperCase()).join("");
