import type { User } from "@/lib/auth";
import { currentUser } from "@/lib/auth";
import { mailConfigured, sendMail } from "@/lib/mail";

/**
 * Operators of this Feedbaq install (not workspace admins). Listed by user id on purpose: a workspace admin can create a member with
 * any email address, so an email allowlist could be claimed by someone else.
 */
const opsIds = () => new Set((process.env.OPS_ADMIN_USER_IDS ?? "").split(",").map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n > 0));
export const isOps = (u: Pick<User, "id"> | null | undefined) => !!u && opsIds().has(u.id);
export async function opsUser(): Promise<User | null> {
  const u = await currentUser();
  return isOps(u) ? u : null;
}

/** Base URL of the signed-in app for links in messages that are not tied to a request. */
export const appBase = () => (process.env.DASHBOARD_URL || process.env.APP_URL || "").replace(/\/$/, "");

/** Plain text to the owner's Telegram chat. False when not configured or failed; never throws. */
async function sendTelegram(text: string): Promise<boolean> {
  const token = (process.env.TELEGRAM_BOT_TOKEN ?? "").trim(), chat = (process.env.TELEGRAM_CHAT_ID ?? "").trim();
  if (!token || !chat) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ chat_id: chat, text, link_preview_options: { is_disabled: true } }),
    });
    if (!r.ok) console.error(`[telegram] send failed: HTTP ${r.status}`);
    return r.ok;
  } catch {
    console.error("[telegram] not reachable"); // the original error is not logged because the URL contains the token
    return false;
  }
}

/** Tells the owner: Telegram first, then email to OPS_NOTIFY_EMAIL. Never throws. Do not put personal data in the text. */
export async function notifyOwner(subject: string, text: string) {
  if (await sendTelegram(`${subject}\n${text}`)) return;
  const to = process.env.OPS_NOTIFY_EMAIL;
  if (to && mailConfigured && (await sendMail(to, subject, text))) return;
  console.error(`[ops] could not notify the owner: ${subject}`);
}
