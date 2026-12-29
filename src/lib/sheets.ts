import { challenge } from "@/lib/google";

/**
 * Google Sheets export with the drive.file scope: the app can only reach the one spreadsheet it creates.
 * Shown only when GOOGLE_SHEETS=on, after the Sheets API is enabled and the redirect URI is registered in Google Cloud.
 */
export const SHEETS_SCOPE = "https://www.googleapis.com/auth/drive.file";
export const sheetsEnabled = () => process.env.GOOGLE_SHEETS === "on" && Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) && /^[0-9a-f]{64}$/i.test(process.env.SECRETS_KEY ?? "");
export const sheetsRedirect = (base: string) => `${base}/api/sheets/callback`;

export function consentUrl(base: string, state: string, verifier: string) {
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: sheetsRedirect(base), response_type: "code", scope: SHEETS_SCOPE,
    access_type: "offline", prompt: "consent", state, code_challenge: challenge(verifier), code_challenge_method: "S256",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export async function googleToken(params: Record<string, string>): Promise<{ access_token?: string; refresh_token?: string; scope?: string } | null> {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, ...params }),
  });
  return r.ok ? r.json() : null;
}
/** The refresh token, or null when Google refused or the customer did not tick the file permission. */
export async function exchangeCode(base: string, code: string, verifier: string): Promise<string | null> {
  const t = await googleToken({ code, code_verifier: verifier, grant_type: "authorization_code", redirect_uri: sheetsRedirect(base) });
  return t?.refresh_token && t.scope?.split(" ").includes(SHEETS_SCOPE) ? t.refresh_token : null;
}
export const revokeGoogle = (refresh: string) => fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: refresh }), signal: AbortSignal.timeout(10_000) }).catch(() => null);

export type Tab = { title: string; rows: unknown[][] };
const API = "https://sheets.googleapis.com/v4/spreadsheets";

/** Writes the tabs into the customer's spreadsheet, creating it the first time or when it was deleted. */
export async function writeSheet(refresh: string, spreadsheetId: string | null, name: string, tabs: Tab[]): Promise<{ ok: true; id: string } | { ok: false; error: string; reconnect?: boolean }> {
  const t = await googleToken({ refresh_token: refresh, grant_type: "refresh_token" });
  if (!t?.access_token) return { ok: false, error: "Google no longer accepts this connection. Connect Google Sheets again.", reconnect: true };
  const call = async <T>(url: string, method = "GET", body?: object): Promise<{ status: number; data: T | null }> => {
    const r = await fetch(url, { method, headers: { authorization: `Bearer ${t.access_token}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60_000) });
    return { status: r.status, data: r.ok ? ((await r.json()) as T) : null };
  };
  type Book = { spreadsheetId: string; sheets: { properties: { sheetId: number; title: string } }[] };
  let book = spreadsheetId ? (await call<Book>(`${API}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,sheets.properties(sheetId,title)`)).data : null;
  book ??= (await call<Book>(API, "POST", { properties: { title: name }, sheets: tabs.map((x) => ({ properties: { title: x.title } })) })).data;
  if (!book) return { ok: false, error: "Google Sheets did not accept the request. Try again in a few minutes." };
  const id = book.spreadsheetId, at = `${API}/${encodeURIComponent(id)}`;
  const have = new Map(book.sheets.map((s) => [s.properties.title, s.properties.sheetId]));
  const missing = tabs.filter((x) => !have.has(x.title)).map((x) => ({ addSheet: { properties: { title: x.title } } }));
  if (missing.length) {
    const added = await call<{ replies: { addSheet: { properties: { sheetId: number; title: string } } }[] }>(`${at}:batchUpdate`, "POST", { requests: missing });
    for (const x of added.data?.replies ?? []) have.set(x.addSheet.properties.title, x.addSheet.properties.sheetId);
  }
  // Size each tab to its data first: writing past the grid fails.
  const size = tabs.map((x) => ({ updateSheetProperties: { properties: { sheetId: have.get(x.title), gridProperties: { rowCount: Math.max(2, x.rows.length), columnCount: x.rows[0].length, frozenRowCount: 1 } }, fields: "gridProperties(rowCount,columnCount,frozenRowCount)" } }));
  const steps = [
    () => call(`${at}:batchUpdate`, "POST", { requests: size }),
    () => call(`${at}/values:batchClear`, "POST", { ranges: tabs.map((x) => x.title) }),
    // RAW: a review that starts with "=" stays text and is never run as a formula.
    () => call(`${at}/values:batchUpdate`, "POST", { valueInputOption: "RAW", data: tabs.map((x) => ({ range: `${x.title}!A1`, values: x.rows })) }),
  ];
  for (const step of steps) if (!(await step()).data) return { ok: false, error: "Google Sheets did not accept the data. Try again in a few minutes." };
  return { ok: true, id };
}
