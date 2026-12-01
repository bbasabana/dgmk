// Partagé client + serveur : une seule règle pour « matricule ou téléphone ».
export type IdKind = "empty" | "phone" | "matricule";

export type ParsedId =
  | { kind: "phone"; canonical: string; ok: boolean }
  | { kind: "matricule"; canonical: string; ok: boolean }
  | { kind: "empty"; canonical: ""; ok: false };

const PHONE_CHARS = /^[+\d\s.()-]+$/;
const MATRICULE = /^[a-z][a-z0-9._-]{2,31}$/; // DGMK-0142, agt.0142, admin …

/** Téléphone RDC mobile : 0[89]X XXX XXXX  ou  +243 [89]X XXX XXXX */
function toCanonicalPhone(digits: string, plus: boolean): string | null {
  let d = digits;
  if (plus || d.startsWith("243")) d = d.startsWith("243") ? d.slice(3) : d;
  else if (d.startsWith("0")) d = d.slice(1);
  return /^[89]\d{8}$/.test(d) ? `+243${d}` : null;
}

export function parseIdentifier(raw: string): ParsedId {
  const v = raw.normalize("NFKC").trim();
  if (!v) return { kind: "empty", canonical: "", ok: false };

  // Commence par un chiffre ou « + » et ne contient que des caractères de numéro → téléphone
  if (/^[+\d]/.test(v) && PHONE_CHARS.test(v)) {
    const digits = v.replace(/\D/g, "");
    const canonical = toCanonicalPhone(digits, v.startsWith("+"));
    return { kind: "phone", canonical: canonical ?? digits, ok: canonical !== null };
  }
  const m = v.replace(/\s+/g, "").toLowerCase();
  return { kind: "matricule", canonical: m, ok: MATRICULE.test(m) };
}

/** Mise en forme pendant la frappe : « 0812345678 » → « 0812 345 678 », « +243812345678 » → « +243 812 345 678 » */
export function formatForDisplay(raw: string): string {
  const v = raw.trimStart();
  if (!/^[+\d]/.test(v) || !PHONE_CHARS.test(v)) return v.replace(/\s{2,}/g, " ");
  const intl = v.startsWith("+") || v.replace(/\D/g, "").startsWith("243");
  let d = v.replace(/\D/g, "");
  if (intl) {
    d = d.slice(0, 12);
    const rest = d.slice(3);
    return ["+" + d.slice(0, 3), rest.slice(0, 3), rest.slice(3, 6), rest.slice(6, 9)].filter(Boolean).join(" ");
  }
  d = d.slice(0, 10);
  return [d.slice(0, 4), d.slice(4, 7), d.slice(7, 10)].filter(Boolean).join(" ");
}
