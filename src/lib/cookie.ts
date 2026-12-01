// Préfixe __Host- en production : cookie Secure, sans Domain, Path=/ · non rejouable depuis un sous-domaine.
export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-dgmk_session" : "dgmk_session";
