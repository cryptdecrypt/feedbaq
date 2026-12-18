/** fetch ke API sendiri; jika 401 arahkan ke halaman login. */
export async function api<T = unknown>(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T }> {
  const r = await fetch(url, init);
  if (r.status === 401 && typeof window !== "undefined" && window.location.pathname !== "/login") window.location.href = "/login";
  const data = (await r.json().catch(() => ({}))) as T;
  return { ok: r.ok, status: r.status, data };
}
export const jsonInit = (method: string, body: unknown): RequestInit => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
export const WORKFLOW: Record<string, string> = { new: "New", reviewed: "In review", replied: "Replied", resolved: "Resolved" };
export const ROLE_LABEL: Record<string, string> = { admin: "Admin", editor: "Editor", viewer: "Viewer" };
