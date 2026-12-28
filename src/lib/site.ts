// Everything that names this installation's domain. Set the values in .env, then rebuild (scripts/set-domain.sh).
export const SUPPORT = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "support@feedbaq.my.id";
export const SITE = (process.env.APP_URL || "https://feedbaq.my.id").replace(/\/$/, "");
