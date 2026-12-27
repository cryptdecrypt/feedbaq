/** fetch ke API sendiri; jika 401 arahkan ke halaman login. */
export async function api<T = unknown>(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T }> {
  let r: Response;
  try { r = await fetch(url, init); }
  catch { return { ok: false, status: 0, data: { error: "No connection. Check the internet and try again." } as T }; }
  if (r.status === 401 && typeof window !== "undefined" && window.location.pathname !== "/login") window.location.href = "/login";
  const data = (await r.json().catch(() => ({}))) as T;
  return { ok: r.ok, status: r.status, data };
}
export const jsonInit = (method: string, body: unknown): RequestInit => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
export const WORKFLOW: Record<string, string> = { new: "New", reviewed: "In review", replied: "Replied", resolved: "Resolved" };
export const ROLE_LABEL: Record<string, string> = { admin: "Owner / Admin", editor: "Manager", viewer: "Viewer", cashier: "Cashier", staff: "Staff (attendance only)" };
