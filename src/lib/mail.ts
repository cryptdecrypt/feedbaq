export const mailConfigured = Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

/** Sends through Resend when configured. Otherwise returns false and the caller decides what to do. */
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!mailConfigured) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text }),
      signal: AbortSignal.timeout(15_000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

/** Public base URL for links in emails. */
export const baseUrl = (req: Request) => {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const proto = req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "");
  return `${proto}://${req.headers.get("host")}`;
};
