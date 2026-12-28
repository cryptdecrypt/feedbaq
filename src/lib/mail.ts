import { SITE } from "./site";
export const mailConfigured = Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Plain text -> minimal HTML with clickable links, so mail clients and spam filters see a normal multipart message. */
const toHtml = (text: string) =>
  `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#111">${esc(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')
    .replace(/\n/g, "<br>")}<br><br><span style="color:#667">Feedbaq, ${new URL(SITE).host}</span></div>`;

/** Sends through Resend when configured. Otherwise returns false and the caller decides what to do. Failures are logged (status only, never secrets). */
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!mailConfigured) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text, html: toHtml(text), reply_to: process.env.MAIL_REPLY_TO || undefined }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) console.error(`[mail] send failed: HTTP ${r.status} ${(await r.text().catch(() => "")).slice(0, 160)}`);
    return r.ok;
  } catch (e) {
    console.error(`[mail] send error: ${(e as Error).message}`);
    return false;
  }
}

/** Where the signed-in app lives (app.example.com once the subdomain is set up), falling back to the public base URL. */
export const dashboardUrl = (req: Request) => (process.env.DASHBOARD_URL ? process.env.DASHBOARD_URL.replace(/\/$/, "") : baseUrl(req));

/** Public base URL for links in emails. */
export const baseUrl = (req: Request) => {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const proto = req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "");
  return `${proto}://${req.headers.get("host")}`;
};
