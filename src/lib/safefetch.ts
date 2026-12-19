import { checkWebhookUrl } from "@/lib/notify";

/** GET a public https URL: every hop (up to 4 redirects) must resolve to a public address; body capped at maxBytes. */
export async function safeGet(url: string, maxBytes = 5_000_000): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  let cur = url;
  for (let hop = 0; hop < 5; hop++) {
    const bad = await checkWebhookUrl(cur);
    if (bad) return { ok: false, error: bad.replace("webhook URL", "link") };
    let r: Response;
    try { r = await fetch(cur, { redirect: "manual", signal: AbortSignal.timeout(20000), headers: { "user-agent": "Feedbaq-source-sync" } }); }
    catch { return { ok: false, error: "Could not reach that link." }; }
    if (r.status >= 300 && r.status < 400) {
      const loc = r.headers.get("location");
      if (!loc) return { ok: false, error: "The link redirects nowhere." };
      cur = new URL(loc, cur).toString();
      continue;
    }
    if (!r.ok) return { ok: false, error: `The link answered with status ${r.status}. Is it public?` };
    const buf = await r.arrayBuffer();
    if (buf.byteLength > maxBytes) return { ok: false, error: "The file is larger than 5 MB." };
    return { ok: true, text: new TextDecoder().decode(buf) };
  }
  return { ok: false, error: "Too many redirects." };
}
