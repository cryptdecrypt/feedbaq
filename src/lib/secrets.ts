import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** AES-256-GCM for connector credentials stored in the database. SECRETS_KEY is 64 hex chars (32 bytes). */
const key = () => {
  const k = process.env.SECRETS_KEY ?? "";
  return /^[0-9a-f]{64}$/i.test(k) ? Buffer.from(k, "hex") : null;
};
export const secretsConfigured = () => key() !== null;

export function seal(plain: string): string {
  const k = key();
  if (!k) throw new Error("SECRETS_KEY is not configured");
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", k, iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1.${iv.toString("base64")}.${c.getAuthTag().toString("base64")}.${enc.toString("base64")}`;
}

export function open(blob: string): string {
  const k = key();
  if (!k) throw new Error("SECRETS_KEY is not configured");
  const [v, iv, tag, enc] = blob.split(".");
  if (v !== "v1") throw new Error("Unknown secret format");
  const d = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(enc, "base64")), d.final()]).toString("utf8");
}
